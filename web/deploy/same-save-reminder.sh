#!/usr/bin/env bash
# A reminder before the preview opens to every signed-in player (cloud-deploy.sh --preview --players): did the game's
# code (src) change since the last preview? Players share their cloud saves with the main site, so skill same-save-check
# comes first. It only prints; it stops nothing.
#
#   web/deploy/same-save-reminder.sh <the last preview's commit, or empty> <the commit to deploy>
set -uo pipefail
last="${1:-}"; head="${2:?}"
if [[ -n "$last" ]] && git diff --quiet "$last" "$head" -- src 2>/dev/null; then exit 0; fi
if [[ -n "$last" ]]; then echo "REMINDER: src changed since the last preview (${last:0:12})."
else echo "REMINDER: the last preview's commit is not known, so src may have changed."; fi
echo "  With --players, a save made on the preview comes to the main site: run skill same-save-check for this commit first."
exit 0
