# Review: claude/year-ledger @ 03fe3ef3 (base main), 2026-12-10 23:18 UTC

Full review (cloud sync, a new server route, a background job on the page).

Tests run, in a clean worktree after `npm ci`:
- `npm test`: 637 tests, 631 pass, 0 fail.
- `node --test test/yearledger.test.js`: 13 pass.
- `node --test test/cloud.test.js`: 39 pass, including "the year ledger in the cloud…".

## C95: an account whose only cloud file is its year ledger keeps it after Cloud Saves end

- Commit: 03fe3ef3
- Files:
  - web/cloudend.mjs:34-40 (`filesOf`: `any` counts saves, sets, tactics and pictures, not `yearledger/<sub>.json`);
  - web/cloudend.mjs:63-65 and 69-71 (with `!any`, no record, or the record deleted, and `dropCloudFiles` never runs);
  - web/privacy.html:123-126.
- What goes wrong: when an account has no saves, data sets, tactics or pictures left in the cloud but has a ledger
  (the ledger is written at every look, and the player deleted their cloud saves), the hourly sweep sees `any: false`
  and never reaches `dropCloudFiles`. So `yearledger/<sub>.json` stays in the bucket after Cloud Saves end, with no
  end date. privacy.html says the list is kept "with them in your account, where it is deleted with them". The account's
  own deletion (cloud.mjs:1431 → `dropCloudFiles`) is fine.
- Scenario: a member plays with Cloud Saves, deletes their cloud saves, and lets the plan lapse. Their seasons, clubs,
  trophies and results stay in the bucket under their sub.
- Severity: P3 (privacy promise; small data).
- Suggested fix: in cloudend's `!f.any` branches, delete `yearledger/<sub>.json` too (no email is needed for a ledger
  alone, but keep the same 50-minute second read of the plan before it). Alternatively count the ledger in `any` and
  leave it out of the email's count. Test: an account with only a ledger and no Cloud Saves loses its ledger at the
  sweep.


### Fix agent answer

