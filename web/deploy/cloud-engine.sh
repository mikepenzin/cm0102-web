#!/usr/bin/env bash
# Build both engines (JSPI and Asyncify) and the season tables of a commit in Docker, with the Mac's tools
# (web/deploy/emsdk/Dockerfile): cloud-deploy.sh --build-engine runs it when the engine guard finds engine changes.
#
#   web/deploy/cloud-engine.sh <commit> <cm0102.exe> <out>
#
# <out>/build-web and <out>/build-web-asyncify then hold cm0102_recomp.js and .wasm, and <out>/build-web/seasons the
# season tables. The checkout and its build folders stay in $CM_CLOUD_WORK/engine (default /tmp), so a later build
# compiles only what changed. The build folder sits at the Mac's path in the container (CM_BUILD_PATH), because the
# engine holds the path of some source files: the same commit then makes the same engine as the Mac's to the byte.
set -euo pipefail
commit="${1:?commit}"; exe="${2:?cm0102.exe}"; out="${3:?out folder}"
repo="$(cd "$(dirname "$0")/../.." && pwd)"
work="${CM_CLOUD_WORK:-${TMPDIR:-/tmp}/cm0102-cloud-deploy}/engine"
path="${CM_BUILD_PATH:-/Users/mikepenzin/Projects/cm0102-web}"
image=cm0102-emsdk:7.0.0
mkdir -p "$work" "$out"

echo "== the build image"
ctx="$work/image"; mkdir -p "$ctx"
cp "$repo/web/deploy/emsdk/Dockerfile" "$ctx/"
if [[ -f /root/.ccr/ca-bundle.crt ]]; then cp /root/.ccr/ca-bundle.crt "$ctx/ca.crt"; else : >"$ctx/ca.crt"; fi
docker build -q -t "$image" "$ctx" >/dev/null

echo "== the checkout of $(git -C "$repo" rev-parse --short "$commit")"
src="$work/src"
if [[ -e "$src/.git" ]]; then git -C "$src" checkout -q --detach "$commit"
else git -C "$repo" worktree add -q --detach "$src" "$commit"; fi
cp "$exe" "$work/cm0102.exe"

cat >"$work/build.sh" <<SH
#!/bin/bash
set -euo pipefail
cd "$path"
for s in jspi asyncify; do
  d=build-web; [[ \$s == asyncify ]] && d=build-web-asyncify
  [[ -f \$d/build.ninja ]] || emcmake cmake -S . -B \$d -G Ninja -DCM0102_EXE=/exe/cm0102.exe \
    -DRECOMP_PYTHON=/venv/bin/python -DCM0102_WEB_SUSPEND=\$s >/dev/null
  t=cm0102_recomp; [[ \$s == jspi ]] && t="cm0102_recomp seasons_rules"
  cmake --build \$d --target \$t | tail -1
done
SH
chmod +x "$work/build.sh"
echo "== build (the first one takes about 25 minutes)"
docker run --rm -v "$src:$path" -v "$work/cm0102.exe:/exe/cm0102.exe:ro" -v "$work/build.sh:/build.sh:ro" \
  "$image" /build.sh

for d in build-web build-web-asyncify; do
  mkdir -p "$out/$d"
  cp -p "$src/$d/cm0102_recomp.js" "$src/$d/cm0102_recomp.wasm" "$out/$d/"
done
mkdir -p "$out/build-web/seasons"
cp -p "$src"/build-web/seasons/* "$out/build-web/seasons/" 2>/dev/null || true
echo "engines built: $(cd "$out" && ls -l build-web/cm0102_recomp.wasm build-web-asyncify/cm0102_recomp.wasm | awk '{print $5}' | tr '\n' ' ')"
