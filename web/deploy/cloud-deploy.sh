#!/usr/bin/env bash
# Deploy from a Claude Code cloud session (web/deploy/README.md, "From a cloud session"): no Mac, no game folder.
#
#   web/deploy/cloud-deploy.sh [--dry-run] [--build-engine] [--app cm0102-web] [--site https://cm0102.app]
#
# It takes the game files and both engines from the live site (files.json), so it deploys page and server changes
# only. web/deploy/engine-guard.sh compares origin/main with the branch deploy/engine, the commit the live engines and
# season tables were built from, and stops the deploy when anything that may feed them changed (build the engines on
# the Mac and use release.sh, which moves deploy/engine). The stage still checks every game file against
# tools/clean_files/manifest.tsv. Fly's remote builder needs gRPC, which the cloud proxy does not carry, so the image
# is built here with Docker (--local-only) and pushed to registry.fly.io. Needs the Fly token as network secrets of the
# environment for api.fly.io, api.machines.dev and registry.fly.io (Basic, user x). CM_ENGINE_BASE=<commit> stands in
# for deploy/engine (a dry run before that branch exists).
# --build-engine: when the guard finds engine changes, build both engines and the season tables of origin/main here
# (web/deploy/cloud-engine.sh, the Mac's tools in Docker) instead of stopping; a season table whose bytes did not
# change keeps its live version, so players load only what changed.
# --dry-run stages and builds the image but deploys nothing (and moves no branch).
set -euo pipefail

app=cm0102-web
site=https://cm0102.app
dry=0
build_engine=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) dry=1 ;;
    --build-engine) build_engine=1 ;;
    --app) app="${2:?}"; shift ;;
    --site) site="${2:?}"; shift ;;
    -h|--help) sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "cloud-deploy: unknown option $1 (--help)" >&2; exit 2 ;;
  esac
  shift
done

repo="$(cd "$(dirname "$0")/../.." && pwd)"
work="${CM_CLOUD_WORK:-${TMPDIR:-/tmp}/cm0102-cloud-deploy}"
dl="$work/dl"
export FLY_API_TOKEN="${FLY_API_TOKEN:-proxy-injected}"   # the proxy puts the real token in; none is kept here
mkdir -p "$work" "$dl"
cd "$repo"

echo "== Fly's command line"
fly="$(command -v flyctl || command -v fly || true)"
if [[ -z "$fly" ]]; then
  url="$(curl -fsS https://api.fly.io/app/flyctl_releases/linux/x86_64/latest)"
  curl -fsSL "$url" | tar xz -C "$work" flyctl
  fly="$work/flyctl"
fi
"$fly" version | head -1

echo "== Docker"
if ! docker info >/dev/null 2>&1; then
  (dockerd >"$work/dockerd.log" 2>&1 &)
  for _ in $(seq 1 30); do docker info >/dev/null 2>&1 && break; sleep 1; done
  docker info >/dev/null 2>&1 || { echo "dockerd did not start: $work/dockerd.log" >&2; exit 1; }
fi
echo proxy-injected | docker login registry.fly.io -u x --password-stdin >/dev/null

echo "== the live site's files and engines ($site)"
curl -fsS "$site/files.json" -o "$work/files.json"
python3 -I - "$work/files.json" "$dl" "$site" <<'EOF'
import json, os, subprocess, sys, urllib.parse, concurrent.futures
files, dl, site = sys.argv[1:]
d = json.load(open(files))
jobs = []
for f in d['files']:
    p = f['path']
    dest = os.path.join(dl, 'build-web/seasons', p[8:]) if p.startswith('Seasons/') else os.path.join(dl, 'game', p)
    jobs.append((f"{site}/game/{urllib.parse.quote(p)}?v={f['v']}", dest, f['size']))
for e in d['engines']:
    folder = 'build-web' if e['base'] == '/engine/' else 'build-web-asyncify'
    for ext in ('js', 'wasm'):
        jobs.append((f"{site}{e['base']}cm0102_recomp.{ext}?v={e['version']}", os.path.join(dl, folder, f'cm0102_recomp.{ext}'),
                     e['bytes'] if ext == 'wasm' else None))
def get(job):
    url, dest, size = job
    if os.path.exists(dest) and size is not None and os.path.getsize(dest) == size: return None
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    r = subprocess.run(['curl', '-fsS', '--compressed', '-m', '600', '-o', dest, url])
    if r.returncode or (size is not None and os.path.getsize(dest) != size): return url
with concurrent.futures.ThreadPoolExecutor(8) as ex:
    bad = [u for u in ex.map(get, jobs) if u]
