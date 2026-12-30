#!/usr/bin/env bash
# The way back of the main site (web/deploy/README.md, "Going back"; cloud-deploy.sh --back).
#
#   web/deploy/way-back.sh note <fly> <app> <next commit>   before a deploy: what the app runs now goes on the branch deploy/back
#   web/deploy/way-back.sh read [<commit>]                  prints "<digest> <deploy/main> <deploy/engine>" to go back to
#
# A note is a commit of deploy/back: its files are those of the commit that ran, its message says the image's digest, that
# commit, the one its engines were built from, and the one that was deployed next. The notes follow one another, so an
# older one can be named (read <commit>: the commit that ran, which the note keeps as its last parent). Without a name it is the last one, and only while it fits: the
# site runs what was deployed after it, or that deploy did not end well and moved no branch. A deploy from the Mac
# (release.sh) makes no note and moves deploy/engine alone: then the last note is not the version before, and read refuses.
set -euo pipefail
cd "$(dirname "$0")/../.."
branch() { if git fetch -q origin "$1" 2>/dev/null; then git rev-parse FETCH_HEAD; fi; }
field() { git show -s --format=%B "$1" | sed -n "s/^$2: //p"; }
case "${1:?note or read}" in
  note)
    fly="${2:?fly}"; app="${3:?app}"; next="$(git rev-parse --verify "${4:?next commit}^{commit}")"
    main="$(branch deploy/main)"; engine="$(branch deploy/engine)"; back="$(branch deploy/back)"
    [[ -n "$main" && -n "$engine" ]] || { echo "way-back: no branch deploy/main or deploy/engine: nothing noted" >&2; exit 1; }
    if [[ -n "$back" && "$(field "$back" main)" == "$main" && "$(field "$back" next)" != "$main" ]]; then
      # The deploy noted last did not end well and moved no branch: what runs now may be its image, not that of deploy/main
      # (review C510). The way back stays the one of that note.
      digest="$(field "$back" image)"; engine="$(field "$back" engine)"
    else
      read -r digest tag < <(web/deploy/preview-image.sh running "$fly" "$app") || true
    fi
    [[ "${digest:-}" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "way-back: what $app runs is not known: nothing noted" >&2; exit 1; }
    c="$(printf 'What the main site ran before %s\n\nimage: %s\nmain: %s\nengine: %s\nnext: %s\n' "${next:0:12}" "$digest" "$main" "$engine" "$next" \
      | GIT_AUTHOR_NAME=deploy GIT_AUTHOR_EMAIL=deploy@invalid GIT_COMMITTER_NAME=deploy GIT_COMMITTER_EMAIL=deploy@invalid \
        git commit-tree "$main^{tree}" ${back:+-p "$back"} -p "$main")"
    git push -q origin "$c:refs/heads/deploy/back"
    echo "way-back: noted ${main:0:12}, $digest"
    ;;
  read)
    back="$(branch deploy/back)"
    [[ -n "$back" ]] || { echo "way-back: no branch deploy/back: no deploy has noted what ran before it" >&2; exit 1; }
    at="$back"
    if [[ -n "${2:-}" ]]; then
      want="$(git rev-parse --verify "$2^{commit}" 2>/dev/null)" || { echo "way-back: no commit $2 here" >&2; exit 1; }
      c="$back"; at=""; noted=""
      while ran="$(field "$c" main)"; [[ -n "$ran" ]]; do      # past the first note comes the commit that ran, no note
        if [[ "$ran" == "$want" ]]; then at="$c"; break; fi
        noted+=" ${ran:0:12}"; c="$(git rev-parse "$c^1")"
      done
      [[ -n "$at" ]] || { echo "way-back: no note of ${want:0:12}; there is one of:$noted" >&2; exit 1; }
    else
      main="$(branch deploy/main)"; engine="$(branch deploy/engine)"; next="$(field "$at" next)"
      if [[ "$main" != "$next" && "$main" != "$(field "$at" main)" ]] || ! [[ "$engine" == "$next" || "$engine" == "$(field "$at" engine)" ]]; then
        echo "way-back: the last note is of before ${next:0:12}, but the site was deployed since without a note: name the commit to go back to" >&2
        exit 1
      fi
    fi
    echo "$(field "$at" image) $(field "$at" main) $(field "$at" engine)"
    ;;
  *) echo "way-back: note or read" >&2; exit 2 ;;
esac
