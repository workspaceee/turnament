import copy
import csv
import io
import random
from typing import Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from core import bracket as B
from core.veto import DEFAULT_POOL
from deps import audit, clean, db, get_or_404, hub, new_id, now_iso
import svc_bracket as SB

router = APIRouter()


class TournamentIn(BaseModel):
    name: str
    format: str = "single"  # single | double
    third_place: bool = False
    gf_reset: bool = False
    default_bo: int = 1
    bo_cfg: Dict[str, int] = Field(default_factory=dict)
    map_pool: List[str] = Field(default_factory=lambda: list(DEFAULT_POOL))
    players_per_team: int = 5
    default_server_id: Optional[str] = None
    default_preset_id: Optional[str] = None
    decider_side: str = "knife"
    veto_timer: int = 45


class TournamentPatch(BaseModel):
    name: Optional[str] = None
    third_place: Optional[bool] = None
    gf_reset: Optional[bool] = None
    format: Optional[str] = None
    default_bo: Optional[int] = None
    bo_cfg: Optional[Dict[str, int]] = None
    map_pool: Optional[List[str]] = None
    players_per_team: Optional[int] = None
    default_server_id: Optional[str] = None
    default_preset_id: Optional[str] = None
    decider_side: Optional[str] = None
    veto_timer: Optional[int] = None


class PlayerIn(BaseModel):
    nickname: str
    steam_id: str = ""
    role: str = "player"  # captain | player | sub | coach
    avatar: Optional[str] = None  # "avatar:<id>" preset or data URL


class TeamIn(BaseModel):
    name: str
    tag: str = ""
    logo: Optional[str] = None
    players: List[PlayerIn] = Field(default_factory=list)
    status: str = "active"


class ImportIn(BaseModel):
    text: str


class SeedsIn(BaseModel):
    order: List[str]
    dry_run: bool = False
    strategy: str = "reset"


class StartIn(BaseModel):
    randomize: bool = False


# ---------------- tournaments
@router.get("/tournaments")
async def list_tournaments(archived: bool = False):
    q = {"archived": True} if archived else {"archived": {"$ne": True}}
    ts = await db.tournaments.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    for t in ts:
        t["team_count"] = await db.teams.count_documents({"tournament_id": t["id"]})
        t["match_count"] = await db.matches.count_documents({"tournament_id": t["id"], "status": {"$nin": ["dead", "bye"]}})
        t["finished_count"] = await db.matches.count_documents({"tournament_id": t["id"], "status": "finished"})
    return ts


@router.post("/tournaments")
async def create_tournament(body: TournamentIn):
    if body.format not in ("single", "double"):
        raise HTTPException(400, "формат: single или double")
    t = {"id": new_id(), **body.model_dump(), "status": "draft", "seeds": {}, "placements": {},
         "created_at": now_iso(), "updated_at": now_iso()}
    await db.tournaments.insert_one(copy.deepcopy(t))
    await audit(t["id"], "tournament.create", f"Создан турнир «{t['name']}»")
    return clean(t)


@router.get("/tournaments/{tid}")
async def get_tournament(tid: str):
    t = await get_or_404("tournaments", tid, "Турнир")
    t["team_count"] = await db.teams.count_documents({"tournament_id": tid})
    return t