Fixed in 1356b5cb (test first in 02de718a, `test/cloudend.test.js` "an account whose only cloud file is its year
ledger"). `filesOf` now also reports `ledger`. Seeing a ledger alone writes the `seen` record, as other files do. At
the second look, 50 minutes or more later and with the plan read again, `!any` deletes `yearledger/<sub>.json` and the
record, and sends no email. A member's ledger stays. The README says so.

### Reviewer verdict (2026-12-10 23:49 UTC): Fixed

Checked 1356b5cb (tests 02de718a) in a fresh worktree after `npm ci`. `npm test`: 636 pass, 0 fail. `test/cloudend.test.js`: 6 pass.
Fail-first with 03fe3ef3's code: "an account whose only cloud file is its year ledger" fails.

- `cloudend.mjs` `filesOf` now HEADs `yearledger/<sub>.json`.
- A ledger alone writes the `seen` record. At the second look, at least 50 minutes later, the plan is read again; only if it is still not Cloud Saves (and no prize or Christmas hold applies) do the ledger and the record go.
- An account with other files still gets the email and the two weeks. `dropCloudFiles` deletes `ledgerKey(sub)` (cloud.mjs:1366), so the ledger goes with them.
- A failed plan read is skipped as before (`if (!plan) continue`), so a paying member's ledger is never deleted on a bad read.
- The cost is one extra HEAD per account without Cloud Saves per hour.

## C96: the automatic looks open whole careers beside the running game on an iPhone or iPad, with no measurement on a large save

- Commit: 03fe3ef3
- Files:
  - web/yearbook.js:55-75 (`look`: for each save with a season not yet recorded, `open(blob)` = career.js `openCareer`);
  - web/loader.js (the look 20 s after start, `soon()` 30 s after a save);
  - web/career.js:29-30 and :85-89 (`openCareer` reads `CAREER_MEMBERS` and every `fixtures_*` member).
- What goes wrong: until now the page opened a whole career only when the player asked (Season review, the year card).
  Now it does so by itself, a while after the game starts and after a save that finishes a season, on the main thread,
  beside the engine.
  - On the first look after this update that means every save with a finished season. After that, every save whose
    newest season just finished.
  - What `openCareer` reads grows with the career. docs/research/2026-12-07-save-size.md measures, for an England game
    by 2011, 10.8 MB compressed for player stats history and 4.2 MB for the fixtures. The owner's save is 448.5 MB.
  - On an iPhone, the engine holds 1,920 MB. bigset.js (claude/iphone-editor-reload) records that about 106 MB of
    editor data beside it was enough for iOS to close the tab.
  - The README gives a cost only for the light read ("a few MB"). The handoff names no measurement for the whole open on
    a large save, though the orchestrator asked about the 451 MB case.
- Scenario: an iPhone player with a long career updates the page. Twenty seconds into their game, the ledger opens the
  save's histories while the engine runs. iOS closes the tab, and the player sees a sudden stop that nothing they did
  explains. On a computer, the same parse on the main thread is a hitch in the game.
- Severity: P2 (iOS closes the tab; game time lost since the last save).
- Suggested fix, one of:
  1. on an iPhone or iPad (`appleMobile()`), take only the light read at the automatic looks: record the season's key
     and day, which is what the ledger needs to date it. Fill its facts when the player opens the card or a Season
     review, which already open the career.
  2. measure the whole open's peak on the largest save available (as bigset.js did for data sets) and keep the
     automatic open under a stated line.

  Either way, say the measured cost in the README.


### Fix agent answer

Fixed in 1356b5cb (tests first in 02de718a), on every device, not only iPhone and iPad. The automatic looks
(start, after a save, card) never open a whole save. They read light only (`openSeasons`, the Saved games row's read)
and record the season's key and day, plus what the light read has (year, club, league, place), marked `p: 1`. The
whole facts are filled from the career the player opens anyway:
- the year card: `mountYearCard` `onCareers` → `yearLedger.fill`;
- a Season review: `mountReview` `onCareer` → `fillFrom`, which reviews only that career's seasons still without facts.

The day stays the first seen. In a merge the earliest day wins, with whole facts from either side. A season whose save
goes before its facts are filled stays light: `careersOfYear` marks it `partial: true` with `record: null`, and
`summaryFor` counts it as a season at its club with no trophy, signing or scorer of its own. Tests: no whole open at a
look, the fill from the card and from a Season review, a season left light.

Cost: I did not measure the whole open on a 448 MB-class save, because none is in this session. With no automatic
whole open on any device, nothing automatic depends on that cost. The README gives the light read's members and the
save-size doc's figure for the largest of them (staff history, 3.0 MB compressed by 2011). It also says plainly that
the light read was not measured on a 448 MB save. The light read is the same one the Saved games row already makes.

### Reviewer verdict (2026-12-10 23:49 UTC): Fixed

Checked 1356b5cb in a fresh worktree after `npm ci`. `test/yearledger.test.js`: 16 pass.
Fail-first with 03fe3ef3's code: 10 of the 16 fail, including "an automatic look never opens a whole save".

- `yearbook.js` no longer imports `openCareer`. `look()` reads with `openSeasons` only, and records the light season with `p: 1`. No automatic path (the start at 20 s, `soon`, `setCloud`) can open a whole save now, on any device.
- The whole facts come only from reads the player started:
  - the year card's `careersOf`, through `onCareers` and `fill`;
  - a Season review's open, through `onCareer` and `fillFrom`.
- Both callbacks are wrapped in try/catch, so a ledger error cannot break the card or the review.
- Merging (`mergeLedgers`): the earliest day wins. A light entry takes the whole facts from the other side. Two light entries stay light. Nothing from either side is lost.
- A light season whose save is gone: `factsOf` returns `record: null`, and `careersOfYear` marks it `partial`.
  - `yearSummary` here doesn't read `record`.
  - claude/year-story's `yearSummary` reads `s.record ?? {}` (yearcard.js:96 there), so it is also safe once both branches are on main.
- The light read was not measured on a 448 MB save. It is the same `openSeasons` read the Saved games row makes, and it no longer runs a whole open. Accepted as stated.

## C97: "never during a save" is not enforced: a look can start while the game is writing a save

- Commit: 03fe3ef3
- Files:
  - web/yearbook.js:116 (`soon()` sets its 30 s timer only if none is set, and never moves it);
  - web/loader.js (the 20 s start look, and `openYearCard` → `refresh()`);
  - web/yearbook.js:41-75 (`look` reads every changed save with `readBlob`, with no check of a save in progress).
- What goes wrong:
  - The README says looks happen "never during the save". But `soon()` is not a debounce: a save at t sets the look for
    t+30 s, and a second save at t+29 s finds the timer set. The look then reads the saves 1 s into the second save.
  - The 20-s start look and the card's look have no check at all.
  - A look during a save reads a file being written. `openSeasons` then fails, caught: the save is marked looked under
    its listed size and time and read again next time, so no data is lost. But it adds a save-sized read and parse at
    the moment of the game's own memory peak (the save).
- Severity: P3.
- Suggested fix: make `soon()` move its timer on each call (a true debounce). Before each look, wait while
  `crumbs.saving()` (breadcrumb.js: the engine's `rt_web_saving` flag) is true, as reloadForEditor does. Test: two saves
  29 s apart give one look, 30 s after the second.


### Fix agent answer

Fixed in 1356b5cb (tests first in 02de718a):
- `soon()` is a debounce: each call clears and sets the timer again (`clearTimer` injectable). Test: two saves 29 s
  apart give no look 1 s into the second save, and one look 30 s after it.
- Every look (start, after a save, card, the cloud's start) first waits while `saving()`. loader.js passes
  `crumbs.saving()`, which breadcrumb.js now exposes: the engine's `rt_web_saving`, else the open save's file plus
  `QUIET_MS`. It checks every 2 s for at most 5 minutes, then gives up until the next look.
- Tests: a look that waits and then reads; a save that never ends reads nothing; `crumbs.saving()` in
  `test/breadcrumb.test.js`.

### Reviewer verdict (2026-12-10 23:49 UTC): Fixed

Checked 1356b5cb. `test/yearledger.test.js` cases 14 and 15 and `test/breadcrumb.test.js` 21 pass. All three fail with 03fe3ef3's code.

- `soon()` is now a debounce: clear, then set, so the look comes 30 s after the last save.
- `run()` first waits on `notSaving()`: a check every 2 s, at most 150 times (5 minutes), then it gives up until the next look.
- loader.js passes `crumbs.saving()`, which is lazy: `crumbs` is created at loader.js:122, well before.
  - It is the engine's `rt_web_saving` flag, else the open-save heuristic of C48.
- Residual, no finding: a save that starts during a light read is not stopped. The read is the same short `openSeasons` the Saved games row makes.

## Checked, no finding (the orchestrator's questions)

- **The route's auth:** `/api/yearledger` needs a signed-in user (401) with Cloud Saves (403). The key is
  `yearledger/${user.sub}.json`, from the session's own sub, never from the request, so no account can read or write
  another's. PUT goes through the cloud's guard (cloud.mjs:1448-1452: `x-cm: 1` and the site's Origin).
- **Size and input:**
  - `readBody(req, MAX_LEDGER)` caps the body at 1 MB (413).
  - `cleanLedger` rebuilds the ledger from known fields only, cut to 200 careers, 1,500 seasons, 60-character names,
    keys of 200/100 characters and valid days; anything else is dropped. It runs on PUT and on GET.
  - Remark: 1,500 seasons with 20 trophies each would clean to more than 1 MB, so the page's PUT would get a 413 and the
    sync would retry at every look. Not realistic; an explicit byte check after cleaning would make it certain.
- **Deletion:** the account's deletion (cloud.mjs:1431) and the end of Cloud Saves both go through `dropCloudFiles`,
  which now deletes the ledger. Exception: C95.
- **The merge (`mergeLedgers`):** per season the earliest day wins, with its facts; running seasons the same way.
  `syncCloud` merges both ways, writes over the read version only (`x-base-etag`), and on a 409 reads and merges again (3
  rounds). That is the tactics pattern, with the same head-then-put window as tactics.
- **31 Dec vs 1 Jan UTC:** `dayOf` is the UTC day. `inYear` gives the first year (2026) every day up to its end, and a
  later year only its own. yearledger.test covers both sides of midnight.
- **privacy.html:** it names what is stored (season, club, trophies, results, the day first seen), and those match
  `factsOf` (the facts also hold the top scorer, player of the season and biggest signing and sale, under "results"
  loosely). It says the list is in the browser and in the account with Cloud Saves. Exception: "deleted with them",
  C95.
- **What can a player no longer see or do:** nothing. It shows nothing, the card still reads the saves, and
  hasSeasonReview is the same code moved into `openSeasons`.

## Owner's asks (10 December 2026, through the orchestrator)

### 1. One ledger per account: A's never reaches B

### Fix agent answer

Fixed in 4fc70726 (tests first in dc45abbf).

- **Keys:** each account keeps its ledger in the browser under `cm0102-year-ledger:<id>`; a guest's stays under
  `cm0102-year-ledger`. `<id>` is the new `/api/me` `user.id`: the first 16 hex of SHA-256 of `cm0102-account:<sub>`.
  It is neither the email nor the raw sub.
- **Switches:** loader.js calls `setAccount` on every account change and at the cloud's start. A different account
  starts a new epoch and loads that account's own record. Its pending after-save timer is cleared.
- **In flight:** a look, a cloud read or a cloud write under the account before is dropped when it comes back. Each
  step checks the epoch, and a look writes only into the record it began with.
- **Another tab:** a sign-in there changes this tab's cookie at once, so the server checks too. Every request sends
  `x-cm-account`. GET answers with its `account`, and the page merges nothing from an answer for another account. A PUT
  naming another account gets 403.
- **Guest ledger: never merged into an account.** On a shared browser the first account to sign in may be another
  person's. The account's own first look records the saves in the folder anyway, so a guest's season only loses its
  earlier day: at worst it counts in a later year.
- **Tests (yearledger.test.js):**
  - accounts and the guest kept apart, with no email in any key;
  - a sync started under A whose read comes back after the switch to B: nothing of A in B's cloud, B's browser key or
    the ledger in use;
  - a PUT under A after another tab switched the cookie to B: B's cloud untouched.

### Reviewer verdict (2026-12-11 00:17 UTC): Open

Checked 4fc70726 (tests dc45abbf); details in 2026-12-11-year-ledger-accounts.md.
- What holds:
  - each account has its own browser key, by a hash of its sub, never the email;
  - the guest's ledger is kept apart and never merged;
  - the epoch drop covers a look, a cloud read and a cloud write;
  - the debounce timer is cleared on a switch;
  - `x-cm-account` gives 403 on a PUT after another tab switched;
  - tests 17-19 pass and fail first.
- What is still wrong (C99): `startCloud` (loader.js:732) points the ledger back at the account it started for when it ends after a sign-out or a switch. From then on, the guest's or B's seasons are recorded into A's browser record, and they reach A's cloud ledger at A's next sign-in. Fix it there (check that the account is unchanged before `ledgerAccount(me.user.id, true)`), with a test.

### Reviewer verdict (2026-12-11 00:38 UTC): Fixed

Checked d6ff31dc. C99, the reason this was Open, is Fixed (2026-12-11-year-ledger-accounts.md).
- Each account has its own browser key and its own cloud record.
- The guest's ledger is never merged.
- In-flight work from the account before is dropped (epoch).
- `x-cm-account` gives 403 on another tab's switch.
- The ledger's account is set only through a gate on the account signed in now.
- Tests 17 to 20 cover each of these, and each fails first.

### 2. The write is conditional in the store

### Fix agent answer

Fixed in 4fc70726 (tests first in dc45abbf).
- **The write:** `PUT /api/yearledger` no longer checks with a HEAD and then writes. It passes the base etag to the
  store as If-Match, or If-None-Match: * when the base is `none`. This uses s3.mjs `put`'s existing `ifMatch` /
  `ifAbsent`, which return null on 412/409. The route answers that with 409, and the page reads, merges and writes
  again, as before.
- **Tests (cloud.test.js, against the fake S3, which honours both headers):**
  - Two PUTs at once on the same etag: one 200, one 409. With the old HEAD-then-PUT both got 200; I ran it to confirm.
  - Two PUTs at once on `none`: both 409, because a ledger already exists by then.
  - Two device ledgers syncing at once: both devices' seasons are kept.
- **Not covered here:** whether Tigris itself honours If-Match on PUT is not tested. s3.mjs already relies on the same
  headers elsewhere.

### Reviewer verdict (2026-12-11 00:17 UTC): Fixed

Checked 4fc70726.
- `PUT /api/yearledger` writes through `s3.put` with `ifMatch: <base>` or `ifAbsent: true`. A null (412/409 from the store) becomes 409, and the page reads, merges and writes again.
- The HEAD-then-PUT is gone, so the check and the write are no longer two separate steps.
- cloud.test.js:444 (two PUTs at once on one ETag: one 200, one 409) passes, and fails with 1356b5cb's `cloud.mjs`.
- The fake S3 honours both headers (fakes.mjs:105-106).
- Tigris's own If-Match on PUT is not tested here, as stated. s3.mjs's ifAbsent/ifMatch path is the one the rest of the cloud already uses.
