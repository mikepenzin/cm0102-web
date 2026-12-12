"""The saves of samegame_probe.mjs, file by file as the game reads them (tests/smoke/smoke_run.py save_files).
Usage: python3 compare_saves.py <reference.sav> <other.sav> ..."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "tests", "smoke"))
import smoke_run
ref = smoke_run.save_files(sys.argv[1])
bad = False
for path in sys.argv[2:]:
    other = smoke_run.save_files(path)
    differ = sorted(n for n in set(ref) | set(other) if ref.get(n) != other.get(n))
    bad |= bool(differ)
    print(f"{os.path.basename(path)} against {os.path.basename(sys.argv[1])}: {len(other)} files, " + (f"DIFFER: {', '.join(differ)}" if differ else "the same"))
sys.exit(1 if bad else 0)
