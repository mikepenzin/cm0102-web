#!/usr/bin/env python3
"""The Auto Save's own file (option auto_save_own_file, src/recomp_rt/win/auto_save.c).

Usage:
    python3 tests/smoke/auto_save_run.py <cm0102_recomp> <game folder> [--save <file.sav>] [--out <folder>] [--only a,b] [--away]

A check to run by hand, not a ctest. Each run loads the save as Career.sav, sets Game Options, Game Settings, Auto Save to
Every Week, and goes on holiday; three runs at a time.
- off: 9 days. The Auto Save writes over Career.sav, as the original; there is no other file.
- on: 16 days. Career.sav is as it was, byte for byte; "Career (auto).sav" is there, written once a week (two saves, not one
  at every screen), whole, with no copies in backups/. In between it is never missing.
- killed: there is an auto file already; the program is killed in the middle of the next auto save. That file and
  Career.sav are as they were.
- full: there is an auto file already, and no room for another save (a limit on the size of a file). The save fails, the
  game says so (box.bmp), and that file and Career.sav are as they were; Exit Game asks to save (exit.bmp).
- taken: "Career (auto).sav" is there and is the player's own (C447). It stays as it was; the Auto Save writes "Career (auto 2).sav".
- named: the player's own "Mine (auto).sav" is loaded, with another Mine.sav beside it. Both stay as they were.
- accent: the career is saved as "CareerKöln", typed in the game (code page 1252). The log and auto_saves.txt name its auto
  file in UTF-8, as the disk does (C448).
- loaded: only the auto file is there, and the list says that the Auto Save wrote it. It loads, Save Game offers "Career" (save.bmp), and Exit Game asks to save (exit.bmp).
"""
import argparse
import hashlib
import os
import resource
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "fixtures")]
import fixtures  # noqa: E402
import smoke_run  # noqa: E402

# The save may be past its first news: wait for the news screen itself.
LOAD = fixtures.LOAD_STEPS[:-1] + ["wait screen:0x717db0"]
# A save made on holiday goes on with it (--away): any click asks "Return from holiday ?", Yes.
BACK = ["500 click 45 345", "3500 dump {d}/back.bmp", "4000 click 705 572"]


def back(steps):
    """The steps after BACK: those before the first wait 5 s later."""
    n = next((i for i, s in enumerate(steps) if s.startswith("wait ")), len(steps))
    return BACK + [f"{int(s.split(' ', 1)[0]) + 5000} {s.split(' ', 1)[1]}" for s in steps[:n]] + steps[n:]


OWN, AUTO = "Career.sav", "Career (auto).sav"
EVERY_WEEK = ["1500 click 45 345", "3500 click 148 397",                # Game Options, Game Settings
              "5500 click 592 362", "7000 click 485 384",               # Auto Save, Every Week
              "8000 dump {d}/setting.bmp", "8500 click 662 524"]        # Ok
HOLIDAY = ["11000 click 45 165", "wait popup", "1000 click 150 427",    # Holiday, until I return
           "wait screen:0x6b2d80", "1000 click 705 572"]                # Yes
# Unable to Save Game: Ok (the script holds a click in this box for 10 s; the holiday sees it too), Return from holiday: Yes,
# Game Options, Exit Game: Yes.
FULL = ["wait box", "1500 dump {d}/box.bmp", "2000 move 399 330", "3500 click 399 330", "17000 click 705 572",
        "22000 click 45 345", "24000 click 138 542", "27000 click 705 572", "30000 dump {d}/exit.bmp", "30500 quit"]
EXIT = ["6500 click 45 345", "9000 click 138 542", "12000 click 705 572", "15000 dump {d}/exit.bmp", "15500 quit"]


