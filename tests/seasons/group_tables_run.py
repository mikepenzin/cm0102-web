#!/usr/bin/env python3
"""The table screen of every group of every competition (docs/research/2026-12-21-memory-crashes.md).

Usage:
    python3 tests/seasons/group_tables_run.py <cm0102_recomp> <game folder> [--years 2001,2005,2016,2026] [--keep <folder>]

The table screen reads the first and the last round of a group of 8 clubs or fewer (0x492385, 0x4923d3). The groups that
the season code adds had no rounds there, and the browser stopped with "memory access out of bounds" (reports of 15 and 20
December 2026). For each start year a game of every league with changing rules on opens the table of each group at its
first human turn (RECOMP_SCREEN_SWEEP=stages, screen_sweep.c) with the browser's address limits (RECOMP_GUARD=1).
The pass rule: the program ends with code 0, every group's table was drawn, no message box, and no line "table screen:
stage ... has no rounds". One year takes about 3 minutes; the years run two at a time.
"""
import concurrent.futures
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "smoke"))
import rules_report_check as rrc  # noqa: E402

DONE = re.compile(r"recomp: screen sweep: (\d+) group tables drawn")


def one(program, game, year, keep):
    work = os.path.join(keep, str(year))
    shutil.rmtree(work, ignore_errors=True)
    code, _ = rrc.run(program, game, year, year if year != 2001 else None, None, ["all"], [], work, 1500,
                      {"changing_rules": "on"}, {"RECOMP_SCREEN_SWEEP": "stages", "RECOMP_GUARD": "1"})
    log = open(os.path.join(work, "stderr.txt"), encoding="latin-1").read()
    lines = log.splitlines()
    last = [x for x in lines if x.startswith("recomp: screen sweep: ")]
    done = DONE.search(log)
    fails = [x for x in lines if x.startswith("recomp: message box from") or
             (x.startswith("recomp: table screen:") and "has no rounds" in x)]
    if code != 0 or not done or not int(done.group(1)):
        fails.append(f"code {code}, last table: {last[-1] if last else 'none'}")
    return year, int(done.group(1)) if done else 0, fails


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    years = argv[argv.index("--years") + 1] if "--years" in argv else "2001,2005,2016,2026"
    keep = os.path.abspath(argv[argv.index("--keep") + 1]) if "--keep" in argv else tempfile.mkdtemp(prefix="cm0102-groups-")
    os.makedirs(keep, exist_ok=True)
    bad = 0
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        for year, tables, fails in pool.map(lambda y: one(program, game, int(y), keep), years.split(",")):
            print(f"{'FAIL' if fails else 'ok  '}  {year}: {tables} group tables")
            for f in fails:
                print("      " + f)
            bad += bool(fails)
    print("FAIL" if bad else "PASS")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
