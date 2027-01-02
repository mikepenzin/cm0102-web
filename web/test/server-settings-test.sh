#!/usr/bin/env bash
# The settings each deploy gives fly (server-settings.txt; reviews C382, C595, C596), with cloud-deploy.sh whole and stand-ins for fly,
# docker, curl and node; nothing leaves the scratch folder: bash web/test/server-settings-test.sh
set -uo pipefail
deploy="$(cd "$(dirname "$0")/../deploy" && pwd)"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
git init -q --bare "$t/origin" && git init -q -b main "$t/r" && cd "$t/r"
git config user.email t@t && git config user.name t && git remote add origin "$t/origin"
mkdir -p web/deploy docs/web-port "$t/bin" && cp "$deploy"/*.sh "$deploy"/*.mjs web/deploy/
echo 0.8.1 > docs/web-port/bosman-base.txt; echo '${CMAKE_SOURCE_DIR}/src/a.c' > CMakeLists.txt; : > web/web.cmake
file=web/deploy/server-settings.txt
commit() { git add -A && git commit -qm "$1" && git push -q -f origin HEAD:refs/heads/main && git rev-parse HEAD; }
values() { printf 'preview CM_ASYNCIFY_READS=%s\nmain CM_ASYNCIFY_READS=%s\n' "$1" "$2" > $file; }
D="sha256:$(printf '1%.0s' $(seq 64))"; D2="sha256:$(printf '2%.0s' $(seq 64))"
running() { printf '[{"Digest":"%s","Tag":"%s"}]' "$1" "$2" > "$t/running"; }
cat > "$t/bin/flyctl" <<S
#!/usr/bin/env bash
echo "\$*" >> "$t/said"
case "\$1" in
  image) cat "$t/running" ;;
  releases) printf '[{"ImageRef":"registry.fly.io/x:%s","Status":"complete","CreatedAt":"2026-01-01T00:00:00Z"}]' "\$(sed 's/.*"Tag":"\([^"]*\)".*/\1/' "$t/running")" ;;
  secrets) if [[ "\$2" == list ]]; then cat "$t/secrets"; exit \$(cat "$t/secrets-exit"); fi ;;
