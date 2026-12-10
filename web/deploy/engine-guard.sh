#!/usr/bin/env bash
# Can a deploy keep the live engines and season tables? (web/deploy/README.md, "From a cloud session")
#
#   web/deploy/engine-guard.sh <base> <head>
#
# <base> is the commit the live engines and season tables were built from (the branch deploy/engine, which
# release.sh moves after each deploy that built them). Compares the trees of <base> and <head>, not commit dates, so a
# merged branch whose commits are older than the build is seen too. Exits 0 when every changed file is one the
# deploy may ship with the old engines (the page and server, the site, docs that no build rule reads); otherwise
# lists the others and exits 1. It also exits 1 when a build input of CMakeLists.txt or web/web.cmake lies inside
# that list, so the list cannot fall behind the build.
set -euo pipefail
base="${1:?base commit}"; head="${2:?head commit}"
repo="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$repo"
# Files the deploy may ship with the old engines: web/ except build files, the site, the agents' skills, docs except
# docs/research/ (rules, clubs, function map: inputs of the season tables and the engine), tools/research/, the
# top-level .md files, .gitignore and the CI workflows (.github/: they build nothing the site serves).
ok='^(web/.*|site/.*|\.claude/.*|docs/.*|tools/research/.*|[^/]+\.md|\.gitignore|\.github/.*)$'
not_ok='^(web/.*\.cmake|web/.*CMakeLists\.txt|docs/research/.*)$'

inputs="$(git show "$head:CMakeLists.txt" "$head:web/web.cmake" 2>/dev/null \
  | grep -o -E '\$\{CMAKE_SOURCE_DIR\}/[A-Za-z0-9_./-]+' | sed 's#^\${CMAKE_SOURCE_DIR}/##' | sort -u)"
leak="$(echo "$inputs" | grep -E "$ok" | grep -v -E "$not_ok" || true)"
if [[ -n "$leak" ]]; then
  echo "engine-guard: build inputs inside the list of files a deploy may ship with the old engines:" >&2
  echo "$leak" | sed 's/^/  /' >&2
  exit 1
fi

git merge-base --is-ancestor "$base" "$head" || { echo "engine-guard: $base is not an ancestor of $head" >&2; exit 1; }
bad="$(git diff --name-only "$base" "$head" | grep -v -E "$ok" ; git diff --name-only "$base" "$head" | grep -E "$not_ok")" || true
bad="$(echo "$bad" | grep . | sort -u || true)"
if [[ -n "$bad" ]]; then
  echo "engine-guard: since $(git rev-parse --short "$base") these files may change the engine or the season tables:" >&2
  echo "$bad" | head -20 | sed 's/^/  /' >&2
  exit 1
fi
echo "engine-guard: nothing since $(git rev-parse --short "$base") changes the engine or the season tables"
