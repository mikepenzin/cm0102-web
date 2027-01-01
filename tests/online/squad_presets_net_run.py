#!/usr/bin/env python3
"""Saved teams in an online game: one manager's teams never show on, or reach, another manager's computer.

Usage:
    python3 tests/online/squad_presets_net_run.py <cm0102_recomp> <game folder> --dir <folder with start.sav> [--keep <folder>]

A host restores start.sav (Arsenal) as a network game, and a joiner comes in with a new manager (Barnsley), over this
computer's own address. The joiner saves a team, then the host saves one, and each opens his drop-down and his list again.
    - each one's drop-down has his own team alone: the click where a second team would stand is Save this team
    - the whole memory of the joiner's program, and every file that it wrote, hold the name of his own team and not the
      host's. The host runs the game for both, so the joiner's teams are in the host's memory and in the one save of the
      game (they are there when he comes back); each under its own manager, club and squad
    - the joiner comes back with his password: his team is still in his drop-down
Linux (it reads /proc/<pid>/mem). About four minutes. Exit 0 when every check passes.
"""
import argparse
import os
import shutil
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "smoke")]
import season_net_run as snr  # noqa: E402
import presets_part as parts  # noqa: E402

HOST, JOINER = "HostEleven", "JoinEleven"
MENU = "click 592 135"
SQUAD = [(0, "click 45 165"), (2500, "click 150 156")]
SAVE = [(5500, MENU), (7500, "click 540 159"), (10500, MENU), (12500, "click 540 221"), (15000, "type {name}"), (18000, "click 570 448")]
# The one team stands at 221, Save this team at 242, Saved teams at 263. So the list opens only where there is one team.
LOOK = [(21000, MENU), (23000, "dump {d}/{who}-menu.bmp"), (23500, "click 540 263"), (26000, "dump {d}/{who}-list.bmp"), (26500, "click 445 522"),
        (28500, MENU), (30500, "click 540 221")]


def steps(at, groups, name, who):
    return [f"{at + t} {x}".replace("{name}", name).replace("{who}", who) for g in groups for t, x in g]


def in_memory(pid, words):
    """Which of the words (8-bit text) the program has anywhere in its memory."""
    found, longest = set(), max(map(len, words))
    with open(f"/proc/{pid}/maps") as maps, open(f"/proc/{pid}/mem", "rb", 0) as mem:
        for line in maps:
            where, rights = line.split()[:2]
            a, b = (int(x, 16) for x in where.split("-"))
            if rights[0] != "r" or "[v" in line:
                continue
            tail = b""
            while a < b:
                try:
                    mem.seek(a)
                    data = mem.read(min(b - a, 1 << 24))
                except (OSError, ValueError, OverflowError):
                    break
                if not data:
                    break
                found |= {w for w in words if w.encode() in tail + data}
                tail = data[-longest:]
                a += len(data)
    return found


