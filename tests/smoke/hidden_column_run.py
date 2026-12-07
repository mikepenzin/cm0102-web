#!/usr/bin/env python3
"""The 4th column of hidden attributes on the player profile (option hidden_attributes, this fork's column; the browser
shows it, a native build with RECOMP_HIDDEN_COLUMN=1: src/recomp_rt/win/groups.c column_mode).

Usage:
    python3 tests/smoke/hidden_column_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal): the manager's menu, Arsenal Squad, Vieira's profile.
Four runs, attribute_groups on and off, each with hidden_attributes on and off (RECOMP_COLOUR_LOG=1 logs each value
label of the profile, columns.c). With the option on the profile has the eleven hidden values more (Adaptability to
Versatility, each 1 to 20 for a player of the manager's own club), with the groups and without; off, the same labels
as the profile had before the column (the run off of the same groups). The option changes no game decision: the
same-save runs hidden-on and hidden-off (smoke_run.py) show it with the column on.
"""
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures", "fixtures.py")
STEPS = ["1000 click 45 165",                   # the manager's menu
         "2500 click 150 156 | 199 203",        # Arsenal Squad
         "6000 click 210 369 | 336 492",        # Vieira
         "9000 dump {d}/profile.bmp", "9500 quit"]
VALUE = re.compile(r'recomp: profile value "([^"]*)" colour')


def run(program, game, work, extra, groups, hidden):
    name = f"groups-{groups}-hidden-{hidden}"
    out = os.path.join(work, name)
    path = os.path.join(work, name + ".steps")
    with open(path, "w") as f:
        f.write("\n".join(STEPS) + "\n")
    env = dict(os.environ, RECOMP_COLOUR_LOG="1", RECOMP_HIDDEN_COLUMN="1")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "start.sav", path, out, *extra,
                        "--set", f"attribute_groups={groups}", "--set", f"hidden_attributes={hidden}"],
                       env=env, capture_output=True, text=True)
    log_path = os.path.join(out, "stderr.txt")
    log = open(log_path, errors="replace").read() if os.path.exists(log_path) else ""
    return name, r.returncode, [t for t in VALUE.findall(log) if t.strip()]


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    cases = [(g, h) for g in ("on", "off") for h in ("on", "off")]
    with tempfile.TemporaryDirectory(prefix="cm0102-hidden-column-") as work:
        with ThreadPoolExecutor(4) as ex:
            got = {(g, h): r for (g, h), r in zip(cases, ex.map(lambda c: run(program, game, work, argv[3:], *c), cases))}
    checks = [("every run ends well", all(r[1] == 0 for r in got.values()),
               ", ".join(f"{r[0]} {r[1]}" for r in got.values()))]
    for g in ("on", "off"):
        on, off = got[(g, "on")][2], got[(g, "off")][2]
        checks.append((f"groups {g}: the profile has the eleven hidden values more with hidden_attributes on",
                       len(off) >= 25 and len(on) == len(off) + 11, f"{len(off)} and {len(on)} values"))
        numbers = [t.strip() for t in on]
        checks.append((f"groups {g}: every value of the profile with the column is 1 to 20",
                       bool(numbers) and all(t.isdigit() and 1 <= int(t) <= 20 for t in numbers if t.isdigit()), ""))
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("hidden column: all ok" if ok else "hidden column: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
