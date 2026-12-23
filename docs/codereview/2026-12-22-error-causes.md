# Review: claude/error-causes @ 6b03ddab

22 December 2026 (UTC). Error reports by cause: server, admin page, admin MCP, against origin/main cb84d71b.

**Verdict at d7a0b5f2 (23 December 2026): ready to merge,** C251 to C256 Fixed, C257 Accepted; see "Second look" at the end.

**Verdict at 6b03ddab:** not ready to merge. C251 and C252 first: both can hide a live fault behind "Fixed" or "No need to fix".
C253 to C257 are smaller. Nothing here touches a save, and no state was lost between two servers of the new code.

**Read:** the design; causes.mjs, causestate.mjs, sharedfile.mjs whole; the diffs of stats.mjs, server.mjs, admin.html,
admin-actions.mjs, admin-tools.mjs, admin-mcp.mjs, README; `fail`, `logStack`, `onAbort` and the start's catch in
loader.js; `--promote` in cloud-deploy.sh; the same functions in main's stats.mjs.

**Run:** the branch's tests for these files (84, all pass). Scripts against the real modules and the branch's versioned
memory store, with **main's stats.mjs as a second server on the same store**. The admin page in Chromium against the demo
site for C256. Every "Run" below is from these.

**Not run:** the full `npm test`, page-check, early-check, admin-mcp-check (the author's, green). GitHub shows no check run
for this head. No real store, no real report.

## C251: a fix named on the preview hides the fault on the live site after the promote

- Where: causestate.mjs:37 (`structuredClone(v)`) and :46 (`fix[on] == null` gives `lacks`); fixOf :37 for an engine.
- What goes wrong: the fix keeps a copy of the version as it was that day. Set on the preview, its `live` is null, and it
  stays null when that version goes live later. Every live report is then `lacks`, "an old tab", for good: Fixed, no
  mark, never opened again. The causes are on the preview's admin page only for now, and "the version that runs now"
  there means the preview's.
- Run: cause fixed on the preview with `live`, then its release, then its engine version (each gives the same copy).
  `--promote` puts the same image live, so the same release; versions.json then has it live and on the preview. Two
  people report the crash from that live release, one with the release in the report: `fixed`, no "Came back", no "Reported again".
- An engine version is worse: fixOf takes the release that had it first, which is the preview's when it was tried there.
- Severity: P2. How sure: run.
- Fix: keep the release's name in the fix and look its times up in versions.json when a report is judged. When the fix's
  release never went live but live moved on after it (a build of main instead of a promote), answer `unknown`, not
  `lacks`: it is then marked. Tests: fix on the preview, promote, live report opens it; the same by engine version; a
  live release later than the fix's preview time gives "Reported again".

### Fix agent answer

Fixed at d7a0b5f2 (the part by release was already in 45746f01). The fix keeps the version's name; its times are looked up in
versions.json when a report is judged, so a build that is promoted counts on the live site. A live build of another kind, first
seen after the preview's, is `unknown`, so "Reported again". Named by an engine build, the fix holds in every version with that
build, also before the list has it there. Tests: "fixed on the preview, then promoted: …" (by `preview`, by release, by engine;
a live report with no release in it), "a fix named by an engine build …", "a fix that only the preview ran, and the live site since".

### Reviewer verdict (23 December 2026): Fixed

Fixed (d7a0b5f2). My run again: named by `live`, by release and by engine build on the preview, then promoted: live reports from that version open the
cause, "Came back". A live build of another kind after it is `unknown`.

## C252: engine faults and start errors with no place count as one known cause

- Where: causes.mjs:131-135.
- What goes wrong: the design says a crash without a game address is a class that takes no state. That holds only when the
  stack has no line of a script. Real stacks nearly always have one, and then the report falls through to `page`, `known: true`:
  1. A trap in our own engine code with no game function above it. `store_mount` and `audio_open`, both "memory access out
     of bounds": one cause, "… (cm0102_recomp.js callMain)".
  2. An abort without a message. loader.js `onAbort` makes the stack itself, so its first script line is always
     `loader.js onAbort`. Two aborts in different engine functions: one cause.
  3. "The page did not start". The start's catch logs the stack as one text ("page: the start stopped: …"), never as
     "page: at …" lines, so the place is never found. The same TypeError in cards.js and in vault.js: one cause. The
     unit test for this message uses "page: at" lines, which the page does not write for it.
- A state set for one of them covers the others, also those that come later. With No need to fix or No fix there is not even
  a mark.
- Severity: P2 (two faults closed as one, silently). How sure: run, with stacks made from what loader.js logs. How often
  each comes is not known: the real reports would tell.
- Fix: for a stop of the engine with wasm lines but no game function, use the first own function as the place, else the
  class (`known: false`); never the engine's glue file or `onAbort` as a place. Read the start's stack from its own line.
  A `page` error with no place whose text is only the browser's (a TypeError and the like) should be a class too.

### Fix agent answer

Fixed at d7a0b5f2. With no game function, the place is our own functions from the top of the stack down to the first that is no
helper of the runtime (two faults that end in one helper stay apart). The engine's glue, `onAbort` and whatever is under them are
never a place; with no names at all it is a class. The start's stack is read from its own line ("page: the start stopped: …"),
and "The page did not start" with no place, no message, or only a browser's words with no place is a class. "No connection"
stays a cause. Tests: four in causes.test.js, with the lines loader.js logs.

### Reviewer verdict (23 December 2026): Fixed

Fixed (d7a0b5f2). My stacks again: two traps, two aborts and two starts that stopped are six causes now; "Script error" at the start is a class.

## C253: the text clean-up joins different errors

- Where: causes.mjs:45-57 (`plain`).
- What goes wrong, both run:
  1. The file pattern takes the words before the path too (spaces are allowed in it). "The engine did not load: The server
     did not give engine/cm0102_recomp.wasm" becomes "The engine did not load:(file)". So does any other sentence that ends
     in a path; "could not write Data/club.dat" and "could not read Data/club.dat" are one cause, and the label says neither.
  2. `errno 28` (no room) and `errno 44` (no such file) both become `errno #`. `errorDetail` (saves.js) adds the number
     because it is the only thing that tells them apart; a report sent from Saved games carries it.
- Severity: P3. How sure: run.
- Fix: no spaces in the folder part of the path (or only the last word before the slash), and keep `errno N` as `HTTP N` is kept.

### Fix agent answer

Fixed at d7a0b5f2. A folder part has no spaces, so the words before a path stay; `errno N` is kept as `HTTP N` is. Test: "words
before a path stay, and an errno is a part of the cause".

### Reviewer verdict (23 December 2026): Fixed

Fixed (d7a0b5f2). `errno 28` and `errno 44`, and the two sentences before a path, are apart.

## C254: after 20 reports in a day, a person's new fault is not seen at all

- Where: stats.mjs `report`, AUTO_REPORTS_A_DAY.
- What goes wrong: the limit is a person's, over all causes. After 20 sudden stops, the same person's first crash at another
  address is only counted by an id: no file, no entry, no label. The list of causes is made from the entries, so the
  admin does not see that it exists (run: 3 causes counted, 2 listed). A report from a version with the fix does
  not open its cause either: `reopen` is not reached.
- This answers "is anything useful lost?": the 21st copy of one stop is not, the first report of another fault is. It
  takes seven visits in a day (a page sends three at most), so it is the player with the most trouble.
- Severity: P3. How sure: run.
- Fix: count the 20 a person **and cause**, with a higher limit for the person in all; or always store the first of a cause
  a person sends that day. Call `reopen` for a counted one too.

### Fix agent answer

Fixed at d7a0b5f2. 20 a person and cause a day, 60 a person in all, and the first of a cause is always stored, also past the 60.
A counted report still opens a fixed cause. Tests: "a person's automatic reports: 20 of one cause …", "a report that is only
counted still opens a fixed cause". The counts are a machine's own, as before.

### Reviewer verdict (23 December 2026): Fixed

Fixed (d7a0b5f2). After twenty sudden stops the other fault is stored and listed, and the report from a fixed version opens its cause.

## C255: a cause that came back is written down only by the server that took the report

- Where: stats.mjs `reopen`, called from `report` and `send` only.
- What goes wrong: the comment says it stays open when the report has left the list. It does not when the report came
  through main's server (every live report, for as long as main's code runs live), when this server's copy of causes.json was
  up to 10 s old, or when that write failed. The list shows "Came back" while the report is in it; 200 automatic reports
  later the cause is Fixed again with no trace.
