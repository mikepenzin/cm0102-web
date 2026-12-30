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

The renamed nations and their national sides have the name of the game's language in the save, and after the load too
(F159). A start in 2019 has five of the renames, a start in 2005 in Norwegian and Swedish passes the one of 2006.

Each run makes a new game (the league that the language selects, seed 1, changing rules on, 3.9.68) and plays past the draw. The pass rule:
code 0, no message box, no stop of the browser's address limits (RECOMP_GUARD=1); every finalist is there, and the
European qualifying has as many nations as in English. English runs with every start, as the measure. Two starts take about
15 minutes on 4 cores.
"""
import collections
import concurrent.futures
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures"), os.path.join(HERE, "future")]
import fixtures  # noqa: E402
import lng_fit_run  # noqa: E402
import smoke_run  # noqa: E402
import soak_run  # noqa: E402

HOLIDAY = "1000 click 150 427"                                       # Go on Holiday in the manager's menu
# language: (its number in game.cfg +8 (0x535930); the y of Go on Holiday; the days to April, after the draw of a Euro)
LANGUAGES = {"English": (1, 427, 280), "French": (2, 427, 280), "German": (3, 406, 280), "Italian": (4, 427, 280),
             "Spanish": (5, 406, 280), "Danish": (6, 427, 280), "Dutch": (7, 427, 280),
             "Norwegian": (8, 427, 390), "Portuguese": (9, 385, 280), "Swedish": (10, 427, 390)}
# The names from the seasons of RENAMES.
RENAMES = (2002, 2006, 2011, 2016, 2017, 2018)
NAMES = {"English": "Serbia and Montenegro,Serbia,Curaçao,Czechia,Eswatini,North Macedonia",
         "French": "Serbie-et-Monténégro,Serbie,Curaçao,Tchéquie,Eswatini,Macédoine du Nord",
         "German": "Serbien und Montenegro,Serbien,Curaçao,Tschechien,Eswatini,Nordmazedonien",
         "Italian": "Serbia e Montenegro,Serbia,Curaçao,Cechia,Eswatini,Macedonia del Nord",
         "Spanish": "Serbia y Montenegro,Serbia,Curazao,Chequia,Esuatini,Macedonia del Norte",
         "Danish": "Serbien og Montenegro,Serbien,Curaçao,Tjekkiet,Eswatini,Nordmakedonien",
         "Dutch": "Servië en Montenegro,Servië,Curaçao,Tsjechië,Eswatini,Noord-Macedonië",
         "Norwegian": "Serbia og Montenegro,Serbia,Curaçao,Tsjekkia,Eswatini,Nord-Makedonia",
         "Portuguese": "Sérvia e Montenegro,Sérvia,Curaçau,Chéquia,Essuatíni,Macedónia do Norte",
         "Swedish": "Serbien och Montenegro,Serbien,Curaçao,Tjeckien,Eswatini,Nordmakedonien"}
SAVED = "after 5 game days (result 1)"
LATE_DRAW = {2021: 80}                                                # more days: the World Cup of November 2022 is drawn in May
STARTS = list(range(2003, 2026, 2))                                  # the season before each row of real_draws
DRAW = re.compile(r"recomp: season intl: (\w+ \d+): the real draw, (\d+) of (\d+) teams")
POOL = re.compile(r"wc qualifying \d+: Europe pool of (\d+) nations")


def arg(argv, name, default):
    return argv[argv.index(name) + 1] if name in argv else default


def league_steps(y, nations=("England",)):
    """The steps after the settings, which language_cfg has answered, with Go on Holiday at y."""
    steps = soak_run.rrc.league_steps(list(nations), [])
    assert any(s.startswith(HOLIDAY) for s in steps)
    return ["1000 click 400 300"] + [f"1000 click 150 {y}" if s.startswith(HOLIDAY) else s
                                     for s in steps[steps.index("wait setup"):]]


def names_missing(save, language, season):
    """The renamed nations whose name, on the nation or on its senior side, is not in the save."""
    parts = smoke_run.save_files(save)
    held = {part: collections.Counter(parts[part][0][i + 4:i + 55].split(b"\0")[0].decode("cp1252")
                                      for i in range(0, len(parts[part][0]) - size + 1, size))
            for part, size in (("nation.dat", 0x122), ("nat_club.dat", 0x245))}
    names = NAMES[language].split(",")
    want = [n for n, since in zip(names, RENAMES) if since <= season][1 if season >= 2006 else 0:]
    return [f"{part}: no {n}" for part in held for n in want if not held[part][n]]


def stops(work):
    with open(os.path.join(work, "stderr.txt"), errors="replace") as f:
        log = f.read()
    return log, [x[:160] for x in log.splitlines() if x.startswith("recomp: message box from") or "guard: an access" in x]


def after_ok(command, env, work):
    """What a box at the load means for the player: the same load with Ok pressed on it. A box ends the other runs, and
    that is no refused load (F157 was first told as one)."""
    env = dict(env, RECOMP_SCRIPT=env["RECOMP_SCRIPT"].replace("; 600000 quit", "; 25000 click 400 327; 45000 click 420 572; 600000 quit"))
    with open(os.path.join(work, "after-ok.txt"), "w") as out:
        try:
            subprocess.run(command, env=env, stdout=subprocess.DEVNULL, stderr=out, timeout=600)
        except subprocess.TimeoutExpired:
            pass
    with open(os.path.join(work, "after-ok.txt"), errors="replace") as f:
        return "after Ok the career goes on" if SAVED in f.read() else "after Ok the career does not go on"


def loads(program, game, user, work, start, language, season):
    """What stops the save of user when it is loaded in the language of its game.cfg and played for five days."""
    to, home, shots = soak_run.folders(work)
    soak_run.settings(to, "on", None)
    shutil.copy(os.path.join(user, "game.cfg"), to)
    shutil.copy(os.path.join(user, "samesave.sav"), os.path.join(to, "soak.sav"))
    steps = fixtures.LOAD_STEPS                                       # with a game.cfg there are no settings to answer
    steps = ["1000 click 400 300"] + [x for x in steps[steps.index("wait setup"):] if x != "wait first-news"]
    env = soak_run.leg_env(program, game, to, home, shots, steps + ["600000 quit"], start + 1,
                           os.path.join(work, "report.tsv"), {"RECOMP_SAVE_AFTER_DAYS": "5", "RECOMP_GUARD": "1"})
    command = [program, "--game", game, "-seed", "1"]
    result = soak_run.play(command, env, os.path.join(work, "stderr.txt"), 600)
    log, fails = stops(work)
    if any("message box" in x for x in fails):
        fails.append(after_ok(command, env, work))
    if not fails and (result[0] != 0 or SAVED not in log):
        fails.append(f"code {result[0]}, not saved again")
    fails += [] if fails else names_missing(os.path.join(to, "samesave.sav"), language, season)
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
        season = start + (days > 370)
        fails += names_missing(os.path.join(user, "samesave.sav"), language, season)
        fails += loads(program, game, user, os.path.join(work, "load"), start, language, season)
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
