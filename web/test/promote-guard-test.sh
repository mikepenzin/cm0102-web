#!/usr/bin/env bash
# Tests of web/deploy/promote-guard.sh in a scratch repository (review C28): bash web/test/promote-guard-test.sh
set -uo pipefail
guard="$(cd "$(dirname "$0")/../deploy" && pwd)/promote-guard.sh"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
cd "$t" && git init -q -b main . && git config user.email t@t && git config user.name t
mkdir -p web/deploy && cp "$guard" web/deploy/
echo a > page.js && git add -A && git commit -qm base
fails=0
expect() { # expect <0|1> <name> <main> <preview>
  web/deploy/promote-guard.sh "$3" "$4" >/dev/null 2>&1; local got=$?
  if [[ $got -eq $1 ]]; then echo "ok $2"; else echo "FAIL $2 (exit $got, expected $1)"; fails=1; fi
}
main0="$(git rev-parse HEAD)"
echo b > page.js && git commit -qam update && preview="$(git rev-parse HEAD)"
expect 0 'the preview holds what the main site runs: promote' "$main0" "$preview"
expect 0 'no deploy/main yet: promote' "" "$preview"
# C28: a fix deployed to the main site with --from during the preview, on a branch from deploy/main.
git checkout -q -b fix "$main0" && echo fix > fix.js && git add -A && git commit -qm fix && fix="$(git rev-parse HEAD)"
expect 1 'a main-site fix the preview lacks stops the promote' "$fix" "$preview"
git checkout -q main && git merge -q --no-ff fix -m merge && again="$(git rev-parse HEAD)"
expect 0 'the preview deployed again with the fix merged: promote' "$fix" "$again"
[[ $fails -eq 0 ]] && echo "promote-guard test: all ok" || { echo "promote-guard test: FAILED"; exit 1; }
