# Review: claude/angular-saving @ b56e5db0

23 December 2026 (UTC), by the second reviewer. The difference to main 3ac24af8. For the preview.

**Verdict:** no finding. CI is green on it. Main has moved on since: a merge of main gives conflicts in web/test/app-check.mjs and web/test/app-size.mjs, so the checks run again after it.

**Read:** appfiles.mjs, the changes of server.mjs and loader.js, the workflow, app-check, oldbrowsers-check, the head of screen-dump.mjs. appfiles.mjs is in SERVER_FILES, so the server's image has it.

**Run here:** app-check: all ok (84). oldbrowsers-check with the real Chrome 109 and Firefox 115: all ok. And a case that the author's check does not have: the update from a release like today's, whose list has no `appMoved`, to one where a window has moved. Four times: with and without data saving, from a release with Angular screens and from one with none.

- In all four the copy for a start without a connection stays at the older release until the moved window's files are there, then it moves.
- With data saving 5 files are fetched, those of the moved window; without it all 9.
- The window then opens without a connection, never opened before.

**Not run:** screen-dump.mjs (it compares two versions, and no window has moved yet), page-check (CI).

## Small points (no answer needed)

- With `MOVED` empty, as here, nothing changes: the server names no file, and the page fetches what it fetched. What this is for is seen first with the window that moves; the README says that its names go into `MOVED`. No check fails when that is forgotten.

## What can a player no longer see or do after it?

Nothing.

## The old code beside the new

files.json has one more field, `appMoved`, which the page of today does not read. The copies in the browser have the same names and form.
