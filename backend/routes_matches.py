import random
from typing import List, Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from core import bracket as B
from core import veto as V
from deps import audit, db, get_or_404, hub, now_iso
import svc_bracket as SB
from svc_servers import manager

router = APIRouter()


class MapScore(BaseModel):
    map: Optional[str] = None
    score_a: Optional[int] = None
    score_b: Optional[int] = None


class ResultIn(BaseModel):
    maps: List[MapScore] = Field(default_factory=list)
    winner_slot: Optional[int] = None
    kind: str = "normal"  # normal | walkover
    dry_run: bool = False
    strategy: str = "reset"


class SlotIn(BaseModel):
    slot: int
    team_id: Optional[str] = None  # None -> unlock (back to source)
    dry_run: bool = False
    strategy: str = "reset"


class SwapRef(BaseModel):
    match_id: str
    slot: int


class SwapIn(BaseModel):
    a: SwapRef
    b: SwapRef
    dry_run: bool = False
    strategy: str = "reset"


class ResetIn(BaseModel):
    dry_run: bool = False
    strategy: str = "reset"


class MatchPatch(BaseModel):
    best_of: Optional[int] = None
    server_id: Optional[str] = None
    clear_server: bool = False
    scheduled_at: Optional[str] = None
    status: Optional[str] = None  # live | paused | ready (manual state)
    notes: Optional[str] = None


class MapsIn(BaseModel):
    maps: List[dict]  # [{map, a_start}] a_start = side of slot0 team: CT|T|knife


class VetoStartIn(BaseModel):
    first: str = "coin"  # coin | seed | slot0 | slot1
    pool: Optional[List[str]] = None
    decider_side: Optional[str] = None


class VetoActionIn(BaseModel):
    team: str  # A | B
    map: Optional[str] = None
    side: Optional[str] = None


class LaunchIn(BaseModel):
    server_id: Optional[str] = None
    mode: str = "matchzy"  # matchzy | rcon
    preset_id: Optional[str] = None
    panel_url: Optional[str] = None


async def enrich(m: dict, names=None, teams=None):
    if teams is None:
        tl = await db.teams.find({"tournament_id": m["tournament_id"]}, {"_id": 0}).to_list(500)
        teams = {x["id"]: x for x in tl}
    m["teams"] = []
    for s in m["slots"]:
        tid = s["team_id"]
        if tid and tid != B.DEAD and tid in teams:
            x = teams[tid]
            m["teams"].append({"id": tid, "name": x["name"], "tag": x.get("tag"), "logo": x.get("logo"),
                               "seed": x.get("seed"), "players": x.get("players", []), "status": x.get("status")})
        else:
            m["teams"].append(None if tid != B.DEAD else {"bye": True})
    return m


@router.get("/tournaments/{tid}/matches")
async def list_matches(tid: str):
    ms = await db.matches.find({"tournament_id": tid}, {"_id": 0}).sort("order", 1).to_list(500)
    tl = await db.teams.find({"tournament_id": tid}, {"_id": 0, "players": 0}).to_list(500)
    teams = {x["id"]: x for x in tl}
    return [await enrich(m, teams=teams) for m in ms]


@router.get("/matches/{mid}")
async def get_match(mid: str):
    m = await get_or_404("matches", mid, "Матч")
    m = await enrich(m)
    t = await get_or_404("tournaments", m["tournament_id"])
    m["tournament"] = {"id": t["id"], "name": t["name"], "map_pool": t["map_pool"], "veto_timer": t.get("veto_timer", 45),
                       "decider_side": t.get("decider_side", "knife"), "default_server_id": t.get("default_server_id"),
                       "default_preset_id": t.get("default_preset_id"), "players_per_team": t.get("players_per_team", 5)}
    if m.get("server_id"):
        srv = await db.servers.find_one({"id": m["server_id"]}, {"_id": 0, "password_enc": 0})
        m["server"] = srv
    return m


async def _publish(m: dict):
    await hub.send({"type": "match", "match_id": m["id"], "tournament_id": m["tournament_id"]})


