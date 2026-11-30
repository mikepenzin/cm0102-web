#!/usr/bin/env python3
"""Staff attribute colours: a non-player's profile (managers, coaches, scouts, physios) colours its attribute
numbers as the player profile does (columns.c, call site staff_value 0x87afc9 in 0x87a510).

Usage:
    python3 tests/smoke/staff_colours_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

Two runs, attribute_scheme green and red. Each loads prematch.sav (tests/fixtures, classic mode), opens Find,
Non-Player, searches "Arteta" and opens Mikel Arteta's profile. The runtime logs the text and colour of each
value label of it (RECOMP_COLOUR_LOG=1). Every value that is a whole number 1 to 20 must have the colour of its
band (green: 1 to 5 red, 6 to 10 amber, 11 to 15 light green, 16 to 20 bright green; red turns them round), at
least 10 of them; a value that is text (his coaching style) keeps the game's own colour.
"""
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
STEPS = ["1000 click 45 300", "2500 click 140 331", "6000 type Arteta", "8000 press return",
         "11000 click 180 231", "15000 dump {d}/staff.bmp", "16000 quit"]
COLOUR = [(5, 0xFA8A), (10, 0xFD84), (15, 0xA70C), (20, 0x37E6)]     # columns.c COLOUR_*, written again
VALUE = re.compile(r'recomp: staff value "([^"]*)" colour (0x[0-9a-f]+)')


def band(v, red):
    if red:
        v = 21 - v
    return next(c for top, c in COLOUR if v <= top)


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    extra = argv[3:]
    ok = True
    with tempfile.TemporaryDirectory(prefix="cm0102-staff-colours-") as work:
        steps = os.path.join(work, "steps")
        with open(steps, "w") as f:
            f.write("\n".join(STEPS) + "\n")
        for scheme in ("green", "red"):
            out = os.path.join(work, scheme)
            r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "prematch.sav", steps, out, *extra,
                                "--set", f"attribute_scheme={scheme}"], env=dict(os.environ, RECOMP_COLOUR_LOG="1"),
                               capture_output=True, text=True)
            log = open(os.path.join(out, "stderr.txt"), errors="replace").read() if os.path.exists(os.path.join(out, "stderr.txt")) else ""
            values = VALUE.findall(log)
            numbers = [(t, int(c, 16)) for t, c in values if t.strip().isdigit() and 1 <= int(t) <= 20]
            wrong = [(t, hex(c)) for t, c in numbers if c != band(int(t), scheme == "red")]
            texts = [(t, c) for t, c in values if not t.strip().isdigit()]
            good = r.returncode == 0 and len(numbers) >= 10 and not wrong and all(int(c, 16) not in dict(COLOUR).values() for _, c in texts)
            print(f"{'ok  ' if good else 'FAIL'} {scheme}: {len(numbers)} values in their colours"
                  f"{'' if not wrong else f', wrong: {wrong}'}{'' if r.returncode == 0 else f', code {r.returncode}'}")
            ok &= good
    print("staff colours: all ok" if ok else "staff colours: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
