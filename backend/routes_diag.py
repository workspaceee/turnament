"""Diagnostics: DB/app health, server RCON states with hints, recent RCON errors and MatchZy webhook calls."""
import os
import socket

from fastapi import APIRouter

from deps import db, hub, new_id, now_iso
from svc_servers import manager

router = APIRouter()


async def log_webhook(match_id: str, event: str, ok: bool, status: int, detail: str = "", remote: str = ""):
    try:
        await db.webhook_log.insert_one({"id": new_id(), "ts": now_iso(), "match_id": match_id, "event": event,
                                         "ok": ok, "status": status, "detail": detail[:300], "remote": remote})
    except Exception:  # diagnostics must never break the webhook itself
        pass


def _hint(state: str, err: str) -> str:
    e = (err or "").lower()
    if state == "auth_failed" or "парол" in e or "auth" in e:
        return "Неверный RCON-пароль. Проверьте +rcon_password на сервере и пароль в карточке сервера, затем «Переподключить»."
    if "usercon" in e or "отклонено" in e or "refused" in e:
        return "Сервер не принимает RCON: запустите CS2 с параметром -usercon и проверьте, что TCP-порт открыт в брандмауэре."
    if "не отвечает" in e or "timeout" in e or "timed out" in e:
        return "Нет ответа: проверьте IP/порт, что сервер запущен и порт доступен с этого ПК."
    if state in ("offline", "error") and e:
        return "Проверьте адрес и доступность сервера по сети."
    return ""


def _local_ips():
    ips = set()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    return sorted(ip for ip in ips if not ip.startswith("127."))


@router.get("/diagnostics")
async def diagnostics():
    db_ok, db_err = True, None
    try:
        await db.command("ping")
    except Exception as e:  # noqa: BLE001
        db_ok, db_err = False, str(e)
    servers = []
    for s in await db.servers.find({}, {"_id": 0, "password_enc": 0}).sort("created_at", 1).to_list(100):
        rt = manager.runtime.get(s["id"]) or {"state": "offline"}
        servers.append({"id": s["id"], "name": s["name"], "host": s["host"], "port": s["port"],
                        "state": rt.get("state"), "last_error": rt.get("last_error"), "last_seen": rt.get("last_seen"),
                        "ping_ms": rt.get("ping_ms"), "hint": _hint(rt.get("state"), rt.get("last_error"))})
    names = {s["id"]: s["name"] for s in servers}
    rcon_errors = await db.rcon_log.find({"ok": False}, {"_id": 0, "response": 0}).sort("ts", -1).to_list(30)
    for r in rcon_errors:
        r["server_name"] = names.get(r["server_id"], "удалённый сервер")
    hooks = await db.webhook_log.find({}, {"_id": 0}).sort("ts", -1).to_list(40)
    codes = {}
    ids = list({h["match_id"] for h in hooks})
    for m in await db.matches.find({"id": {"$in": ids}}, {"_id": 0, "id": 1, "code": 1}).to_list(100):
        codes[m["id"]] = m["code"]
    for h in hooks:
        h["match_code"] = codes.get(h["match_id"])
    port = os.environ.get("PORT")
    return {
        "ts": now_iso(),
        "db": {"ok": db_ok, "error": db_err, "name": os.environ.get("DB_NAME")},
        "app": {"ws_clients": len(hub.clients), "bundled_ui": bool(os.environ.get("SERVE_FRONTEND_DIR")),
                "local_ips": _local_ips(), "port": port},
        "servers": servers,
        "rcon_errors": rcon_errors,
        "webhooks": hooks,
    }
