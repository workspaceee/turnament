"""Deterministic playoff bracket engine.

Every match has two slots. A slot stores a *source* (where its team comes from):
  {"type": "seed", "seed": 3} | {"type": "winner", "match": code} | {"type": "loser", "match": code}
plus `team_id` (resolved) and `locked` (manual override wins over the source).
The whole bracket state is a pure function of: seeds + locked slots + recorded results.
`recompute()` re-derives everything, so manual edits can never leave the bracket inconsistent.
A recorded result remembers the team ids it was played between; if a recompute puts different
teams in that match, the result becomes *invalid* and is reported (cascade preview) or cleared.
"""
import math
import random
from typing import Dict, List, Optional

DEAD = "__dead__"  # slot that can never receive a team (bye)


def seed_order(size: int) -> List[int]:
    order = [1, 2]
    while len(order) < size:
        n = len(order) * 2 + 1
        nxt = []
        for s in order:
            nxt += [s, n - s]
        order = nxt
    return order


def _m(code, bracket, rnd, pos, best_of, order, slots, label=None):
    return {
        "code": code, "bracket": bracket, "round": rnd, "position": pos, "best_of": best_of,
        "order": order, "label": label,
        "slots": [{"source": s, "team_id": None, "locked": False} for s in slots],
        "status": "pending", "result": None, "winner_team_id": None, "loser_team_id": None,
        "maps": [], "is_reset": False,
    }


def round_best_of(rounds_cfg: Dict[str, int], key: str, default: int) -> int:
    return int(rounds_cfg.get(key, default)) if rounds_cfg else default


def generate(num_teams: int, fmt: str = "single", third_place: bool = False, gf_reset: bool = False,
             bo_cfg: Optional[Dict[str, int]] = None, default_bo: int = 1) -> List[dict]:
    """bo_cfg keys: 'U1','U2',.. (upper/single rounds), 'L1'.., 'GF', 'TP'."""
    if num_teams < 2:
        raise ValueError("нужно минимум 2 команды")
    if fmt == "double" and num_teams < 4:
        raise ValueError("для Double Elimination нужно минимум 4 команды")
    bo_cfg = bo_cfg or {}
    k = max(1, math.ceil(math.log2(num_teams)))
    size = 2 ** k
    order = 0
    matches: List[dict] = []
    seeds = seed_order(size)
    # upper / single elimination
    for r in range(1, k + 1):
        cnt = size // (2 ** r)
        for p in range(cnt):
            if r == 1:
                slots = [{"type": "seed", "seed": seeds[2 * p]}, {"type": "seed", "seed": seeds[2 * p + 1]}]
            else:
                slots = [{"type": "winner", "match": f"U{r-1}-{2*p+1}"}, {"type": "winner", "match": f"U{r-1}-{2*p+2}"}]
            label = None
            if fmt == "single":
                if r == k:
                    label = "Финал"
                elif r == k - 1:
                    label = "Полуфинал"
                elif r == k - 2:
                    label = "Четвертьфинал"
            else:
                if r == k:
                    label = "Финал верхней сетки"
                elif r == k - 1:
                    label = "Полуфинал верхней сетки"
            matches.append(_m(f"U{r}-{p+1}", "upper", r, p, round_best_of(bo_cfg, f"U{r}", default_bo), order, slots, label))
            order += 1
    if fmt == "single":
        if third_place and k >= 2:
            matches.append(_m("TP-1", "third", k, 0, round_best_of(bo_cfg, "TP", default_bo), order,
                              [{"type": "loser", "match": f"U{k-1}-1"}, {"type": "loser", "match": f"U{k-1}-2"}],
                              "Матч за 3-е место"))
            order += 1
        return _finalize(matches)
    # lower bracket: 2(k-1) rounds. Interleave generation order so sources exist before use.
    lb_rounds = 2 * (k - 1)
    lb_count = {}
    for lr in range(1, lb_rounds + 1):
        if lr == 1:
            cnt = size // 4
        elif lr % 2 == 0:
            j = lr // 2
            cnt = size // (2 ** (j + 1))
        else:
            j = (lr - 1) // 2
            cnt = size // (2 ** (j + 2))
        lb_count[lr] = cnt
        for p in range(cnt):
            if lr == 1:
                slots = [{"type": "loser", "match": f"U1-{2*p+1}"}, {"type": "loser", "match": f"U1-{2*p+2}"}]
            elif lr % 2 == 0:
                j = lr // 2
                ub_round = j + 1
                idx = (cnt - 1 - p) if j % 2 == 1 else p  # reverse on alternate rounds -> avoid rematches
                slots = [{"type": "winner", "match": f"L{lr-1}-{p+1}"}, {"type": "loser", "match": f"U{ub_round}-{idx+1}"}]
            else:
                slots = [{"type": "winner", "match": f"L{lr-1}-{2*p+1}"}, {"type": "winner", "match": f"L{lr-1}-{2*p+2}"}]
            label = "Финал нижней сетки" if lr == lb_rounds else None
            matches.append(_m(f"L{lr}-{p+1}", "lower", lr, p, round_best_of(bo_cfg, f"L{lr}", default_bo), 0, slots, label))
    gf = _m("GF-1", "grand", 1, 0, round_best_of(bo_cfg, "GF", default_bo), 0,
            [{"type": "winner", "match": f"U{k}-1"}, {"type": "winner", "match": f"L{lb_rounds}-1"}], "Гранд-финал")
    matches.append(gf)
    if gf_reset:
        r = _m("GF-2", "grand", 2, 0, round_best_of(bo_cfg, "GF", default_bo), 0,
               [{"type": "winner", "match": "GF-1"}, {"type": "loser", "match": "GF-1"}], "Гранд-финал (перезапуск)")
        r["is_reset"] = True
        matches.append(r)
    if third_place:
        # in double elimination 3rd place = loser of lower final; no extra match needed
        pass
    return _finalize(matches)


