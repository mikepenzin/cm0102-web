#!/usr/bin/env bash
# Usage: bash verify.sh /path/to/staged-revisions
# Exits on an unexpected pass, rejection, crash, or reason. No network outside loopback.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
cd "$1"
unset CM_ONLINE_PC_ARM_SECONDS RECOMP_NET_HOST_LAYOUT RECOMP_TEST_OLD_HELLO RECOMP_TEST_PLAIN_CHANNELS
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
bash "$here/build-host.sh" 468e05280 "$tmp/host"
probe() {
    local expected="$1" actual=0
    shift
    node "$@" > "$tmp/result" || actual=$?
    cat "$tmp/result"
    node - "$tmp/result" "$expected" "$actual" <<'NODE'
const assert=require('node:assert/strict');
const [, , file, expected, status]=process.argv;
const o=JSON.parse(require('fs').readFileSync(file,'utf8'));
const pass=expected==='pass';
assert.equal(o.result, pass?'pass':'fail');
assert.equal(+status, pass?0:1);
if(!pass) assert.equal(o.refusal || o.arm,expected);
if(expected==='host_not_connected'){
  assert.equal(o.consumed,true);
  assert.equal(o.liveAtUpgrade,false);
  assert.ok(o.hostDropMs < o.upgradeMs && o.endedMs < o.hostBackMs);
}
if(expected==='plain_not_allowed')assert.equal(o.plainFrame,true);
NODE
}
join() { probe "$1" "$here/join.mjs" "$2" 468e05280 "$3" "$tmp/host"; }
arm() { probe "$1" "$here/arming.mjs" "$2" "$3"; }
for r in 6e9c5766d b77fe209a 72a6f099e main combined; do
    join pass "$r" standard
    case "$r" in
        6e9c5766d|combined) join pass "$r" away ;;
        *) join host_not_connected "$r" away ;;
    esac
done
arm pass 9f65d2782 stale
for r in 7af7ef0d0 72a6f099e main; do arm pc_busy "$r" stale; done
for mode in stale repeat live expired; do arm pass combined "$mode"; done
arm plain_not_allowed main race
arm plain_not_allowed main toggle
(cd combined && node --test web/test/{online,onlinepage,onlinepc,plainclicks}.test.js && node tests/online/pc_e2e.mjs)
