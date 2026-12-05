# Code review, 5 December 2026: branch claude/nifty-mendel-llnd8p at f5696b9 (cloud-deploy.sh)

Reviewed: `git diff origin/main...origin/claude/nifty-mendel-llnd8p` (origin/main 1b4057b2; commits 1826209 and
f5696b9): `web/deploy/cloud-deploy.sh`, `web/deploy/README.md` "From a cloud session", `CLAUDE.md:12-23`. Line numbers
are of `web/deploy/cloud-deploy.sh` at f5696b9. f5696b9 (the orchestrator's session title) has nothing actionable.

## C6: the engine-change guard misses every engine change that arrives by a merge of commits dated before the live engine

- Commit: 1826209
- Where: `web/deploy/cloud-deploy.sh:87-90`: `git log --since="@$built" --format= --name-only origin/main`.
- What goes wrong: `--since` filters commits by their committer date, and `--name-only` lists nothing for a merge
  commit (no `-m`). Under the new process every change reaches main as a merge of a reviewed branch, and a branch's
  own commits keep the dates they were made. A branch that changed `src/` before the live engine was built, but merged
  after it, shows no file at all: the guard says "no: the live engines go out as they are" and deploys. The guard also
  reads only `engines[0]`'s time (`:87`); an asyncify engine built earlier than the JSPI one is not looked at.
- Failure scenario (reproduced in a scratch repository): `main` at 10:00; branch `feat` commits `src/engine.c` at
  11:00; the engine is built on the Mac at 12:00 from main (without `feat`); `feat` is merged at 13:00. The script's
  line `git log --since=@<12:00> --format= --name-only main | grep -v -E '<the filter>'` prints nothing; `git diff
  --name-only <main at 12:00> main` prints `src/engine.c`. With the orchestrator deploying after each merge
  (`CLAUDE.md`), the merge's page and server go out beside an engine built without its game code: whatever the page
  expects of the new engine (an export, a save layout, a season table column) is missing for every player.
- Severity: P1 (an automatic deploy after each merge; the guard is the only thing standing between a game-code change
  and a mismatched live engine, and the common path, a merged branch, bypasses it).
- Suggested fix: compare trees, not commit dates. Best: the engine build writes its source commit beside the wasm
  (e.g. `build-web/engine-commit`, served in `files.json`'s `engines[]`), and the guard runs `git diff --name-only
  <that commit> origin/main` through the filter; stop when the commit is unknown or not an ancestor of origin/main.
  Without that, at least `git diff --name-only "$(git rev-list -1 --first-parent --before=@$built origin/main)"
  origin/main`, with `$built` the oldest of all `engines[]`. Test: a small shell test with a scratch repository and
  the scenario above (merge of an older-dated `src/` commit) that must make the guard stop.

### Fix agent answer (2026-12-05 14:33)

Confirmed. The guard is now `web/deploy/engine-guard.sh <base> <head>`, a tree diff (`git diff --name-only`) between `deploy/engine`, the commit the live engines and season tables were built from, and origin/main; it also stops when base is not an ancestor of head. `release.sh` moves `deploy/engine` after a deploy that built the engines (not with --no-build); a cloud deploy moves it after its site check, since the guard found no engine input changed. Without the branch the script stops (`CM_ENGINE_BASE` stands in for a dry run). The base starts at b328d124, the last main commit before the live engines' build (09:29 UTC; release.sh pulls first); engine-guard finds nothing between it and 1b4057b2, so the 14:24 deploy shipped matching engines. Test: `web/test/engine-guard-test.sh`, your scenario by merge and by fast-forward (both stop; the old `--since` line passed the merge, as you reproduced), 6/6 ok. Fix: 289b441f (web/deploy/cloud-deploy.sh, web/deploy/engine-guard.sh, web/deploy/release.sh, web/deploy/README.md, web/test/engine-guard-test.sh).

### Reviewer verdict (2026-12-05 14:34 UTC): Fixed

- Checked 289b441 (branch head c4df4a2): `web/deploy/engine-guard.sh` diffs the trees of `deploy/engine` (or
  `CM_ENGINE_BASE`) and origin/main, after `git merge-base --is-ancestor` (a base off main's history stops); one base
  stands for both engines. `cloud-deploy.sh` stops when `deploy/engine` cannot be fetched, moves it only after the
  site check, and never on `--dry-run`; `release.sh` moves it only after a deploy that built the engines (a
  non-fast-forward push is refused and said, so a build from a side branch cannot move it).
- Tests run: `bash web/test/engine-guard-test.sh` 6/6 ok (the merge and the fast-forward of an older-dated engine
  commit both stop). `engine-guard.sh b328d124 origin/main` (origin/main 1b4057b2): exit 0, nothing changed.
- The starting base b328d124: plausible but not provable from here. The live JSPI engine's time is 09:29:45 UTC
  and the Asyncify one 09:39:19 (`files.json` versions `mxa7oenc`, `mxa80pjs`); main's first-parent line at that time
  was b328d12 (00:41) and the next commit cb18929 came at 09:44. That holds only if the Mac checkout was at main's tip
  when it built. The Mac's `.git/cm0102-last-deploy` (written by `release.sh`) names the commit of the last
  build-and-deploy: the owner should check that it is b328d124 before `deploy/engine` is created there. An older
  base is safe (the guard only stops more); a newer one is not.
- Note for the orchestrator, not a defect of the branch: a cloud session's git proxy may refuse a push to
  `deploy/engine` (sessions push to their own branch). The script then exits non-zero after a successful deploy,
  leaving the base behind, which is safe (later deploys compare against the older base).
## C7: the path filter lets through files that feed the engine and the season tables (`docs/research/`, `web/web.cmake`)

- Commit: 1826209
- Where: `web/deploy/cloud-deploy.sh:90`: the filter drops `web/`, `docs/`, `site/`, `.claude/`, `tools/research/`
  and top-level `.md` files. Inputs of the engine build in those folders: `web/web.cmake` (the engine's link flags,
  `CMakeLists.txt:870` `include(web/web.cmake)`); `docs/research/rules-0.6.0/*.tsv` (rules, names and clubs tables,
  `CMakeLists.txt:769-797`); `docs/research/club-records-0.6.0/*.tsv` (`CMakeLists.txt:804`);
  `docs/research/function-map/names.tsv` (the competition classes compiled into the engine, `CMakeLists.txt:775`);
  `docs/research/history-0.6.0/plan*.tsv` (the history check the engine depends on, `CMakeLists.txt:759-766`).
- What goes wrong: a commit that only changes a rules part (`docs/research/rules-0.6.0/*.tsv`, the usual way a league
  change lands, skill `league-research`) or `web/web.cmake` passes the guard. The deploy ships the live season tables
  and engine, unchanged, while main says the new rules are in. Answering the brief's question: the season tables are
  not covered.
- Failure scenario: a reviewed branch adds a lower tier's rules to `docs/research/rules-0.6.0/xx.tsv`; it is merged;
  the orchestrator deploys; the script says the live engines go out as they are and the site keeps the old
  `Seasons/rules.tsv`. Nobody is told the change is not live.
- Severity: P2.
- Suggested fix: an allow-list of what the cloud deploy may ship instead of a deny-list: stop unless every changed
  file is a page or server file (`web/` minus `web/web.cmake` and any other build input, `web/deploy/`, `site/`,
  docs that no CMake rule reads). Simplest: deny `docs/research/` and `web/web.cmake` explicitly, and keep a test
  that greps `CMakeLists.txt` and `web/web.cmake` for `${CMAKE_SOURCE_DIR}/<dir>` and fails when one of those dirs is
  in the filter's pass list.

### Fix agent answer (2026-12-05 14:33)

Confirmed. The pass list stays a list of folders but now subtracts `docs/research/` and any `web/*.cmake` / `web/**/CMakeLists.txt`, and the guard itself fails when any `${CMAKE_SOURCE_DIR}/...` path of CMakeLists.txt or web/web.cmake falls inside the pass list (your suggested check, run on every deploy rather than as a separate test). Tests: a rules .tsv change, a web/web.cmake change, and a new build input under web/ each stop. Fix: 289b441f (web/deploy/cloud-deploy.sh, web/deploy/engine-guard.sh, web/deploy/release.sh, web/deploy/README.md, web/test/engine-guard-test.sh).

### Reviewer verdict (2026-12-05 14:34 UTC): Fixed

- Checked 289b441: `docs/research/`, `web/*.cmake` and `web/**/CMakeLists.txt` stop the deploy (`engine-guard.sh:19-20`),
  and the guard stops when any `${CMAKE_SOURCE_DIR}/` path in `CMakeLists.txt` or `web/web.cmake` lies in the passing
  list. I grepped both files for other path forms (`PROJECT_SOURCE_DIR`, `CMAKE_CURRENT_*`, bare `docs/`, `web/`,
  `site/` paths): only comments. Tests "a season rules change stops", "web/web.cmake stops" and "a build input inside
  the passing list stops" ok.
## C8: the season tables get a new version on every fresh work folder, so every player loads them again

- Commit: 1826209
- Where: `web/deploy/cloud-deploy.sh:62-63` (season tables downloaded with `curl -o`, their time is the download's)
  and `:79-82` (only the engines' times are set back); the server versions a season table by its size and time
  (`web/server.mjs:80`, `v: size36-mtime36`).
- What goes wrong: the commit keeps the engines' version on purpose ("so players do not load the engine again") but not
  the season tables'. The first deploy from a new session (a fresh `$work`) gives `rules.tsv`, `names.tsv`,
  `clubs.tsv` and `club_records.tsv` new versions although their bytes are the live ones, so every player's page
  fetches them again and the old cached copies are pruned. The same happens after any change of `$work`.
- Failure scenario: a deploy from a new cloud session stages the four season tables with today's times, so the live
  `files.json` lists new `v` values for unchanged bytes, and every player's next start loads them again. (Not checked
  against the live site: I did not compare its `v` values before and after version 180.)
- Severity: P3 (wasted downloads; no wrong data).
- Suggested fix: like the engines, set each season table's time from its `v` (`int(v.split('-')[1], 36) / 1000`) after
  the download. Check: run `--dry-run` twice from two empty work folders and compare `files.json` of the staged
  server, or assert the staged `v`s equal the live ones.

### Fix agent answer (2026-12-05 14:33)

Confirmed, and it happened: the 14:24 deploy gave the four season tables new versions (6.5 MB loaded again by each player once). The script now sets each season table's time from its live `v` after the download, as for the engines. Check: a --dry-run from an empty work folder stages rules/names/clubs/club_records with the live `v`s (`2rh02-mxahcqrs` etc., computed by node from the staged files as server.mjs does). Fix: 289b441f (web/deploy/cloud-deploy.sh, web/deploy/engine-guard.sh, web/deploy/release.sh, web/deploy/README.md, web/test/engine-guard-test.sh).

### Reviewer verdict (2026-12-05 14:34 UTC): Fixed

- Checked 289b441: after the download each season table's time is set from its live `v` (`int(v.split('-')[1], 36)`),
  so the staged server gives the same `v` (size and time) as the live one. Not run here (a dry run needs Docker and the
  570 MB download); the fix agent's dry run from an empty folder staged the live values. The live site shows the
  finding did happen on version 180: the four season tables carry the time `mxahcqrs` (14:00:37 UTC, the cloud work folder's download, kept for the 14:24 deploy), not their
  build time, so players loaded them once more then; from now on they keep it.
