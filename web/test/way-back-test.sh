#!/usr/bin/env bash
# Tests of web/deploy/way-back.sh in a scratch repository, with a stand-in for fly: bash web/test/way-back-test.sh
set -uo pipefail
deploy="$(cd "$(dirname "$0")/../deploy" && pwd)"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
git init -q --bare "$t/origin" && git init -q -b main "$t/r" && cd "$t/r"
git config user.email t@t && git config user.name t && git remote add origin "$t/origin"
mkdir -p web/deploy && cp "$deploy"/way-back.sh "$deploy"/preview-image.sh web/deploy/ 2>/dev/null
D1="sha256:$(printf '1%.0s' $(seq 64))"; D2="sha256:$(printf '2%.0s' $(seq 64))"; D3="sha256:$(printf '3%.0s' $(seq 64))"
printf '#!/usr/bin/env bash\ncat "%s/running"\n' "$t" > "$t/fly" && chmod +x "$t/fly"
runs() { printf '[' > "$t/running"; local s=''; for d in "$@"; do printf '%s{"Digest":"%s","Tag":"x"}' "$s" "$d" >> "$t/running"; s=,; done; printf ']' >> "$t/running"; }
commit() { echo "$1" > f && git add -A && git commit -qm "$1" && git rev-parse HEAD; }
at() { git push -q -f origin "$1:refs/heads/deploy/main" "$2:refs/heads/deploy/engine"; }     # what a deploy that went well moves
note() { web/deploy/way-back.sh note "$t/fly" app "$1" >/dev/null 2>&1; }
fails=0
expect() { # expect <name> <wanted output, or "refused"> [commit]
  local got; got="$(web/deploy/way-back.sh read ${3:+"$3"} 2>/dev/null)" || got=refused
  if [[ "$got" == "$2" ]]; then echo "ok $1"; else echo "FAIL $1: $got, expected $2"; fails=1; fi
}
# Two notes in a row with no deploy between that went well (review C510): the image stays the one of the commit that is noted.
failed_check() {
  git push -q origin :refs/heads/deploy/back; at "$A" "$A"; runs "$D1"
  note "$B"; runs "$D2"                                           # B is out, its site check failed: no branch moved
  note "$C"; expect 'after a deploy whose check failed, the next one is noted with the image of the commit' "$D1 $A $A"
  expect 'by name too' "$D1 $A $A" "$A"
  runs "$D2" "$D3"; note "$C"; expect 'and with two images running it is known all the same' "$D1 $A $A"
  at "$C" "$C"; runs "$D3"; expect 'the one after it went well: back to the last good one' "$D1 $A $A"
}
# cloud-deploy.sh --back itself, with stand-ins for fly, docker and curl: nothing leaves this folder.
back() { # back <name> <wanted exit> <wanted deploy/main> <wanted number of fly deploys> <words it must say> [option]
  : > "$t/said"; local out got; out="$(PATH="$t/bin:$PATH" CM_CLOUD_WORK="$t/work" web/deploy/cloud-deploy.sh --back ${6:+"$6"} 2>&1)"; got=$?
  local main n; main="$(git ls-remote origin refs/heads/deploy/main | cut -f1)"; n="$(grep -c '^deploy ' "$t/said")"
  if [[ $got -eq $2 && "$main" == "$3" && $n -eq $4 && "$out" == *"$5"* ]]; then echo "ok $1"
  else echo "FAIL $1: exit $got, deploy/main ${main:0:8} (wanted ${3:0:8}), $n deploys"; echo "$out" | tail -4; fails=1; fi
}
back_itself() {
  cp "$deploy"/cloud-deploy.sh "$deploy"/server-settings.sh web/deploy/; mkdir -p "$t/bin" "$t/work"; echo 200 > "$t/code"
  cat > "$t/bin/flyctl" <<S
#!/usr/bin/env bash
echo "\$*" >> "$t/said"
case "\$1" in image) cat "$t/running";; config) if [[ "\$2" == show ]]; then cat "$t/env"; fi;; deploy) printf '[{"Digest":"%s","Tag":"x"}]' "\$(grep -o 'sha256:[0-9a-f]*' <<< "\$*")" > "$t/running"
  python3 -c 'import json, sys; a = sys.argv[1:]; print(json.dumps({"env": dict(a[i + 1].split("=", 1) for i, x in enumerate(a) if x == "--env")}, separators=(",", ":")))' "\$@" > "$t/env";; esac
