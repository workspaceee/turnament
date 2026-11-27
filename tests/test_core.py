"""POC tests: RCON client vs fake Source RCON server, bracket engine, veto engine."""
import asyncio
import copy
import struct
import sys

sys.path.insert(0, "/app/backend")
from core import rcon as R  # noqa
from core import bracket as B  # noqa
from core import veto as V  # noqa

PASS = []


def ok(name):
    PASS.append(name)
    print("PASS", name)


# ------------------------------------------------------------------ fake RCON server
class FakeServer:
    def __init__(self, password="secret"):
        self.password = password
        self.drop_next = False
        self.server = None
        self.port = None
        self.conns = 0

    async def handle(self, reader, writer):
        self.conns += 1
        authed = False
        try:
            while True:
                head = await reader.readexactly(4)
                (size,) = struct.unpack("<i", head)
                data = await reader.readexactly(size)
                rid, ptype = struct.unpack("<ii", data[:8])
                body = data[8:-2].decode()
                if ptype == R.SERVERDATA_AUTH:
                    writer.write(R.encode_packet(rid, R.SERVERDATA_RESPONSE_VALUE, ""))
                    if body == self.password:
                        authed = True
                        writer.write(R.encode_packet(rid, R.SERVERDATA_AUTH_RESPONSE, ""))
                    else:
                        writer.write(R.encode_packet(-1, R.SERVERDATA_AUTH_RESPONSE, ""))
                    await writer.drain()
                    continue
                if not authed:
                    break
                if self.drop_next:
                    self.drop_next = False
                    writer.close()
                    return
                if body == "big":
                    text = "".join(f"line {i:05d}\n" for i in range(1500))  # ~16KB -> 4 packets
                    for i in range(0, len(text), 4096):
                        writer.write(R.encode_packet(rid, 0, text[i:i + 4096]))
                        await writer.drain()
                        await asyncio.sleep(0.02)
                elif body == "status":
                    writer.write(R.encode_packet(rid, 0, "hostname: Test CS2\nmap     : de_mirage\nplayers  : 3 humans, 2 bots (10 max)\n"))
                elif body == "mp_backup_restore_list_files":
                    writer.write(R.encode_packet(rid, 0, "Note: backup_round01.txt\nbackup_round02.txt\nbackup_round03.txt\n"))
                else:
                    writer.write(R.encode_packet(rid, 0, f"echo:{body}"))
                await writer.drain()
        except (asyncio.IncompleteReadError, ConnectionResetError):
            pass
        finally:
            try:
                writer.close()
            except Exception:
                pass

    async def start(self):
        self.server = await asyncio.start_server(self.handle, "127.0.0.1", 0)
        self.port = self.server.sockets[0].getsockname()[1]


async def rcon_tests():
    fs = FakeServer()
    await fs.start()
    c = R.RconConnection("127.0.0.1", fs.port, "secret")
    assert await c.execute("bot_kick") == "echo:bot_kick"
    assert c.state == "online"
    ok("rcon auth + simple command")

    big = await c.execute("big")
    assert big.count("\n") == 1500 and big.startswith("line 00000") and big.endswith("line 01499\n"), len(big)
    ok("rcon multi-packet gather (16KB)")

    st = R.parse_status(await c.execute("status"))
    assert st["map"] == "de_mirage" and st["players"] == 3 and st["bots"] == 2 and st["max_players"] == 10, st
    ok("status parse")

    files = R.parse_backup_files(await c.execute("mp_backup_restore_list_files"))
    assert files == ["backup_round01.txt", "backup_round02.txt", "backup_round03.txt"], files
    ok("backup list parse")

    # concurrent commands serialized correctly
    res = await asyncio.gather(*[c.execute(f"say {i}") for i in range(20)])
    assert res == [f"echo:say {i}" for i in range(20)]
    ok("concurrent commands serialized")

    # server drops connection (changelevel) -> transparent reconnect
    fs.drop_next = True
    before = fs.conns
    assert await c.execute("changelevel de_nuke") == "echo:changelevel de_nuke"
    assert fs.conns == before + 1
    ok("transparent reconnect after drop")

    # wrong password -> locked, no hammering
    bad = R.RconConnection("127.0.0.1", fs.port, "wrong")
    try:
        await bad.execute("status")
        raise AssertionError("should fail")
    except R.RconAuthError:
        pass
    n = fs.conns
    try:
        await bad.execute("status")
    except R.RconAuthError:
        pass
    assert fs.conns == n and bad.state == "auth_failed"
    bad.reset_auth_lock("secret")
    assert await bad.execute("x") == "echo:x"
    ok("auth failure lock + reset")

    # offline server -> error with backoff
    off = R.RconConnection("127.0.0.1", 1, "x", connect_timeout=1)
    try:
        await off.execute("status")
        raise AssertionError("should fail")
    except R.RconConnectError as e:
        assert off.state == "error"
    ok("offline server error state")

    await c.close()
    fs.server.close()


