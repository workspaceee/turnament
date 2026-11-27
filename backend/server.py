import logging
import os

from fastapi import APIRouter, FastAPI, WebSocket, WebSocketDisconnect
from starlette.middleware.cors import CORSMiddleware
from pymongo import ASCENDING, DESCENDING, IndexModel

from deps import db, hub, client
import routes_tournaments
import routes_matches
import routes_servers
import routes_matchzy
import routes_diag
from svc_servers import manager

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

INDEXES = {
    "tournaments": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                    IndexModel([("created_at", DESCENDING)], name="created_desc")],
    "teams": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("tournament_id", ASCENDING), ("seed", ASCENDING)], name="tid_seed")],
    "matches": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                IndexModel([("tournament_id", ASCENDING), ("order", ASCENDING)], name="tid_order"),
                IndexModel([("server_id", ASCENDING), ("status", ASCENDING)], name="server_status")],
    "servers": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "presets": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "audit": [IndexModel([("tournament_id", ASCENDING), ("ts", DESCENDING)], name="tid_ts")],
    "rcon_log": [IndexModel([("server_id", ASCENDING), ("ts", DESCENDING)], name="sid_ts"),
                 IndexModel([("ok", ASCENDING), ("ts", DESCENDING)], name="ok_ts")],
    "webhook_log": [IndexModel([("ts", DESCENDING)], name="ts_desc")],
}


async def ensure_indexes():
    for coll, models in INDEXES.items():
        for mdl in models:
            try:
                await db[coll].create_indexes([mdl])
            except Exception as exc:
                logger.error("ensure_indexes(%s): %s", coll, exc)


app = FastAPI(title="CS2 Tournament Control")
api = APIRouter(prefix="/api")


@api.get("/")
async def root():
    return {"app": "CS2 Tournament Control", "ok": True}


@api.get("/health")
async def health():
    await db.command("ping")
    return {"ok": True, "ws_clients": len(hub.clients)}


@api.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await hub.connect(ws)
    try:
        await ws.send_json({"type": "hello", "runtime": manager.runtime})
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        hub.disconnect(ws)


for r in (routes_tournaments.router, routes_matches.router, routes_servers.router, routes_matchzy.router, routes_diag.router):
    api.include_router(r)
app.include_router(api)

# Windows/local bundle: when SERVE_FRONTEND_DIR points to a React build, FastAPI serves the UI itself
# (one process, one port). Not used in the preview environment.
_front = os.environ.get("SERVE_FRONTEND_DIR")
if _front and os.path.isdir(_front):
    from fastapi.responses import FileResponse
    from fastapi.staticfiles import StaticFiles

    app.mount("/static", StaticFiles(directory=os.path.join(_front, "static")), name="static")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str):
        if full_path.startswith("api/"):
            from fastapi import HTTPException
            raise HTTPException(404, "Not Found")
        f = os.path.normpath(os.path.join(_front, full_path))
        if full_path and f.startswith(os.path.normpath(_front)) and os.path.isfile(f):
            return FileResponse(f)
        return FileResponse(os.path.join(_front, "index.html"))

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    await ensure_indexes()
    await routes_servers.seed_presets()
    manager.start()


@app.on_event("shutdown")
async def shutdown():
    await manager.stop()
    client.close()
