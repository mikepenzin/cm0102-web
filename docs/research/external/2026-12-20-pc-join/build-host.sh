#!/usr/bin/env bash
# Linux gcc and ld, run from any directory. Arguments: checkout and output path.
set -euo pipefail
root=$1
runtime="$root/src/recomp_rt"
src=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
flags=()
if grep -q '^#define SLOT_BUILT ' "$runtime/win/display.c"; then
  sed -n '/^#define SLOT_BUILT /,/^static int joiner_screen(void)/p' "$runtime/win/display.c" > "$tmp/layout.inc"
  flags+=(-DLAYOUT)
fi
if grep -q '^int nc_classic(' "$runtime/win/net_core.h"; then flags+=(-DCLASSIC); fi
gcc -O2 -Wall -I"$tmp" -I"$runtime" -I"$runtime/win" "${flags[@]}" "$src/host.c" \
    "$runtime/win/net_core.c" "$runtime/host/net_posix.c" -Wl,--wrap=hn_plain -pthread -o "$2"
# Matching native PC networking client for the optional fifth argument of join.mjs.
gcc -O2 -Wall -I"$runtime" -I"$runtime/win" "${flags[@]}" "$src/pc.c" \
    "$runtime/win/net_core.c" "$runtime/host/net_posix.c" -pthread -o "$2-pc"