async def _save_single(m: dict):
    m["updated_at"] = now_iso()
    m["version"] = int(m.get("version", 0)) + 1
    for k in ("teams", "tournament", "server"):
        m.pop(k, None)
    await db.matches.replace_one({"id": m["id"]}, m)
    await _publish(m)


@router.patch("/matches/{mid}")
async def patch_match(mid: str, body: MatchPatch):
    m = await get_or_404("matches", mid, "Матч")
    if body.best_of is not None:
        if body.best_of not in (1, 3, 5):
            raise HTTPException(400, "BO1, BO3 или BO5")
        if m.get("veto") or m.get("result"):
            raise HTTPException(400, "Формат серии меняется до вето и результата")
        m["best_of"] = body.best_of
    if body.clear_server:
        m["server_id"] = None
    elif body.server_id:
        await get_or_404("servers", body.server_id, "Сервер")
        m["server_id"] = body.server_id
    if body.scheduled_at is not None:
        m["scheduled_at"] = body.scheduled_at or None
    if body.notes is not None:
        m["notes"] = body.notes
    if body.status:
        if body.status not in ("live", "paused", "ready", "ready_to_launch"):
            raise HTTPException(400, "недопустимый статус")
        if m["status"] in ("finished", "bye", "dead", "pending"):
            raise HTTPException(400, "Нельзя сменить статус этого матча")
        m["status"] = body.status
    await _save_single(m)
    await audit(m["tournament_id"], "match.update", f"Матч {m['code']}: изменены параметры", entity=mid)
    return await get_match(mid)


@router.put("/matches/{mid}/maps")
async def set_maps(mid: str, body: MapsIn):
    m = await get_or_404("matches", mid, "Матч")
    if m.get("result"):
        raise HTTPException(400, "Сначала сбросьте результат")
    if len(body.maps) > m["best_of"]:
        raise HTTPException(400, f"Не больше {m['best_of']} карт")
    m["maps"] = [{"map": x.get("map"), "picked_by": x.get("picked_by"), "a_start": x.get("a_start", "knife"),
                  "score_a": None, "score_b": None, "winner_slot": None, "status": "pending"} for x in body.maps]
    if m["status"] == "ready":
        m["status"] = "ready_to_launch"
    await _save_single(m)
    await audit(m["tournament_id"], "match.maps", f"Матч {m['code']}: карты заданы вручную", entity=mid)
    return await get_match(mid)


# ------------------------------------------------ results / bracket edits
def _apply_result(m: dict, body: ResultIn):
    if m["status"] in ("pending", "bye", "dead"):
        raise HTTPException(400, "В матче ещё нет обеих команд")
    if body.kind == "walkover":
        if body.winner_slot not in (0, 1):
            raise HTTPException(400, "Укажите победителя тех. победы")
        m["result"] = B.make_result(m, body.winner_slot, "walkover", [1, 0] if body.winner_slot == 0 else [0, 1])
        return
    maps = []
    for i, x in enumerate(body.maps):
        if x.score_a is None or x.score_b is None:
            continue
        if x.score_a < 0 or x.score_b < 0:
            raise HTTPException(400, "Счёт не может быть отрицательным")
        if x.score_a == x.score_b:
            raise HTTPException(400, f"Карта {i+1}: ничья невозможна")
        prev = m["maps"][i] if i < len(m.get("maps", [])) else {}
        maps.append({"map": x.map or prev.get("map"), "picked_by": prev.get("picked_by"), "a_start": prev.get("a_start", "knife"),
                     "score_a": x.score_a, "score_b": x.score_b, "winner_slot": 0 if x.score_a > x.score_b else 1,
                     "status": "finished"})
    if len(maps) > m["best_of"]:
        raise HTTPException(400, f"В BO{m['best_of']} не больше {m['best_of']} карт")
    w = B.series_winner(m["best_of"], maps)
    if body.winner_slot in (0, 1) and w is None and not maps:
        w = body.winner_slot  # manual override without map scores
    if w is None:
        raise HTTPException(400, f"Серия BO{m['best_of']} не завершена: нужно {m['best_of']//2+1} побед(ы) на картах")
    if body.winner_slot in (0, 1) and body.winner_slot != w:
        raise HTTPException(400, "Победитель не совпадает со счётом по картам")
    # keep remaining (unplayed) planned maps
    rest = [dict(mp, status="skipped") for mp in m.get("maps", [])[len(maps):]]
    m["maps"] = maps + rest
    m["result"] = B.make_result(m, w, "normal")
    m["pending_result"] = None


