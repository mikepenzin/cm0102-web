#!/usr/bin/env python3
"""Saved games on the eve of a cup tie, for web/test/matchcup-check.mjs: extra time, a penalty shoot-out, two legs.

    python3 tests/fixtures/cup_eves.py <cm0102_recomp> <game folder> <out folder> [super] [shield] [legs] [league]

No name makes all four, one after the other. Each is a new game with the steps of the smoke run, on holiday until shortly before the tie, back, and Continue Game
until the day before; then the runtime saves (RECOMP_SAVE_AFTER_DAYS). -seed 1 and the test clock, so the same engine and game files give the same save.

    super   Liverpool, the Super Cup against FC Bayern: level after 90 minutes, extra time, then penalties
    shield  Man Utd, the Charity Shield against Liverpool: level after 90 minutes, straight to penalties
    legs    Liverpool, the Champions Cup's third qualifying round, second leg
    league  Northampton, the League Cup's first round, one leg

The saves hold the original's data: they stay outside git.
"""
import os
import shutil
import sys
import tempfile

import fixtures
import smoke_run

# The club's row on Select Team, the day to come back from holiday, and the days from the new game to the save.
EVES = {
    "super": ("480 252", "23.8.01", 41),
    "shield": ("480 297", "8.8.01", 28),
    "legs": ("480 252", "19.8.01", 38),
    "league": ("155 362", "19.8.01", 37),
}


def play(program, game, out, steps, days, start=None):
    with tempfile.TemporaryDirectory(prefix="cm0102-eve-") as work:
        user = os.path.join(work, "user")
        os.makedirs(user)
        if start:
            shutil.copyfile(start, os.path.join(user, "start.sav"))
        fixtures.write_settings(user, "classic", [("changing_rules", "off")])
        r, took = fixtures.run(program, game, "classic", user, smoke_run.scaled_steps("classic", work, steps), {"RECOMP_SAVE_AFTER_DAYS": str(days)}, 1500)
        save = os.path.join(user, smoke_run.SAVE_NAME)
        if r.returncode != 0 or not os.path.exists(save):
            print(r.stderr[-1500:])
            raise SystemExit(f"FAIL: no saved game for {out} (code {r.returncode})")
        shutil.copyfile(save, out)
        return took


def make(program, game, folder, name):
    club, back, days = EVES[name]
    new = [s for s in smoke_run.STEPS if "dump" not in s]
    new = new[:new.index("wait first-news") + 1] + ["600000 quit"]
    k = new.index("1000 click 155 163")
    new[k:k + 1] = ["1000 click 768 400", "2500 click " + club]          # the list one page down, and the club
    holiday = ["1500 click 45 165", "wait popup", "1000 click 150 427", "wait screen:0x6b2d80", "1000 click 705 572", f"wait day:{back} 600000",
               "300 click 45 165", "2300 click 705 572"]                  # the manager's name while on holiday: back?, Yes
    on = ["wait continue 3000", "150 press space"] * 420
    with tempfile.TemporaryDirectory(prefix="cm0102-eve-") as work:
        first = os.path.join(work, "start.sav")
        took = play(program, game, first, new, 0)
        out = os.path.join(folder, f"eve-{name}.sav")
        took += play(program, game, out, fixtures.LOAD_STEPS + holiday + ["4500 move 400 300"] + on + ["3000 quit"], days, first)
    print(f"saved {out} in {took:.0f} s", flush=True)


if __name__ == "__main__":
    if len(sys.argv) < 4 or any(n not in EVES for n in sys.argv[4:]):
        print(__doc__)
        raise SystemExit(2)
    os.makedirs(sys.argv[3], exist_ok=True)
    for which in sys.argv[4:] or EVES:
        make(os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3]), which)
