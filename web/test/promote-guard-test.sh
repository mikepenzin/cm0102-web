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
# The wait (promote-wait.sh): 24 hours for a Bosman update (a newer release than the main site's), none for the owner's
# beta (the main site's own release), --now waives it.
wait="$(cd "$(dirname "$guard")" && pwd)/promote-wait.sh"
cp "$wait" web/deploy/ 2>/dev/null
expect_wait() { # expect_wait <0|1> <name> <preview game> <main game> <hours> <now>
  web/deploy/promote-wait.sh "$3" "$4" "$5" "$6" >/dev/null 2>&1; local got=$?
  if [[ $got -eq $1 ]]; then echo "ok $2"; else echo "FAIL $2 (exit $got, expected $1)"; fails=1; fi
}
expect_wait 1 'a Bosman update after 3 hours: wait' 0.8.2 0.8.1 3 0
expect_wait 0 'a Bosman update after 25 hours: promote' 0.8.2 0.8.1 25 0
expect_wait 0 'a Bosman update with --now: promote' 0.8.2 0.8.1 3 1
expect_wait 0 'the beta of the owner (the same release) after 10 minutes, no --now: promote' 0.8.1 0.8.1 0.2 0
expect_wait 1 'a release not known: wait, the safe side' "" 0.8.1 3 0
# Who a preview may be for (preview-audience.sh, review d): --legends only for a newer release,
# --players only for one that is not.
aud="$(cd "$(dirname "$guard")" && pwd)/preview-audience.sh"
cp "$aud" web/deploy/ 2>/dev/null
expect_aud() { # expect_aud <0|1> <name> <audience> <preview game> <main game>
  web/deploy/preview-audience.sh "$3" "$4" "$5" >/dev/null 2>&1; local got=$?
  if [[ $got -eq $1 ]]; then echo "ok $2"; else echo "FAIL $2 (exit $got, expected $1)"; fails=1; fi
}
expect_aud 1 '--legends on the main site release: refused' legends 0.8.1 0.8.1
expect_aud 0 '--legends on a Bosman update' legends 0.8.2 0.8.1
expect_aud 0 '--admins on the main site release' admins 0.8.1 0.8.1
expect_aud 0 'no flag on the main site release' "" 0.8.1 0.8.1
expect_aud 1 '--legends with a release not known: refused' legends "" 0.8.1
expect_aud 0 '--players on the main site release' players 0.8.1 0.8.1
expect_aud 1 '--players on a Bosman update: refused' players 0.8.2 0.8.1
expect_aud 1 '--players on a Bosman update, 0.8.10 after 0.8.9: refused' players 0.8.10 0.8.9
expect_aud 1 '--players with a release not known: refused' players 0.8.1 ""
expect_aud 1 '--players with a release that is no number: refused' players x 0.8.1
# The reminder before --players (same-save-reminder.sh): printed when src is not the main site's; never a stop.
rem="$(dirname "$guard")/same-save-reminder.sh"
expect_rem() { # expect_rem <words, or empty for none> <name> <the main site's commit> <commit>
  local out; out="$("$rem" "$3" "$4" 2>&1)"; local got=$?
  if [[ $got -eq 0 && ( ( -z "$1" && -z "$out" ) || ( -n "$1" && "$out" == *"$1"* ) ) ]]; then echo "ok $2"; else echo "FAIL $2 (exit $got: $out)"; fails=1; fi
}
r0="$(git rev-parse HEAD)"; echo c > page.js && git add -A && git commit -qm page && r1="$(git rev-parse HEAD)"
mkdir -p src && echo x > src/save.c && git add -A && git commit -qm engine && r2="$(git rev-parse HEAD)"
expect_rem '' 'a change of the page only: no reminder' "$r0" "$r1"
expect_rem "src differs from the main site's" 'a change of src: the reminder, and no stop' "$r1" "$r2"
expect_rem 'not known' 'the main site not known: the reminder' "" "$r2"
expect_rem 'src differs' 'a main site commit that git does not have: the reminder' 0123456789012345678901234567890123456789 "$r2"
# The deploy's own lines (review C330): the admins' preview already runs the commit, the main site does not.
git init -q --bare "$t/origin.git" && git remote add origin "$t/origin.git" && git -c push.negotiate=false push -q origin "$r1:refs/heads/deploy/main" "$r2:refs/heads/deploy/preview"
lines="$(sed -n '/if \[\[ "$audience" == players \]\]; then/,/^  fi$/p' "$(dirname "$guard")/cloud-deploy.sh" | sed "s#web/deploy/same-save-reminder.sh#$rem#")"
out="$(audience=players head="$r2" bash -euo pipefail -c "$lines" 2>&1)"
if [[ "$out" == *"src differs from the main site's"* ]]; then echo "ok admins first, then the same commit for players: the reminder"; else echo "FAIL admins first, then the same commit for players (${out:-nothing})"; fails=1; fi
[[ $fails -eq 0 ]] && echo "promote-guard test: all ok" || { echo "promote-guard test: FAILED"; exit 1; }