if bad: sys.exit(f'{len(bad)} downloads failed, first: {bad[0]}')
# The engine's version is its wasm's time (server.mjs): keep it, so players do not load the engine again.
for e in d['engines']:
    folder = os.path.join(dl, 'build-web' if e['base'] == '/engine/' else 'build-web-asyncify')
    ms = int(e['version'], 36); os.utime(os.path.join(folder, 'cm0102_recomp.wasm'), (ms / 1000, ms / 1000))
    open(os.path.join(folder, 'CMakeCache.txt'), 'w').write(f"CM0102_WEB_SUSPEND:STRING={e['suspend']}\n")
# A season table's version is its size and time (server.mjs): keep the live time, so players do not load it again.
for f in d['files']:
    if f['path'].startswith('Seasons/'):
        ms = int(f['v'].split('-')[1], 36); os.utime(os.path.join(dl, 'build-web/seasons', f['path'][8:]), (ms / 1000, ms / 1000))
print(f"{len(d['files'])} game files, engines {', '.join(e['suspend'] + ' ' + e['version'] for e in d['engines'])}")
EOF

echo "== has the engine or a season table changed since the live ones were built?"
git fetch -q origin main
if [[ -n "${CM_ENGINE_BASE:-}" ]]; then base="$(git rev-parse "$CM_ENGINE_BASE")"
elif git fetch -q origin deploy/engine 2>/dev/null; then base="$(git rev-parse FETCH_HEAD)"
else echo "no branch deploy/engine: the commit the live engines were built from is not known (web/deploy/README.md)" >&2; exit 1; fi
head="$(git rev-parse origin/main)"
build="$dl/build-web"; asyncify="$dl/build-web-asyncify"
if ! web/deploy/engine-guard.sh "$base" "$head"; then
  if [[ $build_engine -eq 0 ]]; then
    echo "build the engines here with --build-engine, or on the Mac and deploy with web/deploy/release.sh" >&2
    exit 1
  fi
  echo "== build the engines of $(git rev-parse --short "$head") (--build-engine)"
  web/deploy/cloud-engine.sh "$head" "$dl/game/cm0102.exe" "$work/built"
  # A copy of the live folders with the new engines in it: $dl stays the live site's, for the next run.
  rm -rf "$work/stage-in"; mkdir -p "$work/stage-in"
  cp -a "$dl/build-web" "$dl/build-web-asyncify" "$work/stage-in/"
  build="$work/stage-in/build-web"; asyncify="$work/stage-in/build-web-asyncify"
  cp -p "$work/built/build-web/cm0102_recomp."{js,wasm} "$build/"
  cp -p "$work/built/build-web-asyncify/cm0102_recomp."{js,wasm} "$asyncify/"
  for f in "$build"/seasons/*; do
    n="$work/built/build-web/seasons/$(basename "$f")"
    if [[ -f "$n" ]] && ! cmp -s "$n" "$f"; then cp -p "$n" "$f"; echo "season table changed: $(basename "$f")"; fi
  done
fi

echo "== stage origin/main"
wt="$work/main"
git worktree remove --force "$wt" 2>/dev/null || rm -rf "$wt"
git worktree add -q --detach "$wt" "$head"
cd "$wt"
echo "commit $(git log --oneline -1)"
node web/deploy/stage.mjs --game "$dl/game" --build "$build" --asyncify "$asyncify"
cd web/deploy/stage
"$fly" config save -a "$app" -y >/dev/null      # the live app's own settings

if [[ $dry -eq 1 ]]; then
  echo "== dry run: build the image only"
  docker build -q -t "registry.fly.io/$app:dry-run" . >/dev/null
  echo "image built; nothing deployed"
  exit 0
fi

echo "== deploy"
"$fly" deploy --local-only --wg=false -a "$app"

echo "== check the live site"
fail=0
for path in /healthz /; do
  code="$(curl -s -o /dev/null -m 30 -w '%{http_code}' "$site$path")"
  echo "$site$path $code"; [[ "$code" == 200 ]] || fail=1
done
curl -fsS "$site/files.json" | python3 -I -c "
import json,sys; d=json.load(sys.stdin)
print('files', len(d['files']), 'missing', len(d['missing']), 'engines', [e['suspend'] for e in d['engines']], 'release', d['release'])
sys.exit(1 if d['missing'] or len(d['engines']) < 2 else 0)" || fail=1
"$fly" status -a "$app" | grep -E '^\s*app ' || true
[[ $fail -eq 0 ]] || { echo "== the site check failed" >&2; exit 1; }
# The engines and season tables now live are those of $head (unchanged by it, or built from it with --build-engine).
git -C "$repo" push -q origin "$head:refs/heads/deploy/engine"
echo "== deployed $(git -C "$repo" rev-parse --short "$head")"
