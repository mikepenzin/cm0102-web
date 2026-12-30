#!/usr/bin/env python3
"""The level of a recurring injury at the start of a career (F175, src/recomp_rt/win/injury_init.c).

python3 tests/smoke/injury_levels_run.py <cm0102_recomp> <game folder> [<start season>...]

A new game gives about one player in fifty a recurring injury. Its level (+0x13 of his record in injury.dat) was what the
memory held before: below 0 or above 100, where a new game has 0 or a small number. The level counts in the chance of the
next injury (0x62b97c). Each new game here must have a recurring injury, and every level from 0 to 20."""
import collections, os, shutil, struct, subprocess, sys, tempfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
MERGE = os.path.join(ROOT, "tools", "research", "merge_leagues")
sys.path[:0] = [MERGE, os.path.join(ROOT, "tools", "save")]
import savio

RECORD, TYPE, LEVEL, STAFF = 31, 0x12, 0x13, 0x6e      # Injury::init_records 0x62cf70; a row of staff.dat
prog, game = sys.argv[1:3]
bad = 0
work = tempfile.mkdtemp(prefix="injury-levels-")
for season in sys.argv[3:] or ["2005", "2014"]:
    out = os.path.join(work, season + ".sav")
    subprocess.run([sys.executable, os.path.join(MERGE, "make_game.py"), prog, game, out, "--set", "changing_rules=on", "--season", season], check=True)
    save = savio.Save(out)
    data, staff = bytes(save.get("injury.dat")), len(bytes(save.get("staff.dat"))) // STAFF
    rows = [data[RECORD * i:RECORD * (i + 1)] for i in range(staff)]
    levels = [struct.unpack_from("<b", r, LEVEL)[0] for r in rows if r[TYPE] != 0xff]
    wrong = sorted(x for x in levels if not 0 <= x <= 20)
    ok = len(data) >= RECORD * staff and 20 <= len(levels) <= staff // 10 and not wrong
    bad += not ok
    print("ok  " if ok else "FAIL", f"{season}: {staff} staff, {len(levels)} with a recurring injury, levels", dict(collections.Counter(levels).most_common(4)),
          f"wrong: {len(wrong)} {wrong[:3]}..{wrong[-3:]}" if wrong else "")
print("FAILED" if bad else "all ok")
shutil.rmtree(work)
sys.exit(bool(bad))
