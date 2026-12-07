#!/usr/bin/env python3
"""The player profile's attribute table fits without a scrollbar (a player's report of 7 December 2026: "all the stats
used to be in one view"), in widescreen with the text size normal and large, attribute groups on and off, and the 4th
column of hidden attributes on and off (the browser's form: RECOMP_HIDDEN_COLUMN=1, src/recomp_rt/win/groups.c).

Usage:
    python3 tests/smoke/profile_fit_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--keep <folder>]

start.sav (tests/fixtures; Test Smoke at Arsenal): the manager's menu, Arsenal Squad, a player, his profile, in
widescreen. The scrollbar of the attribute table stands at the right edge of the table (x 1225..1250, y 215..470 of
the 1280x800 picture); its thumb and arrows are light grey. Without a scrollbar the strip has none. Each of the eight
runs must have fewer than 20 such pixels there.
"""
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures", "fixtures.py")
# Widescreen positions (fixtures.py play does not scale the extra steps): the manager's menu, Arsenal Squad, a player.
STEPS = ["1000 click 72 220", "2500 click 199 203", "6000 click 336 492", "9000 dump {d}/profile.bmp", "9500 quit"]
STRIP = (1225, 215, 1250, 470)


def scrollbar_pixels(path):
    from PIL import Image
    im = Image.open(path).convert("RGB")
    n = 0
    for x in range(STRIP[0], STRIP[2]):
        for y in range(STRIP[1], STRIP[3]):
            r, g, b = im.getpixel((x, y))
            n += abs(r - g) < 12 and abs(g - b) < 12 and r > 150
    return n


def run(program, game, work, extra, size, groups, hidden):
    name = f"text-{size}-groups-{groups}-hidden-{hidden}"
    out = os.path.join(work, name)
    path = os.path.join(work, name + ".steps")
    with open(path, "w") as f:
        f.write("\n".join(STEPS) + "\n")
    env = dict(os.environ, RECOMP_HIDDEN_COLUMN="1")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "start.sav", path, out, "--mode", "widescreen", *extra,
                        "--set", f"text_size={size}", "--set", f"attribute_groups={groups}", "--set", f"hidden_attributes={hidden}"],
                       env=env, capture_output=True, text=True)
    shot = os.path.join(out, "profile.bmp")
    return name, r.returncode, scrollbar_pixels(shot) if os.path.exists(shot) else -1, shot


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    rest = argv[3:]
    keep = None
    if "--keep" in rest:
        i = rest.index("--keep")
        keep = os.path.abspath(rest[i + 1])
        rest = rest[:i] + rest[i + 2:]
    cases = [(s, g, h) for s in ("normal", "large") for g in ("on", "off") for h in ("on", "off")]
    ok = True
    with tempfile.TemporaryDirectory(prefix="cm0102-profile-fit-") as work:
        with ThreadPoolExecutor(4) as ex:
            results = list(ex.map(lambda c: run(program, game, work, rest, *c), cases))
        for name, code, pixels, shot in results:
            good = code == 0 and 0 <= pixels < 20
            print(f"{'ok  ' if good else 'FAIL'} {name}: the attribute table has no scrollbar"
                  f"{'' if good else f' (code {code}, {pixels} scrollbar pixels)'}")
            ok &= good
            if keep and os.path.exists(shot):
                os.makedirs(keep, exist_ok=True)
                shutil.copy(shot, os.path.join(keep, name + ".bmp"))
    print("profile fit: all ok" if ok else "profile fit: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
