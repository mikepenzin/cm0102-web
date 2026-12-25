#!/usr/bin/env python3
"""A cup tie that a clash moves is played before the next round of its cup (F172, docs/faults/faults.tsv;
src/recomp_rt/win/fixture_season_end.c, near_day).

Usage:
    python3 tests/seasons/cup_late_tie_run.py <cm0102_recomp> <game folder> <database folder of 2014> [--keep <folder>]

A new game of 2014 with England and Japan, changing rules on, plays to March 2015. RECOMP_TEST_FIXTURE_HOLD=cup makes every
covered move of a cup tie one with no free day before the next round, which a normal game has a few times in two seasons. The
pass rules: ties are placed next to another match of their clubs in at least two cups, none of the Emperor's Cup goes past its
next round (an English tie may: the days of the March call-ups stay closed), no message box, and the Emperor's Cup starts its
edition of 2015. Before the fix a six nation game of 2014 kept its edition of 2015 through 2016/17. About 8 minutes. Not in
CI: it needs the game's files.
"""
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures")]
import soak_run  # noqa: E402

NEAR = re.compile(r"recomp: fixtures: a match of (.*?) (?:goes to|stays on) day \d+ of \d+, next to another match")
DAYS = 260


def main(argv):
    if len(argv) < 4:
        print(__doc__)
        return 2
    program, game, database = map(os.path.abspath, argv[1:4])
    keep = os.path.abspath(argv[argv.index("--keep") + 1] if "--keep" in argv else tempfile.mkdtemp(prefix="cm0102-late-tie-"))
    work = os.path.join(keep, "play")
    shutil.rmtree(work, ignore_errors=True)
    os.environ.update(RECOMP_TEST_FIXTURE_HOLD="cup", RECOMP_SEASON_CHANGE_LOG="1")
    o = {"program": program, "game": game, "start": 2014, "last": 2015, "seed": 1, "nations": ["England", "Japan"],
         "database": database, "rules": "on", "extra": [], "timeout": 6000}
    code = soak_run.new_game_leg(o, work, DAYS)[0]
    with open(os.path.join(work, "stderr.txt"), encoding="latin-1") as f:
        lines = f.read().splitlines()
    near = [m[1] for m in map(NEAR.match, lines) if m]
    print(f"{len(near)} ties next to another match: {', '.join(sorted(set(near)))}")
    bad = [f"code {code}"] if code else []
    bad += [x for x in lines if "message box" in x or "Emperor's Cup goes to day" in x and "after its next round" in x]
    if len(set(near)) < 2:
        bad.append("ties of fewer than two cups were placed")
    if not any("jap_emp_cup" in x and "starts 2015" in x for x in lines):
        bad.append("the Emperor's Cup did not start its edition of 2015")
    for b in bad:
        print("FAIL ", b[:300])
    print("cup late tie: " + ("FAILED" if bad else "ok"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
