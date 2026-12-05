# Code review, 5 December 2026: branch claude/cloud-engine-build at 81210bf (engines built in the cloud)

Reviewed: `git diff origin/main...origin/claude/cloud-engine-build` (origin/main 7b4e30e; one commit, 81210bf):
`web/deploy/cloud-engine.sh`, `web/deploy/emsdk/Dockerfile`, `web/deploy/cloud-deploy.sh` (`--build-engine`),
`web/deploy/README.md`. Line numbers are of 81210bf.

Checked and fine: `$dl` stays the live site's copy (`cloud-deploy.sh:111-113` copy it with `cp -a` to
`$work/stage-in`, which keeps the live times, and only that copy changes); a season table whose bytes are unchanged
keeps its live version (`cmp`, `:117-120`); `deploy/engine` moves to `$head` only after the site check, never on
`--dry-run`, and a failed deploy leaves it where it was, so the next run builds again (from the kept build folders);
the engines are built from `$head`, the commit that is staged; `cm0102.exe` comes from the live download, whose bytes
`stage.mjs` checks against `tools/clean_files/manifest.tsv` before any deploy; `.js` and `.wasm` of each engine are
copied together; the build script runs under `set -euo pipefail` (`cmake --build ... | tail -1` still fails the run).

## C12: a rebuilt engine always gets a new version, even when its bytes are the live engine's: every player loads 50 to 58 MB again

- Commit: 81210bf
- Where: `web/deploy/cloud-deploy.sh:115-116` (`cp -p "$work/built/build-web/cm0102_recomp."{js,wasm} "$build/"`, the
  same for Asyncify) copy the built engines with their build time, always. The server versions an engine by its
  `.wasm` time (`web/server.mjs`, `engineIn`: `version = Math.floor(e.wasm.mtime).toString(36)`). The season tables
  next to it are compared first (`:117-120`); the engines are not.
- What goes wrong: the guard stops for any change in `docs/research/` and in other build inputs (C7), many of which
  do not change the engine's bytes: a research note, a rules part that changes only `Seasons/rules.tsv`, a test, a
  tool. With `--build-engine` each such deploy rebuilds, the build gives the same bytes (the commit's claim: the same
  commit gives the same engine to the byte), and still ships them under a new version. Every player's next start
  downloads both engines again: 49.9 MB (JSPI) and 57.6 MB (Asyncify), the sizes the live `files.json` gives now. It
  is C8 again, for files about eight times larger.
- Failure scenario: a reviewed branch adds a research note under `docs/research/`; it merges; the orchestrator deploys
  with `--build-engine`; the guard stops, the build compiles nothing new (or relinks to the same bytes), and the live
  engines get a new `?v=`. Every player's next start shows "Loading the game files" for 50 MB.
- Severity: P2 (each deploy after a merge that touches a build input; the guard is wide on purpose, so this is the
  common case for `--build-engine`).
- Suggested fix: as for the season tables, for each engine `cmp` the built `.wasm` and `.js` with the live ones in
  `$work/stage-in` and copy only when they differ (keeping the live time otherwise). Check: a dry run with
  `--build-engine` on a commit that only adds a file under `docs/research/` stages both engines with the live
  `version` values.

### Fix agent answer

Taken. The step that puts the built files into the copy of the live folders is now `web/deploy/take-built.sh`, which
`cloud-deploy.sh` runs instead of the copies. Each engine's `.js` and `.wasm` are compared with the live ones and
taken only when either differs, and then both together, because the version is the `.wasm`'s time: a changed `.js`
under an old version would stay in players' caches. Each season table is compared the same way, and a missing built
file stops the deploy. Test first: `web/test/take-built-test.sh` (five cases: changed engine taken with its time,
unchanged engine keeps its live time, changed and unchanged season table, a `.js`-only change takes its `.wasm`
too) failed before the script existed and passes now. The dry run on main (C9) still takes both engines, as
`heap.c` changes their bytes.

### Reviewer verdict (2026-12-05 16:09 UTC): Fixed

- Checked 18724e5 (branch head): `web/deploy/take-built.sh` replaces the copies in `cloud-deploy.sh`. Per engine it
  compares both `.js` and `.wasm` with the live copy and takes the pair, with the build time, only when either differs;
  otherwise both keep their live time, so the version (the `.wasm` time) stays. Season tables: each live table is
  compared with the built one and taken only when it differs. A built file that is missing now stops the deploy
  (`need`), where the old loop kept the live table silently (the residue of my withdrawn C13).
- Test run: `bash web/test/take-built-test.sh` on the branch: 5/5 ok (changed engine taken with its time; unchanged
  engine keeps its time, `.js` and `.wasm`; changed table taken; unchanged table keeps its time; a changed `.js` alone
  takes its `.wasm` too).

## C13: a season table the build did not make is silently left at the live one, and then `deploy/engine` says it is current

- Commit: 81210bf
- Where: `web/deploy/cloud-engine.sh:53` (`cp -p "$src"/build-web/seasons/* ... 2>/dev/null || true`) and
  `web/deploy/cloud-deploy.sh:117-120` (a live table whose built file is missing is kept: `[[ -f "$n" ]] && ...`; a
  table the build made that the live site does not have is never copied, since the loop walks the live files).
- What goes wrong: after an engine build the guard is satisfied for good: `deploy/engine` moves to `$head` (`:156`),
  so a season table that was not updated is never flagged again. Today the four tables are built by `seasons_rules`
  (`CMakeLists.txt:817-819`), which the JSPI build runs, so a missing one means a build that broke in a way `set -e`
  did not catch; but a new table added to `SEASON_TABLES` (`web/server.mjs:42`) by a later commit is a plain case:
  the build makes it, the loop does not copy it, the staged server lists it as missing, and the deploy has already
  gone out when the site check reports `missing`.
- Failure scenario: a release adds `Seasons/history.tsv` to `SEASON_TABLES` and to `seasons_rules`. A cloud deploy
  with `--build-engine` builds it, stages without it (the loop walks the live four), deploys, and fails its site
  check with one file missing: the live page then lacks the table the new engine reads.
- Severity: P3.
- Suggested fix: walk the built tables, not the live ones: for each name in the built `seasons/`, copy it when it is
  new or its bytes differ; and fail (not `|| true`) when the build made none, or fewer than the server's
  `SEASON_TABLES`. Better still, stage into a scratch folder and run `stage.mjs`'s own inventory check (no file
  missing) before `fly deploy`, so a missing table stops the deploy instead of being found after it.

### Reviewer note (2026-12-05 16:05 UTC): C13 withdrawn

My failure scenario is wrong: `stage.mjs` already stops when a file of the inventory is missing
(`web/deploy/stage.mjs:89`, "files are missing or of another size"), and the inventory includes every
`SEASON_TABLES` name, so a table the server expects but the stage folder lacks stops the deploy before `fly deploy`,
not after it. What is left (a built table quietly not copied after a build that broke without failing) has no
concrete path today. No answer needed.
