#!/bin/bash
# trace_load.sh <cm0102_recomp> <game folder> <save> <log>: load the save under gdb with read_trace.gdb.py, then quit.
set -e
H=$(cd "$(dirname "$0")" && pwd); R="$H/../../.."
W=$(mktemp -d); mkdir -p "$W/user" "$W/home"; cp "$3" "$W/user/a.sav"
printf "display = classic\ndatabase = 3.9.68\n" > "$W/user/settings.txt"
STEPS=$(python3 -c "
import sys; sys.path.insert(0,'$R/tests/fixtures'); sys.path.insert(0,'$R/tests/smoke')
import fixtures; print('; '.join(fixtures.LOAD_STEPS+['5000 quit']))")
ZR_LOG="$4" HOME=$W/home SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy RECOMP_NO_BOX=1 RECOMP_USER_DIR=$W/user \
  RECOMP_FIXED_CLOCK=1 RECOMP_SCRIPT="$STEPS" timeout 900 gdb -q -batch -x "$H/read_trace.gdb.py" \
  --args "$1" --game "$2" -seed 1 > "$W/gdb.out" 2>&1 || true
rm -rf "$W"
