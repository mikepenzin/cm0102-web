#!/usr/bin/env python3
"""The two engine runs of "add leagues to a career" (src/recomp_rt/win/leagues_run.c).

python3 tests/smoke/leagues_run_run.py <cm0102_recomp> <game folder>

1. RECOMP_DONOR_LEAGUES=84,70 in 2003/04 gives a save where Holland and France alone are selected (nation +0x11c in
   nation.dat), with no manager (the last 16 rows of staff.dat) and with the season part of a game made with the rules table.
2. A list that is not one of nations with leagues ends the program with code 2 and no save: 9999, 84,84, 84x, 1."""
import os, shutil, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path[:0] = [os.path.join(ROOT, "tools", "research", "merge_leagues"), os.path.join(ROOT, "tools", "save")]
import engine_runs as er
import savio

prog, game = sys.argv[1:3]
bad = 0

def check(what, ok, detail=""):
    global bad
    bad += not ok
    print("ok  " if ok else "FAIL", what, detail)

def donor(ids):
    return er.run(prog, game, er.OPEN + er.NEW, {"RECOMP_DONOR_LEAGUES": ids, "RECOMP_START_SEASON": "2003"}, [("changing_rules", "on")])

user, log = donor("84,70")
s = savio.Save(os.path.join(user, "samesave.sav"))
nations, staff = bytes(s.get("nation.dat")), bytes(s.get("staff.dat"))
width = 290
check("Holland and France alone are selected", [i for i in range(len(nations) // width) if nations[i * width + 0x11c] & 7] == [70, 84])
check("no manager", not any(staff[len(staff) - 110 * k + 0x5f] for k in range(1, 17)))
check("the engine names no fault", not [x for x in er.log_faults(log) if "CD Not Required" not in x])
check("the season part has the leagues' forms", len(bytes(s.get("bosman_season.dat"))) > 16)
for ids in ("9999", "84,84", "84x", "1"):
    folder, log = donor(ids)
    check(f"{ids} is refused", "is not a list of nations with leagues" in log and not os.path.exists(os.path.join(folder, "samesave.sav")))
    shutil.rmtree(os.path.dirname(folder))
print("FAILED" if bad else "all ok")
shutil.rmtree(os.path.dirname(user))
sys.exit(bool(bad))