S
  printf '#!/usr/bin/env bash\n[[ "$1" == login ]] && cat >/dev/null\nexit 0\n' > "$t/bin/docker"     # login reads its password, else the script ends on a broken pipe now and then
  cat > "$t/bin/curl" <<S
#!/usr/bin/env bash
if [[ "\$*" == *files.json* ]]; then echo '{"files":[],"missing":[],"engines":[{"suspend":"a"},{"suspend":"b"}],"release":"r"}'; else cat "$t/code"; fi
S
  chmod +x "$t/bin"/*
  git push -q origin :refs/heads/deploy/back; at "$A" "$A"; runs "$D1"; note "$B"; at "$B" "$B"; runs "$D2"
  back 'the dry run: says what it would do, does nothing' 0 "$B" 0 'would deploy it' --dry-run
  echo 503 > "$t/code"
  back 'the site check fails: the image is out, the branches are not moved, and it says so' 1 "$B" 1 'are not moved'
  back 'the dry run then: only the branches are left' 0 "$B" 0 'would move' --dry-run
  echo 200 > "$t/code"
  back 'run again (review C511): no second deploy, the branches go back' 0 "$A" 0 'runs'
  back 'and once more: nothing left to do' 0 "$A" 0 'nothing to do'
  # Two versions with one image that differ in server-settings.txt only (review C384).
  echo '{"env":{"CM_ASYNCIFY_READS":"all","CM_GAME_PARTS":"on"}}' > "$t/env"; at "$B" "$B"
  back 'the same image with the newer value, the dry run: says that it is deployed again' 0 "$B" 0 'not with these settings' --dry-run
  back 'the same image with the newer value: deployed again with its own' 0 "$A" 1 'CM_ASYNCIFY_READS=webkit'
  if grep -q '"CM_ASYNCIFY_READS":"webkit"' "$t/env"; then echo 'ok the value is back'; else echo 'FAIL the value is not back'; fails=1; fi
}
A="$(commit a)"; B="$(commit b)"; C="$(commit c)"; M="$(commit mac)"
at "$A" "$A"; runs "$D1" "$D1"
expect 'nothing was noted yet: refused' refused
note "$B"
expect 'the deploy failed or its site check did: back to what ran' "$D1 $A $A"
at "$B" "$B"; runs "$D2" "$D2"
expect 'the deploy went well: back to the one before' "$D1 $A $A"
note "$C"; at "$C" "$B"; runs "$D3" "$D3"
expect 'a small fix after it, no engine built: back to the big one' "$D2 $B $B"
expect 'and by name to the one before both' "$D1 $A $A" "${A:0:8}"
git clone -q "$t/origin" "$t/other" -b deploy/back 2>/dev/null
if [[ "$(git -C "$t/other" rev-list deploy/back | grep -c -e "$A" -e "$B")" == 2 ]]; then echo 'ok the notes keep the commits that ran'; else echo 'FAIL the notes do not keep the commits that ran'; fails=1; fi
expect 'a commit that never ran: refused' refused "$M"
git push -q -f origin "$M:refs/heads/deploy/engine"
expect 'the Mac deployed since (release.sh moves deploy/engine only): the last note is old, refused' refused
expect 'by name it still goes' "$D2 $B $B" "$B"
at "$B" "$B"
expect 'after going back: the same place, which cloud-deploy.sh finds running already' "$D2 $B $B"
at "$C" "$C"; runs "$D1" "$D2"; before="$(git ls-remote origin refs/heads/deploy/back)"
if note "$C"; then echo 'FAIL two images run: nothing is noted'; fails=1
elif [[ "$(git ls-remote origin refs/heads/deploy/back)" == "$before" ]]; then echo 'ok two images run: nothing is noted, and it says so'; else echo 'FAIL the note was changed'; fails=1; fi
failed_check
back_itself
exit $fails
