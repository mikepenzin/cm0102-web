#!/usr/bin/env python3
"""The cup engine's group stages across a save (0.7.4 slice 23, issue 142; src/recomp_rt/win/season_cup_phases.c, the
rows in tools/seasons/cup_formats/, docs/research/2026-12-02-cups-part1-rows.md).

Usage:
    python3 tests/seasons/cup_phases_run.py <cm0102_recomp> <game folder> [--keep <folder>] [--year 2016]
        [--save-days n] [--play-days n] [--reuse]

The first program starts a game of --year (2016 or 2025, its own database) with Italy, Greece, Russia, Turkey and Japan
and changing rules on, and saves --save-days game days after the start (default 175 for 2016: early January 2017, in
the Greek Cup's group stage, with the Coppa Italia Serie C knockout built before it; 120 for 2025: November, in the
Turkish Cup's group stage, with the Greek Cup's and the Russian Cup's later phases after it). A second program loads
that save and plays --play-days (default 300) into the next editions. The checks:
    first   the first run ends with the save and no message box, and the engine set up the editions of the start
            year that a row with groups holds, with the row's phases, and built the phases before the save;
    load    the second run ends with code 0 and no message box;
    after   after the load the engine builds a later phase of an edition that was in its groups at the save (a
            knockout after the groups): the load gave the object back its stages, list and layout;
    next    the engine sets up the next editions, so the editions of the save ended;
    through the league phases of the Turkish and the Greek Cup (docs/research/2026-12-24-cup-league-phases.md): each
            table is in the order of points, goal difference and goals, with the points and goals that its matches can
            give, and the clubs of the right places go through, best first;
    none    no line "cup engine: ... not applied", "was not built" or "do not fit" for these cups.
Exit code 1 on a failure. A run takes about an hour.
"""
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "smoke"))
sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))

import cup_engine_run as cer  # noqa: E402

NATIONS = ["Italy", "Greece", "Russia", "Turkey", "Japan"]
FILES = ("ita_c_cup", "gre_cup", "rus_cup", "tur_cup", "jap_j_cup")
# The set-up line of an edition with groups (phases, knockout rounds, groups) and the phases built before the save.
# The set-up line of a League class (ItaCCup, GreCup) follows the line of its first phase.
SETUP = {
    2016: [("ita_c_cup 2016/17", r"2 phases, 6 knockout rounds and 11 groups"),
           ("ita_c_cup 2016/17", r"phase 2: a knockout of 6 rounds, 38 clubs"),
           ("gre_cup 2016/17", r"3 phases, 5 knockout rounds and 8 groups"),
           ("gre_cup 2016/17", r"phase 2: 32 clubs drawn in 8 groups"),
           ("jap_j_cup 2016/17", r"2 phases, 4 knockout rounds and 2 groups, 18 clubs"),
           ("jap_j_cup 2016/17", r"phase 2: a knockout of 4 rounds, 10 clubs")],
    2017: [("ita_c_cup 2017/18", r"2 phases, 6 knockout rounds and 10 groups"),
           ("gre_cup 2017/18", r"3 phases, 5 knockout rounds and 8 groups"),
           ("jap_j_cup 2017/18", r"2 phases, 4 knockout rounds and 4 groups")],
    2025: [("gre_cup 2025/26", r"3 phases, 5 knockout rounds and 1 groups"),
           ("tur_cup 2025/26", r"3 phases, 7 knockout rounds and 3 groups"),
           ("rus_cup 2025/26", r"3 phases, 10 knockout rounds and 4 groups")],
    2026: [("gre_cup 2026/27", r"3 phases, 6 knockout rounds and 1 groups"),
           ("rus_cup 2026/27", r"3 phases, 10 knockout rounds and 4 groups")],
}
# After the load: the Greek Cup's knockout after the groups that were playing at the save (a League class), the J.League
# Cup's next edition (a row that starts with groups: its groups and knockout from spring), the Russian Cup's knockout
# after its winter groups and the Turkish Cup's knockout after the groups that were playing at the save.
AFTER = {
    2016: [("gre_cup 2016/17", r"phase 3: a knockout of 4 rounds, 16 clubs"),
           ("jap_j_cup 2017/18", r"phase 2: a knockout of 4 rounds, 12 clubs")],
    2025: [("gre_cup 2025/26", r"phase 3: a knockout of 4 rounds, 12 clubs"),
           ("rus_cup 2025/26", r"phase 3: a knockout of 4 rounds, 16 clubs"),
           ("tur_cup 2025/26", r"phase 3: a knockout of 3 rounds, 8 clubs")],
}
# The league phases: tables, clubs in each, matches of a club, places that go through, best of the next place.
LEAGUE = {"tur_cup 2024/25": (4, 6, 3, 2, 0), "tur_cup 2025/26": (3, 8, 4, 2, 2),
          "gre_cup 2025/26": (1, 20, 4, 12, 0), "gre_cup 2026/27": (1, 16, 4, 12, 0)}
