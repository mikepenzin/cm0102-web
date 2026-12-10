#!/usr/bin/env bash
# Tests of web/deploy/engine-guard.sh in a scratch repository (review C6, C7): bash web/test/engine-guard-test.sh
set -uo pipefail
guard="$(cd "$(dirname "$0")/../deploy" && pwd)/engine-guard.sh"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
cd "$t" && git init -q -b main . && git config user.email t@t && git config user.name t
mkdir -p web/deploy src docs/research/rules site
cp "$guard" web/deploy/
printf 'include(web/web.cmake)\nset(R ${CMAKE_SOURCE_DIR}/docs/research/rules/x.tsv)\n' > CMakeLists.txt
echo 'set(F 1)' > web/web.cmake
echo a > src/engine.c; echo a > web/page.js; echo a > docs/research/rules/x.tsv
c() { GIT_COMMITTER_DATE="$1" GIT_AUTHOR_DATE="$1" git commit -qam "$2"; }
git add -A && c '2026-01-01T10:00:00Z' base
fails=0
expect() { # expect <0|1> <name> <base> <head>
  web/deploy/engine-guard.sh "$3" "$4" >/dev/null 2>&1; local got=$?
  if [[ $got -eq $1 ]]; then echo "ok $2"; else echo "FAIL $2 (exit $got, expected $1)"; fails=1; fi
}
built="$(git rev-parse HEAD)"
# C6: a branch commits src/ at 11:00, the engine is built at 12:00 from main without it, the branch merges at 13:00.
git checkout -q -b feat && echo b > src/engine.c && c '2026-01-01T11:00:00Z' 'feat: engine'
git checkout -q main && GIT_COMMITTER_DATE='2026-01-01T13:00:00Z' git merge -q --no-ff feat -m merge
expect 1 'older-dated engine commit arriving by merge stops' "$built" HEAD
git reset -q --hard "$built" && git merge -q --ff-only feat
expect 1 'older-dated engine commit arriving by fast-forward stops' "$built" HEAD
git reset -q --hard "$built"
echo b > web/page.js && c '2026-01-01T14:00:00Z' page
expect 0 'a page change passes' "$built" HEAD
mkdir -p .github/workflows && echo b > .github/workflows/web.yml && echo node_modules/ > .gitignore && git add -A && c '2026-01-01T14:30:00Z' ci
expect 0 'the CI workflow and .gitignore pass (they build nothing: the 10 December 2026 preview deploy rebuilt for them)' "$built" HEAD
echo b > docs/research/rules/x.tsv && c '2026-01-01T15:00:00Z' rules
expect 1 'a season rules change stops (C7)' "$built" HEAD
git reset -q --hard HEAD~1 && echo 'set(F 2)' > web/web.cmake && c '2026-01-01T15:00:00Z' cmake
expect 1 'web/web.cmake stops (C7)' "$built" HEAD
git reset -q --hard HEAD~1 && echo 'set(P ${CMAKE_SOURCE_DIR}/web/data/p.tsv)' >> CMakeLists.txt && c '2026-01-01T16:00:00Z' input
expect 1 'a build input inside the passing list stops' "$built" HEAD
exit $fails
