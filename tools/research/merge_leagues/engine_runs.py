#!/usr/bin/env python3
"""The two engine runs that make the parts (src/recomp_rt/win/leagues_run.c), with no fixed waits for the game's own work.

engine_runs.py <cm0102_recomp> <game folder> donor <nation id>,<nation id>... <start season> <on|off> <donor.sav> [<folder of the career's data set>]
engine_runs.py <cm0102_recomp> <game folder> career <save> <plain.sav> <raised.sav>

donor: a new game with these nations and no manager, changing rules on or off. career: the career loaded and saved as it is,
and once more with the national teams' ids 1000 higher. Both need the seasons' rules table: seasons/rules.tsv beside the
program (or RECOMP_RULES_TABLE). A donor made without it has the clubs in the divisions of the database, not of its season."""
import os, re, shutil, subprocess, sys, tempfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
sys.path[:0] = [os.path.join(ROOT, "tests", "fixtures")]
import fixtures

OPEN = ["wait screen:0x823950", "300 click 522 272", "600 click 662 524", "wait setup"]
NEW = ["200 click 277 177", "wait leagues", "200 click 705 572"]
LOAD = ["200 click 277 242", "600 click 445 257", "1000 click 705 573"]

def rules_table(program):
    return os.environ.get("RECOMP_RULES_TABLE") or os.path.join(os.path.dirname(os.path.abspath(program)), "seasons", "rules.tsv")

def log_faults(text):
    """What the engine says is wrong in its log and is not in the list of known lines, as the page judges it (web/enginelog.js)."""
    r = subprocess.run(["node", os.path.join(ROOT, "web", "enginelog.js")], input=text.encode("latin1", "replace"), capture_output=True)
    if r.returncode not in (0, 1) or r.stderr: raise RuntimeError("web/enginelog.js: " + r.stderr.decode()[-300:])
    return r.stdout.decode().splitlines()

def add_database(user, folder):
    """The data set of a new game: the folder's files as Databases/data of the user folder, and the option that names it."""
    os.makedirs(os.path.join(user, "Databases"))
    os.symlink(os.path.abspath(folder), os.path.join(user, "Databases", "data"))
    return "database", "folder:data"

def run(program, game, steps, env, sets=(), save=None, data=None):
    """(the folder with the saves, the log). The caller removes the folder's parent."""
    work = tempfile.mkdtemp(prefix="engine-run-"); user = os.path.join(work, "user"); os.makedirs(user)
    if save: shutil.copyfile(save, os.path.join(user, "a.sav"))
    fixtures.write_settings(user, "classic", list(sets) + ([add_database(user, data)] if data else []))
    env = dict(os.environ, HOME=work, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1", RECOMP_USER_DIR=user,
               RECOMP_FIXED_CLOCK="1", RECOMP_RULES_TABLE=rules_table(program), RECOMP_SCRIPT="; ".join(steps + ["900000 quit"]), RECOMP_SAVE_MAP="1", **env)
    r = subprocess.run([program, "--game", game, "-seed", "1"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=1200)
    return user, r.stderr.decode("latin1")

def take(user, log, names):
    bad = log_faults(log)
    missing = [a for a, _ in names if not os.path.exists(os.path.join(user, a))]
    if not missing and not bad:
        for a, b in names:
            shutil.move(os.path.join(user, a), b); shutil.move(os.path.join(user, a + ".map"), b + ".map")      # which code wrote what
    shutil.rmtree(os.path.dirname(user))
    if missing or bad: sys.exit("no save: " + "; ".join(bad + [f"{m} was not written" for m in missing] + ([] if bad else log.splitlines()[-3:])))

if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) in (7, 8) and a[2] == "donor":
        take(*run(a[0], a[1], OPEN + NEW, {"RECOMP_DONOR_LEAGUES": a[3], "RECOMP_START_SEASON": a[4]}, [("changing_rules", a[5])], data=(a + [None])[7]), [("samesave.sav", a[6])])
    elif len(a) == 6 and a[2] == "career":
        take(*run(a[0], a[1], OPEN + LOAD, {"RECOMP_SAVE_AFTER_DAYS": "0", "RECOMP_SAVE_RAISED": "1000"}, save=a[3]), [("samesave.sav", a[4]), ("raised.sav", a[5])])
    else: sys.exit(__doc__)
