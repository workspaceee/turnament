"""Dev/test helper: fake CS2 Source RCON server on 127.0.0.1:27015 (password: testpass).
Used to exercise the RCON panel without a real game server. Run: python /app/tests/fake_cs2_server.py"""
import asyncio
import struct
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 27015
PASSWORD = sys.argv[2] if len(sys.argv) > 2 else "testpass"
MODE = sys.argv[3] if len(sys.argv) > 3 else "lan"  # "fshost" = replica of a real hosted server (no MatchZy, no backups)
state = {"map": "de_mirage", "paused": False, "bots": 4, "teams": ["CT", "TERRORIST"]}

FSHOST_META = "Listing 3 plugins:\n  [01] ServerListPlayersFix (2.2) by Poggu\n  [02] CounterStrikeSharp (v1.0.413 @ f8e2464) by Miksen\n  [03] Fake RCON (1.3.6) by Kriax\n"
FSHOST_CSS = ('  List of all plugins currently loaded by CounterStrikeSharp: 2 plugins loaded.\n'
              '  [#1:LOADED]: "CS2 Map Change" (1.0.0) by Miksen\n  [#2:LOADED]: "HostWorkShopMapBlocker" (1.1.0) by FSHOST.me\n')


def run_fshost(name, arg):
    if name == "status":
        return ("hostname : game1 - free @ fshost.me\nversion  : 1.42.0.1/14201 10955 secure  public\n"
                f"players  : 0 humans, 0 bots (0 max) (not hibernating)\nloaded spawngroup(  1)  : SV:  [1: {state['map']} | main lump | mapload]\n")
    if name.startswith("matchzy_") or name.startswith("get5_"):
        return f"Unknown command '{name}'!"
    if name == "meta" and arg == "list":
        return FSHOST_META
    if name == "css_plugins":
        return FSHOST_CSS
    if name == "tv_enable" and not arg:
        return "tv_enable = false"
    if name == "mp_backup_restore_list_files":
        return "Round backup files are disabled, launch with -allow_round_backup_files to enable.\nNo matching backup files found."
    return None


def pkt(rid, t, body):
    p = struct.pack("<ii", rid, t) + body.encode() + b"\x00\x00"
    return struct.pack("<i", len(p)) + p


def run(cmd):
    out = []
    for c in [x.strip() for x in cmd.split(";") if x.strip()]:
        parts = c.split(None, 1)
        name, arg = parts[0], (parts[1] if len(parts) > 1 else "").strip('"')
        if MODE == "fshost":
            r = run_fshost(name, arg)
            if r is not None:
                out.append(r)
                continue
        if name == "status":
            out.append(f"hostname: Fake CS2 Server\nversion  : 1.40.0.0\nmap     : {state['map']}\n"
                       f"players  : 10 humans, {state['bots']} bots (24 max)\n")
        elif name == "bot_kick":
            state["bots"] = 0
        elif name == "changelevel":
            state["map"] = arg
            out.append(f"Changelevel to {arg}")
        elif name == "mp_pause_match":
            state["paused"] = True
            out.append("Match will pause during next freezetime")
        elif name == "mp_unpause_match":
            state["paused"] = False
        elif name == "mp_backup_restore_list_files":
            out.append("  backup_round00.txt\n  backup_round01.txt\n  backup_round02.txt\n  backup_round03.txt\n4 matching files")
        elif name == "mp_backup_restore_load_file":
            out.append(f"Restoring from {arg}")
        elif name.startswith("mp_teamname"):
            out.append(f'{name} = "{arg}"')
        else:
            out.append(f"[{name}] {arg}".strip())
    return "\n".join(out)


async def handle(r, w):
    authed = False
    try:
        while True:
            (size,) = struct.unpack("<i", await r.readexactly(4))
            data = await r.readexactly(size)
            rid, t = struct.unpack("<ii", data[:8])
            body = data[8:-2].decode()
            if t == 3:
                w.write(pkt(rid, 0, ""))
                authed = body == PASSWORD
                w.write(pkt(rid if authed else -1, 2, ""))
            elif authed:
                w.write(pkt(rid, 0, run(body)))
            await w.drain()
    except Exception:
        pass
    finally:
        w.close()


async def main():
    s = await asyncio.start_server(handle, "127.0.0.1", PORT)
    print(f"fake CS2 RCON on {PORT}")
    async with s:
        await s.serve_forever()

asyncio.run(main())