@router.post("/matches/{mid}/result")
async def set_result(mid: str, body: ResultIn):
    m0 = await get_or_404("matches", mid, "Матч")

    def fn(t, ms):
        m = next(x for x in ms if x["id"] == mid)
        _apply_result(m, body)
        return m["result"]

    kind = "тех. победа" if body.kind == "walkover" else "результат"
    res = await SB.mutate(m0["tournament_id"], fn, "match.result", f"Матч {m0['code']}: {kind}",
                          dry_run=body.dry_run, strategy=body.strategy, entity=mid)
    if not body.dry_run:
        await _free_server_note(m0)
    return res


async def _free_server_note(m0):
    pass


class ProgressIn(BaseModel):
    maps: List[MapScore] = Field(default_factory=list)


@router.post("/matches/{mid}/progress")
async def save_progress(mid: str, body: ProgressIn):
    """Save an in-progress series score (e.g. 1:0 in BO3) without finishing the match or touching the bracket."""
    m = await get_or_404("matches", mid, "Матч")
    if m["status"] in ("pending", "bye", "dead"):
        raise HTTPException(400, "В матче ещё нет обеих команд")
    if m.get("result"):
        raise HTTPException(400, "У матча уже есть итог — сначала сбросьте результат")
    if len(body.maps) > m["best_of"]:
        raise HTTPException(400, f"В BO{m['best_of']} не больше {m['best_of']} карт")
    prev_maps = m.get("maps") or []
    out = []
    for i, x in enumerate(body.maps):
        prev = prev_maps[i] if i < len(prev_maps) else {}
        row = {"map": x.map or prev.get("map"), "picked_by": prev.get("picked_by"), "a_start": prev.get("a_start", "knife"),
               "score_a": None, "score_b": None, "winner_slot": None, "status": "pending"}
        if x.score_a is not None and x.score_b is not None:
            if x.score_a < 0 or x.score_b < 0:
                raise HTTPException(400, "Счёт не может быть отрицательным")
            if x.score_a == x.score_b:
                raise HTTPException(400, f"Карта {i+1}: ничья невозможна")
            row.update(score_a=x.score_a, score_b=x.score_b, winner_slot=0 if x.score_a > x.score_b else 1, status="finished")
        out.append(row)
    # keep planned maps that were not sent
    out += [dict(mp, score_a=None, score_b=None, winner_slot=None, status="pending") for mp in prev_maps[len(out):]]
    if B.series_winner(m["best_of"], out) is not None:
        raise HTTPException(400, "Серия уже решена этим счётом — используйте «Сохранить и продвинуть»")
    m["maps"] = out
    if m["status"] in ("ready", "ready_to_launch"):
        m["status"] = "live"
    await _save_single(m)
    wa = sum(1 for x in out if x["winner_slot"] == 0)
    wb = sum(1 for x in out if x["winner_slot"] == 1)
    await audit(m["tournament_id"], "match.progress", f"Матч {m['code']}: промежуточный счёт {wa}:{wb}", entity=mid)
    return await get_match(mid)


@router.post("/matches/{mid}/reset")
async def reset_match(mid: str, body: ResetIn):
    """Replay a pair: clears the result (and veto) -> downstream cascade."""
    m0 = await get_or_404("matches", mid, "Матч")

    def fn(t, ms):
        m = next(x for x in ms if x["id"] == mid)
        m["result"] = None
        m["pending_result"] = None
        m["live"] = None
        m["veto"] = None
        m["maps"] = []
        if m["status"] not in ("bye", "dead", "pending"):
            m["status"] = "ready"

    return await SB.mutate(m0["tournament_id"], fn, "match.reset", f"Матч {m0['code']}: переигровка (результат сброшен)",
                           dry_run=body.dry_run, strategy=body.strategy, entity=mid)


