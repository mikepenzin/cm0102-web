#!/usr/bin/env bash
# Tests of web/deploy/bosman-guard.sh in a scratch repository: bash web/test/bosman-guard-test.sh
set -uo pipefail
guard="$(cd "$(dirname "$0")/../deploy" && pwd)/bosman-guard.sh"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
cd "$t" && git init -q -b main . && git config user.email t@t && git config user.name t
mkdir -p web/deploy docs/web-port && cp "$guard" web/deploy/
printf '# The commit of the original 1.2.3 in a comment\n94c47cdb Release 0.8.1 (tag v0.8.1)\n' > docs/web-port/bosman-base.txt
echo a > page.js
git add -A && git commit -qm base
base="$(git rev-parse HEAD)"
fails=0
expect() { # expect <0|1> <name> <base> <head>
  web/deploy/bosman-guard.sh "$3" "$4" >/dev/null 2>&1; local got=$?
  if [[ $got -eq $1 ]]; then echo "ok $2"; else echo "FAIL $2 (exit $got, expected $1)"; fails=1; fi
}
echo b > page.js && git commit -qam page
expect 0 'a change of the fork alone passes' "$base" HEAD
printf '# The commit of the original 1.2.3 in a comment\nabcdef01 Release 0.8.2 (tag v0.8.2)\n' > docs/web-port/bosman-base.txt && git commit -qam update
expect 1 'a new release stops the main deploy' "$base" HEAD
expect 0 'the same release on both sides passes (after the promote)' HEAD HEAD
[[ $fails -eq 0 ]] && echo "bosman-guard test: all ok" || { echo "bosman-guard test: FAILED"; exit 1; }
