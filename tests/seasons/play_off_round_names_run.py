#!/usr/bin/env python3
"""The names of the rounds on the results screen of a play-off that the runtime builds (F168, docs/faults/faults.tsv).

Usage:
    python3 tests/seasons/play_off_round_names_run.py <cm0102_recomp> <game folder> <database folder of 2020>
        <database folder of 2005> [--keep <folder>] [--jobs 2]

The Norwegian ladder (2020) and the Dutch play-off (2005/06) number their first round 110, which the original names "Eleventh
Round". Each run plays a new game with changing rules on to the end of the play-off and saves, loads the save in a new process,
opens the Results tab of the second division (the second item of the nation's menu) and goes back over the dates of the
play-off. The pass rules: no name that a caller of the round name function gets (RECOMP_ROUND_NAME_LOG) is an "Eleventh Round"
or "11th Rnd", and the first round is named "First Round". A run takes about 5 minutes. Not in CI: it needs the game's files.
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
import smoke_run  # noqa: E402
import soak_run  # noqa: E402

RUNS = (("Norway", 2020, 112), ("Holland", 2005, 322))     # the nation, the start year, the days to the save
STEPS = ["10000 click 45 165", "12000 click 705 572",       # back from the holiday of the save
         "15500 click 45 210", "17000 move 150 300", "17300 move 152 303", "19000 move 260 303",
         "19200 move 270 325", "19500 click 270 325", "22000 click 397 97",
         *(f"{24500 + 1000 * i} click 172 135" for i in range(8)), "34000 quit"]
NAME = re.compile(r"recomp: round name: (\d+) (.*)$")


def one(program, game, database, nation, year, days, work):
    shutil.rmtree(work, ignore_errors=True)
    o = {"program": program, "game": game, "start": year, "last": year + 1, "seed": 1, "nations": sorted({"England", nation}),
         "database": database, "rules": "on", "extra": [], "timeout": 6000}
    code = soak_run.new_game_leg(o, os.path.join(work, "play"), days)[0]
    save = os.path.join(work, "play", "user", "samesave.sav")
    if code or not os.path.exists(save):
        return [f"the new game: code {code}, {'a' if os.path.exists(save) else 'no'} save"]
    look = os.path.join(work, "look")
    user, home, shots = soak_run.folders(look)
    soak_run.settings(user, "on", database)
    soak_run.copy_save(save, os.path.join(user, "soak.sav"))
    steps = [s for s in smoke_run.without_intro_click(fixtures.LOAD_STEPS) if s != "wait first-news"] + STEPS
    env = soak_run.leg_env(program, game, user, home, shots, steps, year + 2, os.path.join(look, "report.tsv"),
                           {"RECOMP_ROUND_NAME_LOG": "1"})
    with open(os.path.join(look, "stderr.txt"), "wb") as f:
        code = subprocess.run([program, "--game", game, "-seed", "1"], env=env, stdout=subprocess.DEVNULL, stderr=f,
                              timeout=600).returncode
    with open(os.path.join(look, "stderr.txt"), encoding="latin-1") as f:
        lines = f.read().splitlines()
    names = {(int(m[1]), m[2]) for m in map(NAME.match, lines) if m}
    bad = [] if code == 0 else [f"the look: code {code}"]
    bad += [x for x in lines if "message box" in x]
    bad += [f"round {c} is named {n!r}" for c, n in sorted(names) if n.startswith(("Eleventh", "11th"))]
    if not any(c // 10 == 11 and n.startswith("First Round") for c, n in names):
        bad.append(f"no round 110 named First Round: {sorted(names)}")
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