@router.post("/matches/{mid}/slot")
async def set_slot(mid: str, body: SlotIn):
    m0 = await get_or_404("matches", mid, "Матч")
    if body.slot not in (0, 1):
        raise HTTPException(400, "slot 0 или 1")
    if body.team_id:
        await get_or_404("teams", body.team_id, "Команда")

    def fn(t, ms):
        m = next(x for x in ms if x["id"] == mid)
        if m.get("result"):
            m["result"] = None
        s = m["slots"][body.slot]
        if body.team_id:
            s["team_id"], s["locked"] = body.team_id, True
        else:
            s["locked"] = False

    what = "зафиксирована команда в слоте" if body.team_id else "слот возвращён к источнику"
    return await SB.mutate(m0["tournament_id"], fn, "bracket.slot", f"Матч {m0['code']}: {what} {body.slot + 1}",
                           dry_run=body.dry_run, strategy=body.strategy, entity=mid)


@router.post("/matches/swap")
async def swap_slots(body: SwapIn):
    ma = await get_or_404("matches", body.a.match_id, "Матч")
    mb = await get_or_404("matches", body.b.match_id, "Матч")
    if ma["tournament_id"] != mb["tournament_id"]:
        raise HTTPException(400, "Матчи из разных турниров")
    for m in (ma, mb):
        if m["status"] in ("live", "paused", "awaiting_confirmation"):
            raise HTTPException(400, f"Матч {m['code']} идёт на сервере — сначала остановите его")

    def fn(t, ms):
        a = next(x for x in ms if x["id"] == body.a.match_id)
        b = next(x for x in ms if x["id"] == body.b.match_id)
        sa, sb = a["slots"][body.a.slot], b["slots"][body.b.slot]
        ta, tb = sa["team_id"], sb["team_id"]
        if not ta or not tb or B.DEAD in (ta, tb):
            raise HTTPException(400, "Оба слота должны содержать команды")
        # both seed-sourced in round 1 -> swap seeds (clean, no locks)
        if sa["source"]["type"] == "seed" and sb["source"]["type"] == "seed" and not sa["locked"] and not sb["locked"]:
            seeds = t["seeds"]
            ka, kb = str(sa["source"]["seed"]), str(sb["source"]["seed"])
            seeds[ka], seeds[kb] = seeds.get(kb), seeds.get(ka)
        else:
            sa["team_id"], sa["locked"] = tb, True
            sb["team_id"], sb["locked"] = ta, True
        for x in (a, b):
            if x.get("result"):
                x["result"] = None

    return await SB.mutate(ma["tournament_id"], fn, "bracket.swap", f"Обмен команд: {ma['code']} ↔ {mb['code']}",
                           dry_run=body.dry_run, strategy=body.strategy)


# ------------------------------------------------ veto
def _veto_public(m):
    v = m.get("veto")
    if not v:
        return None
    st = v["state"]
    v["remaining"] = V.remaining_maps(st)
    cur = V.current_step(st)
    v["current"] = cur
    v["final_maps"] = V.final_maps(st)
    return v


@router.post("/matches/{mid}/veto/start")
async def veto_start(mid: str, body: VetoStartIn):
    m = await get_or_404("matches", mid, "Матч")
    if m["status"] not in ("ready", "ready_to_launch", "veto"):
        raise HTTPException(400, "Вето доступно, когда обе команды известны и матч ещё не начался")
    t = await get_or_404("tournaments", m["tournament_id"])
    pool = body.pool or t["map_pool"]
    try:
        state = V.new_state(m["best_of"], pool, decider_side=body.decider_side or t.get("decider_side", "knife"))
    except ValueError as e:
        raise HTTPException(400, str(e))
    coin = None
    if body.first == "coin":
        a_slot = random.randint(0, 1)
        coin = a_slot
    elif body.first == "seed":
        tl = {x["id"]: x for x in await db.teams.find({"tournament_id": m["tournament_id"]}, {"_id": 0}).to_list(500)}
        s0 = tl.get(m["slots"][0]["team_id"], {}).get("seed", 999)
        s1 = tl.get(m["slots"][1]["team_id"], {}).get("seed", 999)
        a_slot = 0 if s0 <= s1 else 1
    elif body.first == "slot1":
        a_slot = 1
    else:
        a_slot = 0
    m["veto"] = {"state": state, "a_slot": a_slot, "coin": coin, "first_mode": body.first,
                 "started_at": now_iso(), "step_started_at": now_iso(), "timer": t.get("veto_timer", 45)}
    m["maps"] = []
    m["status"] = "veto"
    await _save_single(m)
    await audit(m["tournament_id"], "veto.start", f"Матч {m['code']}: вето начато (BO{m['best_of']})", entity=mid)
    return await get_match(mid)


