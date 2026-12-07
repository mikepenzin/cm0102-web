#!/usr/bin/env python3
"""A row of the game's Options box in early access, for a player it is not open to yet (first for the Transfers tab,
docs/codereview/2026-12-05-board-veto.md, C14; since 0.8.1 this fork's options sit on the Squads tab, which scrolls).

Usage:
    python3 tests/smoke/options_locked_tab_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

start.sav (tests/fixtures, classic mode): the side bar's Game Options, Bosman Edition Options, the Squads tab, scrolled
to its end, where board_allows_any_fee ("Any fee") is. Two runs:
- locked (RECOMP_TEST_OPTION_LOCK=board_allows_any_fee, as the page locks it for a player below Club Legend during its
  early access, web_options.c): the row is left out (log "left out (early access)").
- open: no row is left out.
"""
import os
import subprocess
import sys
import tempfile

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures", "fixtures.py")
STEPS = ["1000 click 45 344", "wait popup", "1000 click 175 417 | 225 525", "wait options",
         "1000 click 375 155",                    # the Squads tab (options_screen.c: x 315..435)
         *[f"{1500 + 200 * k} click 721 470" for k in range(15)],   # the strip's arrow down, to the last rows
         "5000 dump {d}/box.bmp", "5500 quit"]


def light_pixels(path):
    """Pixels of light text in the first row's place, below the tabs (x 160..729, y 176..208)."""
    from PIL import Image
    img = Image.open(path).convert("RGB")
    return sum(1 for y in range(176, 209) for x in range(160, 730) if min(img.getpixel((x, y))) > 150)


def run(program, game, work, extra, locked):
    out = os.path.join(work, "locked" if locked else "open")
    path = os.path.join(work, "box.steps")
    with open(path, "w") as f:
        f.write("\n".join(STEPS) + "\n")
    env = dict(os.environ)
    env.pop("RECOMP_TEST_OPTION_LOCK", None)
    if locked:
        env["RECOMP_TEST_OPTION_LOCK"] = "board_allows_any_fee"
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "start.sav", path, out, *extra],
                       env=env, capture_output=True, text=True)
    log_path = os.path.join(out, "stderr.txt")
    log = open(log_path, errors="replace").read() if os.path.exists(log_path) else ""
    box = os.path.join(out, "box.bmp")
    return r.returncode, log, light_pixels(box) if os.path.exists(box) else -1


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    with tempfile.TemporaryDirectory(prefix="cm0102-locked-tab-") as work:
        code_l, log_l, px_l = run(program, game, work, argv[3:], True)
        code_o, log_o, px_o = run(program, game, work, argv[3:], False)
    checks = [
        ("both runs end well", code_l == 0 and code_o == 0, f"codes {code_l}, {code_o}"),
        ("both runs built the Squads tab", "options box built, tab 4" in log_l and "options box built, tab 4" in log_o, ""),
        ("locked: the row is left out", "board_allows_any_fee left out (early access)" in log_l, ""),
        ("open: no row is left out", "left out" not in log_o, ""),
    ]
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("locked tab: all ok" if ok else "locked tab: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
