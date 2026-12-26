#!/usr/bin/env bash
# The preview's image (web/deploy/README.md, "Preview"): built here, run by the preview, and promoted by the digest its
# machines run, never by a tag.
#
#   web/deploy/preview-image.sh deploy <fly> <preview app> <tag> [--env …]   in the stage folder: build, push, deploy
#   web/deploy/preview-image.sh running <fly> <preview app>                 prints "<digest> <tag>" of what runs
#   web/deploy/preview-image.sh copy <preview app> <main app> <digest> <tag>
#                                       that digest under the main app; prints registry.fly.io/<main app>@<digest>
#
# - Built with docker here rather than `fly deploy --local-only --image-label`: that one pushes but leaves no local
#   image under the label (the first real preview deploy, 7 December 2026: the copy found "No such image").
# - The tag is the build's own (cloud-deploy.sh: preview-<commit>-<UTC time>), and the promote does not trust it anyway
#   (review C49): a redeploy of a commit whose `fly deploy` failed would leave a tag on a build that never ran. What
#   the preview's machines run (`fly image show`) is the digest; the copy pulls that digest from the preview's
#   registry, pushes it under the main app, and checks that the main app's registry holds that very digest. The main
#   app is then deployed by digest (registry.fly.io/<main app>@<digest>).
# One token reaches both registries (the org token, web/deploy/README.md).
set -euo pipefail
R=registry.fly.io
mode="${1:?deploy, running or copy}"
case "$mode" in
  deploy)
    fly="${2:?fly}"; app="${3:?preview app}"; tag="${4:?tag}"; shift 4
    image="$R/$app:$tag"
    docker build -q -t "$image" . >/dev/null
    docker push -q "$image" >/dev/null
    "$fly" deploy --wg=false -a "$app" --image "$image" "$@"
    ;;
  running)
    fly="${2:?fly}"; app="${3:?preview app}"
    "$fly" image show -a "$app" --json | python3 -I -c '
import json, sys
rows = json.load(sys.stdin)
rows = rows if isinstance(rows, list) else [rows]
digests = {r.get("Digest") for r in rows if r.get("Digest")}
if len(digests) != 1: sys.exit(f"preview-image: the preview runs {len(digests)} images ({sorted(digests)}): one is wanted")
tags = {r.get("Tag") or "" for r in rows}
print(digests.pop(), sorted(tags)[-1])'
    ;;
  copy)
    app="${2:?preview app}"; main="${3:?main app}"; digest="${4:?digest}"; tag="${5:?tag}"
    [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "preview-image: not a digest: $digest" >&2; exit 2; }
    from="$R/$app@$digest"; to="$R/$main:$tag"
    docker pull -q "$from" >/dev/null || { echo "preview-image: $from is not in the preview's registry" >&2; exit 1; }
    docker tag "$from" "$to"
    docker push -q "$to" >/dev/null
    # The main app's registry must hold that very digest (a registry may rewrite a manifest): checked, not assumed.
    if ! docker inspect --format '{{json .RepoDigests}}' "$to" | grep -qF "\"$R/$main@$digest\""; then
      echo "preview-image: $to was pushed, but not as $digest: not promoted" >&2; exit 1
    fi
    echo "$R/$main@$digest"
    ;;
  *) echo "preview-image: deploy, running or copy" >&2; exit 2 ;;
esac