def _veto_finish(m):
    v = m["veto"]
    fm = V.final_maps(v["state"])
    maps = []
    for x in fm:
        a_start = x["a_start"]
        if a_start != "knife" and v["a_slot"] == 1:
            a_start = "T" if a_start == "CT" else "CT"  # convert veto-team-A side -> slot0 side
        picked = None
        if x["picked_by"]:
            picked = v["a_slot"] if x["picked_by"] == "A" else 1 - v["a_slot"]
        maps.append({"map": x["map"], "picked_by": picked, "a_start": a_start, "score_a": None, "score_b": None,
                     "winner_slot": None, "status": "pending"})
    m["maps"] = maps
    m["status"] = "ready_to_launch"


@router.post("/matches/{mid}/veto/action")
async def veto_action(mid: str, body: VetoActionIn):
    m = await get_or_404("matches", mid, "Матч")
    if not m.get("veto"):
        raise HTTPException(400, "Вето не начато")
    try:
        V.apply_action(m["veto"]["state"], body.team, body.map, body.side)
    except ValueError as e:
        raise HTTPException(400, str(e))
    m["veto"]["step_started_at"] = now_iso()
    if m["veto"]["state"]["status"] == "completed":
        _veto_finish(m)
        await audit(m["tournament_id"], "veto.complete", f"Матч {m['code']}: вето завершено — " + ", ".join(x["map"] for x in m["maps"]), entity=mid)
    await _save_single(m)
    return await get_match(mid)


@router.post("/matches/{mid}/veto/undo")
async def veto_undo(mid: str):
    m = await get_or_404("matches", mid, "Матч")
    if not m.get("veto"):
        raise HTTPException(400, "Вето не начато")
    if m["status"] in ("live", "paused", "awaiting_confirmation", "finished"):
        raise HTTPException(400, "Матч уже запущен — отмена вето невозможна")
    V.undo_last(m["veto"]["state"])
    m["maps"] = []
    m["status"] = "veto"
    m["veto"]["step_started_at"] = now_iso()
    await _save_single(m)
    return await get_match(mid)


@router.post("/matches/{mid}/veto/reset")
async def veto_reset(mid: str):
    m = await get_or_404("matches", mid, "Матч")
    if m["status"] in ("live", "paused", "awaiting_confirmation", "finished"):
        raise HTTPException(400, "Матч уже запущен")
    m["veto"] = None
    m["maps"] = []
    m["status"] = "ready"
    await _save_single(m)
    await audit(m["tournament_id"], "veto.reset", f"Матч {m['code']}: вето сброшено", entity=mid)
    return await get_match(mid)


# ------------------------------------------------ launch on server / confirm
def _vars(m, t, map_name):
    names = [(x or {}).get("name", "TBD") for x in m["teams"]]
    return {"team1": names[0], "team2": names[1], "map": map_name or "", "match": m["code"],
            "tournament": t["name"], "bo": str(m["best_of"])}


def render(text: str, vars_: dict) -> List[str]:
    out = []
    for line in (text or "").splitlines():
        line = line.strip()
        if not line or line.startswith("//"):
            continue
        for k, v in vars_.items():
            line = line.replace("{" + k + "}", v)
        out.append(line)
    return out


def base_url(request: Request, override: Optional[str]) -> str:
    if override:
        return override.rstrip("/")
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    host = request.headers.get("x-forwarded-host", request.headers.get("host"))
    return f"{proto}://{host}"


