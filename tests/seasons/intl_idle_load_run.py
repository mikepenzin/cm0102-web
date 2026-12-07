#!/usr/bin/env python3
"""Finals that wait for the idle year 2200 move to their next edition at load, and real editions of 2200 stay
(issue 207, src/recomp_rt/win/season_intl.c repair_idle).

Usage:
    python3 tests/seasons/intl_idle_load_run.py <cm0102_recomp> <game folder> [--keep <folder>]

Case idle. The save: RECOMP_INTL_IDLE_SAVE, else test-fixtures/intl-idle-2028.sav, the July 2028 save of a Tier A
game (the 3.9.68 data, start 2026, all nations, changing rules on, seed 1; tests/seasons/soak_run.py with
RECOMP_TIER_A=1). Its World Cup holds 2030, the Africa Cup of Nations 2029 and the Asian Cup 2031, none drawn yet,
and its Confederations Cup holds 2999. The run writes 2200 into the year +0x40 of these three finals (the state of a
build of 0.6.1 or older, whose finals waited for 2200 after their table), loads the copy, plays 3 days and saves.
Up to 0.7.3 the load moved a final at 2200 only when the Confederations Cup waited at 2200 too. A save whose
Confederations Cup held another year kept its finals at 2200 for good: the World Cup draw on 27 December 2199 and
only friendlies (issue 207, a 0.7.2 game in February 2035). The checks: the log says each of the three moved ("held
2200, now its edition of"), the three hold the World Cup 2030, the Africa Cup of Nations 2029 and the Asian Cup 2031,
and the draw check of tests/seasons/future/history_check.py (draw-date) finds no fault in the new save.

Case real. The save: RECOMP_INTL_REAL_SAVE, else test-fixtures/intl-real-2196.sav, a new game of the date jump
(RECOMP_DATE_JUMP=1, RECOMP_TIER_A=1, start 2196, England, changing rules on, seed 1) saved on day 327 of 2196. Its
Copa America, Olympics, OFC Nations Cup and Euro hold 2200, their real next edition (2028 + 4k) after the season pass
of 2196. The run loads it, plays 3 days and saves. The checks: no "held 2200" line, and the four still hold 2200.

Both cases: no message box and exit code 0. On a failure the new save stays in the --keep folder (after-load.sav, and
for case idle idle.sav, the save with the finals at 2200).
"""
import os
import re
import shutil
import struct
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "future"))
sys.path.insert(0, os.path.join(ROOT, "tools", "save"))
import soak_run  # noqa: E402
import history_check  # noqa: E402
import savfile  # noqa: E402

FIXTURES = "/Users/max/Projects/cm0102/test-fixtures"
IDLE = 2200
# Case idle: the finals made to wait, by the name of their save part, and the edition each must hold after the load.
FINALS = {"FIFA World Cup": 2030, "Africa Cup of Nations": 2029, "AFC Asian Cup": 2031}
# Case real: the finals whose real next edition is 2200 in the save of 2196.
REAL = {"Copa América": IDLE, "Football at the Summer Olympics": IDLE, "OFC Men's Nations Cup": IDLE,
        "UEFA European Championship": IDLE}
MOVED = re.compile(r"recomp: season intl: a save of 0\.6\.1 or older: (\w+) held 2200, now its edition of (\d+)")
CLASSES = {"world_cup": "FIFA World Cup", "african_nations": "Africa Cup of Nations", "asia_nations": "AFC Asian Cup"}


def make_idle(src, dst):
    """Writes the save src with the year of each final of FINALS at IDLE to dst. Returns the parts changed."""
    sav = savfile.Sav(src)
    changed = []
    for m in sav.real_members():
        part = re.match(r"^(.*)_\d+\.tmp$", m.name)
        if not part or part.group(1) not in FINALS:
            continue
        data = bytearray(sav.read_member(m.name))
        found = next((d for d in history_check.DRAW.finditer(bytes(data))
                      if 1900 < struct.unpack_from("<h", d.group(4))[0] < 3000), None)    # as history_check.Game
        if not found:
            continue
        struct.pack_into("<h", data, found.start(4), IDLE)
        sav.write_member(m.name, bytes(data))
        changed.append(part.group(1))
    sav.save(dst)
    return changed


