#!/usr/bin/env python3
"""The names of the rounds on the results screen of a play-off that the runtime builds (F168, docs/faults/faults.tsv).

Usage:
    python3 tests/seasons/play_off_round_names_run.py <cm0102_recomp> <game folder> <database folder of 2020>
        <database folder of 2005> [--keep <folder>] [--jobs 2]

The Norwegian ladder (2020) and the Dutch play-off (2005/06) number their first round 110, which the original names "Eleventh
Round". Each run plays a new game with changing rules on to the end of the play-off and saves, loads the save in a new process,
opens the Results tab of the second division (the second item of the nation's menu) and goes back over the dates of the
play-off. The pass rules: no name that a caller of the round name function gets (RECOMP_ROUND_NAME_LOG) is an "Eleventh Round"
or "11th Rnd", and the first round is named "First Round".

The save is looked at in German too (C533): the results name the first round "Erstrunden-Hinspiel" or "1. Runde", and the
round of 16 of the Champions League (Holland's save) keeps the original's "Zweitrunden-", not the English name of
docs/research/round-names.tsv. A run takes about 6 minutes. Not in CI: it needs the game's files.
"""
import concurrent.futures
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures")]
import fixtures  # noqa: E402
import lng_fit_run  # noqa: E402
import smoke_run  # noqa: E402
import soak_run  # noqa: E402

RUNS = (("Norway", 2020, 112), ("Holland", 2005, 322))     # the nation, the start year, the days to the save
GERMAN = 3                                                  # game.cfg +8 (0x535930)


def steps(group, item):
    """Back from the holiday, the item at y item of the Competitions menu's group at y group, Results, eight dates back."""
    return ["10000 click 45 165", "12000 click 705 572", "15500 click 45 210", f"17000 move 150 {group - 3}",
            f"17300 move 152 {group}", f"19000 move 260 {group}", f"19200 move 270 {item}", f"19500 click 270 {item}",
            "22000 click 397 97", *(f"{24500 + 1000 * i} click 172 135" for i in range(8)), "34000 quit"]


SECOND_DIVISION, CHAMPIONS_LEAGUE = steps(303, 325), steps(262, 264)
NAME = re.compile(r"recomp: round name: (\d+) (.*)$")


def look(program, game, database, save, year, work, clicks, language=0):
    """The round names that the callers get in a new process that loads the save, and what went wrong."""
    user, home, shots = soak_run.folders(work)
    soak_run.settings(user, "on", database)
    load = smoke_run.without_intro_click(fixtures.LOAD_STEPS)
    if language:
        if not lng_fit_run.language_cfg(program, game, user, language):
            return set(), ["no game.cfg"]
        load = ["1000 click 400 300"] + fixtures.LOAD_STEPS[fixtures.LOAD_STEPS.index("wait setup"):]
    soak_run.copy_save(save, os.path.join(user, "soak.sav"))
    env = soak_run.leg_env(program, game, user, home, shots, [s for s in load if s != "wait first-news"] + clicks, year + 2,
                           os.path.join(work, "report.tsv"), {"RECOMP_ROUND_NAME_LOG": "1"})
    with open(os.path.join(work, "stderr.txt"), "wb") as f:
        code = subprocess.run([program, "--game", game, "-seed", "1"], env=env, stdout=subprocess.DEVNULL, stderr=f,
                              timeout=600).returncode
    with open(os.path.join(work, "stderr.txt"), encoding="latin-1") as f:
        lines = f.read().splitlines()
    return ({(int(m[1]), m[2]) for m in map(NAME.match, lines) if m},
            ([] if code == 0 else [f"{work}: code {code}"]) + [x for x in lines if "message box" in x])


def one(program, game, database, nation, year, days, work):
    shutil.rmtree(work, ignore_errors=True)
    o = {"program": program, "game": game, "start": year, "last": year + 1, "seed": 1, "nations": sorted({"England", nation}),
         "database": database, "rules": "on", "extra": [], "timeout": 6000}
    code = soak_run.new_game_leg(o, os.path.join(work, "play"), days)[0]
    save = os.path.join(work, "play", "user", "samesave.sav")
    if code or not os.path.exists(save):
        return [f"the new game: code {code}, {'a' if os.path.exists(save) else 'no'} save"]
    names, bad = look(program, game, database, save, year, os.path.join(work, "look"), SECOND_DIVISION)
    bad += [f"round {c} is named {n!r}" for c, n in sorted(names) if n.startswith(("Eleventh", "11th"))]
    if not any(c // 10 == 11 and n.startswith("First Round") for c, n in names):
        bad.append(f"no round 110 named First Round: {sorted(names)}")
    names, more = look(program, game, database, save, year, os.path.join(work, "german"), SECOND_DIVISION, GERMAN)
    first = {n for c, n in names if c // 10 == 11}
    bad += more + ([] if first and all(n.startswith(("Erstrunden", "1. Runde", "1.Runde")) for n in first)
                   else [f"German: round 110 is named {sorted(first)}"])
    if nation == "Holland":
        names, more = look(program, game, database, save, year, os.path.join(work, "german-cl"), CHAMPIONS_LEAGUE, GERMAN)
        legs = {n for c, n in names if c in (23, 24)}
        bad += more + ([] if legs and all(n.startswith("Zweitrunden") for n in legs)
                       else [f"German: the legs of the round of 16 are named {sorted(legs)}"])
    return bad


def main(argv):
    if len(argv) < 5:
        print(__doc__)
        return 2
    program, game, *databases = map(os.path.abspath, argv[1:5])
    keep = os.path.abspath(argv[argv.index("--keep") + 1] if "--keep" in argv else tempfile.mkdtemp(prefix="cm0102-rounds-"))
    jobs = int(argv[argv.index("--jobs") + 1]) if "--jobs" in argv else 2
    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        found = list(pool.map(lambda x: one(program, game, x[0], *x[1], os.path.join(keep, x[1][0])), zip(databases, RUNS)))
    for (nation, year, _), bad in zip(RUNS, found):
        print("FAIL" if bad else "ok  ", nation, year)
        for b in bad:
            print("     ", b)
    return 1 if any(found) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
