#!/usr/bin/env bash
# Make disposable snapshots from a local clone without switching branches or modifying its contents.
set -euo pipefail
repo=$(cd "${1:?Path to the local cm0102-web clone}" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
root=$(mktemp -d)
echo "Staging in $root" >&2
cd "$root"
node -e 'for(const [key,sha] of Object.entries(require(process.argv[1]))) console.log(key,sha)' "$here/revisions.json" > pins.txt
while read -r key sha; do
    case "$key" in 117d70710|9fc29a435) continue ;; esac
    mkdir "$key"
    files=(web/{online.js,online.mjs,onlinepc.mjs,onlinepass.mjs,onlinefilter.mjs,early.mjs,levels.mjs,features.js,package.json})
    case "$key" in
      0a8630a2d|0bc9d391e|468e05280|main) files+=(src/recomp_rt) ;;
    esac
    if [ "$key" = main ]; then
        files+=(web/test/{online,onlinepage,onlinepc,plainclicks}.test.js web/deploy/online/{Dockerfile,stage.mjs} server/src/filter.ts tests/online)
    fi
    git -C "$repo" archive "$sha" "${files[@]}" | tar -x -C "$key"
done < pins.txt
cp -R main combined
(cd combined && git apply --check "$here/pc-admission.patch" && git apply "$here/pc-admission.patch")
npm install --prefix "$root" --ignore-scripts --no-audit --no-fund --no-save --package-lock=false ws@8.18.3 >&2
printf '%s\n' "$root"