def load(argv, keep, name, save, want, moves):
    """Loads save, plays 3 days and saves; [failures]. want: competition name -> year after the load; moves: the
    log must say that exactly these moved (CLASSES names), to their year in want."""
    work = os.path.join(keep, name)
    o = {"program": os.path.abspath(argv[1]), "game": os.path.abspath(argv[2]), "last": 2300, "seed": 1, "rules": "on",
         "database": None, "timeout": 3600}
    code, took, box = soak_run.load_leg(o, work, save, 3)
    log = open(os.path.join(work, "stderr.txt"), encoding="latin-1").read()
    fails = [f"{name}: message box: {box}"] if box else [f"{name}: exit code {code}"] if code != 0 else []
    moved = {CLASSES.get(c, c): int(y) for c, y in MOVED.findall(log)}
    if moved != {n: want[n] for n in moves}:
        fails.append(f"{name}: the log moves {moved or 'nothing'}, not {({n: want[n] for n in moves}) or 'nothing'}")
    out = os.path.join(work, "user", soak_run.smoke_run.SAVE_NAME)
    if not os.path.exists(out):
        fails.append(f"{name}: no save after the load (exit code {code})")
    else:
        game = history_check.Game(out)
        held = {game.comps[cid]["name"]: d[0] for cid, d in game.draws.items()}
        fails += [f"{name}: {n} holds {held.get(n)}, not {y}" for n, y in want.items() if held.get(n) != y]
        rules = history_check.Rules(os.path.join(HERE, "future", "competitions.tsv"),
                                    os.path.join(HERE, "future", "history_names.tsv"))
        fails += [f"{name}: {c} {n} {y}: {d}" for c, n, y, d in history_check.draw_dates(game, rules)]
        if fails:
            shutil.move(out, os.path.join(keep, f"{name}-after-load.sav"))     # the evidence of a failure stays
    shutil.rmtree(os.path.join(work, "user"), ignore_errors=True)
    print(f"{'ok  ' if not fails else 'FAIL'}  intl idle load, case {name}: loaded and saved in {took:.0f} s")
    return fails


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    keep = os.path.abspath(soak_run.arg(argv, "--keep")) if "--keep" in argv else tempfile.mkdtemp(prefix="intl-idle-")
    saves = {"idle": os.environ.get("RECOMP_INTL_IDLE_SAVE", os.path.join(FIXTURES, "intl-idle-2028.sav")),
             "real": os.environ.get("RECOMP_INTL_REAL_SAVE", os.path.join(FIXTURES, "intl-real-2196.sav"))}
    for name, save in saves.items():
        if not os.path.isfile(save):
            print(f"intl_idle_load_run.py: no save {save}")
            return 2
        if os.path.exists(os.path.join(keep, name)):
            print(f"intl_idle_load_run.py: {os.path.join(keep, name)} exists; use a new --keep folder")
            return 2
    os.makedirs(keep, exist_ok=True)
    idle = os.path.join(keep, "idle.sav")
    changed = make_idle(saves["idle"], idle)
    fails = [f"idle: {n}: no part with its year in the save" for n in FINALS if n not in changed]
    fails += load(argv, keep, "idle", idle, FINALS, FINALS)
    if not fails:
        os.remove(idle)
    fails += load(argv, keep, "real", saves["real"], REAL, ())
    for f in fails:
        print("FAIL  " + f)
    print(f"{'ok  ' if not fails else 'FAIL'}  intl idle load: {', '.join(changed)} set to {IDLE} moved, the real "
          f"editions of {IDLE} stayed (work folder {keep})")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
