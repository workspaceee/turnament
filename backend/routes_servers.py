import asyncio
from typing import List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from core.rcon import parse_backup_files
from deps import audit, db, enc, get_or_404, hub, new_id, now_iso
from svc_servers import ACTIONS, manager

router = APIRouter()


class ServerIn(BaseModel):
    name: str
    host: str
    port: int = 27015
    password: Optional[str] = None  # keep existing if None on update
    gotv_port: Optional[int] = None
    notes: str = ""
    tournament_id: Optional[str] = None


class CommandIn(BaseModel):
    command: str


class ActionIn(BaseModel):
    action: str
    arg: Optional[str] = None


class BroadcastIn(BaseModel):
    server_ids: List[str]
    command: Optional[str] = None
    action: Optional[str] = None
    arg: Optional[str] = None


class PresetIn(BaseModel):
    name: str
    description: str = ""
    commands: str


class RunPresetIn(BaseModel):
    preset_id: str
    team1: str = ""
    team2: str = ""
    map: str = ""


DEFAULT_PRESETS = [
    {"name": "5v5 MR12 + овертайм MR3", "description": "Стандартный соревновательный конфиг CS2",
     "commands": "game_type 0\ngame_mode 1\nmp_maxrounds 24\nmp_overtime_enable 1\nmp_overtime_maxrounds 6\nmp_overtime_startmoney 12500\nmp_startmoney 800\nmp_freezetime 15\nmp_roundtime 1.92\nmp_roundtime_defuse 1.92\nmp_buytime 20\nmp_c4timer 40\nmp_team_timeout_max 4\nmp_team_timeout_time 30\nmp_halftime 1\nmp_match_can_clinch 1\nmp_friendlyfire 1\nmp_autokick 0\nmp_autoteambalance 0\nmp_limitteams 0\nmp_backup_round_auto 1\nmp_backup_round_file \"backup_{match}\"\nsv_cheats 0\ntv_enable 1\nbot_quota 0\nbot_kick"},
    {"name": "Ножевой раунд", "description": "Раунд на ножах для выбора стороны",
     "commands": "mp_ct_default_secondary \"\"\nmp_t_default_secondary \"\"\nmp_free_armor 1\nmp_give_player_c4 0\nmp_startmoney 0\nmp_maxmoney 0\nmp_buytime 0\nmp_roundtime 1.92\nmp_roundtime_defuse 1.92\nmp_warmup_end\nmp_restartgame 1\nsay \"KNIFE ROUND! {team1} vs {team2}\""},
    {"name": "Разминка (бесконечная)", "description": "Бесконечная разминка до готовности команд",
     "commands": "mp_warmuptime 9999\nmp_warmup_pausetimer 1\nmp_warmup_start\nbot_kick\nsay \"Разминка. Ожидаем готовности команд.\""},
    {"name": "Live (старт матча)", "description": "Завершить разминку и стартовать",
     "commands": "mp_warmup_pausetimer 0\nmp_warmup_end\nmp_restartgame 3\nsay \"LIVE! {team1} vs {team2} — GL HF\""},
    {"name": "Wingman 2v2", "description": "Конфиг для режима Wingman",
     "commands": "game_type 0\ngame_mode 2\nmp_maxrounds 16\nmp_overtime_enable 1\nmp_overtime_maxrounds 6\nmp_freezetime 10\nmp_backup_round_auto 1\nbot_kick"},
]


async def seed_presets():
    if await db.presets.count_documents({}) == 0:
        for p in DEFAULT_PRESETS:
            await db.presets.insert_one({"id": new_id(), **p, "builtin": True, "created_at": now_iso()})


def _public(s: dict) -> dict:
    s = {k: v for k, v in s.items() if k not in ("password_enc", "_id")}
    s["runtime"] = manager.runtime.get(s["id"]) or {"state": "offline"}
    return s


async def _poll_and_probe(s: dict):
    try:
        await manager.poll_one(s)
        if (manager.runtime.get(s["id"]) or {}).get("state") == "online":
            await manager.probe(s)
            await hub.send({"type": "servers", "runtime": manager.runtime})
    except Exception:  # noqa
        pass


@router.get("/servers")
async def list_servers():
    ss = await db.servers.find({}, {"_id": 0}).sort("created_at", 1).to_list(100)
    out = []
    for s in ss:
        p = _public(s)
        cur = await db.matches.find_one({"server_id": s["id"], "status": {"$in": ["live", "paused", "awaiting_confirmation", "ready_to_launch", "veto"]}},
                                        {"_id": 0, "id": 1, "code": 1, "status": 1, "tournament_id": 1, "live": 1, "slots": 1})
        p["current_match"] = cur
        out.append(p)
    return out


@router.post("/servers")
async def create_server(body: ServerIn):
    if not body.password:
        raise HTTPException(400, "Укажите RCON-пароль")
    s = {"id": new_id(), "name": body.name, "host": body.host.strip(), "port": body.port,
         "password_enc": enc(body.password), "gotv_port": body.gotv_port, "notes": body.notes,
         "tournament_id": body.tournament_id, "created_at": now_iso()}
    await db.servers.insert_one(dict(s))
    asyncio.create_task(_poll_and_probe(s))
    await hub.send({"type": "servers", "runtime": manager.runtime})
    return _public(s)


@router.get("/servers/{sid}")
async def get_server(sid: str):
    return _public(await get_or_404("servers", sid, "Сервер"))


@router.put("/servers/{sid}")
async def update_server(sid: str, body: ServerIn):
    s = await get_or_404("servers", sid, "Сервер")
    upd = {"name": body.name, "host": body.host.strip(), "port": body.port, "gotv_port": body.gotv_port,
           "notes": body.notes, "tournament_id": body.tournament_id}
    if body.password:
        upd["password_enc"] = enc(body.password)
    await db.servers.update_one({"id": sid}, {"$set": upd})
    await manager.drop(sid)
    s = await get_or_404("servers", sid)
    asyncio.create_task(_poll_and_probe(s))
    return _public(s)