@router.post("/matches/{mid}/launch")
async def launch(mid: str, body: LaunchIn, request: Request):
    m = await get_match(mid)
    if m["status"] in ("pending", "bye", "dead", "finished"):
        raise HTTPException(400, "Матч нельзя запустить в текущем состоянии")
    sid = body.server_id or m.get("server_id") or m["tournament"].get("default_server_id")
    if not sid:
        raise HTTPException(400, "Не выбран сервер")
    srv = await get_or_404("servers", sid, "Сервер")
    busy = await db.matches.find_one({"server_id": sid, "id": {"$ne": mid}, "status": {"$in": ["live", "paused"]}}, {"_id": 0, "code": 1})
    if busy:
        raise HTTPException(400, f"На сервере идёт матч {busy['code']}")
    t = await get_or_404("tournaments", m["tournament_id"])
    first_map = m["maps"][0]["map"] if m.get("maps") else None
    results = []
    caps = srv.get("capabilities") or {}
    if (manager.runtime.get(sid) or {}).get("state") != "online":
        await manager.poll_one(srv)
        rt = manager.runtime.get(sid) or {}
        if rt.get("state") != "online":
            raise HTTPException(400, f"Сервер «{srv['name']}» не в сети: {rt.get('last_error') or 'нет ответа'}")
    if body.mode == "matchzy":
        if not m.get("maps") or len(m["maps"]) < m["best_of"]:
            raise HTTPException(400, "Для MatchZy сначала завершите вето или задайте все карты серии")
        if caps.get("matchzy") is False:
            raise HTTPException(400, "На сервере не установлен плагин MatchZy — используйте запуск «RCON + пресет» или установите MatchZy")
        base = base_url(request, body.panel_url)
        key = m["webhook_key"]
        cmds = [f'matchzy_remote_log_url "{base}/api/matchzy/events/{mid}?key={key}"',
                f'matchzy_loadmatch_url "{base}/api/matchzy/config/{mid}?key={key}"']
    else:
        preset_id = body.preset_id or t.get("default_preset_id")
        preset = await db.presets.find_one({"id": preset_id}, {"_id": 0}) if preset_id else None
        vs = _vars(m, t, first_map)
        cmds = [f'mp_teamname_1 "{vs["team1"]}"', f'mp_teamname_2 "{vs["team2"]}"', "bot_kick", "bot_quota 0"]
        if preset:
            cmds += render(preset["commands"], vs)
        if first_map and first_map.isdigit():
            if caps.get("workshop_blocked"):
                raise HTTPException(400, "Хостинг блокирует host_workshop_map (плагин HostWorkShopMapBlocker) — выберите стандартную карту")
            cmds.append(f"host_workshop_map {first_map}")
        elif first_map:
            cmds.append(f"changelevel {first_map}")
    for c in cmds:
        r = await manager.execute(srv, c, source="launch")
        results.append({"command": c, **r})
        if not r["ok"]:
            break
    ok = all(r["ok"] for r in results)
    mm = await get_or_404("matches", mid)
    mm["server_id"] = sid
    if ok:
        mm["status"] = "live"
        mm["live"] = {"mode": body.mode, "map_number": 0, "score_a": 0, "score_b": 0, "events": [],
                      "started_at": now_iso()}
    await _save_single(mm)
    await audit(m["tournament_id"], "match.launch",
                f"Матч {m['code']}: запуск на сервере «{srv['name']}» ({body.mode})" + ("" if ok else " — ОШИБКА"), entity=mid)
    return {"ok": ok, "results": results}


@router.post("/matches/{mid}/confirm")
async def confirm_pending(mid: str, body: ResetIn):
    m = await get_or_404("matches", mid, "Матч")
    pr = m.get("pending_result")
    if not pr:
        raise HTTPException(400, "Нет результата, ожидающего подтверждения")
    maps = [MapScore(map=x.get("map"), score_a=x.get("score_a"), score_b=x.get("score_b")) for x in pr["maps"]]
    return await set_result(mid, ResultIn(maps=maps, winner_slot=pr.get("winner_slot"), dry_run=body.dry_run,
                                          strategy=body.strategy))


@router.post("/matches/{mid}/dismiss-pending")
async def dismiss_pending(mid: str):
    m = await get_or_404("matches", mid, "Матч")
    m["pending_result"] = None
    if m["status"] == "awaiting_confirmation":
        m["status"] = "live"
    await _save_single(m)
    return await get_match(mid)