# ------------------------------------------------------------------ bracket
def teams(n):
    return {i + 1: f"t{i+1}" for i in range(n)}


def by(ms):
    return {m["code"]: m for m in ms}


def win(ms, seeds, code, slot):
    m = by(ms)[code]
    m["result"] = B.make_result(m, slot, score=[1, 0] if slot == 0 else [0, 1])
    return B.recompute(ms, seeds)


def bracket_tests():
    # single elim 6 teams -> 8 bracket, 2 byes for seeds 1 & 2
    s = teams(6)
    ms = B.generate(6, "single", third_place=True, default_bo=1)
    B.recompute(ms, s)
    d = by(ms)
    assert d["U1-1"]["status"] == "bye" and d["U1-1"]["winner_team_id"] == "t1"
    assert d["U2-1"]["slots"][0]["team_id"] == "t1"
    assert d["U1-2"]["status"] == "ready"  # 4 vs 5
    ok("single elim byes")
    # play out
    for code in ["U1-2", "U1-3", "U1-4"]:
        if d[code]["status"] == "ready":
            win(ms, s, code, 0)
    assert d["U2-1"]["status"] == "ready" and d["U2-2"]["status"] == "ready"
    win(ms, s, "U2-1", 0)
    win(ms, s, "U2-2", 1)
    assert d["U3-1"]["status"] == "ready" and d["TP-1"]["status"] == "ready"
    final_a = d["U3-1"]["slots"][0]["team_id"]
    win(ms, s, "U3-1", 0)
    win(ms, s, "TP-1", 0)
    assert B.is_complete(ms)
    pl = B.placements(ms, "single")
    assert pl[final_a] == 1 and len(pl) == 4
    ok("single elim full play + 3rd place + placements")

    # cascade: change U2-1 result after final played -> final + 3rd place invalidated
    preview = copy.deepcopy(ms)
    pm = by(preview)["U2-1"]
    pm["result"] = B.make_result(pm, 1)
    rep = B.recompute(preview, s, apply_invalidation=False)
    assert set(rep["invalidated"]) == {"U3-1", "TP-1"}, rep
    assert d["U3-1"]["status"] == "finished"  # original untouched
    win(ms, s, "U2-1", 1)
    assert d["U3-1"]["status"] == "ready" and d["U3-1"]["result"] is None
    ok("cascade preview (dry-run) + reset")

    # seed swap before play
    ms2 = B.generate(4, "single")
    s2 = teams(4)
    B.recompute(ms2, s2)
    s2[1], s2[4] = s2[4], s2[1]
    B.recompute(ms2, s2)
    assert by(ms2)["U1-1"]["slots"][0]["team_id"] == "t4"
    # manual lock beats source
    m = by(ms2)["U1-1"]
    m["slots"][1]["team_id"], m["slots"][1]["locked"] = "t3", True
    B.recompute(ms2, s2)
    assert m["slots"][1]["team_id"] == "t3"
    ok("seed swap + manual slot lock")

    # double elim 8 teams
    s3 = teams(8)
    ms3 = B.generate(8, "double", gf_reset=True)
    B.recompute(ms3, s3)
    d3 = by(ms3)
    assert len([m for m in ms3 if m["bracket"] == "upper"]) == 7
    assert len([m for m in ms3 if m["bracket"] == "lower"]) == 6
    guard = 0
    while not B.is_complete(ms3) and guard < 50:
        guard += 1
        ready = [m for m in sorted(ms3, key=lambda x: x["order"]) if m["status"] == "ready"]
        if not ready:
            break
        m = ready[0]
        # lower-bracket team wins GF-1 to force reset
        slot = 1 if m["code"] == "GF-1" else 0
        win(ms3, s3, m["code"], slot)
    assert B.is_complete(ms3), [(m["code"], m["status"]) for m in ms3]
    assert d3["GF-2"]["status"] == "finished"
    pl3 = B.placements(ms3, "double")
    assert sorted(pl3.values()) == [1, 2, 3]
    # every team except champion lost exactly twice? (champion lost GF-1 once)
    losses = {}
    for m in ms3:
        if m["loser_team_id"]:
            losses[m["loser_team_id"]] = losses.get(m["loser_team_id"], 0) + 1
    champ = [t for t, p in pl3.items() if p == 1][0]
    assert all(v == 2 for t, v in losses.items() if t != champ), losses
    assert losses.get(champ) == 1
    ok("double elim 8 teams + GF reset, every eliminated team lost exactly twice")

    # double elim 6 teams (byes cascade into lower bracket)
    s4 = teams(6)
    ms4 = B.generate(6, "double")
    B.recompute(ms4, s4)
    guard = 0
    while not B.is_complete(ms4) and guard < 50:
        guard += 1
        ready = [m for m in sorted(ms4, key=lambda x: x["order"]) if m["status"] == "ready"]
        if not ready:
            break
        win(ms4, s4, ready[0]["code"], 0)
    assert B.is_complete(ms4), [(m["code"], m["status"], [x["team_id"] for x in m["slots"]]) for m in ms4]
    ok("double elim 6 teams with byes completes")

    # 5 teams single, 3 byes; 2 teams final only
    ms5 = B.generate(2, "single")
    B.recompute(ms5, teams(2))
    assert ms5[0]["status"] == "ready"
    ok("2-team single")

    # series winner bo3
    assert B.series_winner(3, [{"winner_slot": 0}, {"winner_slot": 1}, {"winner_slot": 0}]) == 0
    assert B.series_winner(3, [{"winner_slot": 0}]) is None
    ok("series winner bo3")


