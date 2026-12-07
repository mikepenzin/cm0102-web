#!/usr/bin/env bash
# May the preview's image go to everyone? (web/deploy/README.md, "Preview"; review C28)
#
#   web/deploy/promote-guard.sh <deploy/main, or empty> <deploy/preview>
#
# Exits 1 unless the commit the main site runs (deploy/main) is in the preview's commit: a fix that went to the main
# site with --from while the preview ran would otherwise be taken away by the promote. Then deploy the preview again
# from origin/main (with the fix merged), and promote after that. No deploy/main yet: exits 0.
set -euo pipefail
main="${1:-}"; preview="${2:?the commit of the preview}"
cd "$(cd "$(dirname "$0")/../.." && pwd)"
[[ -z "$main" ]] && { echo "promote-guard: no deploy/main yet"; exit 0; }
if ! git merge-base --is-ancestor "$main" "$preview"; then
  echo "promote-guard: the main site runs $(git rev-parse --short "$main"), which the preview's $(git rev-parse --short "$preview") lacks." >&2
  echo "  Merge it into main, deploy the preview again (cloud-deploy.sh --preview), then promote." >&2
  exit 1
fi
echo "promote-guard: the preview holds what the main site runs"