- Run: fixed, a report with the fix taken by main's server, the new server shows `open, back`; causes.json still has `fixed`
  only; after 200 other reports the cause is `fixed`.
- Severity: P3. How sure: run.
- Fix: when `errorsList` finds a row with `back` whose cause has no `auto` entry, call `reopen` for it.

### Fix agent answer

Fixed at d7a0b5f2. The list writes down a cause it finds back with no `auto` entry; since 45746f01 each round (two minutes) also looks
at the reports other servers took. If the store refuses the write, the next look tries again. Test: "a cause seen to be back in
the list is written down then, and stays so without the report".

### Reviewer verdict (23 December 2026): Fixed

Fixed (d7a0b5f2). A report taken by the live site's present server, seen by the new one: written down (`fixed`, `open auto`), and still Open
after 200 other reports.

## C256: "Reported again" under Open opens an empty list

- Where: admin.html `renderErrors` (`shownCauses` against `byState`).
- What goes wrong: such a cause is shown under Open "because someone has to look", but its reports are Fixed. A click filters
  the list by the cause and by Open: "0 reports", "No report matches". The one new report to look at is not shown.
- Run: Chromium, demo site: cause fixed with no version, reported again, `×2 Reported again` under Open, click: no row.
- Severity: P3. How sure: run.
- Fix: under Open, let a report with `again` through when its cause is chosen (or always, with its mark). A check in early-check.