@router.patch("/tournaments/{tid}")
async def patch_tournament(tid: str, body: TournamentPatch):
    t = await get_or_404("tournaments", tid, "Турнир")
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    if t["status"] != "draft" and "format" in upd and upd["format"] != t["format"]:
        raise HTTPException(400, "Формат меняется только до старта (или после сброса сетки)")
    upd["updated_at"] = now_iso()
    await db.tournaments.update_one({"id": tid}, {"$set": upd})
    # apply BO changes to not-yet-vetoed matches
    if t["status"] != "draft" and ("bo_cfg" in upd or "default_bo" in upd):
        nt = await get_or_404("tournaments", tid)
        ms = await db.matches.find({"tournament_id": tid}, {"_id": 0}).to_list(500)
        for m in ms:
            if m["status"] in ("pending", "ready") and not m.get("veto"):
                key = {"upper": f"U{m['round']}", "lower": f"L{m['round']}", "grand": "GF", "third": "TP"}[m["bracket"]]
                bo = int(nt["bo_cfg"].get(key, nt["default_bo"]))
                if bo != m["best_of"]:
                    await db.matches.update_one({"id": m["id"]}, {"$set": {"best_of": bo}})
    await audit(tid, "tournament.update", "Изменены настройки турнира")
    await hub.send({"type": "bracket", "tournament_id": tid})
    return await get_or_404("tournaments", tid)


@router.post("/tournaments/{tid}/archive")
async def archive_tournament(tid: str):
    """Soft delete: tournament is hidden from the main list but kept intact."""
    t = await get_or_404("tournaments", tid, "Турнир")
    await db.tournaments.update_one({"id": tid}, {"$set": {"archived": True, "archived_at": now_iso()}})
    await audit(tid, "tournament.archive", f"Турнир «{t['name']}» перенесён в архив")
    return {"ok": True}


@router.post("/tournaments/{tid}/restore")
async def restore_tournament(tid: str):
    t = await get_or_404("tournaments", tid, "Турнир")
    await db.tournaments.update_one({"id": tid}, {"$set": {"archived": False, "archived_at": None}})
    await audit(tid, "tournament.restore", f"Турнир «{t['name']}» восстановлен из архива")
    return {"ok": True}


@router.delete("/tournaments/{tid}")
async def delete_tournament(tid: str):
    """Permanent delete — only allowed for archived tournaments (explicit second step)."""
    t = await get_or_404("tournaments", tid, "Турнир")
    if not t.get("archived"):
        raise HTTPException(400, "Сначала перенесите турнир в архив")
    await db.tournaments.delete_one({"id": tid})
    await db.teams.delete_many({"tournament_id": tid})
    await db.matches.delete_many({"tournament_id": tid})
    await db.audit.delete_many({"tournament_id": tid})
    return {"ok": True}


def _match_docs(t: dict) -> List[dict]:
    ms = B.generate(len([s for s in t["seeds"].values() if s]), t["format"], t.get("third_place", False),
                    t.get("gf_reset", False), t.get("bo_cfg") or {}, int(t.get("default_bo", 1)))
    for i, m in enumerate(ms):
        m.update({"id": new_id(), "tournament_id": t["id"], "num": i + 1, "server_id": None, "veto": None,
                  "live": None, "pending_result": None, "webhook_key": new_id()[:12], "scheduled_at": None,
                  "version": 0, "created_at": now_iso()})
    return ms


@router.post("/tournaments/{tid}/start")
async def start_tournament(tid: str, body: StartIn):
    t = await get_or_404("tournaments", tid, "Турнир")
    if t["status"] != "draft":
        raise HTTPException(400, "Турнир уже запущен")
    teams = await db.teams.find({"tournament_id": tid, "status": "active"}, {"_id": 0}).sort("seed", 1).to_list(500)
    if len(teams) < 2 or (t["format"] == "double" and len(teams) < 4):
        raise HTTPException(400, "Недостаточно активных команд (минимум 2, для Double Elimination — 4)")
    if len(teams) > 64:
        raise HTTPException(400, "Максимум 64 команды")
    ids = [x["id"] for x in teams]
    if body.randomize:
        random.shuffle(ids)
    seeds = {str(i + 1): tid_ for i, tid_ in enumerate(ids)}
    t["seeds"] = seeds
    ms = _match_docs(t)
    B.recompute(ms, SB.seeds_map(t))
    await db.matches.delete_many({"tournament_id": tid})
    await db.matches.insert_many(copy.deepcopy(ms))
    for i, x in enumerate(ids):
        await db.teams.update_one({"id": x}, {"$set": {"seed": i + 1}})
    await db.tournaments.update_one({"id": tid}, {"$set": {"status": "running", "seeds": seeds, "started_at": now_iso()}})
    await audit(tid, "tournament.start", f"Сетка сгенерирована: {len(ids)} команд, {t['format']}",
                snapshot={"matches": [], "seeds": {}})
    await hub.send({"type": "bracket", "tournament_id": tid})
    return {"ok": True, "matches": len(ms)}


