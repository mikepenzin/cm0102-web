#!/bin/sh
# One run of first_minute.mjs on a copy of a browser profile (so that a profile with a save can be used again and again).
# BUILD=<engines> GAME=<game folder> OUT=<work folder> [CAP=<MB>] sh run.sh <name> <profile or - for an empty one> [VAR=value ...]
# KEEP=<folder>: the profile is kept there after the run. CAP: under capped.sh of the sudden stops' research (CAPPED=<path>).
here=$(cd "$(dirname "$0")" && pwd); n=$1 b=$2; shift 2
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
rm -rf "$OUT/run_$n"; [ "$b" = - ] || cp -a "$b" "$OUT/run_$n"
${CAP:+sh "$CAPPED" $CAP} env "$@" timeout 900 node "$here/first_minute.mjs" "$BUILD" "$GAME" "$OUT/run_$n" "$OUT/o_$n.json" > "$OUT/o_$n.txt" 2>&1
grep '^{' "$OUT/o_$n.txt" | tail -1; [ -z "$CAP" ] || tail -1 "$OUT/o_$n.txt"
if [ -n "$KEEP" ]; then mv "$OUT/run_$n" "$KEEP"; else rm -rf "$OUT/run_$n"; fi
