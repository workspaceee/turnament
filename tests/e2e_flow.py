"""End-to-end API flow: SE 4 teams BO3 -> veto -> launch (MatchZy, fake server) -> webhook -> confirm -> advance -> cascade."""
import os
import sys
import requests

BASE = os.environ.get("API", "http://localhost:8001/api")
S = requests.Session()


def call(method, path, **kw):
    r = S.request(method, BASE + path, timeout=20, **kw)
    if r.status_code >= 400:
        print("FAIL", method, path, r.status_code, r.text[:300])
        sys.exit(1)
    return r.json()


t = call("post", "/tournaments", json={"name": "E2E Flow Cup", "format": "single", "third_place": True})
tid = t["id"]
for n in ["Alpha", "Bravo", "Charlie", "Delta"]:
    call("post", f"/tournaments/{tid}/teams", json={"name": n, "tag": n[:3].upper(), "players": [{"nickname": n.lower() + "1", "steam_id": "76561198000000001", "role": "captain"}]})
call("post", f"/tournaments/{tid}/start", json={})
ms = call("get", f"/tournaments/{tid}/matches")
r1 = [m for m in ms if m["status"] == "ready"]
print("ready matches", [m["code"] for m in r1], "all", [(m["code"], m["status"], m["best_of"]) for m in ms])
m = r1[0]
mid = m["id"]
call("patch", f"/matches/{mid}", json={"best_of": 3})
v = call("post", f"/matches/{mid}/veto/start", json={"first": "slot0"})
guard = 0
while v["status"] == "veto" and guard < 20:
    guard += 1
    st = v["veto"]["state"]
    cur = next(x for x in st["steps"] if not x["done"])
    used = {x["map"] for x in st["steps"] if x["done"] and x["type"] != "side"}
    rem = [x for x in st["pool"] if x not in used]
    body = {"team": cur["team"]}
    if cur["type"] in ("ban", "pick"):
        body["map"] = rem[0]
    if cur["type"] == "side":
        body["side"] = "CT"
    v = call("post", f"/matches/{mid}/veto/action", json=body)
print("veto done:", [(x["map"], x["a_start"], x["picked_by"]) for x in v["maps"]], v["status"])
srv = [s for s in call("get", "/servers") if s.get("port") == 27015]
sid = srv[0]["id"] if srv else call("post", "/servers", json={"name": "Fake local", "host": "127.0.0.1", "port": 27015, "password": "testpass"})["id"]
L = call("post", f"/matches/{mid}/launch", json={"server_id": sid, "mode": "matchzy", "panel_url": "http://192.168.1.10:8001"})
print("launch ok", L["ok"], [x["command"][:60] for x in L["results"]])
key = call("get", f"/matches/{mid}")["webhook_key"]
cfg = call("get", f"/matchzy/config/{mid}?key={key}")
print("matchzy config keys", sorted(cfg.keys()))
maps = v["maps"]
call("post", f"/matchzy/events/{mid}?key={key}", json={"event": "map_result", "matchid": mid, "map_number": 0, "team1": {"score": 13}, "team2": {"score": 9}})
call("post", f"/matchzy/events/{mid}?key={key}", json={"event": "map_result", "matchid": mid, "map_number": 1, "team1": {"score": 16}, "team2": {"score": 14}})
call("post", f"/matchzy/events/{mid}?key={key}", json={"event": "series_end", "matchid": mid, "team1_series_score": 2, "team2_series_score": 0, "winner": {"team": "team1"}})
mm = call("get", f"/matches/{mid}")
print("after webhook status", mm["status"], "pending", bool(mm.get("pending_result")))
if os.environ.get("STOP"):
    print("STOP", tid, mid)
    sys.exit(0)
call("post", f"/matches/{mid}/confirm", json={})
ms = call("get", f"/tournaments/{tid}/matches")
for x in ms:
    print(" ", x["code"], x["status"], [(t or {}).get("name") for t in x["teams"]], (x.get("result") or {}).get("winner_slot"))
# second semi + final then cascade preview on first semi
other = [x for x in ms if x["status"] == "ready" and x["id"] != mid][0]
call("post", f"/matches/{other['id']}/result", json={"kind": "walkover", "winner_slot": 1})
ms = call("get", f"/tournaments/{tid}/matches")
fin = [x for x in ms if x["status"] == "ready"]
print("now ready:", [(x["code"], [(t or {}).get("name") for t in x["teams"]]) for x in fin])
for f in fin:
    call("post", f"/matches/{f['id']}/result", json={"kind": "walkover", "winner_slot": 0})
prev = call("post", f"/matches/{mid}/result", json={"maps": [{"score_a": 5, "score_b": 13}, {"score_a": 7, "score_b": 13}], "dry_run": True})
print("cascade preview:", {k: prev[k] for k in prev if k != "matches"} if isinstance(prev, dict) else prev)
call("post", f"/tournaments/{tid}/archive", json={})
call("delete", f"/tournaments/{tid}")
print("E2E OK")
