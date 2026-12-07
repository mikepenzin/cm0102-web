#!/usr/bin/env bash
# Is this deploy a Bosman Edition update? (web/deploy/README.md, "Preview")
#
#   web/deploy/bosman-guard.sh <base> <head>
#
# <base>: the commit the main site's engines were built from (deploy/engine). Exits 1, naming both releases, when
# docs/web-port/bosman-base.txt names another release at <head> than at <base>: an update goes to the preview first
# (cloud-deploy.sh --preview), then to everyone with cloud-deploy.sh --promote. Exits 0 otherwise.
set -euo pipefail
base="${1:?base commit}"; head="${2:?head commit}"
cd "$(cd "$(dirname "$0")/../.." && pwd)"
rel() { git show "$1:docs/web-port/bosman-base.txt" 2>/dev/null | grep -v '^#' | grep -o -E '[0-9]+\.[0-9]+\.[0-9]+' | head -1 || true; }
was="$(rel "$base")"; now="$(rel "$head")"
if [[ "$was" != "$now" ]]; then
  echo "bosman-guard: a Bosman Edition update (${was:-none} -> ${now:-none}): Club Legends play it on the preview first." >&2
  echo "  web/deploy/cloud-deploy.sh --preview --build-engine, then after a day --promote (web/deploy/README.md, Preview)" >&2
  exit 1
fi
echo "bosman-guard: the same release (${now:-none}) as the main site's engines"
