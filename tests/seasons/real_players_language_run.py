#!/usr/bin/env python3
"""The real new players in the ten languages of the game (F158).

Usage:
    python3 tests/seasons/real_players_language_run.py <cm0102_recomp> <game folder> [--start 2023] [--days 25]
        [--languages Portuguese,German|all] [--jobs 4] [--keep <folder>]

The list names nations and clubs in English, and a game in another language holds its own names. By those, 49 to 78 of the
110 nations of the list were not found, and their players never came; in English that was so for the renamed nations
(Turkey in a 2023 start). Each run makes a new game with the option real_new_players on and every player of the list due
(RECOMP_REAL_PLAYERS_NOW=1), and plays days. The pass rule: code 0, no message box, players joined, no "no nation" line,
and at least three players in four at their own club when that is so in English. About 10 minutes on 4 cores.
"""
import concurrent.futures
import os
import re
import sys
import tempfile

import finalists_language_run as languages
from finalists_language_run import lng_fit_run, soak_run


def one(program, game, keep, start, days, language):
    number, y, _ = languages.LANGUAGES[language]
    work = os.path.join(keep, f"{start}-{language}")
    user, home, shots = soak_run.folders(work)
    soak_run.settings(user, "on", None)
    with open(os.path.join(user, "settings.txt"), "a") as f:
        f.write("real_new_players = on\n")
    if not lng_fit_run.language_cfg(program, game, user, number):
        return 0, 0, 0, ["no game.cfg"]
    env = soak_run.leg_env(program, game, user, home, shots, languages.league_steps(y), start + 1,
                           os.path.join(work, "report.tsv"),
                           {"RECOMP_START_SEASON": str(start), "RECOMP_SAVE_AFTER_DAYS": str(days), "RECOMP_GUARD": "1",
                            "RECOMP_REAL_PLAYERS_NOW": "1", "RECOMP_REAL_PLAYERS_LOG": "1"})
    result = soak_run.play([program, "--game", game, "-seed", "1"], env, os.path.join(work, "stderr.txt"), 1500)
    log, fails = languages.stops(work)
    if result[0] != 0:
        fails.append(f"code {result[0]}")
    own = len(re.findall(r"real players: joined: .* his club: ", log))
    joined, lost = log.count("real players: joined: "), log.count("real players: no nation for player")
    if not joined:
        fails.append("no player joined")
    if lost:
        fails.append(f"{lost} players with no nation")
    return joined, own, lost, fails


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    start, days = int(languages.arg(argv, "--start", "2023")), int(languages.arg(argv, "--days", "25"))
    names = languages.arg(argv, "--languages", "all")
    names = list(languages.LANGUAGES) if names == "all" else ["English"] + [n for n in names.split(",") if n != "English"]
    keep = os.path.abspath(languages.arg(argv, "--keep", None) or tempfile.mkdtemp(prefix="cm0102-real-players-"))
    bad, share = 0, 0
    with concurrent.futures.ThreadPoolExecutor(int(languages.arg(argv, "--jobs", "4"))) as jobs:
        runs = {n: jobs.submit(one, program, game, keep, start, days, n) for n in names}
        for n in names:
            joined, own, _, fails = runs[n].result()
            part = own / joined if joined else 0
            share = share or part
            if part < 0.75 * share:
                fails.append("too few at their own club")
            print(f"{'FAIL' if fails else 'ok  '}  {start} {n}: {joined} joined, {own} of them at their own club", flush=True)
            for f in fails:
                print("      " + f)
            bad += bool(fails)
    print("FAIL" if bad else "PASS")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
