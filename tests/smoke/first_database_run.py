"""The Database size of a first start (src/recomp_rt/win/first_database.c): Normal in the browser, the original's Minimum
on a PC, and a size that game.cfg holds stays.

  python3 tests/smoke/first_database_run.py <cm0102_recomp> <game folder> [--out <folder>]

RECOMP_FIRST_DATABASE=normal gives a PC build the browser's default. Each run starts at the Game Settings box of a first
start, presses Ok (a click on the row or on Reset before it, where the run says so) and reads the size in the game.cfg
that the box writes (the low 3 bits of the word at 4: 1 Normal, 2 Minimum, 4 Maximum). The runs with a game.cfg open the
box from the menu.
"""
import argparse
import os
import struct
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke_run

NAMES = {1: "Normal", 2: "Minimum", 4: "Maximum"}
ROW = {1: "444 318", 2: "523 318", 4: "601 318"}
RESET, OK = "662 128", "662 524"


def cfg_word(user):
    with open(os.path.join(user, "game.cfg"), "rb") as f:
        return struct.unpack_from("<I", f.read(8), 4)[0]


def light_pixels(path):
    """The light pixels of the strip under the rows of the Game Settings box, where the line about Maximum goes."""
    with open(path, "rb") as f:
        data = f.read()
    start, = struct.unpack_from("<I", data, 10)
    w, h, _, bits = struct.unpack_from("<iiHH", data, 18)
    step, line = bits // 8, (w * (bits // 8) + 3) // 4 * 4
    count = 0
    for y in range(492, 508):
        at = start + (h - 1 - y if h > 0 else y) * line
        for x in range(165, 734):
            b, g, r = data[at + x * step:at + x * step + 3]
            count += b > 120 and g > 120 and r > 120
    return count


def play(a, name, steps, size=None, cfg=None):
    run = os.path.join(a.out, name)
    user = os.path.join(run, "user")
    os.makedirs(user)
    os.makedirs(os.path.join(run, "home"))
    with open(os.path.join(user, "settings.txt"), "w") as f:
        f.write("display = classic\ndatabase = 3.9.68\n")
    if cfg:
        with open(os.path.join(user, "game.cfg"), "wb") as f:
            f.write(cfg)
    env = dict(os.environ, HOME=os.path.join(run, "home"), SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy",
               RECOMP_NO_BOX="1", RECOMP_SCREEN_LOG="1", RECOMP_USER_DIR=user, RECOMP_FIXED_CLOCK="1",
               RECOMP_IDLE_COUNT="1", RECOMP_SCRIPT="; ".join(s.format(d=run) for s in steps))
    env.pop("RECOMP_FIRST_DATABASE", None)
    if size:
        env["RECOMP_FIRST_DATABASE"] = size
    r = subprocess.run([a.program, "--game", a.game, "-seed", "1"], env=env, capture_output=True, text=True,
                       errors="replace", timeout=600)
    with open(os.path.join(run, "log.txt"), "w") as f:
        f.write(r.stderr)
    return user, r.stderr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--out")
    a = ap.parse_args()
    a.program, a.game = os.path.abspath(a.program), os.path.abspath(a.game)
    a.out = os.path.abspath(a.out) if a.out else tempfile.mkdtemp(prefix="first-database-")
    os.makedirs(a.out, exist_ok=True)
    fails = 0

    def check(name, ok, detail):
        nonlocal fails
        fails += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}: {detail}")

    start = ["1000 click 400 300"]                        # the intro
    box = start + ["wait screen:0x823950", "1000 dump {d}/box.bmp"]
    done = [f"3500 click {OK}", "wait setup", "1000 quit"]
    first = {"pc": (None, [], 2), "browser": ("normal", [], 1),
             "browser, Minimum chosen": ("normal", [f"2000 click {ROW[2]}"], 2),
             "browser, Maximum chosen": ("normal", [f"2000 click {ROW[4]}"], 4),
             "browser, a device with Maximum": ("maximum", [], 4),
             "browser, Reset": ("normal", [f"1500 click {ROW[4]}", f"2500 click {RESET}"], 1)}
    words, cfgs = {}, {}
    for name, (size, clicks, want) in first.items():
        user, _ = play(a, name.replace(", ", "-").replace(" ", "-"), box + clicks + done, size)
        words[name] = cfg_word(user)
        cfgs[name] = open(os.path.join(user, "game.cfg"), "rb").read()
        check(f"first start, {name}", words[name] & 7 == want, NAMES.get(words[name] & 7, hex(words[name])))
    shows = {n: light_pixels(os.path.join(a.out, n.replace(", ", "-").replace(" ", "-"), "box.bmp")) for n in first}
    check("the line about Maximum is in the box of a browser's first start, not on a PC",
          shows["pc"] == 0 and all(v > 300 for n, v in shows.items() if n != "pc"), shows)
    check("only the size differs", words["pc"] ^ words["browser"] == 3, f"{words['pc']:#x} and {words['browser']:#x}")

    # A later start with the browser's default: the size of game.cfg stays (the menu's Game Settings, Ok).
    for name in ("pc", "browser, Maximum chosen"):
        user, _ = play(a, "later-" + name.replace(", ", "-").replace(" ", "-"),
                       start + ["wait setup", "1000 dump {d}/menu.bmp", "1500 click 522 304", "wait screen:0x823950", "1000 dump {d}/box.bmp", f"2000 click {OK}", "wait setup", "1000 quit"],
                       "normal", cfgs[name])
        check(f"a later start with {NAMES[words[name] & 7]} saved", cfg_word(user) == words[name],
              NAMES.get(cfg_word(user) & 7, "?"))
        light = light_pixels(os.path.join(a.out, "later-" + name.replace(", ", "-").replace(" ", "-"), "box.bmp"))
        check("  and its box has no line: this player started before", light == 0, light)
    print("pictures and logs in", a.out)
    print("first database check:", f"{fails} failed" if fails else "all ok")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
