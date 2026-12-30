#!/usr/bin/env bash
# The relay's deploy guard (web/deploy/README.md, "Online play's relay"): a deploy of cm0102-online, or a change of its
# secrets, restarts its one machine, and a restart ends every game that is running on it. A deploy of the site
# (cm0102-web) ends none. A change of both: the relay first (web/deploy/README.md, "The relay first"). So this asks the live relay first how many games are running, and refuses while any is.
#
#   web/deploy/online/deploy.sh [--wait [--timeout <minutes>]] [--force] deploy [fly deploy's own options]
#                                     stage (stage.mjs) and fly deploy cm0102-online (e.g. deploy --local-only)
#   web/deploy/online/deploy.sh [--wait [--timeout <minutes>]] [--force] secrets set KEY=VALUE ...
#                                     fly secrets set ... -a cm0102-online (it restarts the machine too)
#
# --wait asks again every minute until no game runs, then goes on (at most --timeout minutes, 120 by default; then it
# stops with nothing done). --force goes on whatever runs (it says how many it ends). With neither, a running game, or
# a count that cannot be read, stops it. For a deploy the count is read after staging (stage.mjs runs npm ci, and a game
# can start meanwhile), right before fly deploy; with --wait the staged files are kept while it waits.
#
# The count: GET /api/admin/online-running on the site (server.mjs), which asks the relay's GET /v1/running with a key
# made from CM_ONLINE_SECRET (onlinepass.mjs runningToken); counts only. A game runs while at least one human manager
# (a friend on the PC game too) is connected to it, its host connected or away. The site takes the admin token or the support
# token: in a cloud session the proxy adds the support token for cm0102-web.fly.dev; elsewhere set CM_ADMIN_TOKEN.
# Stand-ins for the checks (test/onlinedeploy.test.js): CM_RUNNING_URL (the count's address), CM_FLY (the fly command),
# CM_STAGE (the stage command), CM_STAGE_DIR (where fly deploy runs), CM_WAIT_SECONDS (between asks, 60).
set -euo pipefail

app=cm0102-online
url="${CM_RUNNING_URL:-https://cm0102-web.fly.dev/api/admin/online-running}"
every="${CM_WAIT_SECONDS:-60}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
wait=0
force=0
timeout_min=120
while [[ $# -gt 0 ]]; do
  case "$1" in
    --wait) wait=1 ;;
    --force) force=1 ;;
    --timeout) shift; timeout_min="${1:-}"; [[ "$timeout_min" =~ ^[0-9]+$ ]] || { echo "--timeout takes whole minutes" >&2; exit 64; } ;;
    deploy|secrets) break ;;
    *) echo "unknown option: $1 (see the head of $0)" >&2; exit 64 ;;
  esac
  shift
done
what="${1:-}"
[[ "$what" == deploy || ( "$what" == secrets && "${2:-}" == set && $# -ge 3 ) ]] \
  || { echo "usage: $0 [--wait [--timeout <minutes>]] [--force] deploy [fly deploy options] | secrets set KEY=VALUE ..." >&2; exit 64; }

if [[ -n "${CM_FLY:-}" ]]; then fly=($CM_FLY); else fly=("$(command -v flyctl || command -v fly || echo fly)"); fi

# The number of running games, or nothing when it cannot be read.
count() {
  local auth=() body
  [[ -n "${CM_ADMIN_TOKEN:-}" ]] && auth=(-H "Authorization: Bearer $CM_ADMIN_TOKEN")
  body="$(curl -fsS -m 20 ${auth[@]+"${auth[@]}"} "$url" 2>/dev/null)" || return 0
  sed -n 's/.*"running":\([0-9][0-9]*\).*/\1/p' <<<"$body"
}

# A deploy stages first: the guard below must be the last thing before fly, since a game can start while npm ci runs.
if [[ "$what" == deploy ]]; then
  if [[ -n "${CM_STAGE:-}" ]]; then $CM_STAGE; else node "$here/stage.mjs"; fi
fi

deadline=$(( $(date +%s) + timeout_min * 60 ))
while :; do
  n="$(count)"
  if [[ "$n" == 0 ]]; then echo "no game is running on $app: going on"; break; fi
  if [[ $force == 1 ]]; then
    echo "--force: going on, ${n:-an unknown number of} running game(s) on $app will end"; break
  fi
  if [[ -z "$n" ]]; then
    echo "cannot read how many games run on $app ($url): nothing done. --force goes on all the same." >&2; exit 1
  fi
  if [[ $wait == 0 ]]; then
    echo "$n game(s) running on $app: a restart would end them, nothing done. --wait waits for them, --force goes on." >&2; exit 1
  fi
  if (( $(date +%s) + every > deadline )); then
    echo "$n game(s) still running on $app after $timeout_min minute(s): nothing done." >&2; exit 2
  fi
  echo "$n game(s) running on $app: asking again in ${every}s"
  sleep "$every"
done

if [[ "$what" == deploy ]]; then
  shift
  (cd "${CM_STAGE_DIR:-$here/stage}" && "${fly[@]}" deploy -a "$app" "$@")
else
  shift 2
  "${fly[@]}" secrets set "$@" -a "$app"
fi
