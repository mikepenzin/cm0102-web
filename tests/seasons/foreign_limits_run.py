#!/usr/bin/env python3
"""Foreign player limits at a signing in Poland and Turkey (GitHub issues 205 and 200).

Usage:
    python3 tests/seasons/foreign_limits_run.py <cm0102_recomp> <game folder> [--only <name>,...] [--keep <folder>]
        [--reuse]

Issue 205: POLAND_RULES::POLAND_RULES 0x7cd830 sets the signing caps +0x13 (foreign) and +0x14 (non-EU) to 5, and
the base checks TRANSFER_RULES::can_sign_player 0x8e8560 and can_make_offer 0x8e8800 count every non-Polish player
of the squad, of the EU too. The research gives no limit of either kind from 2007/08 (Ekstraklasa), so the nation
rules lift both caps (tools/seasons/encode_rules.py). Before the fix every Ekstraklasa club of the October 2026
database held 8 or more foreign players and was refused with code 0x14.

Turkey 2011/12 and 2012/13 have no limit on foreigners signed. The kind wrote 0xff to +0x13, which can_make_offer
reads as -1 (0x8e89ab, a signed compare), so every offer for a foreign player was refused. "No limit" is now 50,
the base value (season_kind_nation.c, CAP_FOREIGN_NONE). Issue 200: 14 foreigners in the A list in 2026/27.

Each run makes a new game with Poland and Turkey, RECOMP_SEASON_NATION_LOG=1 and the test switch
RECOMP_TEST_SIGN=Poland,Turkey, and stops after the first start report. At the new game the switch asks the rules
object of the first division club with the fewest foreign players, then of the one with the most, about one foreign
player of a club of another nation, through can_sign_player and can_make_offer (season_kind_nation.c, sign_test).
A club below its foreign cap may sign (1 and 1); a club at the cap or over it is refused with code 0x14. The runs:
    on2026   October 2026, changing rules on: Poland caps 50 and 255, Turkey caps 14 and 14
    off2026  October 2026, changing rules off (the rules of the start year hold): the same
    on2012   September 2012, changing rules on: Poland caps 50 and 255, Turkey caps 50 and 255
All runs also check that no message box came up.
"""
import os
import re
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "smoke"))
import rules_report_check as rrc  # noqa: E402
import uefa_formats_run as ufr  # noqa: E402

DB = "/Users/max/Projects/cm0102/test-fixtures/databases"
# name: (start year, database, changing rules, {nation: (foreign cap, non-EU cap)})
RUNS = {
    "on2026": (2026, os.path.join(DB, "October 2026"), "on", {"Poland": (50, 255), "Turkey": (14, 14)}),
    "off2026": (2026, os.path.join(DB, "October 2026"), "off", {"Poland": (50, 255), "Turkey": (14, 14)}),
    "on2012": (2012, os.path.join(DB, "September 2012"), "on", {"Poland": (50, 255), "Turkey": (50, 255)}),
}
# The least that the club with the most foreign players must hold, so that the run meets the cap of the
# original (Poland 5, POLAND_RULES 0x7cd830; Turkey 2011/12 to 2012/13 the 0xff read as -1 at 0x8e89ab, any club with
# one) and, in 2026, the Turkish cap of 14 refuses (code 0x14).
want_most = {("on2026", "Poland"): 5, ("off2026", "Poland"): 5, ("on2012", "Poland"): 5,
             ("on2026", "Turkey"): 14, ("off2026", "Turkey"): 14, ("on2012", "Turkey"): 1}
TEST = re.compile(r"season nation: sign test (\w+) (\d+) (fewest|most): (.+) holds (\d+) foreign \(first division clubs "
                  r"(\d+), fewest \d+, most \d+\), caps foreign (\d+) non-EU (\d+); a foreign player \(.*, EU (\d)\): can_sign_player "
                  r"0x([0-9a-f]+) answers (\d) code 0x([0-9a-f]+), can_make_offer 0x([0-9a-f]+) answers (\d) code "
                  r"0x([0-9a-f]+)")


