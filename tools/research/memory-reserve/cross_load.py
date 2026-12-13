#!/usr/bin/env python3
"""Loads saved games into builds and plays <days> game days from each (fixtures' load steps, widescreen, -seed 1, the
test clock); prints where each new save is. Used to show that a save of one layout plays on to the same game in another
(compare_layouts.py on the results). A program whose path contains "guard" or with GUARD=1 runs with RECOMP_GUARD=1.

    python3 cross_load.py <game folder> <days> <out folder> <program>::<save> [...]"""
import concurrent.futures, os, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "tests", "smoke"))
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "tests", "fixtures"))
import smoke_run as s, fixtures

game, days, out = sys.argv[1], sys.argv[2], os.path.abspath(sys.argv[3])
steps = s.scaled_steps("widescreen", out, s.without_intro_click(s.load_steps(fixtures)) + ["2000000 quit"])


def play(i, spec):
    prog, sav = spec.split("::")
    run = os.path.join(out, f"run{i}")
    user, home = os.path.join(run, "user"), os.path.join(run, "home")
    os.makedirs(user), os.makedirs(home)
    shutil.copyfile(sav, os.path.join(user, "game.sav"))      # the same name in every run: drawn text changes days
    with open(os.path.join(user, "settings.txt"), "w") as f:
        f.write("display = widescreen\nfaster_days = off\ndatabase = 3.9.68\n")
    env = dict(os.environ, HOME=home, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1",
               RECOMP_USER_DIR=user, RECOMP_FIXED_CLOCK="1", RECOMP_SAVE_AFTER_DAYS=days, RECOMP_IDLE_COUNT="1",
               RECOMP_SCRIPT="; ".join(steps))
    if "guard" in prog or os.environ.get("GUARD") == "1":
        env["RECOMP_GUARD"] = "1"
    r = subprocess.run([prog, "--game", game, "-seed", "1"], env=env, capture_output=True, text=True, errors="replace",
                       timeout=3000)
    with open(os.path.join(run, "stderr.txt"), "w") as f:
        f.write(r.stderr)
    p = os.path.join(user, s.SAVE_NAME)
    return f"run{i}: " + (p if os.path.exists(p) else f"no save (code {r.returncode}), see {run}/stderr.txt")


with concurrent.futures.ThreadPoolExecutor(4) as ex:
    for line in ex.map(lambda a: play(*a), enumerate(sys.argv[4:])):
        print(line)
