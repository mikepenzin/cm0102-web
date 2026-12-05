#!/usr/bin/env bash
# Put engines and season tables built by cloud-engine.sh into a copy of the live site's folders, each only when its
# bytes differ from the live one: an unchanged file keeps its live time, which is its version (server.mjs), so players
# do not load it again (review C12, C8). An engine's .js and .wasm go together, as its version is the .wasm's time.
#
#   web/deploy/take-built.sh <built> <live copy>     (each holding build-web and build-web-asyncify)
set -euo pipefail
shopt -s nullglob
built="${1:?built}"; live="${2:?live copy}"
need() { [[ -f "$built/$1" ]] || { echo "take-built: $built/$1 was not built" >&2; exit 1; }; }
for d in build-web build-web-asyncify; do
  js="$d/cm0102_recomp.js"; wasm="$d/cm0102_recomp.wasm"
  need "$js"; need "$wasm"
  if ! cmp -s "$built/$js" "$live/$js" || ! cmp -s "$built/$wasm" "$live/$wasm"; then
    cp -p "$built/$js" "$built/$wasm" "$live/$d/"; echo "changed: the $d engine"
  fi
done
for f in "$live"/build-web/seasons/*; do
  f="build-web/seasons/${f##*/}"; need "$f"
  if ! cmp -s "$built/$f" "$live/$f"; then cp -p "$built/$f" "$live/$f"; echo "changed: $f"; fi
done
