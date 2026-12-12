#!/usr/bin/env python3
"""The same new game (base game, widescreen, -seed 1, the test clock) with the normal build and with other layouts, saved
after <days> game days; the work folder is kept (KEEP, default ./layout-keep) for compare_layouts.py.

    python3 layout_runs.py <normal cm0102_recomp> <game folder> <days> name=<program or +MB>[,guard] ...
    name=+64           the normal build with RECOMP_HEAP_START_MB=64 (heap.c: the heap's blocks 64 MB higher)
    name=/path/build   another build (a scratch build of another layout)
    ,guard             with RECOMP_GUARD=1 (rt.c: the browser's bounds in the native game)
The checks print FAIL for every layout run (its save holds other addresses); read compare_layouts.py instead."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "tests", "smoke"))
import smoke_run as s

prog, game, days = sys.argv[1], sys.argv[2], int(sys.argv[3])
s.KEEP_FAILED = os.path.abspath(os.environ.get("KEEP", "layout-keep"))
steps = [x for x in s.STEPS if "5-holiday" not in x and "quit" not in x]
base = {"changing_rules": "off", "faster_days": "off"}
runs = [("normal", dict(base)), ("again", dict(base))]
for arg in sys.argv[4:]:
    name, what = arg.split("=", 1)
    what, *flags = what.split(",")
    o = dict(base, _env={})
    if what.startswith("+"):
        o["_env"]["RECOMP_HEAP_START_MB"] = what[1:]
    else:
        o["_program"] = what
    if "guard" in flags:
        o["_env"]["RECOMP_GUARD"] = "1"
    runs.append((name, o))
sys.exit(s.compare_runs(prog, game, "widescreen", runs, s.without_intro_click(steps) + ["2000000 quit"], days, timeout=3000))
