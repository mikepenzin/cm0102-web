#!/usr/bin/env python3
"""The page's 2D match can hold a commentary line until it is played (src/recomp_rt/win/match_record.c, rt_web_match_hold). The match must stay the same.

    python3 tests/smoke/match_hold_run.py <cm0102_recomp> <game folder> <eve-shield.sav> [--out folder]

Plays the Charity Shield (the save of its eve: tests/fixtures/cup_eves.py, shield) five times with the same seed and the test clock:
- plain and again: as the save has it, at Slow. The two saves must be equal byte for byte.
- held: the same, with one line in eight held as long as can be, 15 seconds (RECOMP_MATCH_HOLD=8; every line would take six hours). Against plain.
- medium and very slow: with no hold, the original's own two speeds, chosen in its menu with the same clicks. The control: very slow against medium.
  (Not against plain: opening the menu is another game, the screens take random numbers too.)

Held against plain, and the control, may differ in one thing only. While a line waits the other matches of the day go on, so at a slower speed they end at another time
and the game's heap is filled in another order; and the game saves a few records with addresses of its heap left in them (club history.tmp, staff history.tmp). So each byte
that differs must lie in a word that is a heap address in both saves, and these words must have moved by a few distances only. The control differs in the saved Commentary
Speed too (one byte of human_manager.dat). Any other byte fails. Measured on 2 January 2027: held against plain the same save, byte for byte (the day before, with every line held four seconds, 51 words); the original by itself, very slow against medium, more.
By hand, about half an hour: it needs the game files and a native program.
"""
import concurrent.futures
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke_run  # noqa: E402

LOAD = ["wait screen:0x823950 600000", "8200 click 835 362", "8500 click 1059 698", "wait setup", "1000 click 443 322", "wait screen:0x58f7c0", "1000 click 712 342",
        "2000 click 1128 764", "wait loaded 600000", "2000 press space"] + ["wait continue 1500", "200 press space"] * 12
MATCH = ["wait screen:0x7260f0", "1000 click 1128 764", "wait screen:0x454900", "1500 click 947 180", "3000 click 928 205", "wait continue", "1500 press space",
         "wait screen:0x475520", "1000 click 946 206", "1500 click 1126 762", "wait screen:0x591b70", "1000 click 1128 764", "wait screen:0x7260f0", "1000 click 1128 764",
         "wait match", "wait label:Kick Off", "1000 click 72 160", "wait label:Re-start 3000000", "1500 click 72 160", "wait label:Continue 3000000", "1500 click 72 160",
         "wait continue", "500 press space", "wait continue", "500 press space", "600000 quit"]


MENU = lambda row: ["1000 click 72 338", "wait popup", f"1000 click 201 {row}", "wait label:Kick Off"]      # Commentary Speed
ROWS = {"medium": 403, "very slow": 443}
SPEEDS = {"plain": 125, "again": 125, "held": 125, "medium": 90, "very slow": 150}                        # the last one in the log
HEAP = range(0x70000000, 0x74000000)       # the game's heap at the save: the log says 39 to 42 MB above its base


def moved(a, b):
    """{distance: words} when at most three distances explain every byte of b that differs from a, as addresses of the heap that moved by one of them, two words or more each; else None."""
    if len(a) != len(b):
        return None
    left = [i for i in range(len(a)) if a[i] != b[i]]
    word = lambda s, at: int.from_bytes(s[at:at + 4], "little")                                  # the records are packed: a word may start at any byte

    def fits(at, by):
        x, y = word(a, at), word(b, at)
        if x not in HEAP or y not in HEAP:
            return False
        # A field of one byte, 0 in both, can stand on the address's lowest byte: then the other three must be those of an address that moved by the distance.
        return y - x == by or (not a[at] and not b[at] and any((x + low + by) >> 8 == y >> 8 for low in range(256)))

    def explained(by):
        words, rest, done = 0, [], -1
        for i in left:
            if i < done:
                continue
            at = next((at for at in range(max(done, i - 3, 0), i + 1) if fits(at, by)), None)
            if at is None:
                rest.append(i)
            else:
                words, done = words + 1, at + 4
        return words, rest

    found = {}
    while left and len(found) < 3:
        tries = {word(b, at) - word(a, at) for i in left[:8] for at in range(max(0, i - 3), i + 1) if word(a, at) in HEAP and word(b, at) in HEAP}
        best = min(tries, key=lambda by: len(explained(by)[1]), default=None)
        if best is None or explained(best)[0] < 2:
            return None
        found[best], left = explained(best)
    return None if left else found