def digest(path):
    if not os.path.exists(path):
        return None
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def play(a, kind, option, steps, days=None, auto=False, own=True, limit=None, kill=False, mark=True, name=None, opens=None):
    folder = os.path.join(a.out, kind)
    shutil.rmtree(folder, ignore_errors=True)
    user, home = os.path.join(folder, "user"), os.path.join(folder, "home")
    os.makedirs(user)
    os.makedirs(home)
    if own:
        shutil.copyfile(a.save, os.path.join(user, OWN))
    if auto:
        shutil.copyfile(a.save, os.path.join(user, AUTO))
        if mark:                                    # written by the Auto Save, as its list says (auto_save.c)
            st = os.stat(os.path.join(user, AUTO))
            with open(os.path.join(user, "auto_saves.txt"), "w") as f:
                f.write(f"{st.st_size} {int(st.st_mtime)} {AUTO}\n")
    if name:                                        # the save to load, and another career under its name without (auto)
        shutil.copyfile(a.save, os.path.join(user, name + ".sav"))
        with open(a.save, "rb") as f, open(os.path.join(user, name.replace(" (auto)", "") + ".sav"), "wb") as g:
            g.write(f.read() + b"another")
    before = {n: digest(os.path.join(user, n)) for n in (OWN, AUTO)}
    all_before = {n: digest(os.path.join(user, n)) for n in os.listdir(user) if n.endswith(".sav")}
    fixtures.write_settings(user, "classic", [("auto_save_own_file", option), ("save_backups", "on")])
    env = dict(os.environ, HOME=home, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1",
               RECOMP_USER_DIR=user, RECOMP_FIXED_CLOCK="1", RECOMP_SCREEN_LOG="1",
               RECOMP_SCRIPT="; ".join(smoke_run.scaled_steps("classic", folder, (LOAD[:5] + LOAD[8:] if opens else LOAD) + (back(steps) if a.away else steps) + ["600000 quit"])))
    if opens:
        env["RECOMP_PLAY"] = opens                    # by its name, not the first row (play.c)
    if days is not None:
        env["RECOMP_SAVE_AFTER_DAYS"] = str(days)

    def small():
        if limit:                                   # a write past the limit fails (EFBIG), as on a full disk
            signal.signal(signal.SIGXFSZ, signal.SIG_IGN)
            resource.setrlimit(resource.RLIMIT_FSIZE, (limit, limit))

    log = os.path.join(folder, "log.txt")
    missing = killed = 0
    with open(log, "w") as err:
        p = subprocess.Popen([a.program, "--game", a.game, "-seed", "1"], env=env, stdout=subprocess.DEVNULL, stderr=err,
                             preexec_fn=small)
        end, seen, temp = time.time() + 300, False, os.path.join(user, "temp_save_file.sav")
        while p.poll() is None and time.time() < end:
            there = os.path.exists(os.path.join(user, AUTO))
            missing += seen and not there
            seen |= there
            if kill and os.path.exists(temp) and os.path.getsize(temp) > 1 << 20:
                p.send_signal(signal.SIGKILL)
                killed = 1
            time.sleep(0.002)
        if p.poll() is None:
            p.kill()
        p.wait()
    with open(log, errors="replace") as f:
        text = f.read()
    return {"folder": folder, "user": user, "before": before, "after": {n: digest(os.path.join(user, n)) for n in (OWN, AUTO)},
            "all_before": all_before, "all": {n: digest(os.path.join(user, n)) for n in os.listdir(user) if n.endswith(".sav")},
            "autos": [ln for ln in text.splitlines() if ln.startswith("recomp: auto save:")], "log": text, "code": p.returncode,
            "missing": missing, "killed": killed, "temp": os.path.exists(temp),
            "backups": sorted(os.listdir(os.path.join(user, "backups"))) if os.path.isdir(os.path.join(user, "backups")) else []}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--save", default=os.path.join(fixtures.DEFAULT_DIR, "start.sav"))
    ap.add_argument("--out")
    ap.add_argument("--only", default="off,on,killed,full,loaded,taken,named,accent")
    ap.add_argument("--away", action="store_true", help="the save was made on holiday")
    a = ap.parse_args()
    a.program, a.game, a.save = (os.path.abspath(x) for x in (a.program, a.game, a.save))
    a.out = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-auto-save-"))
    size = os.path.getsize(a.save)
    away = EVERY_WEEK + HOLIDAY
    jobs = {
        "on": lambda: play(a, "on", "on", away, days=16),
        "off": lambda: play(a, "off", "off", away, days=9),
        "killed": lambda: play(a, "killed", "on", away, auto=True, kill=True),
        "full": lambda: play(a, "full", "on", away + FULL, auto=True, limit=size * 3 // 4),
        "loaded": lambda: play(a, "loaded", "on", ["1500 click 45 345", "3000 click 138 334", "5000 dump {d}/save.bmp",
                                                   "5500 click 270 573"] + EXIT, auto=True, own=False),
    }
    jobs["taken"] = lambda: play(a, "taken", "on", away, days=9, auto=True, mark=False, opens="Career")
    jobs["named"] = lambda: play(a, "named", "on", away, days=9, own=False, name="Mine (auto)", opens="Mine (auto)")
    jobs["accent"] = lambda: play(a, "accent", "on", ["1500 click 45 345", "3000 click 138 334", "5500 type K\udcf6ln",
                                                      "9500 dump {d}/typed.bmp", "10000 click 705 573"]    # Save Game, Ok
                                  + [f"{int(t) + 14000} {what}" for t, what in (s.split(" ", 1) for s in EVERY_WEEK + HOLIDAY[:1])]
                                  + HOLIDAY[1:], days=16, opens="Career")       # the week counts from that save
    fails = 0

    def check(ok, what, detail=""):
        nonlocal fails
        fails += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {what}{': ' + str(detail) if detail != '' else ''}", flush=True)

    with ThreadPoolExecutor(3) as pool:
        r = {k: f.result() for k, f in {k: pool.submit(jobs[k]) for k in a.only.split(",")}.items()}
    if x := r.get("off"):
        check(x["code"] == 0 and "after 9 game days" in x["log"], "off: the run ends after 9 days", x["code"])
        check(x["after"][OWN] != x["before"][OWN] and not x["after"][AUTO] and not x["autos"], "off: the Auto Save writes over the save in play, as the original")
    if x := r.get("on"):
        check(x["code"] == 0 and "after 16 game days" in x["log"], "on: the run ends after 16 days", x["code"])
        check(x["after"][OWN] == x["before"][OWN], "on: the player's own save is as it was")
        check(len(x["autos"]) == 2 and all(ln.endswith(" saved") for ln in x["autos"]), "on: one auto save a week", x["autos"])
        check(x["after"][AUTO] is not None and not x["missing"], "on: the auto file is there at every moment since the first", x["missing"])
        check(not x["backups"], "on: no older copies of it", x["backups"])
    if x := r.get("killed"):
        check(x["killed"] and x["temp"], "killed: in the middle of an auto save", x["code"])
        check(x["after"] == x["before"], "killed: the last auto file and the own save are whole")
    if x := r.get("full"):
        check(any(ln.endswith("not saved") for ln in x["autos"]), "full: the auto save fails", x["autos"])
        check(x["after"] == x["before"] and not x["temp"], "full: the last auto file and the own save are whole, and no half file stays")
    if x := r.get("loaded"):
        check("Career.sav" not in os.listdir(x["user"]) and x["after"][AUTO] == x["before"][AUTO], "loaded: nothing saved by itself")
    for kind, new in (("taken", "Career (auto 2).sav"), ("named", "Mine (auto) (auto).sav")):
        if x := r.get(kind):
            check(x["code"] == 0 and x["autos"] and all(ln.endswith(" saved") for ln in x["autos"]), f"{kind}: the auto save is made", x["autos"])
            check(all(x["all"].get(n) == d for n, d in x["all_before"].items()), f"{kind}: every save of the player's is as it was", sorted(x["all"]))
            check(new in x["all"], f"{kind}: it has a name of its own", new)
    if x := r.get("accent"):
        new = "CareerKöln (auto).sav"
        with open(os.path.join(x["user"], "auto_saves.txt"), encoding="utf-8") as f:
            listed = f.read()
        st = os.stat(os.path.join(x["user"], new)) if new in x["all"] else None
        check(st and listed.splitlines()[-1:] == [f"{st.st_size} {int(st.st_mtime)} {new}"] and all(ln.endswith(" " + new) for ln in listed.splitlines()), "accent: the auto file is on the list with its name as on the disk", (sorted(x["all"]), listed))
        check(x["autos"] and x["autos"][-1].endswith(new + " saved"), "accent: the log line too", x["autos"])
    print(f"pictures, saves and logs in {a.out}")
    print("auto save check: " + ("FAILED" if fails else "all ok"))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
