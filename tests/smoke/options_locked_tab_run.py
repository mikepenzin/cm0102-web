#!/usr/bin/env python3
"""A tab of the game's Options box whose rows are all in early access, for a player they are not open to yet
(docs/codereview/2026-12-05-board-veto.md, C14).

Usage:
    python3 tests/smoke/options_locked_tab_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

start.sav (tests/fixtures, classic mode): the side bar's Game Options, Bosman Edition Options, the Transfers tab, whose
one row is board_allows_any_fee. Two runs:
- locked (RECOMP_TEST_OPTION_LOCK=board_allows_any_fee, as the page locks it for a player below Club Legend during its
  early access, web_options.c): the row is left out (log "left out (early access)"), and the tab shows a line in its
  place: light text below the tabs, and the log line "options box: tab 5 has no row open to this player yet".
- open: the row, and no such line.
"""
import os
import subprocess
import sys
import tempfile

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures", "fixtures.py")
STEPS = ["1000 click 45 344", "wait popup", "1000 click 175 417 | 225 525", "wait options",
         "1000 click 460 155",                    # the Transfers tab (options_screen.c: x 420..500)
         "2000 dump {d}/box.bmp", "2500 quit"]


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
    empty_line = "options box: tab 5 has no row open to this player yet"
    checks = [
        ("both runs end well", code_l == 0 and code_o == 0, f"codes {code_l}, {code_o}"),
        ("locked: the row is left out", "board_allows_any_fee left out (early access)" in log_l, ""),
        ("locked: the tab shows a line in place of its rows", empty_line in log_l and px_l > 200, f"{px_l} light pixels"),
        ("open: the row, and no such line", "left out" not in log_o and empty_line not in log_o and px_o > 200,
         f"{px_o} light pixels"),
    ]
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}{': ' + detail if detail else ''}")
        ok &= good
    print("locked tab: all ok" if ok else "locked tab: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