def play(program, game, save, name, out):
    with tempfile.TemporaryDirectory(prefix="cm0102-hold-") as work:
        user, home = os.path.join(work, "user"), os.path.join(work, "home")
        os.makedirs(user), os.makedirs(home)
        shutil.copyfile(save, os.path.join(user, "start.sav"))
        with open(os.path.join(user, "settings.txt"), "w") as f:
            f.write("display = widescreen\ndatabase = 3.9.68\n")
        env = dict(os.environ, HOME=home, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1", RECOMP_USER_DIR=user, RECOMP_FIXED_CLOCK="1", RECOMP_IDLE_COUNT="1",
                   RECOMP_MATCH_RECORD="1", RECOMP_SCRIPT_SOFT_WAIT="1", RECOMP_SAVE_AFTER_DAYS="3", RECOMP_SCRIPT="; ".join(LOAD + (MATCH[:16] + MENU(ROWS[name]) + MATCH[16:] if name in ROWS else MATCH)), **({"RECOMP_MATCH_HOLD": "8"} if name == "held" else {}))
        start, log = time.time(), os.path.join(out, name + ".txt")
        with open(log, "w") as err:
            code = subprocess.run([program, "--game", game, "-seed", "1"], env=env, stdout=subprocess.DEVNULL, stderr=err, timeout=6900).returncode
        made, kept = os.path.join(user, smoke_run.SAVE_NAME), os.path.join(out, name + ".sav")
        if os.path.exists(made):
            shutil.copyfile(made, kept)
        text = open(log, encoding="latin-1").read()
        ticks, speeds = re.findall(r"match record: tick (\d+)", text), re.findall(r"Commentary Speed (\d+)", text)
        return name, code, kept if os.path.exists(made) else None, time.time() - start, int(ticks[-1]) if ticks else 0, int(speeds[-1]) if speeds else 0


def main(argv):
    if len(argv) < 4:
        print(__doc__)
        return 2
    program, game, save = (os.path.abspath(a) for a in argv[1:4])
    out = os.path.abspath(argv[argv.index("--out") + 1]) if "--out" in argv else tempfile.mkdtemp(prefix="cm0102-hold-logs-")
    os.makedirs(out, exist_ok=True)
    if "--again" in argv:          # compares the saves of an earlier --out once more
        runs = {n: (n, 0, os.path.join(out, n + ".sav"), {"held": 2, "very slow": 2}.get(n, 1), 1, s) for n, s in SPEEDS.items()}
        return compare({n: r for n, r in runs.items() if os.path.exists(r[2])})
    with concurrent.futures.ThreadPoolExecutor(os.cpu_count() or 2) as pool:
        runs = {r[0]: r for r in pool.map(lambda name: play(program, game, save, name, out), SPEEDS)}
    for name, code, kept, took, ticks, speed in runs.values():
        print(f"{name}: code {code}, {took:.0f} s, {ticks} ticks of the match noted, Commentary Speed {speed}, {'saved' if kept else 'NO SAVE'}")
    if not all(r[2] and r[4] and r[5] == SPEEDS[r[0]] for r in runs.values()):
        print(f"NONE: a run without a match, a save or its speed, logs in {out}")
        return 3
    return compare(runs)


def compare(runs):
    files = {name: smoke_run.save_files(r[2]) for name, r in runs.items()}
    bad = False
    for name, than in (("again", "plain"), ("held", "plain"), ("very slow", "medium")):
        if name not in files or than not in files:
            print(f"NONE {name}")
            return 3
        a, b = files[than], files[name]
        differ = sorted(n for n in set(a) | set(b) if a.get(n) != b.get(n))
        if name == "very slow" and "human_manager.dat" in differ:
            pairs = [p for p in zip(a["human_manager.dat"][0], b["human_manager.dat"][0]) if p[0] != p[1]]
            if pairs == [(SPEEDS[than], SPEEDS[name])]:
                differ.remove("human_manager.dat")
        parts = {n: moved(a[n][0], b[n][0]) if n in a and n in b else None for n in differ}
        fails = [n for n, shifts in parts.items() if name == "again" or not shifts]
        words = ", ".join(f"{n} {sum(p.values())} words by {' and '.join(hex(by) for by in p)}" for n, p in parts.items() if p)
        print(f"{'FAIL' if fails else 'ok  '} {name} against {than}: {', '.join(fails[:8]) or (f'the same but for heap addresses: {words}' if words else 'the same save')}")
        bad |= bool(fails)
    for name, than in (("held", "plain"), ("very slow", "medium")):
        if runs[name][3] < runs[than][3] * 1.2:
            print(f"FAIL {name} took no longer than {than}")
            bad = True
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
