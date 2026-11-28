"""CS2 server manager: pool of persistent RCON connections + health poller."""
import asyncio
import time
from typing import Dict

from core.rcon import analyze_response, parse_plugins, RconAuthError, RconConnection, RconError, parse_status
from deps import db, dec, hub, log, new_id, now_iso

ACTIONS = {
    "kick_bots": "bot_kick; bot_quota 0",
    "restart": "mp_restartgame 1",
    "pause": "mp_pause_match",
    "unpause": "mp_unpause_match",
    "warmup_start": "mp_warmup_start; mp_warmup_pausetimer 1",
    "warmup_end": "mp_warmup_pausetimer 0; mp_warmup_end",
    "timeout_ct": "timeout_ct_start",
    "timeout_t": "timeout_terrorist_start",
    "record_start": "tv_record \"{arg}\"",
    "record_stop": "tv_stoprecord",
    "changelevel": "changelevel {arg}",
    "workshop_map": "host_workshop_map {arg}",
    "say": "say {arg}",
    "password": "sv_password \"{arg}\"",
    "status": "status",
    "backups_enable": "mp_backup_round_auto 1",
    "backups_list": "mp_backup_restore_list_files",
    "restore": "mp_pause_match; mp_backup_restore_load_file \"{arg}\"",
    "swap_teams": "mp_swapteams",
    "scramble": "mp_scrambleteams",
}


class ServerManager:
    def __init__(self):
        self.conns: Dict[str, RconConnection] = {}
        self.runtime: Dict[str, dict] = {}
        self._task = None

    def _rt(self, sid):
        return self.runtime.setdefault(sid, {"state": "offline", "map": None, "players": 0, "bots": 0,
                                             "hostname": None, "max_players": None, "last_error": None,
                                             "last_seen": None, "latency_ms": None})

    def get_conn(self, srv: dict) -> RconConnection:
        c = self.conns.get(srv["id"])
        pw = dec(srv.get("password_enc", ""))
        if c is None or c.host != srv["host"] or c.port != int(srv["port"]):
            c = RconConnection(srv["host"], int(srv["port"]), pw)
            self.conns[srv["id"]] = c
        elif c.password != pw:
            c.reset_auth_lock(pw)
        return c

    async def drop(self, sid: str):
        c = self.conns.pop(sid, None)
        self.runtime.pop(sid, None)
        if c:
            await c.close()

    async def execute(self, srv: dict, command: str, source: str = "console") -> dict:
        c = self.get_conn(srv)
        t0 = time.monotonic()
        ok, resp, err = True, "", None
        try:
            resp = await c.execute(command)
        except RconAuthError as e:
            ok, err = False, str(e)
        except (RconError, OSError, asyncio.TimeoutError) as e:
            ok, err = False, str(e) or "сервер не отвечает"
        ms = int((time.monotonic() - t0) * 1000)
        warning = None
        if ok:
            # transport worked — but the game server itself may have rejected the command
            rej, warning = analyze_response(resp)
            if rej:
                ok, err = False, rej
        rt = self._rt(srv["id"])
        transport_ok = ok or (err is not None and c.connected)
        if transport_ok:
            rt["state"] = "online"
            rt["last_seen"] = now_iso()
            rt["last_error"] = None
        else:
            rt["state"] = c.state
            rt["last_error"] = err
        await db.rcon_log.insert_one({"id": new_id(), "server_id": srv["id"], "ts": now_iso(), "command": command,
                                      "response": (resp or "")[:20000], "ok": ok, "error": err, "warning": warning,
                                      "source": source, "ms": ms})
        await hub.send({"type": "server", "server_id": srv["id"], "runtime": rt})
        return {"ok": ok, "response": resp, "error": err, "warning": warning, "ms": ms, "state": rt["state"]}

    async def probe(self, srv: dict) -> dict:
        """Detect what the game server supports (plugins, MatchZy, GOTV, round backups)."""
        async def run(cmd):
            r = await self.execute(srv, cmd, source="probe")
            return r
        st = await run("status")
        if not st["ok"] and st["state"] != "online":
            # keep the last known capabilities (plugins don't disappear when the server is off)
            prev = (await db.servers.find_one({"id": srv["id"]}, {"_id": 0, "capabilities": 1}) or {}).get("capabilities") or {}
            caps = {**prev, "reachable": False, "error": st["error"], "checked_at": now_iso()}
            await db.servers.update_one({"id": srv["id"]}, {"$set": {"capabilities": caps}})
            return caps
        info = parse_status(st["response"])
        version = None
        for line in (st["response"] or "").splitlines():
            if line.strip().lower().startswith("version") and ":" in line:
                version = line.split(":", 1)[1].strip()
                break
        meta = await run("meta list")
        css = await run("css_plugins list")
        mz = await run("matchzy_loadmatch_url")
        tv = await run("tv_enable")
        bk = await run("mp_backup_restore_list_files")
        plugins = parse_plugins(css["response"] if css["ok"] else "", meta["response"] if meta["ok"] else "")
        names = [p["name"].lower() for p in plugins["css"]] + [p["name"].lower() for p in plugins["meta"]]
        has_mz = mz["ok"] or any("matchzy" in n for n in names)
        caps = {
            "reachable": True,
            "error": None,
            "checked_at": now_iso(),
            "ok_at": now_iso(),
            "hostname": info.get("hostname"),
            "map": info.get("map"),
            "version": version,
            "metamod": meta["ok"],
            "css": css["ok"] or any("counterstrikesharp" in n for n in names),
            "matchzy": has_mz,
            "gotv": "true" in (tv["response"] or "").lower() or " = 1" in (tv["response"] or ""),
            "round_backups": bk["ok"] and not bk.get("warning"),
            "workshop_blocked": any("workshopmapblocker" in n.replace(" ", "") for n in names),
            "plugins": plugins,
        }
        await db.servers.update_one({"id": srv["id"]}, {"$set": {"capabilities": caps}})
        return caps

    async def poll_one(self, srv: dict):
        c = self.get_conn(srv)
        rt = self._rt(srv["id"])
        if c.auth_failed:
            rt.update({"state": "auth_failed", "last_error": c.last_error})
            return
        t0 = time.monotonic()
        try:
            text = await c.execute("status", retry=False)
            info = parse_status(text)
            rt.update(info)
            rt.update({"state": "online", "last_error": None, "last_seen": now_iso(),
                       "latency_ms": int((time.monotonic() - t0) * 1000)})
        except Exception as e:  # noqa
            rt.update({"state": c.state if c.state in ("auth_failed", "error") else "offline",
                       "last_error": str(e) or c.last_error, "latency_ms": None})

    async def poll_all(self):
        servers = await db.servers.find({}, {"_id": 0}).to_list(100)
        before = {k: dict(v) for k, v in self.runtime.items()}
        await asyncio.gather(*[self.poll_one(s) for s in servers], return_exceptions=True)
        changed = {k: v for k, v in self.runtime.items() if before.get(k) != v}
        if changed:
            await hub.send({"type": "servers", "runtime": self.runtime})

    async def loop(self):
        while True:
            try:
                await self.poll_all()
            except Exception as e:  # noqa
                log.warning("poll error: %s", e)
            await asyncio.sleep(8)

    def start(self):
        if not self._task:
            self._task = asyncio.create_task(self.loop())

    async def stop(self):
        if self._task:
            self._task.cancel()
        for c in self.conns.values():
            await c.close()


manager = ServerManager()
