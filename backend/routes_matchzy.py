"""MatchZy bridge: match config for `matchzy_loadmatch_url` + events webhook (`matchzy_remote_log_url`)."""
from routes_diag import log_webhook
from fastapi import APIRouter, HTTPException, Request

from core import bracket as B
from deps import audit, db, get_or_404, hub, now_iso

router = APIRouter()


def _side_token(a_start: str) -> str:
    if a_start == "CT":
        return "team1_ct"
    if a_start == "T":
        return "team1_t"
    return "knife"


@router.get("/matchzy/config/{mid}")
async def matchzy_config(mid: str, request: Request, key: str = ""):
    remote = request.client.host if request.client else ""
    m = await db.matches.find_one({"id": mid}, {"_id": 0})
    if not m:
        await log_webhook(mid, "loadmatch", False, 404, "матч не найден", remote)
        raise HTTPException(404, "Матч не найден")
    if key != m.get("webhook_key"):
        await log_webhook(mid, "loadmatch", False, 403, "неверный ключ", remote)
        raise HTTPException(403, "bad key")
    await log_webhook(mid, "loadmatch", True, 200, "MatchZy запросил конфиг матча", remote)
    t = await get_or_404("tournaments", m["tournament_id"])
    teams = []
    for s in m["slots"]:
        if not s["team_id"] or s["team_id"] == B.DEAD:
            raise HTTPException(400, "teams not set")
        teams.append(await get_or_404("teams", s["team_id"]))

    def team_obj(x):
        players = {p["steam_id"]: p["nickname"] for p in x.get("players", [])
                   if p.get("steam_id") and p.get("role") in ("captain", "player", "sub")}
        coaches = {p["steam_id"]: p["nickname"] for p in x.get("players", []) if p.get("steam_id") and p.get("role") == "coach"}
        o = {"id": x["id"], "name": x["name"], "tag": x.get("tag") or x["name"][:4], "players": players}
        if coaches:
            o["coaches"] = coaches
        return o

    maps = m.get("maps") or []
    return {
        "matchid": int(m.get("num", 1)) + 1000 * (int(m["tournament_id"].replace("-", "")[:5], 16) % 100000),
        "team1": team_obj(teams[0]),
        "team2": team_obj(teams[1]),
        "num_maps": m["best_of"],
        "maplist": [x["map"] for x in maps],
        "map_sides": [_side_token(x.get("a_start", "knife")) for x in maps],
        "clinch_series": True,
        "players_per_team": int(t.get("players_per_team", 5)),
        "cvars": {"hostname": f"{t['name']}: {teams[0]['name']} vs {teams[1]['name']}",
                  "mp_backup_round_auto": "1"},
    }


def _team_slot(val) -> int:
    if isinstance(val, dict):
        val = val.get("team") or val.get("side")
    return 0 if str(val) == "team1" else 1


def _score(ev, key):
    v = ev.get(key)
    if isinstance(v, dict):
        return int(v.get("score", 0) or 0)
    return int(ev.get(f"{key}_score", 0) or 0)


@router.post("/matchzy/events/{mid}")
async def matchzy_event(mid: str, request: Request, key: str = ""):
    remote = request.client.host if request.client else ""
    m = await db.matches.find_one({"id": mid}, {"_id": 0})
    if not m:
        await log_webhook(mid, "?", False, 404, "матч не найден", remote)
        raise HTTPException(404, "Матч не найден")
    if key != m.get("webhook_key"):
        await log_webhook(mid, "?", False, 403, "неверный ключ webhook", remote)
        raise HTTPException(403, "bad key")
    try:
        ev = await request.json()
    except Exception:
        await log_webhook(mid, "?", False, 400, "тело запроса не JSON", remote)
        raise HTTPException(400, "invalid JSON")
    if not isinstance(ev, dict):
        await log_webhook(mid, "?", False, 400, "ожидался JSON-объект", remote)
        raise HTTPException(400, "invalid payload")
    name = ev.get("event", "unknown")
    await log_webhook(mid, name, True, 200, _summary(ev), remote)
    live = m.get("live") or {"mode": "matchzy", "map_number": 0, "score_a": 0, "score_b": 0, "events": []}
    live.setdefault("events", [])
    live["events"] = ([{"ts": now_iso(), "event": name, "summary": _summary(ev)}] + live["events"])[:30]
    live["last_event_at"] = now_iso()
    if "map_number" in ev:
        live["map_number"] = int(ev.get("map_number") or 0)
    if name in ("round_end", "map_result", "side_picked", "going_live", "round_mvp"):
        if "team1" in ev or "team1_score" in ev:
            live["score_a"] = _score(ev, "team1")
            live["score_b"] = _score(ev, "team2")
    status = m["status"]
    if name in ("going_live", "round_end", "game_unpaused", "unpause") and status in ("ready_to_launch", "paused", "veto", "ready"):
        status = "live"
    if name in ("game_paused", "pause_began"):
        status = "paused"
    if name == "map_result":
        idx = int(ev.get("map_number") or 0)
        maps = m.get("maps") or []
        while len(maps) <= idx:
            maps.append({"map": None, "picked_by": None, "a_start": "knife", "score_a": None, "score_b": None,
                         "winner_slot": None, "status": "pending"})
        sa, sb = _score(ev, "team1"), _score(ev, "team2")
        maps[idx].update({"score_a": sa, "score_b": sb, "winner_slot": 0 if sa > sb else 1, "status": "finished",
                          "demo": ev.get("demo_filename")})
        m["maps"] = maps
    if name == "series_end" and not m.get("result"):
        played = [x for x in (m.get("maps") or []) if x.get("status") == "finished"]
        w = _team_slot(ev.get("winner", "team1"))
        m["pending_result"] = {"winner_slot": w, "series_score": [int(ev.get("team1_series_score", 0) or 0),
                                                                  int(ev.get("team2_series_score", 0) or 0)],
                               "maps": [{"map": x.get("map"), "score_a": x.get("score_a"), "score_b": x.get("score_b")} for x in played],
                               "received_at": now_iso(), "source": "matchzy"}
        status = "awaiting_confirmation"
        await audit(m["tournament_id"], "matchzy.series_end",
                    f"Матч {m['code']}: MatchZy сообщил итог {m['pending_result']['series_score'][0]}:{m['pending_result']['series_score'][1]} — ждёт подтверждения", entity=mid)
    if m["status"] in ("finished", "bye", "dead", "pending"):
        status = m["status"]
    await db.matches.update_one({"id": mid}, {"$set": {"live": live, "status": status, "maps": m.get("maps", []),
                                                       "pending_result": m.get("pending_result"), "updated_at": now_iso()}})
    await hub.send({"type": "match", "match_id": mid, "tournament_id": m["tournament_id"], "event": name})
    return {"ok": True}


def _summary(ev: dict) -> str:
    n = ev.get("event")
    if n == "round_end":
        return f"Раунд окончен: {_score(ev, 'team1')}:{_score(ev, 'team2')}"
    if n == "map_result":
        return f"Карта {int(ev.get('map_number', 0)) + 1} завершена: {_score(ev, 'team1')}:{_score(ev, 'team2')}"
    if n == "series_end":
        return f"Серия завершена: {ev.get('team1_series_score')}:{ev.get('team2_series_score')}"
    if n == "going_live":
        return "LIVE"
    return n or "event"
