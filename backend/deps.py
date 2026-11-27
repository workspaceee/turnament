import asyncio
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Set

from cryptography.fernet import Fernet, InvalidToken
from dotenv import load_dotenv
from fastapi import HTTPException, WebSocket
from motor.motor_asyncio import AsyncIOMotorClient

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
log = logging.getLogger("cs2panel")


def _ensure_secret() -> bytes:
    key = os.environ.get("RCON_SECRET_KEY")
    if not key:
        key = Fernet.generate_key().decode()
        with open(ROOT_DIR / ".env", "a") as f:
            f.write(f'\nRCON_SECRET_KEY="{key}"\n')
        os.environ["RCON_SECRET_KEY"] = key
    return key.encode()


fernet = Fernet(_ensure_secret())


def enc(s: str) -> str:
    return fernet.encrypt((s or "").encode()).decode()


def dec(s: str) -> str:
    try:
        return fernet.decrypt((s or "").encode()).decode()
    except (InvalidToken, ValueError):
        return ""


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


def clean(doc: Any):
    if isinstance(doc, list):
        return [clean(d) for d in doc]
    if isinstance(doc, dict):
        return {k: clean(v) for k, v in doc.items() if k != "_id"}
    if isinstance(doc, datetime):
        return doc.isoformat()
    return doc


async def get_or_404(coll: str, _id: str, what: str = "Объект"):
    d = await db[coll].find_one({"id": _id}, {"_id": 0})
    if not d:
        raise HTTPException(404, f"{what} не найден")
    return d


class Hub:
    """WebSocket broadcast hub: every UI tab + OBS overlay receives change events."""

    def __init__(self):
        self.clients: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.clients.add(ws)

    def disconnect(self, ws: WebSocket):
        self.clients.discard(ws)

    async def send(self, msg: dict):
        data = json.dumps(msg, default=str)
        dead = []
        for ws in list(self.clients):
            try:
                await asyncio.wait_for(ws.send_text(data), 2)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


hub = Hub()


async def audit(tournament_id, action: str, summary: str, entity: str = None, snapshot=None, meta=None):
    doc = {"id": new_id(), "tournament_id": tournament_id, "ts": now_iso(), "action": action,
           "summary": summary, "entity": entity, "undoable": snapshot is not None, "undone": False,
           "meta": meta or {}}
    if snapshot is not None:
        doc["snapshot"] = snapshot
    await db.audit.insert_one(doc)
    await hub.send({"type": "audit", "tournament_id": tournament_id})
    return doc
