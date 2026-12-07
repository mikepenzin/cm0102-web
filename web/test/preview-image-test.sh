#!/usr/bin/env bash
# Tests of web/deploy/preview-image.sh with stand-ins of docker and fly that know digests (bash web/test/preview-image-test.sh).
# - 7 December 2026, the first real preview deploy: `fly deploy --local-only --image-label` left no local tag, so the copy
#   failed. Here the image is built and tagged by us.
# - Review C49: a tag names a commit, not a build; a redeploy of the same commit whose fly deploy fails leaves the tag on
#   a build that never ran. The promote takes the digest the preview's machines run, never a tag.
set -uo pipefail
script="$(cd "$(dirname "$0")/../deploy" && pwd)/preview-image.sh"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
mkdir -p "$t/bin" "$t/state"
# docker: local images in $S/local ("<ref> <digest>"), the registry in $S/remote (the same), builds counted in $S/n.
cat > "$t/bin/docker" <<'D'
#!/usr/bin/env bash
S="$STATE"; touch "$S/local" "$S/remote"
args=(); for a in "$@"; do [[ "$a" == -q ]] || args+=("$a"); done; set -- "${args[@]}"
echo "docker $*" >> "$S/calls"
dig() { awk -v r="$1" '$1 == r { d = $2 } END { if (d) print d; else exit 1 }' "$2"; }
case "$1" in
  build) n=$(( $(cat "$S/n" 2>/dev/null || echo 0) + 1 )); echo $n > "$S/n"
         d="sha256:$(printf 'build%s' "$n" | sha256sum | cut -c1-64)"
         shift; while [[ $# -gt 0 ]]; do [[ "$1" == -t ]] && { echo "$2 $d" >> "$S/local"; shift; }; shift; done ;;
  push) d="$(dig "$2" "$S/local")" || { echo "An image does not exist locally with the tag: $2" >&2; exit 1; }
        p="$d"; [[ -n "${PUSH_ALTERS:-}" ]] && p="sha256:$(printf altered | sha256sum | cut -c1-64)"   # a registry that rewrote it
        echo "$2 $p" >> "$S/remote"; echo "${2%%:*}@$p $p" >> "$S/remote"; echo "${2%%:*}@$p $d" >> "$S/local"
        echo "$2: digest: $p size: 1" ;;
  pull) d="$(dig "$2" "$S/remote")" || { echo "manifest unknown: $2" >&2; exit 1; }; echo "$2 $d" >> "$S/local" ;;
  tag) d="$(dig "$2" "$S/local")" || { echo "Error response from daemon: No such image: $2" >&2; exit 1; }; echo "$3 $d" >> "$S/local" ;;
  image) [[ "$2" == inspect ]] && { dig "$3" "$S/local" >/dev/null; exit $?; } ;;
  inspect) # --format '{{json .RepoDigests}}' <ref>: every repo@digest of the image here
        ref="${@: -1}"; d="$(dig "$ref" "$S/local")" || exit 1
        awk -v d="$d" '$2 == d && $1 ~ /@/ { printf "%s\"%s\"", (n++ ? "," : "["), $1 } END { print "]" }' "$S/local" ;;