@router.post("/tournaments/{tid}/reset-bracket")
async def reset_bracket(tid: str):
    t, ms = await SB.load(tid)
    await audit(tid, "tournament.reset", "Сетка сброшена (турнир вернулся в черновик)",
                snapshot={"matches": ms, "seeds": t.get("seeds") or {}})
    await db.matches.delete_many({"tournament_id": tid})
    await db.tournaments.update_one({"id": tid}, {"$set": {"status": "draft", "placements": {}}})
    await hub.send({"type": "bracket", "tournament_id": tid})
    return {"ok": True}


@router.put("/tournaments/{tid}/seeds")
async def set_seeds(tid: str, body: SeedsIn):
    t = await get_or_404("tournaments", tid, "Турнир")
    if t["status"] == "draft":
        for i, x in enumerate(body.order):
            await db.teams.update_one({"id": x, "tournament_id": tid}, {"$set": {"seed": i + 1}})
        await hub.send({"type": "teams", "tournament_id": tid})
        return {"dry_run": False, "invalidated": [], "reset_active": []}
    if len(body.order) != len([v for v in t["seeds"].values() if v]) or set(body.order) != set(t["seeds"].values()):
        raise HTTPException(400, "После старта можно только переставлять уже посеянные команды")

    def fn(tt, ms):
        tt["seeds"] = {str(i + 1): x for i, x in enumerate(body.order)}

    res = await SB.mutate(tid, fn, "bracket.seeds", "Изменён посев", dry_run=body.dry_run, strategy=body.strategy)
    if not body.dry_run:
        for i, x in enumerate(body.order):
            await db.teams.update_one({"id": x}, {"$set": {"seed": i + 1}})
    return res


@router.post("/tournaments/{tid}/undo")
async def undo(tid: str):
    return await SB.undo_last(tid)


@router.get("/tournaments/{tid}/audit")
async def get_audit(tid: str, limit: int = 300):
    return await db.audit.find({"tournament_id": tid}, {"_id": 0, "snapshot": 0}).sort("ts", -1).to_list(limit)


@router.get("/tournaments/{tid}/export")
async def export_tournament(tid: str):
    t = await get_or_404("tournaments", tid, "Турнир")
    teams = await db.teams.find({"tournament_id": tid}, {"_id": 0}).to_list(500)
    ms = await db.matches.find({"tournament_id": tid}, {"_id": 0}).to_list(500)
    return {"format_version": 1, "exported_at": now_iso(), "tournament": t, "teams": teams, "matches": ms}


