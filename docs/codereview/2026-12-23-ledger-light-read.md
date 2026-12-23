# Review: claude/ledger-light-read-rules @ 7abb0a92

Date: 23 December 2026 (UTC).

**Verdict: the branch is right. One small finding (C287, P3) to answer; it is one line, and nothing else holds the merge.**

**Read:** all of the diff; the parts of career.js, savepieces.js, seasonrules.js and yearbook.js that it uses.

**Run:**
- 38 real saves, 2001 to 2017, of games with Argentina, Austria, Brazil, Poland and others, one with all leagues: every club of the save with a manager of its own who is there now, every third of them with another club first, some with no club or no job entry. 129,537 managers, 127,154 seasons with the running ones. `openSeasons` against `light()` through a structured clone: seasons with their names, mark, the older key, and the league row of every finished season. None differs. The saves' own managers through `openLight`: the same;
- Chromium with the real worker, four of these saves (one with all leagues): the same as the whole read in the page, in 0.15 to 0.25 s;
- the worker's file not to be had (503): the page reads by itself, the same answer;
- the page of this branch with the worker of the live site (C287);
- the tests of the light read, the year ledger and the diary: 139 pass.

CI is green on this head. **Not run:** a save of hundreds of MB, an iPhone, and the memory.

**Beside the live page, on the same store:** what the ledger holds is the same, so nothing changes for the old code.

## C287: a page with the worker of another version takes a good save for one without a career

- Where: `web/yearbook.js`, `openLight` and `look()`; `web/savepieces.js`, `serve`.
- What goes wrong: the worker's files are fetched when a look begins, long after the page. When they come from the live version (the preview taken back or left while a tab is open, a rollback), that worker does not know `light` and answers with `look()`. `LightCareer` then fails with "read.tables is not iterable". That error has no `broke`, so the save is marked as looked at, and its new season is not recorded until the save is written again. The day then is a later one, which matters at the turn of the year. The same comes after any later release that changes what `light()` gives, for a tab that stayed open.
- Run: the live savepieces.js (180824af) in the worker in Chromium: this error, 0.8 s. In the ledger: `looked` has the save, no career is kept, and a second look with the right worker does not read it.
- Severity: P3. Rare, and mostly the next save repairs it.
- How sure: certain, run.
- Fix: in `openLight`, an answer that is not `light()`'s (no `managers` and `tables`) fails with `broke: true`. In `serve`, a call it does not know should be an error and not a `look()`.

## Small points (no answer needed)

- A save that breaks the reader every time is now asked at each look, where it was put aside before. That is right for the ledger; on a new browser it also means that all saves are read again at each start (`marks.saves` stays false).

## What can a player no longer see or do after it?

Nothing.