@router.delete("/servers/{sid}")
async def delete_server(sid: str):
    await db.servers.delete_one({"id": sid})
    await db.matches.update_many({"server_id": sid}, {"$set": {"server_id": None}})
    await manager.drop(sid)
    return {"ok": True}


@router.post("/servers/{sid}/reconnect")
async def reconnect(sid: str):
    s = await get_or_404("servers", sid, "Сервер")
    await manager.drop(sid)
    await manager.poll_one(s)
    await hub.send({"type": "servers", "runtime": manager.runtime})
    return _public(s)


@router.post("/servers/{sid}/probe")
async def probe(sid: str):
    s = await get_or_404("servers", sid, "Сервер")
    caps = await manager.probe(s)
    await hub.send({"type": "servers", "runtime": manager.runtime})
    return caps


@router.post("/servers/{sid}/rcon")
async def rcon(sid: str, body: CommandIn):
    s = await get_or_404("servers", sid, "Сервер")
    if not body.command.strip():
        raise HTTPException(400, "Пустая команда")
    return await manager.execute(s, body.command.strip())


@router.post("/servers/{sid}/action")
async def action(sid: str, body: ActionIn):
    s = await get_or_404("servers", sid, "Сервер")
    tpl = ACTIONS.get(body.action)
    if not tpl:
        raise HTTPException(400, "Неизвестное действие")
    if "{arg}" in tpl:
        if not body.arg:
            raise HTTPException(400, "Нужен параметр")
        tpl = tpl.replace("{arg}", body.arg.replace('"', "'"))
    r = await manager.execute(s, tpl, source=f"action:{body.action}")
    # reflect pause state on the bound match
    if r["ok"] and body.action in ("pause", "unpause", "restore"):
        st = "paused" if body.action in ("pause", "restore") else "live"
        await db.matches.update_one({"server_id": sid, "status": {"$in": ["live", "paused"]}}, {"$set": {"status": st}})
        m = await db.matches.find_one({"server_id": sid, "status": st}, {"_id": 0, "id": 1, "tournament_id": 1})
        if m:
            await hub.send({"type": "match", "match_id": m["id"], "tournament_id": m["tournament_id"]})
    if body.action in ("restart", "restore", "changelevel", "workshop_map"):
        cur = await db.matches.find_one({"server_id": sid}, {"_id": 0, "tournament_id": 1}, sort=[("updated_at", -1)])
        await audit(cur["tournament_id"] if cur else None, f"rcon.{body.action}", f"Сервер «{s['name']}»: {tpl}")
    return {"command": tpl, **r}


@router.get("/servers/{sid}/backups")
async def backups(sid: str):
    s = await get_or_404("servers", sid, "Сервер")
    r = await manager.execute(s, "mp_backup_restore_list_files", source="backups")
    if not r["ok"]:
        raise HTTPException(502, r["error"] or "сервер не отвечает")
    files = parse_backup_files(r["response"])
    return {"files": files, "raw": r["response"], "disabled": bool(r.get("warning")), "warning": r.get("warning")}


@router.post("/servers/{sid}/preset")
async def run_preset(sid: str, body: RunPresetIn):
    s = await get_or_404("servers", sid, "Сервер")
    p = await get_or_404("presets", body.preset_id, "Пресет")
    from routes_matches import render
    cmds = render(p["commands"], {"team1": body.team1, "team2": body.team2, "map": body.map, "match": "", "tournament": "", "bo": ""})
    results = []
    for c in cmds:
        r = await manager.execute(s, c, source=f"preset:{p['name']}")
        results.append({"command": c, **r})
        if not r["ok"]:
            break
    return {"ok": all(x["ok"] for x in results), "results": results}


@router.post("/servers/broadcast")
async def broadcast(body: BroadcastIn):
    cmd = body.command
    if body.action:
        tpl = ACTIONS.get(body.action)
        if not tpl:
            raise HTTPException(400, "Неизвестное действие")
        cmd = tpl.replace("{arg}", (body.arg or "").replace('"', "'"))
    if not cmd:
        raise HTTPException(400, "Пустая команда")
    servers = await db.servers.find({"id": {"$in": body.server_ids}}, {"_id": 0}).to_list(100)
    res = await asyncio.gather(*[manager.execute(s, cmd, source="broadcast") for s in servers])
    return {"command": cmd, "results": [{"server_id": s["id"], "name": s["name"], **r} for s, r in zip(servers, res)]}


@router.get("/servers/{sid}/log")
async def server_log(sid: str, limit: int = 200):
    rows = await db.rcon_log.find({"server_id": sid}, {"_id": 0}).sort("ts", -1).to_list(limit)
    return list(reversed(rows))


# ---------------- presets
@router.get("/presets")
async def list_presets():
    return await db.presets.find({}, {"_id": 0}).sort("created_at", 1).to_list(200)


@router.post("/presets")
async def create_preset(body: PresetIn):
    p = {"id": new_id(), **body.model_dump(), "builtin": False, "created_at": now_iso()}
    await db.presets.insert_one(dict(p))
    return p


@router.put("/presets/{pid}")
async def update_preset(pid: str, body: PresetIn):
    await get_or_404("presets", pid, "Пресет")
    await db.presets.update_one({"id": pid}, {"$set": body.model_dump()})
    return await get_or_404("presets", pid)


@router.delete("/presets/{pid}")
async def delete_preset(pid: str):
    await db.presets.delete_one({"id": pid})
    return {"ok": True}