BAD = ("not applied", "was not built", "do not fit")


def bad_lines(log, where):
    return [f"{where}: {x.strip()}" for x in log.split("\n")
            if "recomp: cup engine: " in x and any(b in x for b in BAD) and any(f in x for f in FILES)]


def through_lines(log, wanted=()):
    """The faults of the league phases that ended in this log; the editions in wanted must be there."""
    faults = []
    for cup, (groups, clubs, games, places, best) in LEAGUE.items():
        at = f"recomp: cup engine: {cup}: "
        rows = re.findall(re.escape(at) + r"table (\d+) place (\d+): (-?\d+) points, goals (\d+)-(\d+): (.*)", log)
        went = re.findall(re.escape(at) + r"through \d+: (.*)", log)
        if not rows:
            if cup in wanted:
                faults.append(f"through: {cup}: no table in the log")
            continue
        tables = {}
        for t, place, pts, gf, ga, club in rows:
            tables.setdefault(int(t), []).append((int(pts), int(gf) - int(ga), int(gf), club.strip()))
        if len(tables) != groups or any(len(t) != clubs for t in tables.values()):
            faults.append(f"through: {cup}: {len(tables)} tables of {[len(t) for t in tables.values()]} clubs")
            continue
        for t, r in tables.items():
            key = [x[:3] for x in r]
            if key != sorted(key, reverse=True):
                faults.append(f"through: {cup}: table {t} is not in order: {r}")
            total, matches = sum(x[0] for x in r), clubs * games // 2
            if not 2 * matches <= total <= 3 * matches or sum(x[1] for x in r) or max(x[0] for x in r) > 3 * games:
                faults.append(f"through: {cup}: table {t}: {total} points of {matches} matches")
        want = [tables[t][p][3] for p in range(places) for t in sorted(tables)]
        want += [x[3] for x in sorted((tables[t][places] for t in sorted(tables)), key=lambda x: x[:3], reverse=True)[:best]]
        if want != [x.strip() for x in went]:
            faults.append(f"through: {cup}: {went}, not {want}")
    return faults


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    import rules_report_check as rrc
    import club_world_check as cwc
    program, game = os.path.abspath(argv[0]), os.path.abspath(argv[1])
    keep = rrc.arg(argv, "--keep", None)
    year = int(rrc.arg(argv, "--year", "2016"))
    save_days = int(rrc.arg(argv, "--save-days", "175" if year == 2016 else "120"))
    play_days = int(rrc.arg(argv, "--play-days", "300"))
    if year not in AFTER:
        print(f"--year must be one of {', '.join(str(y) for y in AFTER)}")
        return 2
    work = os.path.abspath(keep) if keep else tempfile.mkdtemp(prefix="cm0102-cup-phases-")
    again = os.path.join(work, "again")
    if "--reuse" not in argv:
        db = rrc.run_database([], year, os.path.join(work, "owndb"))
        code, _ = rrc.run(program, game, year + 1, year, db, NATIONS, [], work, 7200,
                          {"changing_rules": "on"}, {"RECOMP_SAVE_AFTER_DAYS": str(save_days)})
        if code != 0 and not os.path.exists(os.path.join(work, "user", "samesave.sav")):
            print(f"FAIL first: the run ended with code {code} and no save ({work})")
            return 1
    log = cer.read(work)
    fails = cer.boxes(log, "first") + cer.engine_lines(log, SETUP[year], "first") + bad_lines(log, "first")
    if not os.path.exists(os.path.join(work, "user", "samesave.sav")):
        fails.append(f"first: no save ({work})")
    if not fails:
        if "--reuse" not in argv:
            os.makedirs(again, exist_ok=True)
            shutil.copyfile(os.path.join(work, "user", "samesave.sav"), os.path.join(again, "cups.sav"))
            r, saved = cwc.load_and_play(program, game, os.path.join(again, "cups.sav"), again, play_days, timeout=5400)
            code = r.returncode if saved else (r.returncode or 1)
        else:
            code = 0
        log = cer.read(again)
        if code != 0:
            fails.append(f"load: the second run ended with code {code} ({again})")
        fails += cer.boxes(log, "load") + cer.engine_lines(log, AFTER[year], "after")
        fails += cer.engine_lines(log, SETUP[year + 1], "next") + bad_lines(log, "load")
        fails += through_lines(log, ("gre_cup 2025/26", "tur_cup 2025/26") if year == 2025 else ())
    for f in fails:
        print("FAIL", f)
    print(("FAIL" if fails else "PASS") + f" cup engine group stages across a save of the {year} start ({work})")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