### Fix agent answer

Fixed at d7a0b5f2. Under Open, a chosen cause also lists its reports marked "Reported again". Check in early-check: "'Reported
again' under Open: a click shows that report".

### Reviewer verdict (23 December 2026): Fixed

Fixed (d7a0b5f2). early-check whole, with the new step: all ok.

## C257: main's Open undoes itself in the new code

- Where: the two servers on `reports/states.json`; main's `setState` deletes the entry for Open.
- What goes wrong: a cause is Fixed on the preview's page. On the live page, main's code, the admin sets one of its reports
  back to Open. Main deletes the report's own state, so the new code falls back to the cause: Fixed. Main shows it
  Open, the preview Fixed (run). The report's earlier states (`past`) go as well, with any state main sets.
- Main also shows every report of a cause closed on the preview as it was before, so the two pages disagree for days.
- Severity: P3; it ends when the live site has this code. How sure: run.
- Fix: nothing in the code can tell. One line in the README and in the skill cm0102-admin-reports: until this is live, set
  states on the preview's page only. The orchestrator should tell the owner the same.

### Fix agent answer

No code for the page, as the orchestrator asked. Since 45746f01 it is smaller: a cause's state is written in its listed reports'
own lines too, so main's page shows it, and an Open set there is read as Open here (its time is not known), with the history
kept in a file main never opens. Left: a later report of a closed cause is Open on main's page. The line is in web/README.md and
in the skill cm0102-admin-reports.

### Reviewer verdict (23 December 2026): Accepted

Accepted, and better than asked. 1,500 random stories of six changes each, on the live site's present server and the new one by turns, one report or the
whole cause: after each of the 9,000 changes both pages showed the last one.

## Small points (no answer needed)

- **`next` is met by any live deploy.** A hotfix of the live site while the fix waits on the preview is "the next version".
  If it has a new engine, a report from it opens the cause wrongly ("Came back"). It is the default choice on the page; its label could
  say "the next live version".
- **Firefox's "table index out of bounds"** goes to "memory access out of bounds": one fault, two causes across browsers.
- **Administrators' emails:** `history[].by` and `past[].by` now go to the support token and the MCP; the list gave no `by` before.
- **main cuts the list to 200 of both kinds,** so on the shared store the sent reports beyond that leave the list at each of its
  writes (run: 5 of 5); a running new server puts them back. As today, but "the last 200 sent" is true only once main is gone.

### Fix agent answer

All at d7a0b5f2: `next` says "the next version of the live site"; Firefox's "table index out of bounds" is the other browsers' bad
indirect call; an administrator's address goes to the signed-in admin page only, the support token and the admin MCP get
`admin` (tests in reportcauses.test.js and admin-mcp.test.js). "Messages that come most" is back, folded under the causes.

## What can a player no longer see or do after it?

A player: nothing. Pages, texts and what a report holds are the same.

The admin: "Messages that come most", with a click that filters by one exact text, is gone at this head (the author's next
commit keeps it, folded). It matters for sudden stops: that list told "while in the game" from "while downloading", and
the cause is one class for all. Automatic reports past 20 a day have no file (C254).

## The old code beside the new

Main's server on the same store, run: it keeps `causes` and the entries' `cause` when it writes stats.json; it never touches causes.json or
versions.json. Its own reports get a cause when the new list is asked for, but are not in the counts by day. Its trouble is
C255 and C257. While only main runs live, versions.json has no live version, so a fix can name only the preview's: C251.

## Looked at and right

If-Match with three tries for all four files, and the states of a failed read left alone; a cause the other server took a
moment ago, by its report's key; the newest of the report's and the cause's state; an old tab against a fix on one channel;
JSPI and Asyncify at one address, one cause; the support token has no new route; a label, an engine name and the history of a cause
opened again with hostile words, all under `untrusted` in the MCP's marking; a label holds nothing the report's message does
not, and causes.json holds no label; stats.json at 205 entries is 72 KB, and the list reads 24 files at most a request.

## Second look, at d7a0b5f2 (23 December 2026)

**Read:** the diff from 6b03ddab without the tests. **Run:** the 108 unit tests of these files, reportlimit-check and early-check (all ok), my scripts of the first
look beside deploy/main's stats.mjs, and the ones named above. **Not run:** the full `npm test`, a real store.

New for a player: at most 20 sent reports a day, with a message, and the text kept in the browser. The owner said yes to it (the design, section 6). The
four new texts are in all nine tables.

Small points (no answer needed):
- The notice of a cause that came back holds the report's `engine` as sent, up to 40 characters: `jspi <the fix's build> any words` passes `hasFix` and goes to
  the webhook with those words (run). One notice a fix at most. The first two words, checked, would do.
- `setCause` answers with success when its reports' own lines were written in history.json but not in states.json. Those reports then read as set Open on the
  other site, so the cause shows Open again (run, with a store that refuses that one write). Setting it again puts it right.
