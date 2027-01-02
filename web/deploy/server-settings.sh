#!/usr/bin/env bash
# The settings of one site, as arguments for `fly deploy`: --env, NAME=value, one a line. Any line it does not know stops the deploy.
#
#   web/deploy/server-settings.sh <main|preview> <commit>       from server-settings.txt of the commit that is deployed, never from the folder
#   web/deploy/server-settings.sh <main|preview> --file <file>
#
# It gives every setting it knows (defaults), so an app never keeps the value of another version: one with no line for the site,
# or a commit with no such file, gets the server's default, and it says so.
set -euo pipefail
defaults="CM_ASYNCIFY_READS=webkit
CM_PUBLIC_FILES=off"          # the server's own defaults (server.mjs), one a line; a new setting starts here, and stays: --back may meet its line again
site="${1:-}"; [[ "$site" == main || "$site" == preview ]] || { echo "server-settings: main or preview" >&2; exit 2; }
path=web/deploy/server-settings.txt; from="${2:-}"
if [[ "$from" == --file ]]; then
  [[ -r "${3:-}" ]] || { echo "server-settings: no file ${3:-}" >&2; exit 1; }
  text="$(cat "$3")"
else
  cd "$(dirname "$0")/../.."
  c="$(git rev-parse --verify --quiet "$from^{commit}")" || { echo "server-settings: no commit '$from' here" >&2; exit 1; }
  if [[ -n "$(git ls-tree "$c" -- "$path")" ]]; then text="$(git show "$c:$path")"
  else text=""; echo "server-settings: ${c:0:12} has no $path: the server's defaults" >&2; fi
fi
mine=""
while IFS= read -r line || [[ -n "$line" ]]; do
  [[ "$line" =~ ^[[:space:]]*(#.*)?$ ]] && continue
  [[ "$line" =~ ^(main|preview)\ ([A-Z][A-Z0-9_]*)=([A-Za-z0-9._-]+)$ ]] || { echo "server-settings: not a setting: $line" >&2; exit 1; }
  grep -q "^${BASH_REMATCH[2]}=" <<< "$defaults" || { echo "server-settings: ${BASH_REMATCH[2]} has no default in server-settings.sh (an old checkout: git pull)" >&2; exit 1; }
  if [[ "$line" == "$site "* ]]; then mine+="${line#* }"$'\n'; fi
done <<< "$text"
while IFS= read -r line; do
  value="$(grep "^${line%%=*}=" <<< "$mine" | tail -1 || true)"
  printf -- '--env\n%s\n' "${value:-$line}"
done <<< "$defaults"