def check_run(name, program, game, keep, reuse):
    year, database, rules, want = RUNS[name]
    work = os.path.join(keep, name) if keep else tempfile.mkdtemp(prefix=f"cm0102-i205-{name}-")
    if not (reuse and os.path.exists(os.path.join(work, "stderr.txt"))):
        code, _ = rrc.run(program, game, year, year, database, ["Poland", "Turkey"], [], work, 7200,
                          {"changing_rules": rules}, {"RECOMP_SEASON_NATION_LOG": "1", "RECOMP_TEST_SIGN": "Poland,Turkey"},
                          start_only=True)
        if code != 0:
            return [f"{name}: the run ended with code {code} ({work})"]
    fails = []
    found, _ = ufr.boxes(work)
    fails += [f"{name}: message box {b}" for b in found]
    log = open(os.path.join(work, "stderr.txt"), encoding="latin-1").read().split("\n")
    if not any("rules table:" in x and "rows from" in x for x in log):
        fails.append(f"{name}: no rules table in the log")
    tests = {(m.group(1), m.group(3)): m for m in (TEST.search(x) for x in log) if m}
    for nation, (cap_f, cap_n) in want.items():
        for pick in ("fewest", "most"):
            m = tests.get((nation, pick))
            if not m:
                fails.append(f"{name}: no sign test line for {nation} {pick} ({work})")
                continue
            season, club, held, tops = int(m.group(2)), m.group(4), int(m.group(5)), int(m.group(6))
            cf, cn = int(m.group(7)), int(m.group(8))
            rs, cs, ro, co = int(m.group(11)), int(m.group(12), 16), int(m.group(14)), int(m.group(15), 16)
            if season != year:
                fails.append(f"{name}: {nation} test in season {season}, expected {year}")
            if tops < 10:
                fails.append(f"{name}: {nation} has {tops} first division clubs")
            if cf != cap_f or cn != cap_n:
                fails.append(f"{name}: {nation} caps foreign {cf} non-EU {cn}, expected {cap_f} {cap_n}")
            fs, fo = int(m.group(10), 16), int(m.group(13), 16)
            if (fs, fo) != (0x8e8560, 0x8e8800):
                fails.append(f"{name}: {nation} checks 0x{fs:x} and 0x{fo:x}, expected the base 0x8e8560 and 0x8e8800")
            if pick == "most" and held < want_most.get((name, nation), 0):
                fails.append(f"{name}: {nation}: the club with the most foreign players holds {held}, fewer than "
                             f"{want_most[(name, nation)]}: the run does not reach the old cap")
            # Both checks refuse when the club already holds the cap (0x8e8662 count == cap, 0x8e89ab count > cap).
            ok = (rs, ro) == (1, 1) if held < cf else (rs, cs, ro, co) == (0, 0x14, 0, 0x14)
            if not ok:
                fails.append(f"{name}: {nation}: {club} with {held} foreign players (cap {cf}): can_sign_player {rs} "
                             f"code 0x{cs:x}, can_make_offer {ro} code 0x{co:x}")
            print(f"{name}: {nation} {season} {pick}: {club} holds {held} foreign, caps {cf}/{cn}: signing {rs} "
                  f"code 0x{cs:x}, offer {ro} code 0x{co:x}")
    print(f"{name}: {len(fails)} problems ({work})")
    return fails


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    only = rrc.arg(argv, "--only", ",".join(RUNS)).split(",")
    keep = os.path.abspath(rrc.arg(argv, "--keep")) if "--keep" in argv else None
    fails = []
    for n in only:                       # one game at a time
        fails += check_run(n, program, game, keep, "--reuse" in argv)
    for t in fails:
        print("FAIL  " + t)
    print("PASS" if not fails else f"FAILED: {len(fails)}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
