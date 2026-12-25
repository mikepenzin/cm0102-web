#!/usr/bin/env python3
"""The history of a Croatian Second Division South with no clubs (F173, docs/faults/faults.tsv;
src/recomp_rt/win/season_sizes_cro.c).

Usage:
    python3 tests/seasons/croatia_empty_south_run.py <cm0102_recomp> <game folder> <database folder of 2012> [--keep <folder>]

In a season of one group the South is made with a table of no row, and the history row of the start year reads its first two
rows. Two new games of 2012 with England and Croatia, changing rules on, are made with the memory of new competitions filled
with 0 and with 187 (RECOMP_TEST_COMP_BLOCKS). The pass rule: the history of the South is the same in both, and names no club for
the start year. Before the fix the second game read an address made of the fill and stopped. About 3 minutes. Not in CI: it needs the game's files.
"""
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures")]
import soak_run  # noqa: E402

NAMES = ("Druga HNL South", "Croatian Second Division South")      # the name of the season, the name of the data
START = 2012


def history(program, game, database, fill, work):
    """The lines of the South's history at the creation and at the first turn of a new game."""
    shutil.rmtree(work, ignore_errors=True)
    os.environ.update(RECOMP_TEST_COMP_BLOCKS=str(fill), RECOMP_HISTORY_LOG=";".join(NAMES))
    o = {"program": program, "game": game, "start": START, "last": START + 1, "seed": 1, "nations": ["Croatia", "England"],
         "database": database, "rules": "on", "extra": [], "timeout": 3000}
    code = soak_run.new_game_leg(o, work, 2)[0]
    with open(os.path.join(work, "stderr.txt"), encoding="latin-1") as f:
        lines = f.read().splitlines()
    return code, [x for x in lines if x.startswith(("recomp: history log create:", "recomp: history log turn:"))]


def main(argv):
    if len(argv) < 4:
        print(__doc__)
        return 2
    program, game, database = map(os.path.abspath, argv[1:4])
    with open(program, "rb") as f:
        if b"RECOMP_TEST_COMP_BLOCKS" not in f.read():
            print("FAIL  the program has no RECOMP_TEST_COMP_BLOCKS: the test would prove nothing")
            return 1
    keep = os.path.abspath(argv[argv.index("--keep") + 1] if "--keep" in argv else tempfile.mkdtemp(prefix="cm0102-south-"))
    clear, rubbish = (history(program, game, database, fill, os.path.join(keep, str(fill))) for fill in (0, 187))
    bad = [f"code {code}" for code, _ in (clear, rubbish) if code]
    rows = [m for x in rubbish[1] for m in re.findall(rf" {START} (.*?) / (.*?);", x)]
    if not rows:
        bad.append(f"no history row of {START}: {rubbish[1]}")
    bad += [f"{START}: {' / '.join(r)}" for r in rows if any(x not in ("", "-", "(none)") for x in r)]
    if clear[1] != rubbish[1]:
        bad.append(f"the two games differ: {clear[1]} and {rubbish[1]}")
    for b in bad:
        print("FAIL ", b[:400])
    print("croatia empty south: " + ("FAILED" if bad else "ok"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
