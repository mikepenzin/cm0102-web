# Review: claude/tests-here @ 67b1d2da

2 January 2027, by the second reviewer. Base: main 984a8d68 (main is now at c007ec7b).

**Verdict (second look, 2 January 2027, cbc59012, main c007ec7b merged in): C705 and C706 Fixed. READY to merge**: the author's full run on cbc59012 is "PASSED, 83 of 83 ok, 1 at the second try" (web, native, link; 44 min; Firefox and WebKit 12 of 12 at the first try).

The second try was app-check.mjs: after a new game is made, and after another save is loaded, the line "the Angular screens are kept" has 30 s to come (`keptLog`), and did not beside the other checks. Alone it did. Not from this
branch: no file of the page differs from main. Why is not proven: too short a wait under load is likely, not shown. Worth a look apart from this branch, because what it waits for is what keeps the screens for a start without a connection.

First look, at 67b1d2da: not ready yet, C705 first.

**Read:** run-all.mjs, checks.mjs, ended.cjs, checks.test.js, native_tests.py whole; the seven workflows against the command, step by step; the rules in CLAUDE.md and the
four skills; the two READMEs.

## C705: a change of the game's code alone runs none of the page's tests that read that code

- **Where:** web/test/checks.mjs, `PARTS.web.paths`.
- **What goes wrong:** at least nine unit tests of web/ read files outside it: src/recomp_rt/win/options_screen.c, options.c, rules_list.h, match_record.c, first_database.c, seasons_db.h, main.c,
  src/recomp_rt/host/web.c, src/recomp_rt/rt_layout.h, src/cm3/key_ids_table.c, docs/research/rules-0.6.0, docs/admin-mcp.md and its coverage page, tools/research/merge_leagues/save_sites.py. A branch that changes only such a file gets
  "the parts this branch changes: native" (for docs/admin-mcp.md "nothing to run"), a PASSED, and a READY. Among the tests left out is "every option of the game's own box is in Settings", which guards just
  what the lesson of 7 December is about: an option of the game that the page does not have.
- **Seen:** a row added to the box in options_screen.c: the command lists the native part only; `node --test test/gameoptions.test.js` fails.
- **Before:** web.yml had the same paths, so this hole is old. But CLAUDE.md now calls this run the full set and the only one, and tells the reviewer not to run more.
- **Severity:** medium: no player is hurt by the command itself. **How sure:** certain.
- **Fix:** the unit tests (three minutes) for these files too, or for any change of src/, tools/ and docs/; and a test that looks for the files outside web/ that web/test/*.test.js read and asks that each calls for
  the unit tests, or the list goes stale.

### Fix agent answer

Taken, fixed at cbc59012. `PARTS.unit` in checks.mjs: a change of src/, tools/, tests/, server/, skills/, the two admin-mcp pages, rules-0.6.0, bosman-base.txt, LICENSE, .gitignore or CMakeLists.txt runs the unit tests, as "the parts this
branch changes: unit, native". The list is from a trace (strace) of all the unit tests, so it has what the tools they start read too. The test "a change of a file outside web/ that a unit test reads runs the unit tests" failed first; it
looks for the files that the tests and their helpers name, and fails when a place is taken out of the list (tried with four). Its limit: a name put together from pieces without a slash, and what a started tool reads, it does not
see; the traced files are in it by name. Your row in options_screen.c with today's command: the unit tests are in the run.

### Reviewer verdict (2 January 2027, cbc59012): **Fixed**

The same row in options_screen.c again: the command now takes "unit, native", and run with the unit tests it ends with FAILED and names "every option of the game's own box is in Settings". With `src/` taken out of `PARTS.unit`, checks.test.js
fails. The limit named in the answer is fair: a file that only a started tool reads has to be added by hand.

## C706: the last line does not say that Firefox and WebKit were left out

- **Where:** web/test/run-all.mjs, the last lines of `main`.
- **What goes wrong:** the handoff gives the last line, and the reviewer goes by it. With `--chromium-only` it is the same "PASSED, 70 of 70 ok; the parts this branch changes: web"; what was not run is on the line before.
- **Seen:** `run-all.mjs --chromium-only setsync vault-keep …`: the last line has no word of it.
- **Severity:** low: the rule also asks the author to name that run. **How sure:** certain.
- **Fix:** "without Firefox and WebKit" in the last line itself.

### Fix agent answer

Taken, fixed at cbc59012: "PASSED, 70 of 70 ok, without Firefox and WebKit; …" in the last line itself (`lastLine`, with a test).

Of the small points, also done: the test of the workflows goes over the folder, with pages.yml and online-release-join.yml as the two exceptions; a BROWSER of the shell does not reach the runs named as Chromium's (a test); the run of
the link part says that the Windows build was not run; publicfiles-check.mjs has both browsers in its line, and passes in them at c2d5ed9a (main is merged in).

### Reviewer verdict (2 January 2027, cbc59012): **Fixed**

Seen in a run: "PASSED, 3 of 3 ok, without Firefox and WebKit; …". The small points too: a fifth workflow that starts by itself fails the test, and a wrong `BROWSER` in the shell no longer reaches Chromium's runs.
The merge with main keeps vault-browsers.yml by hand only, with main's new step. Run here at cbc59012: checks.test.js 16 of 16, setsync-check and publicfiles-check in Chromium.

## What was looked at hardest

- **Nothing that GitHub tested is lost:** every step of web.yml, vault-browsers.yml, native.yml and the Linux job of link-app.yml is in the command. Not in it, as the author says: the Windows job.
- **A PASSED that is not one:** a check that fails, rejects, hangs, loses its browser in the middle, or ends with code 0 while it still waits is a failure. A file changed during the run makes the run FAILED. A check file without a
  line fails the unit tests. Uncommitted changes are said in the last line.
- **Stopped by hand** in the middle of a browser check: no check and no browser of it stayed.
- **The second try** does not hide: the last line counts it and the line above names it. To accept PASSED then is the rule's choice, and the handoff has to say it.

## Small points (no answer needed)

- The test "no test run starts by itself" looks at four workflows by name. I added a fifth that starts on each push to main: nothing failed. Going over the folder, with pages.yml and online-release-join.yml as the named exceptions, would catch it.
- A PASSED of the link part does not remind of the Windows build, which a change of desktop/ needs by hand.
- `BROWSER` set in the shell reaches the runs that are named as Chromium's. With a wrong name they fail; with `firefox` they would run in Firefox and be told as Chromium's.
- At the merge with main, publicfiles-check.mjs needs `browsers: ['firefox', 'webkit']` in its line: vault-browsers.yml on main has it in both.

## For the owner to know

With this, no second machine tests main after a merge: the word of the author's run is the only one. The one exception in CLAUDE.md, starting the Windows build of Link at GitHub, is the author's wording, as the author says.

## What can a player no longer see or do after it?

Nothing. No file of the page changed.

## Run here

checks.test.js (13 passed); the command by name for seven tasks; the failures above, each made on purpose; a stop by hand. Not run: the whole set (the author's line is for this head: 80 of 80), and nothing in Firefox or WebKit, which this container does not
have; the native and link parts.