@router.post("/tournaments/import")
async def import_tournament(data: dict):
    t = data.get("tournament")
    if not t or "teams" not in data:
        raise HTTPException(400, "Неверный файл экспорта")
    old_tid, new_tid = t["id"], new_id()
    team_map = {x["id"]: new_id() for x in data["teams"]}
    match_map = {m["id"]: new_id() for m in data.get("matches", [])}

    def rt(v):
        return team_map.get(v, v)
    t = copy.deepcopy(t)
    t.update({"id": new_tid, "name": t["name"] + " (импорт)", "created_at": now_iso(),
              "seeds": {k: rt(v) for k, v in (t.get("seeds") or {}).items()},
              "placements": {rt(k): v for k, v in (t.get("placements") or {}).items()},
              "default_server_id": None})
    await db.tournaments.insert_one(t)
    for x in data["teams"]:
        x = copy.deepcopy(x)
        x["id"], x["tournament_id"] = team_map[x["id"]], new_tid
        await db.teams.insert_one(x)
    for m in data.get("matches", []):
        m = copy.deepcopy(m)
        m["id"], m["tournament_id"], m["server_id"] = match_map[m["id"]], new_tid, None
        for s in m["slots"]:
            s["team_id"] = rt(s["team_id"])
        for k in ("winner_team_id", "loser_team_id"):
            m[k] = rt(m.get(k))
        if m.get("result"):
            m["result"]["team_ids"] = [rt(v) for v in m["result"]["team_ids"]]
            m["result"]["winner_team_id"] = rt(m["result"]["winner_team_id"])
        await db.matches.insert_one(m)
    await audit(new_tid, "tournament.import", f"Импортирован из файла (исходный id {old_tid[:8]})")
    return {"id": new_tid}


# ---------------- teams
@router.get("/tournaments/{tid}/teams")
async def list_teams(tid: str):
    return await db.teams.find({"tournament_id": tid}, {"_id": 0}).sort([("seed", 1), ("created_at", 1)]).to_list(500)


def _players(ps: List[PlayerIn]):
    return [{"id": new_id(), **p.model_dump()} for p in ps]


@router.post("/tournaments/{tid}/teams")
async def create_team(tid: str, body: TeamIn):
    t = await get_or_404("tournaments", tid, "Турнир")
    if await db.teams.find_one({"tournament_id": tid, "name": body.name.strip()}):
        raise HTTPException(400, "Команда с таким названием уже есть")
    cnt = await db.teams.count_documents({"tournament_id": tid})
    team = {"id": new_id(), "tournament_id": tid, "name": body.name.strip(), "tag": body.tag.strip(),
            "logo": body.logo, "players": _players(body.players), "status": body.status, "seed": cnt + 1,
            "created_at": now_iso()}
    await db.teams.insert_one(copy.deepcopy(team))
    await audit(tid, "team.create", f"Добавлена команда «{team['name']}»")
    await hub.send({"type": "teams", "tournament_id": tid})
    return team


@router.put("/teams/{team_id}")
async def update_team(team_id: str, body: TeamIn):
    team = await get_or_404("teams", team_id, "Команда")
    old = {p["steam_id"] + p["nickname"]: p["id"] for p in team.get("players", [])}
    players = []
    for p in body.players:
        d = p.model_dump()
        d["id"] = old.get(d["steam_id"] + d["nickname"], new_id())
        players.append(d)
    upd = {"name": body.name.strip(), "tag": body.tag.strip(), "logo": body.logo, "players": players, "status": body.status}
    await db.teams.update_one({"id": team_id}, {"$set": upd})
    await audit(team["tournament_id"], "team.update", f"Изменена команда «{upd['name']}»")
    await hub.send({"type": "teams", "tournament_id": team["tournament_id"]})
    return await get_or_404("teams", team_id)


@router.delete("/teams/{team_id}")
async def delete_team(team_id: str):
    team = await get_or_404("teams", team_id, "Команда")
    t = await get_or_404("tournaments", team["tournament_id"])
    if t["status"] != "draft" and team_id in (t.get("seeds") or {}).values():
        raise HTTPException(400, "Команда уже в сетке. Используйте «Снять с турнира» (тех. поражение) или сбросьте сетку.")
    await db.teams.delete_one({"id": team_id})
    rest = await db.teams.find({"tournament_id": t["id"]}, {"_id": 0}).sort("seed", 1).to_list(500)
    for i, x in enumerate(rest):
        await db.teams.update_one({"id": x["id"]}, {"$set": {"seed": i + 1}})
    await audit(t["id"], "team.delete", f"Удалена команда «{team['name']}»")
    await hub.send({"type": "teams", "tournament_id": t["id"]})
    return {"ok": True}


