#!/usr/bin/env python3
"""The Coaches panel of the training screen frees its edited copy once (src/recomp_rt/win/coaches_panel.c).

Usage:
    python3 tests/smoke/coaches_panel_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>]

Each run loads prematch.sav (tests/fixtures, classic mode), opens the manager menu, the club's squad, Training,
Coaches, and presses OK on the panel. Three runs:
- plain: OK as a player presses it once: no line of the fix, the game goes on;
- freed: RECOMP_TEST_COACHES_FREED=1 frees the panel's copy before the handler, as the first of two clicks would:
  the fix closes the panel, the game goes on;
- keep: the same with the fix off (RECOMP_COACHES_PANEL=keep): the original frees the copy a second time and the
  runtime stops the game, as in the player's report (caller 0x8bb0da). This run shows the test reaches the fault.
"""
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, "..", "fixtures", "fixtures.py")
STEPS = ["1000 click 45 165", "2500 click 150 156", "6000 click 307 527", "8000 click 592 135",
         "10000 click 680 434", "13000 dump {d}/after.bmp", "14000 quit"]


def run(program, game, work, extra, name, env):
    out = os.path.join(work, name)
    steps = os.path.join(work, "steps")
    with open(steps, "w") as f:
        f.write("\n".join(STEPS) + "\n")
    r = subprocess.run([sys.executable, FIXTURES, "play", program, game, "prematch.sav", steps, out, *extra],
                       env=dict(os.environ, **env), capture_output=True, text=True)
    path = os.path.join(out, "stderr.txt")
    log = open(path, errors="replace").read() if os.path.exists(path) else ""
    return r.returncode, log


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    extra = argv[3:]
    with tempfile.TemporaryDirectory(prefix="cm0102-coaches-") as work:
        code_plain, plain = run(program, game, work, extra, "plain", {})
        code_freed, freed = run(program, game, work, extra, "freed", {"RECOMP_TEST_COACHES_FREED": "1"})
        code_keep, keep = run(program, game, work, extra, "keep", {"RECOMP_TEST_COACHES_FREED": "1",
                                                                   "RECOMP_COACHES_PANEL": "keep"})
    checks = [
        ("plain: OK once, the game goes on, the fix does not act", code_plain == 0 and "coaches panel" not in plain
         and "free of" not in plain, f"code {code_plain}"),
        ("freed: the fix closes the panel, the game goes on", code_freed == 0 and "is freed already: the panel closes" in freed
         and "free of" not in freed, f"code {code_freed}"),
        ("keep: without the fix the copy is freed twice (caller 0x8bb0da) and the game stops",
         code_keep != 0 and "caller 0x8bb0da" in keep, f"code {code_keep}"),
    ]
    ok = True
    for what, good, detail in checks:
        print(f"{'ok  ' if good else 'FAIL'} {what}: {detail}")
        ok &= good
    print("coaches panel: all ok" if ok else "coaches panel: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
