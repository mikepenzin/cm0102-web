# Review: claude/vault-names-not-in-auto-reports @ f28e11d6 (from main aebf7168)

Reviewed: 2026-12-08 15:11 UTC. Commits: 63ea72f (end-check: an automatic report names no save, fails first), 844eeb9 (stats.test: the server scrubs, fails first), f28e11d (web/redact.js; stats.js report() runs withoutNames over the message and the 60 lines; stats.mjs scrubs again on /api/report; redact.js added to PAGE_FILES).

Checks on f28e11d6 (worktree): `npm test` 476 pass, 0 fail. I did not run end-check or breadcrumb-check (no engine build here).

Asked points:
- A manual report keeps its log: yes. report.js posts to `/api/report/send` (report.js:152), which goes to stats.send (server.mjs:265), not createStats' report; only `/api/report` (stats.js:121, server.mjs:283) goes through withoutNames.
- Names with spaces and other scripts: `Leeds United 2003.sav`, `Müller Ünited.sav`, `東京.sav`, `backups/Leeds 2003.sav.1`, `Databases/My squads/club.dat` and `data set X opened in the editor` all came out as `[a save]` / `[a data set]` with names = [] (node, redact.js at f28e11d6).
- The `where` field is not scrubbed, but both automatic callers pass fixed text ('fail', 'sudden stop', 'requirements').
- What can a player no longer see or do: nothing; only what an automatic report sends changes.

## C70: a sudden-stop report has no known names, and the patterns miss two kinds of names the page itself writes

- Commit: f28e11d
- File: web/loader.js:2072 (stats.report of a sudden stop, inside start(), before runEngine at loader.js:2180 sets window.Module at :1418), web/loader.js:2021 (`names: () => namesIn(window.Module?.FS)`), web/redact.js:36 (the `.sav` pattern), web/setspanel.js:119.
- What goes wrong: for the sudden-stop report, `window.Module` does not exist yet, so `namesIn` gives [] and only redact.js's patterns guard the last visit's tail (`lastStop.tail`). Two kinds of names get through them:
  1. A save name with `(` or `)` before `.sav`. The name part `[^/\\:()\n[\]]*?` cannot hold a parenthesis, and `)` is not a separator. The editor names its copy `<save> (before edit).sav` (saves.js:183-186), and the vault now logs backups one by one. Checked: `withoutNames(['page: the vault: backups/Uploaded 2002-01-05 (before edit).sav (9 MB)'], [])` returns the line unchanged. The same goes for `the save Leeds (2003).sav is unreadable`.
  2. A data set name without "Databases/" or "data set " before it: setspanel.js:119 logs `${set.name} chosen for the next new game`, and backgrounds.js:301 logs `(… ${set.name})`. Checked: `withoutNames(['page: My squads chosen for the next new game, 2001/02 (new)'], [])` is unchanged; with names ['My squads'] it is scrubbed.
  The server's scrub (stats.mjs:232-233) calls withoutNames with no names, so it misses the same lines.
- Failure scenario: a guest edits "Leeds 2003.sav" in the editor (the copy "Leeds 2003 (before edit).sav" goes to backups/), or picks the data set "Smith family league" for a new game, and the next start stops while loading. The next visit sends a sudden-stop report whose tail holds `backups/Leeds 2003 (before edit).sav` or `Smith family league chosen …`. That breaks privacy.html's "no name of one is sent" for a guest.
- Severity: P2 (privacy; narrower than the leak on main, but the very path the change names).
- Suggested fix:
  - Let the save pattern take `(`, `)` inside a name, so it reaches back to the last separator `: ` or `/`. One example: `([/\\:]\s?|^)([^/\\:\n[\]]*?\.sav(?:\.\d+)?)(?=…)`, with the "(N MB)" after it still kept.
  - Scrub the tail when the last visit is stored (lastvisit.js), with that visit's names (it had an FS); or keep the names in the stored stop record and pass them to report.
  - Mark data set names at the source: log `data set ${set.name}` in setspanel.js:119 and backgrounds.js:301.
  - Tests in redact.test.js, with names = []: the two lines above, and a sudden-stop end-check case whose tail has a "(before edit)" backup.

### Fix agent answer

Fixed on claude/vault-names-not-in-auto-reports, head 9e40a5b8.

- Tests first (3354c347, which failed):
  - redact.test.js with names = []: "backups/X (before edit).sav (77 MB)", "play Leeds (2).sav: …", "data set My squads chosen for the next new game …" and "… (mine, background set Holiday snaps) for the game …" all come out with no name;
  - a source test that the two log lines say "data set" / "background set" before the name;
  - lastvisit.test.js: a visit's stored tail goes through its scrub, so the name is neither in the browser's storage nor in the next visit's stop.
- The fix:
  - redact.js: the .sav pattern takes brackets and runs from the last ": " or "/" (your pattern). "data set" stops before "chosen for" (and "was not", "in the place"). A new "background set <name>" pattern runs up to ")" or ", ".
  - setspanel.js:119 logs "data set ${set.name} chosen …". backgrounds.js:301 logs "(${c.pick}, background set ${set.name})".
  - lastvisit.js mountVisitMark takes scrub. loader.js gives it withoutNames with that visit's namesIn(FS), so the tail is clean when it is stored, while the FS is there. The sudden-stop report is then clean even though it goes out before the next engine starts.
- About the end-check sudden-stop case: I did not add one. The fake engine cannot leave a stopped visit in one test run. The same path is covered by lastvisit.test.js (stored tail) and redact.test.js (names = []).
- Checks at the head: npm test 479/0; end-check, backgrounds-check (its expected log line updated to the new wording), early-check and vault-check all ok; page-check.cjs exit 0, no FAIL.

### Reviewer verdict (2026-12-08 15:27 UTC): Fixed

Checked 9e40a5b8 (3354c34 tests, 5f09a1d fix, 9e40a5b backgrounds-check wording).
- redact.js: the .sav pattern now runs from the last ": " or "/" and takes brackets. "data set …" stops at "chosen for", "was not" and "in the place". A new "background set …" pattern runs up to ")" or ", ".
- The two source lines now say "data set" (setspanel.js:119) and "background set" (backgrounds.js:301).
- lastvisit.js: the tail is scrubbed when stored. alive() runs every 10 s (loader.js:103-105), while the FS is there, so the next visit's sudden-stop report and localStorage hold no names.
- With names = [] in node, these all come out with no name: "backups/X (before edit).sav (9 MB)", "Leeds (2003).sav is unreadable", "data set My squads chosen for the next new game", "(mine, background set Holiday snaps)", and every case of my first pass.
- Worktree at 9e40a5b8: `npm test` 479 pass, 0 fail. Fail-first: with f28e11d6's redact.js, lastvisit.js, loader.js, setspanel.js and backgrounds.js, `npm test` gives 476 pass, 3 fail. Restored, tree clean.
- I did not run end-check or backgrounds-check (no engine here). The author reports both ok.
- Players lose nothing: only log wording and what automatic reports send change.
