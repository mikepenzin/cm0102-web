#!/usr/bin/env python3
"""Attributes above 20 (option uncapped_attributes, uncap.c): a player's profile shows the values the game caps at 20.

Usage:
    python3 tests/smoke/uncap_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

Two runs, the option off and on. Each loads prematch.sav (tests/fixtures, classic mode, a 2025/26 database), opens
Find, Player, searches "Haaland" and opens his profile. The runtime logs the text and colour of each value label
(RECOMP_COLOUR_LOG=1, columns.c). Off: no value above 20 (the original). On: at least one value above 20, each in
light blue (columns.c COLOUR_ABOVE), and the values that are not above 20 are those of the run off, in their
band colours. The same-save runs uncap-on and uncap-off (smoke_run.py) show the game itself does not change.
"""
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
STEPS = ["1000 click 45 300", "2500 click 140 352", "6000 type Haaland", "8000 press return",
         "11000 click 180 208", "15000 dump {d}/profile.bmp", "16000 quit"]
BLUE = 0x5D7F
VALUE = re.compile(r'recomp: profile value "([^"]*)" colour (0x[0-9a-f]+)')


def values(program, game, work, extra, on):
    out = os.path.join(work, "on" if on else "off")
    steps = os.path.join(work, "steps")
    with open(steps, "w") as f:
        f.write("\n".join(STEPS) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "prematch.sav", steps, out, *extra,
                        "--set", f"uncapped_attributes={'on' if on else 'off'}"],
                       env=dict(os.environ, RECOMP_COLOUR_LOG="1"), capture_output=True, text=True)
    path = os.path.join(out, "stderr.txt")
    log = open(path, errors="replace").read() if os.path.exists(path) else ""
    return r.returncode, [(t, int(c, 16)) for t, c in VALUE.findall(log) if t.strip().isdigit()]


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    extra = argv[3:]
    with tempfile.TemporaryDirectory(prefix="cm0102-uncap-") as work:
        code_off, off = values(program, game, work, extra, False)
        code_on, on = values(program, game, work, extra, True)
    checks = [
        ("both runs end well", code_off == 0 and code_on == 0, f"codes {code_off}, {code_on}"),
        ("the profile shows its values", len(off) >= 25 and len(on) == len(off), f"{len(off)} and {len(on)} values"),
        ("off: no value above 20", all(int(t) <= 20 for t, _ in off), ""),
        ("on: values above 20, each in blue", any(int(t) > 20 for t, _ in on) and all(c == BLUE for t, c in on if int(t) > 20),
         ", ".join(t for t, _ in on if int(t) > 20)),
        ("on: each value above 20 is a 20 of the run off; the others as off, in their colours",
         len(on) == len(off) and all((a == b) if int(a[0]) <= 20 else b[0] == "20" for a, b in zip(on, off)), ""),
    ]
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("uncap: all ok" if ok else "uncap: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
