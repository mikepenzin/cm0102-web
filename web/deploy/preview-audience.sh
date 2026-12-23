#!/usr/bin/env bash
# May the preview be deployed for these players? (web/deploy/README.md, "Preview"; review d)
#
#   web/deploy/preview-audience.sh <legends|admins|players|empty> <the preview's release> <the main site's release>
#
# --legends only for a release newer than the main site's (a Bosman update): a beta of the main site's own release is
# another build of that release, and Club Legends would share their saves with it under the same stamp. Prove such a
# change keeps the same game first (skill same-save-check), then ship it to everyone instead. Exits 1 to refuse.
# --players (every signed-in player) only for a release that is not newer: a Bosman update goes to Club Legends first.
# There players do share their saves with another build of the main site's release. The owner, told that the two sites
# share cloud saves (23 December 2026): "Same restrictions as in main site, just not admin only". The page tells each of
# them before the first game.
set -euo pipefail
audience="${1:-}"; pgame="${2:-}"; mgame="${3:-}"
[[ "$audience" != legends && "$audience" != players ]] && exit 0
# -1, 0 or 1: the preview's release against the main site's; empty when either is not known.
cmp="$(python3 -I -c 'import sys; a, b = ([int(x) for x in v.split(".")] for v in sys.argv[1:]); print((a > b) - (a < b))' "$pgame" "$mgame" 2>/dev/null || true)"
if [[ "$audience" == players ]]; then
  [[ "$cmp" == 0 || "$cmp" == -1 ]] && exit 0
  echo "preview-audience: --players refused: the preview runs ${pgame:-a release not known}, the main site ${mgame:-a release not known}." >&2
  echo "  A Bosman update goes to Club Legends first: deploy it without --players." >&2
  exit 1
fi
[[ "$cmp" == 1 ]] && exit 0
echo "preview-audience: --legends refused: the preview runs ${pgame:-a release not known}, the main site ${mgame:-a release not known}." >&2
echo "  A beta of the main site's release is for admins (Club Legends would share saves with another build of it):" >&2
echo "  prove it keeps the same game (skill same-save-check) and ship it to everyone, or deploy it without --legends." >&2
exit 1