def in_files(folder, words):
    found = set()
    for at, _, names in os.walk(folder):
        for n in names:
            if not os.path.isfile(os.path.join(at, n)):                      # a socket
                continue
            with open(os.path.join(at, n), "rb") as f:
                data = f.read()
            found |= {w for w in words if w.encode() in data}
    return found


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--dir", required=True)
    ap.add_argument("--keep", default=None)
    a = ap.parse_args()
    bad, procs = [], []

    def check(good, what, more=""):
        print(("ok   " if good else "FAIL ") + what + (f": {more}" if more != "" and not good else ""), flush=True)
        if not good:
            bad.append(what)

    with tempfile.TemporaryDirectory(prefix="cm-teams-net-") as tmp:
        keep = os.path.abspath(a.keep or tmp)
        shutil.rmtree(keep, ignore_errors=True)
        shots = os.path.join(keep, "shots")
        os.makedirs(shots)
        os.makedirs(os.path.join(keep, "host"))
        shutil.copyfile(os.path.join(a.dir, "start.sav"), os.path.join(keep, "host", "start.sav"))
        o = dict(program=os.path.abspath(a.program), game=os.path.abspath(a.game), nations="England", seed="1", slow=1.0, via="lan",
                 address=snr.nr.lan_address(), lobby="http://127.0.0.1:9")
        log = lambda who: snr.text(os.path.join(shots, f"{who}-stderr.txt"))

        def start(name, script):
            p, err = snr.start(o, keep, name, script, shots, {}, {"display": "classic"})
            procs.append((p, err))
            return p

        def until(who, needle, p, seconds):
            return snr.wait_text(os.path.join(shots, f"{who}-stderr.txt"), needle, p, seconds)

        try:
            host = start("host", snr.host_restore() + ["75000 click 705 572", "wait news 200000"] +
                         steps(60000, [SQUAD, SAVE, LOOK], HOST, "host") +
                         ["95000 click 45 342", "97500 click 140 334", "99000 dump {d}/host-save.bmp", "99500 click 705 572",
                          "102500 click 705 572", "190000 quit"])             # Ok ends the typing, then saves
            check(until("host", "screen " + snr.STATUS, host, 120), "the host restores the game")
            time.sleep(10)
            come = [s for s in snr.join_new(o, 1, 1, 30000, 10**9, add=True) if not s.endswith(" quit") and "-4-game" not in s]
            at = int(come[-1].split()[0]) + 12000
            joiner = start("join1", come + steps(at, [SQUAD, SAVE, LOOK], JOINER, "join1") +
                           steps(at + 90000, [LOOK[:1]], JOINER, "join1") + [f"{at + 600000} quit"])
            check(until("host", f"saved team {JOINER}: ", host, 200), "the joiner saves a team, sees his list and chooses the team")
            check(until("host", f"saved team {HOST}: ", host, 200), "the host saves one, as the only one of his drop-down, and chooses it")
            time.sleep(8)
            check("box 2 built for slot 0" in log("host") and "box 2 built for slot 1" in log("host"), "each opens his own list of saved teams")
            got = in_memory(joiner.pid, [HOST, JOINER])
            check(got == {JOINER}, "the joiner's memory has his own team's name and not the host's", got)
            check(HOST in in_memory(host.pid, [HOST]), "(the same search finds the host's in the host's memory)")
            joiner.kill()
            joiner.wait()
            got = in_files(os.path.join(keep, "join1"), [HOST, JOINER])
            check(not got, "no file of the joiner's has a saved team", got)
            until("host", "host-save.bmp", host, 30)
            time.sleep(12)
            teams = {t["name"]: (t["human"], t["club"]) for t in parts.read(os.path.join(keep, "host", "start.sav")) or []}
            check(set(teams) == {HOST, JOINER} and teams[HOST][0] != teams[JOINER][0] and teams[HOST][1] != teams[JOINER][1],
                  "the game's one save, on the host's computer, has each team under its own manager and club", teams)
            back = [s for s in snr.join_back(o, 1, 1, 24500, 10**9) if not s.endswith(" quit") and "-4-game" not in s]
            at = int(back[-1].split()[0]) + 12000
            again = start("join1b", back + steps(at, [SQUAD, [(5500, MENU), (7500, "dump {d}/join1b-menu.bmp"), (8000, "click 540 221")]],
                                                 JOINER, "join1b") + [f"{at + 300000} quit"])
            count = log("host").count(f"saved team {JOINER}: ")
            end = time.time() + 90
            while time.time() < end and again.poll() is None and log("host").count(f"saved team {JOINER}: ") == count:
                time.sleep(1)
            check(log("host").count(f"saved team {JOINER}: ") > count, "the joiner comes back: his team is in his drop-down")
        finally:
            for p, err in procs:
                if p.poll() is None:
                    p.kill()
                    p.wait()
                err.close()
    print("saved teams online: all ok" if not bad else f"saved teams online: {len(bad)} FAILED")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main())
