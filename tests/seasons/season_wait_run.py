#!/usr/bin/env python3
"""A save made while a nation waits for its season change goes on in the next season (season_playoffs.c).

Usage:
    python3 tests/seasons/season_wait_run.py <cm0102_recomp> <game folder> [--keep <folder>] [--timeout s]

A league that still has a match to play on its nation's update day waits with its season change (the season change net,
O288). A weather postponement can cause that: MATCH_DAY's own call of the date search 0x5ab510 (0x6b3d5f) has no bound at
the update day. The wait was known only to the running program. After a save and a load in it the nation's leagues kept
last season's edition for a whole year, and stayed a season behind.

A new game of England and Germany, 2001/02, changing rules on. RECOMP_TEST_POSTPONE_LATE puts a Bundesliga match of the
end of the season on 27 June, after the update day (19 June). The game is saved in the wait. Then:
    through  the first game plays on without a load: Germany changes its season after that match, late (the wait works)
    loaded   the save, in a new process: the same change, and the same editions of the leagues at the end of 2002/03
    behind   a save made later in the summer, loaded: no change a second time (the new season has only begun)
"""
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import rules_report_check as rrc  # noqa: E402
import soak_run  # noqa: E402

BUNDESLIGA = 16             # the competition record of the default data
UPDATE_DAY, TO_DAY = 170, 177
FILES = ("ger_first", "ger_second", "eng_prm", "eng_third")
CHANGE = re.compile(r"recomp: season change net: entry (\d+) changes its season on day (\d+) of (\d+)")


def text(work):
    with open(os.path.join(work, "stderr.txt"), encoding="latin-1") as f:
        return f.read()


def last_day(work):
    """(year, day) of the last human turn of a leg: the date of its save."""
    day, year = re.findall(r"game date (\d+)/(\d+) at a human turn", text(work))[-1]
    return int(year), int(day)


def editions(work, season):
    _seasons, comps = rrc.read_report(os.path.join(work, "report.tsv"))
    return {f: [c["year"] for c in comps if (c["file"], c["season"], c["phase"]) == (f, season, "end")] for f in FILES}


def main(argv):
    program, game = argv[0], argv[1]
    keep = soak_run.arg(argv, "--keep") or tempfile.mkdtemp(prefix="season-wait-")
    o = {"program": program, "game": game, "start": 2001, "last": 2003, "seed": 1, "nations": ["England", "Germany"],
         "database": None, "rules": "on", "extra": [], "timeout": int(soak_run.arg(argv, "--timeout", 7200))}
    failed = []

    def leg(name, run, *args):
        work = os.path.join(keep, name)
        shutil.rmtree(work, ignore_errors=True)
        code, _secs, box = run(work, *args)
        if code or box:
            failed.append(f"{name}: exit {code}, box {box}")
        return work

    def load(work, save, days):
        return soak_run.load_leg(o, work, save, days)

    os.environ["RECOMP_TEST_POSTPONE_LATE"] = f"{BUNDESLIGA},118,{TO_DAY}"
    first = leg("first", lambda w: soak_run.new_game_leg(o, w, soak_run.arg(argv, "--days", 344)))
    save = os.path.join(first, "user", "samesave.sav")
    year, day = last_day(first)
    print(f"saved on day {day} of {year}")
    if (year, True) != (2002, UPDATE_DAY < day < TO_DAY) or "season change net: entry" not in text(first):
        failed.append(f"first: the save of day {day} of {year} is not in the wait: the test shows nothing")
    if not failed:
        through = leg("through", lambda w: soak_run.new_game_leg(o, w, 700))
        del os.environ["RECOMP_TEST_POSTPONE_LATE"]
        loaded = leg("loaded", load, save, 360)
        want, got = CHANGE.findall(text(through)), CHANGE.findall(text(loaded))
        print(f"changes: through {want}, loaded {got}")
        if len(want) != 1 or got != want:
            failed.append(f"late season changes: through {want}, loaded {got}")
        for name, work in (("through", through), ("loaded", loaded)):
            for file, years in editions(work, 2002).items():
                if years != [2002]:
                    failed.append(f"{name}: {file} at the end of 2002/03: edition {years}, want 2002")
        summer = leg("summer", load, save, 40)      # past the change, the new season has begun
        behind = leg("behind", load, os.path.join(summer, "user", "samesave.sav"), 30)
        if CHANGE.findall(text(behind)):
            failed.append(f"behind: a second change {CHANGE.findall(text(behind))}")
    for f in failed:
        print("  " + f)
    print("season_wait: " + ("FAIL" if failed else "ok"))
    if not soak_run.arg(argv, "--keep"):
        shutil.rmtree(keep, ignore_errors=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
