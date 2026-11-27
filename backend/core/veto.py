"""Map veto engine (Premier-style, mathematically balanced for both teams).

Teams are referred to as 'A' (moves first) and 'B'.
After every PICK the opposite team chooses its starting side on that map.
Decider side is decided by knife round (default) or a side choice.
"""
from typing import List, Optional

DEFAULT_POOL = ["de_ancient", "de_anubis", "de_dust2", "de_inferno", "de_mirage", "de_nuke", "de_train"]


def other(team: str) -> str:
    return "B" if team == "A" else "A"


def build_sequence(best_of: int, pool_size: int, decider_side: str = "knife") -> List[dict]:
    """Returns list of steps: {type: ban|pick|side|decider, team: A|B|None, map_ref?}"""
    if best_of not in (1, 3, 5):
        raise ValueError("best_of must be 1, 3 or 5")
    picks = best_of - 1
    bans = pool_size - 1 - picks
    if bans < 0 or pool_size < best_of:
        raise ValueError(f"в пуле должно быть минимум {best_of + (2 if best_of == 3 else 0)} карт")
    if best_of == 3 and bans < 2:
        raise ValueError("для BO3 нужно минимум 5 карт в пуле")
    order: List[str] = []
    if best_of == 1:
        order = ["ban"] * bans
    elif best_of == 3:
        # ban A, ban B, pick A, pick B, then remaining bans alternate
        order = ["ban", "ban", "pick", "pick"] + ["ban"] * (bans - 2)
    else:
        order = ["ban"] * bans + ["pick"] * picks
    steps = []
    turn = "A"
    for kind in order:
        steps.append({"type": kind, "team": turn})
        if kind == "pick":
            steps.append({"type": "side", "team": other(turn)})
        turn = other(turn)
    steps.append({"type": "decider", "team": None})
    if decider_side == "team_b_side":
        steps.append({"type": "side", "team": "B"})
    elif decider_side == "team_a_side":
        steps.append({"type": "side", "team": "A"})
    for i, s in enumerate(steps):
        s.update({"index": i, "map": None, "side": None, "done": False})
    return steps


def remaining_maps(state: dict) -> List[str]:
    used = {s["map"] for s in state["steps"] if s["type"] in ("ban", "pick", "decider") and s["done"]}
    return [m for m in state["pool"] if m not in used]


def current_step(state: dict) -> Optional[dict]:
    for s in state["steps"]:
        if not s["done"]:
            return s
    return None


def _auto_decider(state: dict):
    step = current_step(state)
    if step and step["type"] == "decider":
        rem = remaining_maps(state)
        if len(rem) == 1:
            step["map"] = rem[0]
            step["done"] = True


def new_state(best_of: int, pool: List[str], first_team: str = "A", decider_side: str = "knife") -> dict:
    pool = list(dict.fromkeys(pool))
    st = {
        "best_of": best_of,
        "pool": pool,
        "decider_side": decider_side,
        "steps": build_sequence(best_of, len(pool), decider_side),
        "status": "in_progress",
    }
    return st


def apply_action(state: dict, team: str, map_name: Optional[str] = None, side: Optional[str] = None) -> dict:
    if state["status"] == "completed":
        raise ValueError("вето уже завершено")
    step = current_step(state)
    if step is None:
        raise ValueError("нет активного шага")
    if step["team"] != team:
        raise ValueError(f"сейчас ход команды {step['team']}")
    if step["type"] in ("ban", "pick"):
        if map_name not in remaining_maps(state):
            raise ValueError("карта недоступна")
        step["map"] = map_name
    elif step["type"] == "side":
        if side not in ("CT", "T"):
            raise ValueError("сторона должна быть CT или T")
        # side step refers to the previously picked/decider map
        prev = state["steps"][step["index"] - 1]
        step["map"] = prev["map"]
        step["side"] = side
    else:
        raise ValueError("шаг выполняется автоматически")
    step["done"] = True
    _auto_decider(state)
    if current_step(state) is None:
        state["status"] = "completed"
    return state


def undo_last(state: dict) -> dict:
    done = [s for s in state["steps"] if s["done"]]
    # pop auto decider together with the action that triggered it
    while done:
        s = done.pop()
        auto = s["type"] == "decider"
        s.update({"done": False, "map": None, "side": None})
        if not auto:
            break
    state["status"] = "in_progress"
    return state


def final_maps(state: dict) -> List[dict]:
    """Map order for the series. a_start: starting side of team A ('CT'|'T'|'knife')."""
    out = []
    steps = state["steps"]
    for i, s in enumerate(steps):
        if s["type"] in ("pick", "decider") and s["done"]:
            a_start = "knife"
            nxt = steps[i + 1] if i + 1 < len(steps) else None
            if nxt and nxt["type"] == "side" and nxt["done"]:
                chooser_side = nxt["side"]
                a_start = chooser_side if nxt["team"] == "A" else ("T" if chooser_side == "CT" else "CT")
            out.append({"map": s["map"], "picked_by": s["team"], "a_start": a_start})
    return out
