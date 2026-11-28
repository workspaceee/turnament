"""Async Source RCON client tuned for CS2 dedicated servers.

Protocol: https://developer.valvesoftware.com/wiki/Source_RCON_Protocol
Packet = int32 size | int32 id | int32 type | body\x00 | \x00   (little endian)
CS2 notes:
  * server must be started with `-usercon` or RCON connections are refused/ignored;
  * responses can be split into several packets -> we gather by request id until idle;
  * changelevel / restarts can drop the socket -> transparent reconnect with backoff;
  * wrong password quickly bans the IP (sv_rcon_maxfailures) -> we lock after auth failure.
"""
import asyncio
import itertools
import logging
import struct
import time
from typing import Optional

log = logging.getLogger("rcon")

SERVERDATA_AUTH = 3
SERVERDATA_AUTH_RESPONSE = 2
SERVERDATA_EXECCOMMAND = 2
SERVERDATA_RESPONSE_VALUE = 0


class RconError(Exception):
    pass


class RconAuthError(RconError):
    pass


class RconConnectError(RconError):
    pass


def encode_packet(req_id: int, ptype: int, body: str) -> bytes:
    payload = struct.pack("<ii", req_id, ptype) + body.encode("utf-8") + b"\x00\x00"
    return struct.pack("<i", len(payload)) + payload


async def read_packet(reader: asyncio.StreamReader, timeout: float):
    head = await asyncio.wait_for(reader.readexactly(4), timeout)
    (size,) = struct.unpack("<i", head)
    if size < 10 or size > 1024 * 1024:
        raise RconError(f"bad packet size {size}")
    data = await asyncio.wait_for(reader.readexactly(size), timeout)
    req_id, ptype = struct.unpack("<ii", data[:8])
    body = data[8:-2].decode("utf-8", errors="replace")
    return req_id, ptype, body


class RconConnection:
    """One persistent connection per game server. Commands are serialized by a lock."""

    def __init__(self, host: str, port: int, password: str, *, connect_timeout=4.0,
                 command_timeout=4.0, idle_gather=0.25):
        self.host, self.port, self.password = host, int(port), password
        self.connect_timeout = connect_timeout
        self.command_timeout = command_timeout
        self.idle_gather = idle_gather
        self._reader: Optional[asyncio.StreamReader] = None
        self._writer: Optional[asyncio.StreamWriter] = None
        self._lock = asyncio.Lock()
        self._ids = itertools.count(100)
        self.state = "offline"  # offline | connecting | online | auth_failed | error
        self.last_error: Optional[str] = None
        self.auth_failed = False
        self.fail_count = 0
        self.next_retry_at = 0.0
        self.last_ok_at: Optional[float] = None

    # ---------- connection ----------
    @property
    def connected(self) -> bool:
        return self._writer is not None and not self._writer.is_closing()

    async def _close(self):
        w = self._writer
        self._reader = self._writer = None
        if w:
            try:
                w.close()
                await asyncio.wait_for(w.wait_closed(), 1)
            except Exception:
                pass

    async def close(self):
        async with self._lock:
            await self._close()
            if not self.auth_failed:
                self.state = "offline"

    def reset_auth_lock(self, password: Optional[str] = None):
        if password is not None:
            self.password = password
        self.auth_failed = False
        self.fail_count = 0
        self.next_retry_at = 0.0
        self.state = "offline"
        self.last_error = None

    async def _connect(self):
        if self.auth_failed:
            raise RconAuthError("Неверный RCON-пароль. Повторы заблокированы, чтобы сервер не забанил IP. Исправьте пароль.")
        now = time.monotonic()
        if now < self.next_retry_at:
            raise RconConnectError(self.last_error or "ожидание переподключения")
        self.state = "connecting"
        try:
            self._reader, self._writer = await asyncio.wait_for(
                asyncio.open_connection(self.host, self.port), self.connect_timeout)
            auth_id = next(self._ids)
            self._writer.write(encode_packet(auth_id, SERVERDATA_AUTH, self.password))
            await self._writer.drain()
            deadline = time.monotonic() + self.connect_timeout
            while True:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise RconConnectError("нет ответа на авторизацию (сервер запущен с -usercon?)")
                rid, ptype, _ = await read_packet(self._reader, remaining)
                if ptype == SERVERDATA_AUTH_RESPONSE:
                    if rid == -1:
                        await self._close()
                        self.auth_failed = True
                        self.state = "auth_failed"
                        self.last_error = "Неверный RCON-пароль"
                        raise RconAuthError(self.last_error)
                    if rid == auth_id:
                        break
            self.state = "online"
            self.fail_count = 0
            self.last_error = None
            self.last_ok_at = time.time()
        except RconAuthError:
            raise
        except (OSError, asyncio.TimeoutError, asyncio.IncompleteReadError, RconError) as e:
            await self._close()
            self.fail_count += 1
            backoff = min(30.0, 1.0 * (2 ** (self.fail_count - 1)))
            self.next_retry_at = time.monotonic() + backoff
            self.state = "error"
            msg = str(e) or e.__class__.__name__
            if isinstance(e, asyncio.TimeoutError):
                msg = "таймаут подключения"
            elif isinstance(e, ConnectionRefusedError):
                msg = "соединение отклонено (порт закрыт или нет -usercon)"
            elif isinstance(e, asyncio.IncompleteReadError):
                msg = "сервер закрыл соединение (проверьте -usercon)"
            self.last_error = msg
            raise RconConnectError(msg)

    # ---------- commands ----------
    async def _exec_once(self, command: str) -> str:
        if not self.connected:
            await self._connect()
        req_id = next(self._ids)
        self._writer.write(encode_packet(req_id, SERVERDATA_EXECCOMMAND, command))
        await self._writer.drain()
        parts = []
        got_any = False
        deadline = time.monotonic() + self.command_timeout
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            wait = min(remaining, self.idle_gather) if got_any else remaining
            try:
                rid, ptype, body = await read_packet(self._reader, wait)
            except asyncio.TimeoutError:
                if got_any:
                    break  # idle after data -> response complete
                raise
            if rid != req_id:
                continue  # stale packet from an earlier request
            got_any = True
            parts.append(body)
        if not got_any:
            raise asyncio.TimeoutError()
        self.last_ok_at = time.time()
        return "".join(parts)

    async def execute(self, command: str, retry: bool = True) -> str:
        async with self._lock:
            try:
                return await self._exec_once(command)
            except RconAuthError:
                raise
            except (OSError, asyncio.IncompleteReadError, asyncio.TimeoutError, RconError) as e:
                await self._close()
                if not retry:
                    self.state = "error"
                    self.last_error = str(e) or "ошибка соединения"
                    raise RconConnectError(self.last_error)
                # single transparent reconnect (e.g. after changelevel dropped the socket)
                self.next_retry_at = 0.0
                try:
                    return await self._exec_once(command)
                except RconAuthError:
                    raise
                except (OSError, asyncio.IncompleteReadError, asyncio.TimeoutError, RconError) as e2:
                    await self._close()
                    self.state = "error"
                    self.last_error = str(e2) or "сервер не отвечает"
                    raise RconConnectError(self.last_error)


