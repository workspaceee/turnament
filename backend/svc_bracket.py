"""Bracket service: every mutation = load -> snapshot -> mutate -> recompute -> save -> audit -> broadcast."""
import copy
from typing import Callable, Dict, List, Optional

from fastapi import HTTPException

from core import bracket as B
from deps import audit, db, hub, now_iso


def seeds_map(t: dict) -> Dict[int, str]:
    return {int(k): v for k, v in (t.get("seeds") or {}).items() if v}


async def load(tid: str):
    t = await db.tournaments.find_one({"id": tid}, {"_id": 0})
    if not t:
        raise HTTPException(404, "Турнир не найден")
    ms = await db.matches.find({"tournament_id": tid}, {"_id": 0}).sort("order", 1).to_list(500)
    return t, ms


async def team_names(tid: str) -> Dict[str, str]:
    teams = await db.teams.find({"tournament_id": tid}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
    return {x["id"]: x["name"] for x in teams}


async def save(t: dict, ms: List[dict], changed_codes: Optional[set] = None):
    for m in ms:
        if changed_codes is None or m["code"] in changed_codes:
            m["updated_at"] = now_iso()
            m["version"] = int(m.get("version", 0)) + 1
            await db.matches.replace_one({"id": m["id"]}, m, upsert=True)
    # tournament status & placements
    upd = {}
    if ms and t.get("status") in ("running", "finished"):
        done = B.is_complete(ms)
        upd["status"] = "finished" if done else "running"
        upd["placements"] = B.placements(ms, t["format"])
    upd["updated_at"] = now_iso()
    await db.tournaments.update_one({"id": t["id"]}, {"$set": upd})


def describe(report: dict, ms_before: List[dict], names: Dict[str, str]) -> dict:
    by = {m["code"]: m for m in ms_before}

    def row(code):
        m = by.get(code)
        if not m:
            return {"code": code}
        tn = [names.get(s["team_id"], "TBD") if s["team_id"] and s["team_id"] != B.DEAD else ("BYE" if s["team_id"] == B.DEAD else "TBD") for s in m["slots"]]
        return {"code": code, "id": m.get("id"), "label": m.get("label"), "teams": tn, "status": m["status"],
                "score": (m.get("result") or {}).get("series_score")}
    return {"invalidated": [row(c) for c in report["invalidated"]],
            "reset_active": [row(c) for c in report.get("reset_active", [])],
            "changed": report["changed"]}


async def mutate(tid: str, fn: Callable, action: str, summary: str, *, dry_run=False, strategy="reset", entity=None):
    """fn(t, ms) mutates in place (may mutate t['seeds']). strategy: reset | keep."""
    t, ms = await load(tid)
    snapshot = {"matches": copy.deepcopy(ms), "seeds": copy.deepcopy(t.get("seeds") or {})}
    work_t, work = copy.deepcopy(t), copy.deepcopy(ms)
    res = fn(work_t, work)
    preview = copy.deepcopy(work)
    report = B.recompute(preview, seeds_map(work_t), apply_invalidation=False)
    names = await team_names(tid)
    desc = describe(report, ms, names)
    if dry_run:
        return {"dry_run": True, **desc}
    if strategy == "keep" and report["invalidated"]:
        before_by = {m["code"]: m for m in ms}
        for m in work:
            if m["code"] in report["invalidated"]:
                for i, s in enumerate(m["slots"]):
                    s["team_id"] = before_by[m["code"]]["slots"][i]["team_id"]
                    s["locked"] = True
    final_report = B.recompute(work, seeds_map(work_t), apply_invalidation=True)
    if work_t.get("seeds") != t.get("seeds"):
        await db.tournaments.update_one({"id": tid}, {"$set": {"seeds": work_t["seeds"]}})
    await save(work_t, work)
    await audit(tid, action, summary, entity=entity, snapshot=snapshot,
                meta={"invalidated": final_report["invalidated"], "reset_active": final_report.get("reset_active", [])})
    await hub.send({"type": "bracket", "tournament_id": tid})
    return {"dry_run": False, **desc, "result": res}


async def undo_last(tid: str):
    last = await db.audit.find_one({"tournament_id": tid, "undoable": True, "undone": False}, {"_id": 0},
                                   sort=[("ts", -1)])
    if not last:
        raise HTTPException(400, "Нечего отменять")
    snap = last["snapshot"]
    t, _ = await load(tid)
    await db.matches.delete_many({"tournament_id": tid})
    if snap["matches"]:
        await db.matches.insert_many(copy.deepcopy(snap["matches"]))
    t["seeds"] = snap["seeds"]
    await db.tournaments.update_one({"id": tid}, {"$set": {"seeds": snap["seeds"]}})
    if not snap["matches"]:
        await db.tournaments.update_one({"id": tid}, {"$set": {"status": "draft", "placements": {}}})
    else:
        await save(t, snap["matches"], changed_codes=set())
    await db.audit.update_one({"id": last["id"]}, {"$set": {"undone": True}})
    await audit(tid, "undo", f"Отменено: {last['summary']}")
    await hub.send({"type": "bracket", "tournament_id": tid})
    return {"undone": last["summary"]}
