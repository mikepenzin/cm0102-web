#!/usr/bin/env python3
"""The Gold Cup of 2003 in a game in Portuguese, and the save after it (docs/research/2026-12-21-memory-crashes.md).

Usage:
    python3 tests/seasons/gold_cup_language_run.py <cm0102_recomp> <game folder> [--days 356] [--keep <folder>]

The season code's tables name nations in English; a game in another language holds the names of its language ("Mexico" is
"México", "United States" "Estados Unidos"). The Nations League, the qualifying and the Gold Cup looked for the English
name in memory alone, so a Portuguese game had 6 teams of 12 in the Gold Cup of 2003, its quarter-finals took clubs from
behind the short tables, and the next save stopped with "memory access out of bounds" (reports of 17 and 18 December
2026). A new game of 2002/03 with changing rules on goes on holiday, in English and in Portuguese, with the browser's
address limits (RECOMP_GUARD=1), and saves after --days days, in the quarter-finals.
The pass rule: both games end with code 0 and the save, with no message box; every nation of the Gold Cup has its team,
12 in both. About 4 minutes; the two games run at the same time.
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
sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
import fixtures  # noqa: E402
import lng_fit_run  # noqa: E402
import smoke_run  # noqa: E402

# language: (its number in game.cfg, database_language_file_exists 0x535930; the y of "Go on Holiday" in the menu)
LANGUAGES = {"English": (1, 427), "Portuguese": (9, 385)}
HOLIDAY = "click 150 427"
TEAMS = re.compile(r"recomp: season gold cup 2003: (\d+) teams: ")


def one(program, game, name, days, keep):
    number, y = LANGUAGES[name]
    work = os.path.join(keep, name)
    shutil.rmtree(work, ignore_errors=True)
    user = os.path.join(work, "user")
    os.makedirs(user)
    fixtures.write_settings(user, "classic", [("changing_rules", "on"), ("database", "3.9.68"), ("faster_days", "on")])
    if not lng_fit_run.language_cfg(program, game, user, number):
        return name, 0, ["no game.cfg"]
    steps = [s.replace(HOLIDAY, f"click 150 {y}") for s in smoke_run.STEPS
             if " dump " not in s and not s.endswith(" quit") and s not in lng_fit_run.SETTINGS + [smoke_run.SETTINGS_WAIT]]
    r, _ = fixtures.run(program, game, "classic", user, smoke_run.scaled_steps("classic", work, steps),
                        {"RECOMP_START_SEASON": "2002", "RECOMP_SEASON_JUMP": "2004", "RECOMP_GUARD": "1",
                         "RECOMP_SAVE_AFTER_DAYS": str(days), "RECOMP_SCREEN_LOG": "1", "RECOMP_SEASON_NL_LOG": "1"}, 1500)
    with open(os.path.join(work, "stderr.txt"), "w") as f:
        f.write(r.stderr)
    fails = [x[:160] for x in r.stderr.splitlines()
             if x.startswith("recomp: message box from") or "guard: an access" in x or
             x.startswith("recomp: season gold cup 2003: the data cannot field")]
    teams = TEAMS.search(r.stderr)
    if not teams or int(teams.group(1)) != 12:
        fails.append("the Gold Cup has not 12 teams")
    if r.returncode != 0 or "samesave.sav after" not in r.stderr:
        fails.append(f"code {r.returncode}, no save")
    return name, int(teams.group(1)) if teams else 0, fails


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    days = int(argv[argv.index("--days") + 1]) if "--days" in argv else 356
    keep = os.path.abspath(argv[argv.index("--keep") + 1]) if "--keep" in argv else tempfile.mkdtemp(prefix="cm0102-gold-")
    os.makedirs(keep, exist_ok=True)
    bad = 0
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        for name, teams, fails in pool.map(lambda n: one(program, game, n, days, keep), LANGUAGES):
            print(f"{'FAIL' if fails else 'ok  '}  {name}: {teams} teams in the Gold Cup of 2003")
            for f in fails:
                print("      " + f)
            bad += bool(fails)
    print("FAIL" if bad else "PASS")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
