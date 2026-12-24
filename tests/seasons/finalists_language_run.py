#!/usr/bin/env python3
"""The real finalists of the first World Cup or Euro of a career, in the ten languages of the game (C457).

Usage:
    python3 tests/seasons/finalists_language_run.py <cm0102_recomp> <game folder> [--starts 2003,2005|all]
        [--languages Portuguese,German|all] [--jobs 4] [--keep <folder>]

A career that starts in the season before a World Cup or Euro takes the real finalists (season_intl_rules.c, real_draws).
The table names them in English and a game in another language holds its own names, so by the names in memory alone a
game in Portuguese had 1 of the 16 teams of Euro 2004 and 5 of the 32 of the World Cup of 2006. The same comparison left
Kazakhstan out of UEFA: 50 nations in the European qualifying, not 51.

The save must load in the same language too, and play five days: a load finds the key nations by the English names, and a
Spanish game, whose Yugoslavia was renamed, showed the box index..cpp 5809 (F157).

Each run makes a new game (the league that the language selects, seed 1, changing rules on, 3.9.68) and plays past the draw. The pass rule:
code 0, no message box, no stop of the browser's address limits (RECOMP_GUARD=1); every finalist is there, and the
European qualifying has as many nations as in English. English runs with every start, as the measure. Two starts take about
15 minutes on 4 cores.
"""
import concurrent.futures
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures"), os.path.join(HERE, "future")]
import fixtures  # noqa: E402
import lng_fit_run  # noqa: E402
import soak_run  # noqa: E402

HOLIDAY = "1000 click 150 427"                                       # Go on Holiday in the manager's menu
# language: (its number in game.cfg +8 (0x535930); the y of Go on Holiday; the days to April, after the draw of a Euro)
LANGUAGES = {"English": (1, 427, 280), "French": (2, 427, 280), "German": (3, 406, 280), "Italian": (4, 427, 280),
             "Spanish": (5, 406, 280), "Danish": (6, 427, 280), "Dutch": (7, 427, 280),
             "Norwegian": (8, 427, 390), "Portuguese": (9, 385, 280), "Swedish": (10, 427, 390)}
LATE_DRAW = {2021: 80}                                                # more days: the World Cup of November 2022 is drawn in May
STARTS = list(range(2003, 2026, 2))                                  # the season before each row of real_draws
DRAW = re.compile(r"recomp: season intl: (\w+ \d+): the real draw, (\d+) of (\d+) teams")
POOL = re.compile(r"wc qualifying \d+: Europe pool of (\d+) nations")


def arg(argv, name, default):
    return argv[argv.index(name) + 1] if name in argv else default


def league_steps(y):
    """The steps after the settings, which language_cfg has answered, with Go on Holiday at y."""
    steps = soak_run.rrc.league_steps(["England"], [])
    assert any(s.startswith(HOLIDAY) for s in steps)
    return ["1000 click 400 300"] + [f"1000 click 150 {y}" if s.startswith(HOLIDAY) else s
                                     for s in steps[steps.index("wait setup"):]]


def stops(work):
    with open(os.path.join(work, "stderr.txt"), errors="replace") as f:
        log = f.read()
    return log, [x[:160] for x in log.splitlines() if x.startswith("recomp: message box from") or "guard: an access" in x]


def loads(program, game, user, work, start):
    """What stops the save of user when it is loaded in the language of its game.cfg and played for five days."""
    to, home, shots = soak_run.folders(work)
    soak_run.settings(to, "on", None)
    shutil.copy(os.path.join(user, "game.cfg"), to)
    shutil.copy(os.path.join(user, "samesave.sav"), os.path.join(to, "soak.sav"))
    steps = fixtures.LOAD_STEPS                                       # with a game.cfg there are no settings to answer
    steps = ["1000 click 400 300"] + [x for x in steps[steps.index("wait setup"):] if x != "wait first-news"]
    env = soak_run.leg_env(program, game, to, home, shots, steps + ["600000 quit"], start + 1,
                           os.path.join(work, "report.tsv"), {"RECOMP_SAVE_AFTER_DAYS": "5", "RECOMP_GUARD": "1"})
    result = soak_run.play([program, "--game", game, "-seed", "1"], env, os.path.join(work, "stderr.txt"), 600)
    log, fails = stops(work)
    if not fails and (result[0] != 0 or "after 5 game days (result 1)" not in log):
        fails.append(f"code {result[0]}, not saved again")
    return ["the load: " + x for x in fails]


def one(program, game, keep, start, language):
    number, y, days = LANGUAGES[language]
    days += LATE_DRAW.get(start, 0)
    work = os.path.join(keep, f"{start}-{language}")
    user, home, shots = soak_run.folders(work)
    soak_run.settings(user, "on", None)                              # the window that the clicks of language_cfg fit
    if not lng_fit_run.language_cfg(program, game, user, number):
        return None, None, ["no game.cfg"]
    env = soak_run.leg_env(program, game, user, home, shots, league_steps(y), start + 1,
                           os.path.join(work, "report.tsv"),
                           {"RECOMP_START_SEASON": str(start), "RECOMP_SAVE_AFTER_DAYS": str(days),
                            "RECOMP_SEASON_INTL_LOG": "1", "RECOMP_GUARD": "1"})
    result = soak_run.play([program, "--game", game, "-seed", "1"], env, os.path.join(work, "stderr.txt"), 1500)
    log, fails = stops(work)
    if result[0] != 0:
        fails.append(f"code {result[0]}")
    else:
        fails += loads(program, game, user, os.path.join(work, "load"), start)
    draw, pool = DRAW.search(log), POOL.search(log)
    if not draw:
        fails.append("no draw")
    return (draw and (draw[1], int(draw[2]), int(draw[3]))), (pool and int(pool[1])), fails


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    starts = arg(argv, "--starts", "2003,2005")
    starts = STARTS if starts == "all" else [int(s) for s in starts.split(",")]
    languages = arg(argv, "--languages", "all")
    languages = list(LANGUAGES) if languages == "all" else ["English"] + [n for n in languages.split(",") if n != "English"]
    keep = os.path.abspath(arg(argv, "--keep", None) or tempfile.mkdtemp(prefix="cm0102-finalists-"))
    bad = 0
    with concurrent.futures.ThreadPoolExecutor(int(arg(argv, "--jobs", "4"))) as jobs:
        runs = {(s, n): jobs.submit(one, program, game, keep, s, n) for s in starts for n in languages}
        for s in starts:
            _, pool_in_english, _ = runs[s, "English"].result()
            for n in languages:
                draw, pool, fails = runs[s, n].result()
                if draw and draw[1] != draw[2]:
                    fails.append(f"{draw[2] - draw[1]} finalists are missing")
                if pool != pool_in_english:
                    fails.append(f"{pool} nations in the European qualifying, {pool_in_english} in English")
                print(f"{'FAIL' if fails else 'ok  '}  {s} {n}: " +
                      (f"{draw[0]}, {draw[1]} of {draw[2]} teams" if draw else "-"), flush=True)
                for f in fails:
                    print("      " + f)
                bad += bool(fails)
    print("FAIL" if bad else "PASS")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
