"""play.py <cm0102_recomp> <game folder> <save> <out folder> <days>: load the save, go on holiday, save after <days>.

Wraps tests/fixtures/fixtures.py play (test clock, -seed 1, classic mode, RECOMP_NO_BOX: an assert box is printed to
stderr and ends the run). Prints the result and the last lines of stderr."""
import os, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "tests", "fixtures"))
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "tests", "smoke"))
import fixtures  # noqa: E402

prog, game, save, out, days = sys.argv[1:6]
folder = os.path.join(out, "in"); os.makedirs(folder, exist_ok=True)
shutil.copyfile(save, os.path.join(folder, "a.sav"))
code = fixtures.play(prog, game, folder, "a.sav", os.path.join(HERE, "holiday.steps"), out, "classic", [], int(days))
err = open(os.path.join(out, "stderr.txt"), errors="replace").read().splitlines()
keep = [l for l in err if any(w in l.lower() for w in ("assert", "error", "box", "cpp", "fault", "abort", "saved"))]
print("\n".join(keep[-25:])); print("RESULT", code)
