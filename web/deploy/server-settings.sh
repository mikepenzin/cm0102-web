#!/usr/bin/env bash
# The settings of one site, as arguments for `fly deploy`: --env, NAME=value, one a line. Any line it does not know stops the deploy.
#
#   web/deploy/server-settings.sh <main|preview> [file]
set -euo pipefail
site="${1:-}"; file="${2:-$(dirname "$0")/server-settings.txt}"
[[ "$site" == main || "$site" == preview ]] || { echo "server-settings: main or preview" >&2; exit 2; }
[[ -r "$file" ]] || { echo "server-settings: no $file" >&2; exit 1; }
out=""
while IFS= read -r line || [[ -n "$line" ]]; do
  [[ "$line" =~ ^[[:space:]]*(#.*)?$ ]] && continue
  [[ "$line" =~ ^(main|preview)\ ([A-Z][A-Z0-9_]*=[A-Za-z0-9._-]+)$ ]] || { echo "server-settings: not a setting: $line" >&2; exit 1; }
  [[ "${BASH_REMATCH[1]}" == "$site" ]] && out+="--env"$'\n'"${BASH_REMATCH[2]}"$'\n'
done < "$file"
printf '%s' "$out"
