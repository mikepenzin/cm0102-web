#!/usr/bin/env python3
"""A new career gets the same clubs, divisions and competitions in the ten languages of the game (C463, F161).

Usage:
    python3 tests/seasons/start_language_run.py <cm0102_recomp> <game folder> [--starts 2001,2024|all]
        [--languages German,Spanish|all] [--rules on|off] [--db <season database>] [--jobs 4] [--keep <folder>]

The tables of the season code are English and a game in another language holds its own names, so by the names in memory
a German career of 2024/25 filled 1 of 45 divisions, left 536 clubs in the division of the data and did not make 16
competitions. The names are read with season_english (src/recomp_rt/win/season_english.c).

Each run makes a new game with every league (seed 1, 3.9.68 unless --db) and saves it after three days. English runs with
every start, as the measure. The original starts a career on the date of the main nation, which the language gives, so a
competition that begins in the weeks between counts when the English career has it five weeks on. A career in Norwegian
begins in March of the next year (as the original's does: 17 March 2002), when the leagues of that spring have begun: of
it the check takes the divisions of the clubs at the start and that no competition is missing.

A career's folder (150 MB) is deleted once it is read, unless it failed or --keep names a folder.

The pass rule: code 0, no message box; every club has the division that it has in English (RECOMP_CLUB_DUMP, by club id);
the same competitions are there with the same records, the leagues have the same form and the same clubs
(RECOMP_RULES_REPORT), and the save holds the same competitions. A run takes about two minutes, so `all` (2001 to 2026, ten
languages) takes three to four hours on 4 cores.
"""
import concurrent.futures
import datetime
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures"), os.path.join(HERE, "future")]
import finalists_language_run  # noqa: E402
import lng_fit_run  # noqa: E402
import soak_run  # noqa: E402
from finalists_language_run import HOLIDAY, LANGUAGES, arg  # noqa: E402

STARTS = list(range(2001, 2027))
# The second group of Greece's second tier takes clubs of the Lower Division by a draw among the best (0x4afbd0): two runs
# in English with other seeds differ there too.
DRAWN = {"gre_second"}
# The end of its groups gives a place more, to a best third (0x5e1b27), and falls between the start dates of 2001.
PLACES_CHANGE = {"goldcup"}
NEXT = "the edition of the next season"
WEEKS = 5
LATER = "English later"     # the same career five weeks on: the competitions that begin in the weeks between the start dates


def every_league(y):
    steps = soak_run.rrc.league_steps(["all"], [])
    assert any(s.startswith(HOLIDAY) for s in steps)
    return ["1000 click 400 300"] + [f"1000 click 150 {y}" if s.startswith(HOLIDAY) else s
                                     for s in steps[steps.index("wait setup"):]]


def rows(path):
    with open(path, encoding="cp1252", errors="replace") as f:
        return [line.rstrip("\n").split("\t") for line in f]


def state(work, start):
    """The clubs' divisions, the competitions and the clubs of the leagues. The report shows names in the language of the
    game, so they stay out. The game starts on the date of the main nation, which the language gives (0x830520: 29 June
    2024 in German, 13 July in English, 4 August in Spanish): the clubs, the substitutes and the draws of the cups of those
    weeks may differ, and a competition that has not begun holds no year, so of these the check takes the record, the file and
    the class only."""
    divisions = {r[0]: r[2] for r in rows(os.path.join(work, "clubs.tsv")) if len(r) > 2}
    report = rows(os.path.join(work, "report.tsv"))
    columns = next(r for r in report if r[0] == "columns")[1:]
    comps, leagues = {}, set()
    for r in (dict(zip(columns, r[1:])) for r in report if r[0] == "comp"):
        form = [r["class"]]
        if r["year"] == str(start):
            form += ["rounds " + r["rounds"]]
            if r["kind"] == "league":
                form += [f"{k} {r[k]}" for k in ("clubs", "matches", "up", "playoff_up", "playoff_down", "down", "above", "below")
                         if k != "up" or r["file"] not in PLACES_CHANGE]
                if r["file"] not in DRAWN:
                    leagues.add(r["record"])
        elif r["year"] == str(start + 1):
            form += [NEXT]
        comps[r["record"], r["file"]] = tuple(form)
    clubs = {tuple(r[3:5]) for r in report if r[0] == "club" and r[3] in leagues}
    assert divisions and comps and clubs
    parts = {m[1] for m in (re.search(r"_(\d+)\.tmp$", n) for n in os.listdir(os.path.join(work, "user"))) if m}
    began = datetime.date.fromisoformat(next(r[3] for r in report if r[0] == "season"))
    return divisions, comps, clubs, parts, began