def _finalize(matches: List[dict]) -> List[dict]:
    """Topological order so that every source match precedes its consumer."""
    by = {m["code"]: m for m in matches}
    seen, out = set(), []

    def visit(m):
        if m["code"] in seen:
            return
        for s in m["slots"]:
            src = s["source"]
            if src and src["type"] in ("winner", "loser"):
                visit(by[src["match"]])
        seen.add(m["code"])
        out.append(m)

    # stable: upper first by round, then lower, then grand
    rank = {"upper": 0, "third": 1, "lower": 2, "grand": 3}
    for m in sorted(matches, key=lambda x: (x["round"] if x["bracket"] != "lower" else x["round"] / 2 + 0.75, rank[x["bracket"]], x["position"])):
        visit(m)
    for i, m in enumerate(out):
        m["order"] = i
    # wire forward links for UI
    for m in out:
        m["winner_to"], m["loser_to"] = None, None
    for m in out:
        for si, s in enumerate(m["slots"]):
            src = s["source"]
            if src and src["type"] == "winner":
                by[src["match"]]["winner_to"] = {"match": m["code"], "slot": si}
            elif src and src["type"] == "loser":
                by[src["match"]]["loser_to"] = {"match": m["code"], "slot": si}
    return out


# ----------------------------------------------------------------- recompute

ACTIVE_STATES = ("veto", "ready_to_launch", "live", "paused", "awaiting_confirmation")


def _resolve(src, seeds: Dict[int, str], by: Dict[str, dict]):
    if not src:
        return None
    t = src["type"]
    if t == "seed":
        return seeds.get(int(src["seed"])) or DEAD
    sm = by.get(src["match"])
    if sm is None:
        return DEAD
    if sm["status"] == "dead":
        return DEAD
    if t == "winner":
        return sm["winner_team_id"]
    if t == "loser":
        if sm["status"] == "bye":
            return DEAD
        if sm["winner_team_id"] and not sm["loser_team_id"]:
            return DEAD
        return sm["loser_team_id"]
    return None


