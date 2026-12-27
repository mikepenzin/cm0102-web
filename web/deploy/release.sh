#!/usr/bin/env bash
# A later release in one go (web/deploy/README.md, "A later release"): pull, build the engines, stage, deploy.
#
#   web/deploy/release.sh [--force] [--no-build] [--jspi-only] [--no-app] [--game <folder>] [-- <fly deploy options>]
#
# When HEAD is the commit of the last successful deploy (kept in .git/cm0102-last-deploy), it stops there: a commit
# made and pushed from this checkout itself is new though git pull brings nothing, and a failed deploy is not kept.
# --force     deploys HEAD even when it is the one last deployed, and builds both engines from scratch (--clean-first:
#             a build otherwise redoes only what changed, so an engine built from the same code is used as it is)
# --no-build  skips the engine builds (when the engine's code did not change since the last build); with --force too
# --jspi-only deploys without the Asyncify engine (build-web-asyncify) on purpose: Safari and iPad and iPhone browsers
#             before iPadOS and iOS 27 cannot play then. Without it, a checkout with no build-web-asyncify stops.
# --no-app    does not build the Angular screens: for a fix that cannot wait while their build is broken. The ones the live
#             site has go out again; when it has none, the deploy goes without them and says so
# --game      the folder that holds cm0102.exe and Data (default: the Bosman Edition app's game folder)
# After --, the rest goes to fly deploy, for example: web/deploy/release.sh -- --wg=false
set -euo pipefail

repo="$(cd "$(dirname "$0")/../.." && pwd)"
game="/Applications/CM 01-02 Bosman Edition.app/Contents/Resources/game"
build=1
force=0
jspi_only=0
no_app=0
fly_args=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --force) force=1 ;;
    --no-build) build=0 ;;
    --jspi-only) jspi_only=1 ;;
    --no-app) no_app=1 ;;
    --game) game="${2:?--game needs a folder}"; shift ;;
    --) shift; fly_args=("$@"); break ;;
    -h|--help) sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "release: unknown option $1 (--help)" >&2; exit 2 ;;
  esac
  shift
done

# One block, read whole before it runs: git pull may change this file.
{
cd "$repo"
echo "== git pull"
git pull
head="$(git rev-parse HEAD)"
last_file="$(git rev-parse --absolute-git-dir)/cm0102-last-deploy"   # absolute: the deploy runs from web/deploy/stage
last="$(cat "$last_file" 2>/dev/null || true)"
if [[ "$head" == "$last" && $force -eq 0 ]]; then
  echo "== ${head:0:8} is already deployed: no build, no deploy (--force to deploy anyway)"
  exit 0
fi
last_short="${last:0:8}"
# The site links to this commit as its source code (/source): the files must be the commit's, and GitHub must have it.
# Before the engines, which take minutes; a changed file that git pull accepts would go out all the same.
node web/deploy/stage.mjs --source || { echo "== nothing was built or deployed" >&2; exit 1; }
web/deploy/on-github.sh "$head"
echo "== deploying ${head:0:8} (last deployed: ${last_short:-none})"

if [[ ! -d build-web-asyncify && $jspi_only -eq 0 ]]; then
  echo "== no build-web-asyncify: Safari and iPad and iPhone browsers before iPadOS and iOS 27 could not play." >&2
  echo "   Make it once (web/README.md, \"Other browsers\"), or run with --jspi-only to leave them out on purpose." >&2
  exit 1
fi

# The main site's settings as this commit has them (server-settings.txt), before anything is built: a bad line stops here.
lines="$(web/deploy/server-settings.sh main "$head")"
settings=(); while IFS= read -r line; do settings+=("$line"); done <<< "$lines"       # no mapfile in the Mac's bash
echo "== settings (main): $(grep -v '^--env$' <<< "$lines" | tr '\n' ' ')"

# Before the engines, which take minutes: can this Node.js build the Angular screens?
[[ $no_app -eq 1 ]] || node web/build-app.mjs --node

clean=()
[[ $force -eq 1 ]] && clean=(--clean-first)
if [[ $build -eq 1 ]]; then
  echo "== build the engine (JSPI)${clean[0]+, from scratch}"
  cmake --build build-web --target cm0102_recomp seasons_rules ${clean[@]+"${clean[@]}"}
  if [[ -d build-web-asyncify ]]; then
    echo "== build the engine (Asyncify)${clean[0]+, from scratch}"
    cmake --build build-web-asyncify --target cm0102_recomp ${clean[@]+"${clean[@]}"}
  else
    echo "== no build-web-asyncify (--jspi-only): only JSPI browsers can play"
  fi
else
  echo "== engine builds skipped (--no-build)"
fi

echo "== stage"
stage_args=(--game "$game")
[[ $jspi_only -eq 1 ]] && stage_args+=(--jspi-only)
[[ $no_app -eq 1 ]] && stage_args+=(--live-app https://cm0102.app)
node web/deploy/stage.mjs "${stage_args[@]}"
# Again: the builds take minutes. The stage writes no commit.txt when a file is changed, and removes an earlier one.
if [[ "$(cat web/deploy/stage/web/commit.txt 2>/dev/null || true)" != "$head" ]] || ! node web/deploy/stage.mjs --source; then
  echo "== a file changed, or a commit was made, while this ran: the stage is not ${head:0:8}. Nothing was deployed; run it again" >&2
  exit 1
fi

echo "== fly deploy"
cd web/deploy/stage
fly deploy "${settings[@]}" ${fly_args[@]+"${fly_args[@]}"}
# Deployed: kept, so the next run without a new commit stops at once (set -e: a failed deploy never gets here).
echo "$head" > "$last_file"
# The live engines and season tables are this commit's now: a cloud deploy compares main with it (cloud-deploy.sh).
if [[ $build -eq 1 ]]; then
  git -C "$repo" push -q origin "$head:refs/heads/deploy/engine" || echo "== could not move deploy/engine to ${head:0:8}: push it by hand" >&2
fi
exit
}