# ------------------------------------------------------------------ veto
def veto_tests():
    pool = V.DEFAULT_POOL
    st = V.new_state(3, pool)
    types = [(s["type"], s["team"]) for s in st["steps"]]
    assert types == [("ban", "A"), ("ban", "B"), ("pick", "A"), ("side", "B"), ("pick", "B"), ("side", "A"),
                     ("ban", "A"), ("ban", "B"), ("decider", None)], types
    seq = [("A", "de_ancient", None), ("B", "de_anubis", None), ("A", "de_mirage", None), ("B", None, "CT"),
           ("B", "de_inferno", None), ("A", None, "T"), ("A", "de_nuke", None), ("B", "de_train", None)]
    for t, m, sd in seq:
        V.apply_action(st, t, m, sd)
    assert st["status"] == "completed"
    fm = V.final_maps(st)
    assert [x["map"] for x in fm] == ["de_mirage", "de_inferno", "de_dust2"]
    assert fm[0]["a_start"] == "T"  # B chose CT on A's pick -> A starts T
    assert fm[1]["a_start"] == "T"  # A chose T
    assert fm[2]["a_start"] == "knife"
    ok("veto BO3 full flow + sides")

    st1 = V.new_state(1, pool)
    bans = [s for s in st1["steps"] if s["type"] == "ban"]
    assert len(bans) == 6 and sum(1 for s in bans if s["team"] == "A") == 3
    try:
        V.apply_action(st1, "B", "de_nuke")
        raise AssertionError
    except ValueError:
        pass
    V.apply_action(st1, "A", "de_nuke")
    try:
        V.apply_action(st1, "B", "de_nuke")
        raise AssertionError
    except ValueError:
        pass
    V.undo_last(st1)
    assert V.current_step(st1)["index"] == 0
    ok("veto BO1 balance + invalid move + undo")

    st5 = V.new_state(5, pool)
    picks = [s for s in st5["steps"] if s["type"] == "pick"]
    assert len(picks) == 4 and [p["team"] for p in picks] == ["A", "B", "A", "B"]
    ok("veto BO5 sequence")


async def main():
    await rcon_tests()
    bracket_tests()
    veto_tests()
    print(f"\nALL {len(PASS)} TESTS PASSED")


asyncio.run(main())