def recompute(matches: List[dict], seeds: Dict[int, str], apply_invalidation: bool = True) -> dict:
    """Mutates matches in place. Returns report {changed: [codes], invalidated: [codes]}.
    If apply_invalidation is False, invalid results are reported but kept (dry run on a copy)."""
    by = {m["code"]: m for m in matches}
    changed, invalidated, reset_active = [], [], []
    for m in sorted(matches, key=lambda x: x["order"]):
        before = (tuple(s["team_id"] for s in m["slots"]), m["status"], m["winner_team_id"])
        for s in m["slots"]:
            if not s.get("locked"):
                s["team_id"] = _resolve(s["source"], seeds, by)
        a, b = m["slots"][0]["team_id"], m["slots"][1]["team_id"]
        res = m.get("result")
        # grand-final reset match is only played if lower-bracket team won GF-1
        if m.get("is_reset"):
            gf1 = by.get("GF-1")
            if gf1 and gf1["winner_team_id"] and gf1["winner_team_id"] == gf1["slots"][0]["team_id"]:
                a = b = DEAD
                for s in m["slots"]:
                    if not s.get("locked"):
                        s["team_id"] = DEAD
        if res:
            if set(res.get("team_ids", [])) != {a, b} or res.get("team_ids", [None, None])[0] not in (a, b):
                invalidated.append(m["code"])
                if apply_invalidation:
                    m["result"] = None
                    m["maps"] = [dict(mp, score_a=None, score_b=None, winner_slot=None, status="pending") for mp in m.get("maps", [])]
                    res = None
            elif res["team_ids"] != [a, b]:
                # same teams but swapped slots -> remap winner slot
                res["team_ids"] = [a, b]
        if a == DEAD and b == DEAD:
            m["status"], m["winner_team_id"], m["loser_team_id"] = "dead", None, None
        elif a == DEAD or b == DEAD:
            other_t = b if a == DEAD else a
            if other_t:
                m["status"], m["winner_team_id"], m["loser_team_id"] = "bye", other_t, None
            else:
                m["status"], m["winner_team_id"], m["loser_team_id"] = "pending", None, None
        elif a is None or b is None:
            m["status"], m["winner_team_id"], m["loser_team_id"] = "pending", None, None
        elif res:
            w = res["winner_team_id"]
            m["status"] = "finished"
            m["winner_team_id"] = w
            m["loser_team_id"] = b if w == a else a
        else:
            teams_changed = before[0] != (a, b)
            if m["status"] not in ACTIVE_STATES or teams_changed:
                if m["status"] in ACTIVE_STATES and teams_changed:
                    reset_active.append(m["code"])
                    if apply_invalidation:
                        m["veto"] = None
                        m["maps"] = []
                        m["pending_result"] = None
                        m["live"] = None
                m["status"] = "ready"
            m["winner_team_id"], m["loser_team_id"] = None, None
        after = (tuple(s["team_id"] for s in m["slots"]), m["status"], m["winner_team_id"])
        if before != after:
            changed.append(m["code"])
    return {"changed": changed, "invalidated": invalidated, "reset_active": reset_active}


def series_winner(best_of: int, maps: List[dict]) -> Optional[int]:
    wa = sum(1 for mp in maps if mp.get("winner_slot") == 0)
    wb = sum(1 for mp in maps if mp.get("winner_slot") == 1)
    need = best_of // 2 + 1
    if wa >= need and wa > wb:
        return 0
    if wb >= need and wb > wa:
        return 1
    return None


def make_result(m: dict, winner_slot: int, kind: str = "normal", score: Optional[List[int]] = None) -> dict:
    a, b = m["slots"][0]["team_id"], m["slots"][1]["team_id"]
    if not a or not b or DEAD in (a, b):
        raise ValueError("в матче должны быть обе команды")
    if winner_slot not in (0, 1):
        raise ValueError("winner_slot должен быть 0 или 1")
    if score is None:
        wa = sum(1 for mp in m.get("maps", []) if mp.get("winner_slot") == 0)
        wb = sum(1 for mp in m.get("maps", []) if mp.get("winner_slot") == 1)
        score = [wa, wb]
    return {"team_ids": [a, b], "winner_team_id": [a, b][winner_slot], "winner_slot": winner_slot,
            "type": kind, "series_score": score}


def placements(matches: List[dict], fmt: str) -> Dict[str, int]:
    by = {m["code"]: m for m in matches}
    out = {}
    if fmt == "single":
        finals = [m for m in matches if m["bracket"] == "upper"]
        last = max(finals, key=lambda x: x["round"])
        if last["winner_team_id"]:
            out[last["winner_team_id"]] = 1
            if last["loser_team_id"]:
                out[last["loser_team_id"]] = 2
        tp = by.get("TP-1")
        if tp and tp["winner_team_id"]:
            out[tp["winner_team_id"]] = 3
            if tp["loser_team_id"]:
                out[tp["loser_team_id"]] = 4
    else:
        gf = by.get("GF-2") if by.get("GF-2") and by["GF-2"]["status"] == "finished" else by.get("GF-1")
        if gf and gf["winner_team_id"]:
            out[gf["winner_team_id"]] = 1
            if gf["loser_team_id"]:
                out[gf["loser_team_id"]] = 2
        lbf = [m for m in matches if m["bracket"] == "lower"]
        if lbf:
            last = max(lbf, key=lambda x: x["round"])
            if last["loser_team_id"]:
                out[last["loser_team_id"]] = 3
    return out


def is_complete(matches: List[dict]) -> bool:
    return all(m["status"] in ("finished", "bye", "dead") for m in matches)


def random_seeds(team_ids: List[str]) -> Dict[int, str]:
    ids = list(team_ids)
    random.shuffle(ids)
    return {i + 1: t for i, t in enumerate(ids)}
