#!/usr/bin/env bash
# Has the preview run long enough to go to everyone? (web/deploy/README.md, "Preview")
#
#   web/deploy/promote-wait.sh <the preview's release> <the main site's release> <hours it has run> <now: 0 or 1>
#
# A Bosman update (a release newer than the main site's) is played by Club Legends for 24 hours first; --now (1) is the
# owner's call to promote before. The owner's beta (the main site's own release: the page, the server, the fork's
# engine) goes when the owner says go, with no wait. A release that is not known waits, the safe side. Exits 0 to
# promote, 1 to wait.
set -euo pipefail
pgame="${1:-}"; mgame="${2:-}"; hours="${3:?hours}"; now="${4:-0}"
[[ "$now" == 1 ]] && { echo "promote-wait: --now, the owner's call"; exit 0; }
newer() { python3 -I -c 'import sys; a, b = ([int(x) for x in v.split(".")] for v in sys.argv[1:]); sys.exit(0 if a > b else 1)' "$1" "$2"; }
if [[ -n "$pgame" && -n "$mgame" ]] && ! newer "$pgame" "$mgame"; then
  echo "promote-wait: the owner's beta ($pgame, the main site's release): no wait"; exit 0
fi
if python3 -I -c 'import sys; sys.exit(0 if float(sys.argv[1]) >= 24 else 1)' "$hours"; then
  echo "promote-wait: $pgame has run ${hours} hours"; exit 0
fi
echo "promote-wait: ${pgame:-the preview} is a Bosman update, run ${hours} hours: Club Legends play it at least a day first (--now to promote anyway, the owner's call)" >&2
exit 1