esac
S
printf '#!/usr/bin/env bash\n[[ "$1" == login ]] && cat >/dev/null\nexit 0\n' > "$t/bin/docker"     # login reads its password, else the script ends on a broken pipe now and then
cat > "$t/bin/curl" <<S
#!/usr/bin/env bash
out=""; for ((i = 1; i <= \$#; i++)); do [[ "\${!i}" == -o ]] && { n=\$((i + 1)); out="\${!n}"; }; done
if [[ "\$*" == *preview*files.json* ]]; then echo '{"preview":true}' > "\$out"; printf 403
elif [[ "\$*" == *files.json* ]]; then j='{"files":[],"missing":[],"engines":[{"base":"/engine/","version":"a","suspend":"jspi","bytes":0},{"base":"/engine-asyncify/","version":"a","suspend":"asyncify","bytes":0}],"release":"r","game":"0.8.1"}'; if [[ -n "\$out" ]]; then echo "\$j" > "\$out"; else echo "\$j"; fi
elif [[ "\$*" == */engine* ]]; then : > "\$out"
elif [[ "\$*" == */source ]]; then echo "<a href=\"https://x/tree/\$(cat "$t/names" 2>/dev/null || cat "$t/staged")\">"
else printf 200; fi
S
printf '#!/usr/bin/env bash\ncase "$1" in *stage.mjs) mkdir -p web/deploy/stage/web; git rev-parse HEAD | tee "$CM_CLOUD_WORK/../staged" > web/deploy/stage/web/commit.txt; echo "app = \\"x\\"" > web/deploy/stage/fly.toml;; *packs.mjs) echo "[]";; esac\n' > "$t/bin/node"
chmod +x "$t/bin"/*; : > "$t/secrets"; echo 0 > "$t/secrets-exit"
fails=0
# run <name> <wanted exit> <a value fly deploy must get, or - for no deploy> <words it must say> <options...>
run() {
  local name="$1" want="$2" value="$3" words="$4" out got line; shift 4; : > "$t/said"
  out="$(PATH="$t/bin:$PATH" CM_CLOUD_WORK="$t/work" bash web/deploy/cloud-deploy.sh "$@" 2>&1)"; got=$?
  line="$(grep '^deploy ' "$t/said" | tail -1)"
  if [[ $got -eq $want && "$out" == *"$words"* ]] && { if [[ "$value" == - ]]; then [[ -z "$line" ]]; else [[ "$line" == *"--env CM_ASYNCIFY_READS=$value"* ]]; fi; }; then echo "ok $name"
  else echo "FAIL $name: exit $got, fly got: ${line:-no deploy}"; echo "$out" | tail -5; fails=1; fi
}
at() { git push -q -f origin "$1:refs/heads/deploy/main" "$1:refs/heads/deploy/engine"; }

values memory webkit; old="$(commit old)"; at "$old"; running "$D" x
values all all; new="$(commit new)"
git reset -q --hard "$old"; git push -q -f origin "$new:refs/heads/main"          # a checkout one commit behind
run 'the main site from a checkout that is behind: the value of the commit that goes out' 0 all "settings (main) of ${new:0:12}: CM_ASYNCIFY_READS=all"
at "$old"; run 'the preview the same' 0 all "settings (preview) of ${new:0:12}: CM_ASYNCIFY_READS=all" --preview --admins
at "$old"; values all memory
run 'a line changed in the folder and not committed is not taken' 0 all 'settings (main)'
at "$old"; run '--from a commit: its own value' 0 webkit "settings (main) of ${old:0:12}" --from "$old"
git checkout -q $file
# The source code a version names (/source): the commit that runs, and one that GitHub has.
at "$old"; echo 0000 > "$t/names"; run 'the site names another commit as its source code: the site check fails' 1 all "/source does not link to $new"
if [[ "$(git ls-remote origin refs/heads/deploy/main | cut -f1)" != "$old" ]]; then echo 'FAIL the branches moved'; fails=1; fi; rm "$t/names"
git commit -q --allow-empty -m local; run 'a commit that GitHub does not have: nothing is deployed' 1 - 'GitHub' --from "$(git rev-parse HEAD)"; git reset -q --hard "$old"
at "$old"; git push -q -f origin "$new:refs/heads/deploy/preview"; running "$D2" "preview-${new:0:12}-1"
run 'a promote: the main line of the preview'"'"'s commit' 0 - "settings (main) of ${new:0:12}: CM_ASYNCIFY_READS=all" --promote --dry-run
echo 'CM_ASYNCIFY_READS abc' > "$t/secrets"
run 'a secret of the same name: it says that it wins' 0 - 'it wins over' --promote --dry-run
: > "$t/secrets"; echo 1 > "$t/secrets-exit"
run 'the secrets are not known: it says so' 0 - 'are not known' --promote --dry-run
echo 0 > "$t/secrets-exit"
# The way back: the values of the version it goes back to.
running "$D" x; web/deploy/way-back.sh note "$t/bin/flyctl" cm0102-web "$new" >/dev/null 2>&1; at "$new"; running "$D2" x
run 'back, the dry run: names the older version'"'"'s value' 0 - "settings (main) of ${old:0:12}: CM_ASYNCIFY_READS=webkit" --back --dry-run
run 'back: gives fly that value' 0 webkit 'runs' --back
git reset -q --hard "$old"; git rm -q $file; none="$(commit none)"; at "$old"
run 'a commit with no such file: the default, and it says so' 0 webkit "has no $file"
values all all; echo 'main cm=1' >> $file; bad="$(commit bad)"; at "$old"
run 'a bad line stops before anything is deployed' 1 - 'not a setting'
if grep -q '^secrets set\|^secrets unset\|^deploy' "$t/said"; then echo 'FAIL the bad line: something was changed on Fly'; fails=1; fi
exit $fails