@router.post("/teams/{team_id}/withdraw")
async def withdraw_team(team_id: str):
    """Team leaves mid-tournament: its current/next open match becomes a walkover for the opponent."""
    team = await get_or_404("teams", team_id, "Команда")
    tid = team["tournament_id"]
    await db.teams.update_one({"id": team_id}, {"$set": {"status": "withdrawn"}})
    t = await get_or_404("tournaments", tid)
    if t["status"] == "draft":
        await hub.send({"type": "teams", "tournament_id": tid})
        return {"walkovers": []}

    applied = []

    def fn(tt, ms):
        B.recompute(ms, SB.seeds_map(tt))
        for m in sorted(ms, key=lambda x: x["order"]):
            ids = [s["team_id"] for s in m["slots"]]
            if team_id in ids and m["status"] not in ("finished", "bye", "dead") and None not in ids and B.DEAD not in ids:
                win_slot = 1 - ids.index(team_id)
                m["result"] = B.make_result(m, win_slot, kind="walkover", score=[1, 0] if win_slot == 0 else [0, 1])
                m["status"] = "finished"
                applied.append(m["code"])
                B.recompute(ms, SB.seeds_map(tt))

    await SB.mutate(tid, fn, "team.withdraw", f"Команда «{team['name']}» снята с турнира (тех. поражение)")
    await hub.send({"type": "teams", "tournament_id": tid})
    return {"walkovers": applied}


@router.post("/tournaments/{tid}/teams/import")
async def import_teams(tid: str, body: ImportIn):
    """Lines: Team;Nickname;SteamID64[;role]  (separators ; , or TAB). Header line optional."""
    await get_or_404("tournaments", tid, "Турнир")
    text = body.text.strip()
    if not text:
        raise HTTPException(400, "Пустой текст")
    sample = text.splitlines()[0]
    delim = "\t" if "\t" in sample else (";" if ";" in sample else ",")
    groups: Dict[str, list] = {}
    errors = []
    for i, row in enumerate(csv.reader(io.StringIO(text), delimiter=delim)):
        row = [c.strip() for c in row]
        if not row or not any(row):
            continue
        if i == 0 and row[0].lower() in ("team", "команда"):
            continue
        team = row[0]
        if not team:
            errors.append(f"строка {i+1}: нет названия команды")
            continue
        groups.setdefault(team, [])
        if len(row) > 1 and row[1]:
            steam = row[2] if len(row) > 2 else ""
            if steam and not (steam.isdigit() and len(steam) == 17):
                errors.append(f"строка {i+1}: SteamID64 «{steam}» должен быть 17 цифр")
            role = (row[3].lower() if len(row) > 3 and row[3] else "player")
            role = {"капитан": "captain", "запасной": "sub", "тренер": "coach", "игрок": "player"}.get(role, role)
            if role not in ("captain", "player", "sub", "coach"):
                role = "player"
            groups[team].append({"id": new_id(), "nickname": row[1], "steam_id": steam, "role": role})
    created, updated = 0, 0
    cnt = await db.teams.count_documents({"tournament_id": tid})
    for name, players in groups.items():
        ex = await db.teams.find_one({"tournament_id": tid, "name": name}, {"_id": 0})
        if ex:
            await db.teams.update_one({"id": ex["id"]}, {"$set": {"players": ex.get("players", []) + players}})
            updated += 1
        else:
            cnt += 1
            await db.teams.insert_one({"id": new_id(), "tournament_id": tid, "name": name, "tag": name[:4].upper(),
                                       "logo": None, "players": players, "status": "active", "seed": cnt,
                                       "created_at": now_iso()})
            created += 1
    await audit(tid, "team.import", f"Импорт: создано {created}, дополнено {updated}")
    await hub.send({"type": "teams", "tournament_id": tid})
    return {"created": created, "updated": updated, "errors": errors}
