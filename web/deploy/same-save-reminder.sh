#!/usr/bin/env bash
# A reminder before the preview opens to every signed-in player (cloud-deploy.sh --preview --players): does the game's
# code (src) differ from the main site's? Players share their cloud saves with the main site, so skill same-save-check
# comes first. Not compared with the last preview: the admins' one mostly runs the same commit already (review C330).
# It only prints; it stops nothing.
#
#   web/deploy/same-save-reminder.sh <the main site's commit (deploy/main), or empty> <the commit to deploy>
set -uo pipefail
main="${1:-}"; head="${2:?}"
if [[ -n "$main" ]] && git diff --quiet "$main" "$head" -- src 2>/dev/null; then exit 0; fi
if [[ -n "$main" ]]; then echo "REMINDER: src differs from the main site's (${main:0:12})."
else echo "REMINDER: the main site's commit is not known, so src may differ from it."; fi
echo "  With --players, a save made on the preview comes to the main site: run skill same-save-check for this commit first."
exit 0
