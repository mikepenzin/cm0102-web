#!/usr/bin/env bash
# web/deploy/take-built.sh: a built engine or season table replaces the live one only when its bytes differ, so an
# unchanged one keeps its live time (its version) and players do not load it again (review C12, C8).
set -euo pipefail
take="$(cd "$(dirname "$0")/../deploy" && pwd)/take-built.sh"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
fail=0; check() { if eval "$2"; then echo "ok $1"; else echo "FAIL $1"; fail=1; fi; }
mk() { mkdir -p "$(dirname "$1")"; printf '%s' "$2" >"$1"; touch -d "$3" "$1"; }
for d in build-web build-web-asyncify; do
  mk "$t/live/$d/cm0102_recomp.js" js-old 2026-01-01; mk "$t/live/$d/cm0102_recomp.wasm" wasm-old 2026-01-01
done
mk "$t/live/build-web/seasons/rules.tsv" rules 2026-01-01; mk "$t/live/build-web/seasons/names.tsv" names 2026-01-01
# The JSPI engine changed, the Asyncify one did not; one season table changed.
mk "$t/built/build-web/cm0102_recomp.js" js-new 2026-06-01; mk "$t/built/build-web/cm0102_recomp.wasm" wasm-new 2026-06-01
mk "$t/built/build-web-asyncify/cm0102_recomp.js" js-old 2026-06-01; mk "$t/built/build-web-asyncify/cm0102_recomp.wasm" wasm-old 2026-06-01
mk "$t/built/build-web/seasons/rules.tsv" rules2 2026-06-01; mk "$t/built/build-web/seasons/names.tsv" names 2026-06-01
"$take" "$t/built" "$t/live" >/dev/null
d0="$(date -d 2026-01-01 +%s)"; d1="$(date -d 2026-06-01 +%s)"
check "a changed engine is taken, with its time" '[[ $(cat $t/live/build-web/cm0102_recomp.wasm) == wasm-new && $(stat -c %Y $t/live/build-web/cm0102_recomp.wasm) == $d1 ]]'
check "an unchanged engine keeps its live time" '[[ $(stat -c %Y $t/live/build-web-asyncify/cm0102_recomp.wasm) == $d0 && $(stat -c %Y $t/live/build-web-asyncify/cm0102_recomp.js) == $d0 ]]'
check "a changed season table is taken" '[[ $(cat $t/live/build-web/seasons/rules.tsv) == rules2 ]]'
check "an unchanged season table keeps its live time" '[[ $(stat -c %Y $t/live/build-web/seasons/names.tsv) == $d0 ]]'
# Only the .js changed: the engine's version is its .wasm's time (server.mjs), so both go, or players keep the old .js.
rm -rf "$t/live" "$t/built"
for d in build-web build-web-asyncify; do
  mk "$t/live/$d/cm0102_recomp.js" js-old 2026-01-01; mk "$t/live/$d/cm0102_recomp.wasm" wasm-old 2026-01-01
  mk "$t/built/$d/cm0102_recomp.js" js-old 2026-06-01; mk "$t/built/$d/cm0102_recomp.wasm" wasm-old 2026-06-01
done
mk "$t/built/build-web/cm0102_recomp.js" js-new 2026-06-01
mkdir -p "$t/live/build-web/seasons"
"$take" "$t/built" "$t/live" >/dev/null
check "a changed .js takes its .wasm too (a new version)" '[[ $(stat -c %Y $t/live/build-web/cm0102_recomp.wasm) == $d1 && $(cat $t/live/build-web/cm0102_recomp.js) == js-new ]]'
exit $fail
