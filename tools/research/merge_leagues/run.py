"""run.py <cm0102_recomp> <game folder> <save> <out folder> <days> [--jump <last season>] [--set key=value]...
                [--stall <minutes>] [--steps <file>]

Loads the save, plays it on holiday and saves after <days> game days as <out>/samesave.sav. A save made on its first
news screen is sent on holiday; one made on holiday goes on by itself. The run stops at the first message box of the
game (an assert) or when the date does not move for --stall minutes. The rules report (RECOMP_RULES_REPORT, the
competitions at each season's start and end) goes to <out>/report.tsv. --jump turns the match engine off
(RECOMP_SEASON_JUMP): quick results in the real day loop, for runs over many seasons. --steps: script steps run after
the load instead of the holiday (screen dumps), "{d}" is the out folder."""
import os
import re
import shutil
import subprocess
import sys
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
sys.path[:0] = [os.path.join(ROOT, "tests", "fixtures"), os.path.join(ROOT, "tests", "smoke")]
import fixtures  # noqa: E402
import smoke_run  # noqa: E402
import engine_runs  # noqa: E402

BOX = re.compile(r"recomp: message box from (\S+): (.*)")
DATE = re.compile(r"date (\d+)/(\d+)")
HOLIDAY = ["2500 click 45 165", "wait popup", "1000 click 150 427 | 199 474", "wait screen:0x6b2d80",
           "1000 click 705 572"]


def run(program, game, save, out, days, jump=None, sets=(), stall=10, steps=None):
    """(result text, last date, seconds). The result is "ok" or the first fault."""
    out = os.path.abspath(out)
    shutil.rmtree(out, ignore_errors=True)
    user, home = os.path.join(out, "user"), os.path.join(out, "home")
    os.makedirs(user), os.makedirs(home)
    shutil.copyfile(save, os.path.join(user, "a.sav"))
    fixtures.write_settings(user, "classic", [("faster_days", "on")] + list(sets))
    load = smoke_run.without_intro_click(fixtures.LOAD_STEPS)
    fresh = "HOLIDAY" not in os.path.basename(save).upper()
    if not fresh:
        load = [s for s in load if s != "wait first-news"]
    after = [s.format(d=out) for s in steps] if steps else (HOLIDAY if fresh else [])
    script = "; ".join(smoke_run.scaled_steps("classic", out, load) + after + ["86400000 quit"])
    env = dict(os.environ, HOME=home, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1",
               RECOMP_USER_DIR=user, RECOMP_FIXED_CLOCK="1", RECOMP_SCREEN_LOG="1", RECOMP_SCRIPT=script,
               RECOMP_RULES_REPORT=os.path.join(out, "report.tsv"),
               RECOMP_RULES_TABLE=os.path.join(os.path.dirname(os.path.abspath(program)), "seasons", "rules.tsv"))
    if days is not None:
        env["RECOMP_SAVE_AFTER_DAYS"] = str(days)
    if jump:
        env["RECOMP_SEASON_JUMP"] = str(jump)
    err, t0, last, moved, result = os.path.join(out, "stderr.txt"), time.time(), None, time.time(), "ok"
    with open(err, "w") as log:
        p = subprocess.Popen([program, "--game", game, "-seed", "1"], env=env, stdout=subprocess.DEVNULL, stderr=log)
        while p.poll() is None:
            time.sleep(1)
            text = open(err, errors="replace").read()
            m, d = BOX.search(text), DATE.findall(text)
            if d and d[-1] != last:
                last, moved = d[-1], time.time()
            if m or time.time() - moved > stall * 60:
                result = f"box {m.group(2).strip()[:200]} from {m.group(1)}" if m else f"stall of {stall} minutes"
                p.kill()                 # it takes a SIGTERM as a request to quit and may stay
        p.wait()
    done = os.path.join(user, smoke_run.SAVE_NAME)
    if os.path.exists(done):
        shutil.move(done, os.path.join(out, smoke_run.SAVE_NAME))
        if os.path.exists(done + ".map"): shutil.move(done + ".map", os.path.join(out, smoke_run.SAVE_NAME + ".map"))
    elif result == "ok" and days is not None:
        result = f"no save (code {p.returncode})"
    os.remove(os.path.join(user, "a.sav"))
    text = open(err, errors="replace").read()
    d, bad = DATE.findall(text), [x for x in engine_runs.log_faults(text) if "message box" not in x]
    if result == "ok" and bad:
        result = "the engine says: " + "; ".join(bad)[:400]
    return result, "/".join(d[-1]) if d else "?", time.time() - t0


if __name__ == "__main__":
    a, opt, sets = sys.argv[1:], {}, []
    while "--set" in a:
        k = a.index("--set"); sets.append(tuple(a[k + 1].split("=", 1))); del a[k:k + 2]
    for o in ("--jump", "--stall", "--steps"):
        if o in a:
            k = a.index(o); opt[o[2:]] = a[k + 1]; del a[k:k + 2]
    if len(a) != 5:
        sys.exit(__doc__)
    steps = [x.strip() for x in open(opt["steps"]) if x.strip() and x[0] != "#"] if "steps" in opt else None
    r, day, took = run(a[0], a[1], a[2], a[3], int(a[4]) if a[4] != "-" else None, opt.get("jump"), sets,
                       int(opt.get("stall", 10)), steps)
    print(f"{r}; last day {day}; {took:.0f} s")
    sys.exit(r != "ok")
