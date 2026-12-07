#!/usr/bin/env bash
# Tests of web/deploy/preview-image.sh with a stand-in docker and fly (bash web/test/preview-image-test.sh). On the
# first real preview deploy (7 December 2026) `fly deploy --local-only --image-label` left no local tag, so the copy to
# the main app's registry failed and stopped the deploy before its check. The stand-in fly here tags nothing either.
set -uo pipefail
script="$(cd "$(dirname "$0")/../deploy" && pwd)/preview-image.sh"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
mkdir -p "$t/bin" "$t/state"
cat > "$t/bin/docker" <<'D'
#!/usr/bin/env bash
# local tags in $S/local, the registry in $S/remote, each call in $S/calls
S="$STATE"; touch "$S/local" "$S/remote"
args=(); for a in "$@"; do [[ "$a" == -q ]] || args+=("$a"); done; set -- "${args[@]}"     # -q: quiet, nothing else
echo "docker $*" >> "$S/calls"
case "$1" in
  build) shift; while [[ $# -gt 0 ]]; do [[ "$1" == -t ]] && { echo "$2" >> "$S/local"; shift; }; shift; done ;;
  push) grep -qxF "$2" "$S/local" || { echo "An image does not exist locally with the tag: $2" >&2; exit 1; }; echo "$2" >> "$S/remote" ;;
  pull) grep -qxF "$2" "$S/remote" || { echo "manifest unknown: $2" >&2; exit 1; }; echo "$2" >> "$S/local" ;;
  tag) grep -qxF "$2" "$S/local" || { echo "Error response from daemon: No such image: $2" >&2; exit 1; }; echo "$3" >> "$S/local" ;;
  image) [[ "$2" == inspect ]] && { grep -qxF "$3" "$S/local"; exit $?; } ;;
esac
D
cat > "$t/bin/fly" <<'F'
#!/usr/bin/env bash
echo "fly $*" >> "$STATE/calls"
F
chmod +x "$t/bin/docker" "$t/bin/fly"
export PATH="$t/bin:$PATH" STATE="$t/state"
fails=0
ok() { if eval "$2"; then echo "ok $1"; else echo "FAIL $1"; fails=1; fi; }
P=registry.fly.io/cm0102-web-preview:preview-abc M=registry.fly.io/cm0102-web:preview-abc

"$script" deploy fly cm0102-web-preview preview-abc >/dev/null 2>&1; rc=$?
ok 'deploy: built and pushed here, under the preview app' "[[ $rc -eq 0 ]] && grep -qxF '$P' '$t/state/remote'"
ok 'deploy: fly deploys that very image (no local tag of fly needed)' "grep -q -- 'fly deploy .*-a cm0102-web-preview .*--image $P' '$t/state/calls'"
ok 'deploy: the main app is not touched yet' "! grep -qxF '$M' '$t/state/remote'"
"$script" copy cm0102-web-preview cm0102-web preview-abc >/dev/null 2>&1; rc=$?
ok 'copy: the same image in the main app registry' "[[ $rc -eq 0 ]] && grep -qxF '$M' '$t/state/remote'"
# Another session (the promote, a day later): nothing local, the copy pulls first.
: > "$t/state/local"; sed -i "\#^$M\$#d" "$t/state/remote"
"$script" copy cm0102-web-preview cm0102-web preview-abc >/dev/null 2>&1; rc=$?
ok 'copy with no local image: pulled, tagged, pushed' "[[ $rc -eq 0 ]] && grep -q 'docker pull $P' '$t/state/calls' && grep -qxF '$M' '$t/state/remote'"
: > "$t/state/local"; : > "$t/state/remote"
"$script" copy cm0102-web-preview cm0102-web preview-abc >/dev/null 2>&1; rc=$?
ok 'copy of an image never pushed: fails, says so' "[[ $rc -ne 0 ]]"
# The flow of 7 December 2026, under the same stand-ins: fly pushed but tagged nothing here, and the tag failed.
: > "$t/state/local"
fly deploy --local-only --wg=false -a cm0102-web-preview --image-label preview-abc
docker tag "$P" "$M" 2>/dev/null; rc=$?
ok 'the old flow fails here as it did live (the stand-ins are faithful)' "[[ $rc -ne 0 ]]"
[[ $fails -eq 0 ]] && echo "preview-image test: all ok" || { echo "preview-image test: FAILED"; exit 1; }