esac
D
# fly: deploy --image <ref> runs that digest (unless FAIL_DEPLOY); image show --json gives what runs.
cat > "$t/bin/fly" <<'F'
#!/usr/bin/env bash
S="$STATE"; echo "fly $*" >> "$S/calls"
case "$1" in
  deploy) [[ -n "${FAIL_DEPLOY:-}" ]] && { echo "Error: deploy failed" >&2; exit 1; }
          ref=""; app=""; while [[ $# -gt 0 ]]; do [[ "$1" == --image ]] && ref="$2"; [[ "$1" == -a ]] && app="$2"; shift; done
          d="$(awk -v r="$ref" '$1 == r { d = $2 } END { print d }' "$S/remote")"; [[ -n "$d" ]] || { echo "no such image $ref" >&2; exit 1; }
          echo "$ref $d" > "$S/running-$app" ;;
  image) app=""; while [[ $# -gt 0 ]]; do [[ "$1" == -a ]] && app="$2"; shift; done
         read -r ref d < "$S/running-$app"; tag="${ref##*:}"; [[ "$ref" == *@* ]] && tag=""
         printf '[{"Digest":"%s","Repository":"%s","Tag":"%s","MachineID":"m1"}]\n' "$d" "$app" "$tag" ;;
esac
F
chmod +x "$t/bin/docker" "$t/bin/fly"
export PATH="$t/bin:$PATH" STATE="$t/state"
fails=0
ok() { if eval "$2"; then echo "ok $1"; else echo "FAIL $1"; fails=1; fi; }
R=registry.fly.io

# 1. A preview deploy of commit abc: built here under a tag of its own build, pushed, run by fly.
"$script" deploy fly cm0102-web-preview preview-abc-20261207T180000 >/dev/null 2>&1; rc=$?
A="$(awk '$1 == "registry.fly.io/cm0102-web-preview:preview-abc-20261207T180000" { print $2 }' "$t/state/remote")"
ok 'deploy: built, pushed and run under a tag of its own build' "[[ $rc -eq 0 && -n '$A' ]] && grep -q 'fly deploy .*--image $R/cm0102-web-preview:preview-abc-20261207T180000' '$t/state/calls'"
ok 'deploy: the main app is not touched' "! grep -q '^$R/cm0102-web[:@]' '$t/state/remote'"
# 2. What runs: the digest of the preview's machines, and its tag.
out="$("$script" running fly cm0102-web-preview)"
ok 'running: the digest and tag the machines run' "[[ '$out' == '$A preview-abc-20261207T180000' ]]"
# 3. C49: the same commit deployed again (a retry, --admins): a new build pushed, its fly deploy fails.
FAIL_DEPLOY=1 "$script" deploy fly cm0102-web-preview preview-abc-20261207T190000 >/dev/null 2>&1
out="$("$script" running fly cm0102-web-preview)"
ok 'C49: after a failed redeploy, what runs is still the first build' "[[ '${out%% *}' == '$A' ]]"
# 4. The promote's copy: by that digest, under the main app, the digest checked after the push.
: > "$t/state/local"                                         # another session: nothing here
main="$("$script" copy cm0102-web-preview cm0102-web "$A" preview-abc-20261207T180000 2>/dev/null | tail -1)"; rc=$?
ok 'copy: pulled by digest, never by a tag' "grep -q 'docker pull $R/cm0102-web-preview@$A' '$t/state/calls' && ! grep -q 'docker pull $R/cm0102-web-preview:' '$t/state/calls'"
ok 'copy: the main app holds that very digest, and says its reference' "[[ '$main' == '$R/cm0102-web@$A' ]] && grep -q '^$R/cm0102-web@$A ' '$t/state/remote'"
# 5. A digest the preview's registry does not hold, and a push that came out under another digest: refused.
: > "$t/state/local"
"$script" copy cm0102-web-preview cm0102-web sha256:0000000000000000000000000000000000000000000000000000000000000000 x >/dev/null 2>&1; rc=$?
ok 'copy of a digest the preview registry does not hold: fails' "[[ $rc -ne 0 ]]"
: > "$t/state/local"
PUSH_ALTERS=1 "$script" copy cm0102-web-preview cm0102-web "$A" preview-abc-20261207T180000 >/dev/null 2>&1; rc=$?
ok 'copy whose push comes out under another digest: fails (checked after the push)' "[[ $rc -ne 0 ]]"
# 6. The flow of 7 December under the same stand-ins: fly pushed, tagged nothing here, and the tag failed.
: > "$t/state/local"
fly deploy --local-only -a cm0102-web-preview --image-label preview-abc >/dev/null 2>&1
docker tag "$R/cm0102-web-preview:preview-abc" "$R/cm0102-web:preview-abc" 2>/dev/null; rc=$?
ok 'the old flow fails here as it did live (the stand-ins are faithful)' "[[ $rc -ne 0 ]]"
[[ $fails -eq 0 ]] && echo "preview-image test: all ok" || { echo "preview-image test: FAILED"; exit 1; }
