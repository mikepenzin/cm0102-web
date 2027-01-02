#!/usr/bin/env python3
"""The Assistant's picks in squads where nobody plays a match soon, or that have no manager of their own.

Usage:
    python3 tests/smoke/assistant_pick_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--keep <folder>]

Made from start.sav (Arsenal, July 2001). What is picked is read from the log of the squad screen's row (squad_presets.c).
    loan     F222: the reserves, whose next match the picker never asks for. The club's players out on loan are made its best ones in
             the save: none of them is picked, in any of the three picks, and eleven others are
    under21  F221: the under-21 side of a manager's national team has a club record of its own without a manager: each of the
             three picks gives a team, of players of that side alone
"""
import argparse
import os
import struct
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import squad_presets_run as presets  # noqa: E402
from squad_presets_run import CLUB, Run, changed, fixtures, item, parts  # noqa: E402

UNDER21 = 2392                              # the Republic of Ireland's under-21 side, a club of its own: England has a manager in start.sav, so the job is theirs
PICKS = {"best": 0, "most match-fit": 1, "under-21": 2}
PLACES = {"Nation": 10, "Under-21": 53, "Reserves": 177}                     # in the manager's menu, each in the case's own career


def squad(name):
    return ["2000 click 45 165", f"4500 click 150 {PLACES[name]}", "8000 move 400 560"]


def picked(r):
    """What stands in the squad after each pick."""
    out, last = [], False
    for line in r.log.splitlines():
        if "assistant picked" in line:
            last = True
        elif last and "presets row of slot" in line:
            out.append(r.rows[sum(1 for s in r.log[:r.log.index(line)].splitlines() if "presets row of slot" in s)]["player"])
            last = False
    return out


def case_loan(a):
    people, mine = parts.savfile.Sav(a.start).read_member("staff.dat"), set(parts.squad(a.start, CLUB))
    away = [who for who, at in ((struct.unpack_from("<i", people, o)[0], struct.unpack_from("<i", people, o + 0x39)[0])
                                for o in range(0, len(people), 0x6E)) if who in mine and at != CLUB]

    def best(who, row):                                                      # the current and the potential ability
        if who in away:
            struct.pack_into("<2h", row, 5, 200, 200)
    path = changed(a.start, os.path.join(a.keep, "loan.sav"), player=best)
    r = Run(a, "loan", path, [squad("Reserves")] + [item(n) for n in PICKS.values()])
    got = picked(r)
    return [("the club has players out on loan", len(away) > 1, away), ("three picks", len(got) == 3, r.log[-300:])] + [
        (f"{name}: nobody who is out on loan, and an eleven", not set(now) & set(away) and sum(v >= 0 for v in now[:11]) == 11,
         (sorted(set(now) & set(away)), now)) for name, now in zip(PICKS, got)]


def case_under21(a):
    env = {"RECOMP_TEST_NATION_JOB": "England", "RECOMP_TEST_NATION_JOB_NOW": "1"}
    made = Run(a, "under21-made", a.start, [], days=0, steps=fixtures.LOAD_STEPS + ["120000 quit"],
               env=dict(env, RECOMP_SAVE_AFTER_DAYS="0"))
    r = Run(a, "under21", made.save, [squad("Nation"), item(0), squad("Under-21")] + [item(n) for n in PICKS.values()], days=0)
    got = picked(r)
    sides, young = parts.savfile.Sav(made.save).read_member("nat_club.dat"), set()
    for o in range(0, len(sides), 581):                                      # a club's record: +0xd7 the 50 players
        if struct.unpack_from("<i", sides, o)[0] == UNDER21:
            young = {v for v in struct.unpack_from("<50i", sides, o + 0xD7) if v >= 0}
    return [("four picks", len(got) == 4, r.log[-300:])] + [
        (f"{name}: a team of the side's own players", sum(v >= 0 for v in now) >= min(11, len(young)) and {v for v in now if v >= 0} <= young,
         (now, len(young))) for name, now in zip(PICKS, got[1:])]


CASES = {"loan": case_loan, "under21": case_under21}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--dir", default=fixtures.DEFAULT_DIR)
    ap.add_argument("--keep", default=None)
    a = ap.parse_args()
    a.start = os.path.join(a.dir, "start.sav")
    bad = 0
    with tempfile.TemporaryDirectory(prefix="cm-assistant-") as keep:
        a.keep = a.keep or keep
        os.makedirs(a.keep, exist_ok=True)
        with ThreadPoolExecutor(len(CASES)) as pool:
            for name, checks in zip(CASES, pool.map(lambda f: f(a), CASES.values())):
                for what, good, more in checks:
                    bad += not good
                    print(f"{'ok  ' if good else 'FAIL'} {name}: {what}" + ("" if good else f": {more}"), flush=True)
    print("assistant picks: all ok" if not bad else f"assistant picks: {bad} FAILED")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main())