def one(program, game, keep, start, language, rules, db, clean):
    number, y, _ = LANGUAGES[language.split()[0]]
    days = str(7 * WEEKS) if language == LATER else "3"
    work = os.path.join(keep, f"{start}-{language}")
    user, home, shots = soak_run.folders(work)
    soak_run.settings(user, "on", None)                              # the window that the clicks of language_cfg fit
    if not lng_fit_run.language_cfg(program, game, user, number):
        return None, ["no game.cfg"]
    soak_run.settings(user, rules, db)
    env = soak_run.leg_env(program, game, user, home, shots, every_league(y), start + 2, os.path.join(work, "report.tsv"),
                           {"RECOMP_START_SEASON": str(start), "RECOMP_SAVE_AFTER_DAYS": days, "RECOMP_CLUB_LOG": "1",
                            "RECOMP_CLUB_DUMP": os.path.join(work, "clubs.tsv")})
    result = soak_run.play([program, "--game", game, "-seed", "1"], env, os.path.join(work, "stderr.txt"), 1800)
    log, fails = finalists_language_run.stops(work)
    if result[0] != 0 or " game days (result 1)" not in log:
        return None, fails + [f"code {result[0]}, not saved"]
    if db:
        soak_run.rrc.no_fallback(os.path.join(work, "stderr.txt"), db)          # stops when the game took its own Data
    found = state(work, start)
    if clean and not fails:
        shutil.rmtree(work)
    return found, fails


def undrawn(form):
    return [x for x in form if not x.startswith(("clubs ", "matches "))]


def differences(have, want, later, after=None):
    """after: the English career of the next season. A career that begins in March 2016 is one of 2015, and the last Swedish
    Super Cup was in November 2015: a competition that this career does not have either is not missing."""
    fails = []
    far = have[4] > want[4] + datetime.timedelta(weeks=WEEKS)
    moved = [c for c in want[0] if have[0].get(c) != want[0][c]]
    if moved or len(have[0]) != len(want[0]):
        fails.append(f"{len(moved)} clubs in another division: " + ", ".join(
            f"club {c} {have[0].get(c)} ({want[0][c]})" for c in moved[:3]))
    for what, a, b, known in (("missing", want, have, {r for r, f in want[1].keys() - after[1].keys()} if far and after else ()), ("too many", have, want, later[3])):
        if far and what == "too many":
            continue
        gone = sorted(f"{f} {r}" for r, f in a[1].keys() - b[1].keys() if r not in known)
        if gone:
            fails.append(f"{len(gone)} competitions {what}: " + ", ".join(gone[:6]))
    if far:                                                 # a new season of some leagues has begun: other forms and clubs
        return fails
    # The report is of the start: the career that starts first can have a competition whose clubs are not drawn yet.
    first, second = (want, have) if want[4] < have[4] else (have, want)
    # And one that starts later can be past the end of an edition: the Copa do Nordeste of 2018 begins in the summer of 2017.
    other = [k for k in want[1] if k in have[1] and have[1][k] != want[1][k] and not (
        want[4] != have[4] and have[1][k][0] == want[1][k][0] and (NEXT in have[1][k]) != (NEXT in want[1][k])) and not (
        want[4] != have[4] and "clubs 0" in first[1][k] and "clubs 0" not in second[1][k] and
        undrawn(first[1][k]) == undrawn(second[1][k]))]
    if other:
        fails.append(f"{len(other)} competitions differ: " + "; ".join(
            f"{k[1]} {have[1][k]} ({want[1][k]})" for k in other[:2]))
    if have[2] != want[2]:
        fails.append(f"{len(want[2] ^ have[2])} places of clubs in leagues differ: " +
                     "; ".join("competition {}, club {}".format(*r) for r in sorted(want[2] ^ have[2])[:3]))
    parts = (want[3] - have[3]) | (have[3] - want[3] - later[3])
    if parts:
        fails.append(f"parts of the save: records {sorted(parts)[:10]} in one of the two only")
    return fails


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    starts = arg(argv, "--starts", "2001,2024")
    starts = STARTS if starts == "all" else [int(s) for s in starts.split(",")]
    languages = arg(argv, "--languages", "all")
    languages = list(LANGUAGES) if languages == "all" else ["English"] + [n for n in languages.split(",") if n != "English"]
    kept = arg(argv, "--keep", None)
    keep = os.path.abspath(kept or tempfile.mkdtemp(prefix="cm0102-start-language-"))
    rules, db = arg(argv, "--rules", "on"), arg(argv, "--db", None)
    bad = 0
    with concurrent.futures.ThreadPoolExecutor(int(arg(argv, "--jobs", "4"))) as jobs:
        runs = {(s, n): jobs.submit(one, program, game, keep, s, n, rules, db, not kept) for s in starts for n in [LATER] + languages}
        for s in starts:
            want, _ = runs[s, "English"].result()
            later, _ = runs[s, LATER].result()
            for n in languages:
                have, fails = runs[s, n].result()
                if have and want and later:
                    after = None
                    if have[4] > want[4] + datetime.timedelta(weeks=WEEKS) and s + 1 in STARTS:
                        if (s + 1, "English") not in runs:
                            runs[s + 1, "English"] = jobs.submit(one, program, game, keep, s + 1, "English", rules, db, not kept)
                        after, _ = runs[s + 1, "English"].result()
                    fails = fails + differences(have, want, later, after)
                elif not fails:
                    fails = ["no English run to compare with"]
                print(f"{'FAIL' if fails else 'ok  '}  {s} {n}: " +
                      (f"{have[4]}, {len(have[0])} clubs, {len(have[1])} competitions" if have else "-"), flush=True)
                for f in fails:
                    print("      " + f[:600])
                bad += bool(fails)
    print("FAIL" if bad else "PASS")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
