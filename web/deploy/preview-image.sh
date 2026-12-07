#!/usr/bin/env bash
# The preview's image, built here and deployed by its tag, then copied to the main app's registry for --promote
# (web/deploy/README.md, "Preview").
#
#   web/deploy/preview-image.sh deploy <fly> <preview app> <tag>      in the stage folder: build, push, deploy
#   web/deploy/preview-image.sh copy <preview app> <main app> <tag>   the same image under the main app, by its tag
#
# Built with docker here rather than `fly deploy --local-only --image-label`: that one pushes but leaves no local image
# under the label (the first real preview deploy, 7 December 2026: `docker tag` then found "No such image" and the
# deploy stopped before its check). With our own tags the image is the one we name, and the copy pulls it from the
# preview's registry when it is not here (a promote from another session), so both apps hold one image by one digest.
# One token reaches both registries (the org token, web/deploy/README.md).
set -euo pipefail
mode="${1:?deploy or copy}"
case "$mode" in
  deploy)
    fly="${2:?fly}"; app="${3:?preview app}"; tag="${4:?tag}"
    image="registry.fly.io/$app:$tag"
    docker build -q -t "$image" . >/dev/null
    docker push -q "$image"
    "$fly" deploy --wg=false -a "$app" --image "$image"
    ;;
  copy)
    app="${2:?preview app}"; main="${3:?main app}"; tag="${4:?tag}"
    from="registry.fly.io/$app:$tag"; to="registry.fly.io/$main:$tag"
    docker image inspect "$from" >/dev/null 2>&1 || docker pull -q "$from" >/dev/null || {
      echo "preview-image: $from is not in the preview's registry: deploy the preview again (cloud-deploy.sh --preview)" >&2; exit 1; }
    docker tag "$from" "$to"
    docker push -q "$to"
    echo "preview-image: $to is the preview's image, ready for --promote"
    ;;
  *) echo "preview-image: deploy or copy" >&2; exit 2 ;;
esac
