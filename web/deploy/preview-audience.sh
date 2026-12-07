#!/usr/bin/env bash
# May the preview be deployed for these players? (web/deploy/README.md, "Preview"; review d)
#
#   web/deploy/preview-audience.sh <legends|admins|empty> <the preview's release> <the main site's release>
#
# --legends only for a release newer than the main site's (a Bosman update): a beta of the main site's own release is
# another build of that release, and Club Legends would share their saves with it under the same stamp. Prove such a
# change keeps the same game first (skill same-save-check), then ship it to everyone instead. Exits 1 to refuse.
set -euo pipefail
audience="${1:-}"; pgame="${2:-}"; mgame="${3:-}"
[[ "$audience" != legends ]] && exit 0
if [[ -n "$pgame" && -n "$mgame" ]] && python3 -I -c 'import sys; a, b = ([int(x) for x in v.split(".")] for v in sys.argv[1:]); sys.exit(0 if a > b else 1)' "$pgame" "$mgame"; then
  exit 0
fi
echo "preview-audience: --legends refused: the preview runs ${pgame:-a release not known}, the main site ${mgame:-a release not known}." >&2
echo "  A beta of the main site's release is for admins (Club Legends would share saves with another build of it):" >&2
echo "  prove it keeps the same game (skill same-save-check) and ship it to everyone, or deploy it without --legends." >&2
exit 1