def parse_status(text: str) -> dict:
    """Best-effort parse of CS2 `status` output."""
    info = {"map": None, "players": 0, "bots": 0, "hostname": None, "max_players": None}
    for raw in text.splitlines():
        line = raw.strip()
        low = line.lower()
        if low.startswith("hostname") and ":" in line:
            info["hostname"] = line.split(":", 1)[1].strip()
        elif low.startswith("map") and ":" in line:
            info["map"] = line.split(":", 1)[1].strip().split()[0] if line.split(":", 1)[1].strip() else None
        elif low.startswith("players") and ":" in line:
            val = line.split(":", 1)[1]
            nums = [int(t) for t in val.replace("(", " ").replace(")", " ").replace(",", " ").split() if t.isdigit()]
            if "human" in val:
                # "players  : 3 humans, 2 bots (10 max)"
                if nums:
                    info["players"] = nums[0]
                if len(nums) > 1:
                    info["bots"] = nums[1]
                if len(nums) > 2:
                    info["max_players"] = nums[2]
            elif nums:
                info["players"] = nums[0]
        elif "spawngroup" in low and "[1:" in low and not info["map"]:
            # CS2: "loaded spawngroup(  1)  : SV:  [1: de_mirage | main lump | mapload]"
            try:
                info["map"] = line.split("[1:", 1)[1].split("|")[0].strip()
            except Exception:
                pass
    return info


import re as _re

_UNKNOWN_RE = _re.compile(r"Unknown command '([^']+)'", _re.I)
_WARNINGS = [
    ("round backup files are disabled", "Бэкапы раундов выключены на сервере: добавьте -allow_round_backup_files в параметры запуска"),
    ("can't use cheat command", "Команда требует sv_cheats 1"),
    ("is not a valid map", "Такой карты нет на сервере"),
    ("failed to load map", "Сервер не смог загрузить карту"),
    ("map load failed", "Сервер не смог загрузить карту"),
]


def analyze_response(resp: str):
    """Detect commands the server rejected even though RCON transport succeeded.
    Returns (error | None, warning | None)."""
    text = resp or ""
    unknown = _UNKNOWN_RE.findall(text)
    err = None
    if unknown:
        names = ", ".join(dict.fromkeys(unknown))
        err = f"Сервер не знает команду: {names}"
        if any(u.lower().startswith("matchzy") for u in unknown):
            err += " — плагин MatchZy не установлен"
        elif any(u.lower().startswith("css_") for u in unknown):
            err += " — CounterStrikeSharp не установлен"
    low = text.lower()
    warn = None
    for needle, msg in _WARNINGS:
        if needle in low:
            warn = msg
            break
    return err, warn


def parse_plugins(css_text: str, meta_text: str) -> dict:
    css = []
    for line in (css_text or "").splitlines():
        mm = _re.search(r'\[#\d+:(\w+)\]:\s*"([^"]+)"\s*\(([^)]*)\)', line)
        if mm:
            css.append({"name": mm.group(2), "version": mm.group(3), "state": mm.group(1).lower()})
    meta = []
    for line in (meta_text or "").splitlines():
        mm = _re.search(r"\[\d+\]\s*(.+?)\s*\(([^)]*)\)", line)
        if mm:
            meta.append({"name": mm.group(1).strip(), "version": mm.group(2)})
    return {"css": css, "meta": meta}


def parse_backup_files(text: str) -> list:
    files = []
    for tok in text.replace("\t", " ").split():
        t = tok.strip().strip(",")
        if t.endswith(".txt") and "backup" in t.lower():
            if t not in files:
                files.append(t)
    return files
