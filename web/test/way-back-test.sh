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
runs "$D1" "$D2"; before="$(git ls-remote origin refs/heads/deploy/back)"
if note "$C"; then echo 'FAIL two images run: nothing is noted'; fails=1
elif [[ "$(git ls-remote origin refs/heads/deploy/back)" == "$before" ]]; then echo 'ok two images run: nothing is noted, and it says so'; else echo 'FAIL the note was changed'; fails=1; fi
exit $fails
