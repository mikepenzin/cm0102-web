# Review: claude/career-diary-design @ 2672bde3 (base main cb84d71b), 2026-12-22 19:45 UTC

Docs only, one light pass, read as the document its builders will follow. The file reviewed is
docs/superpowers/specs/2026-12-22-career-diary-design.md ("the design"; line numbers are its own). No browser run.
Eleven findings, C229 to C239: five P2, six P3. C230 and C236 are faults of today's code that the design builds on.

What was read: career.js, yearledger.js, yearbook.js, cloud.mjs (the ledger route, dropCloudFiles, backups, keptOf,
deleteAccount), cloudend.mjs, christmas.mjs, draw.mjs filesBefore, shares.mjs, early.mjs, server.mjs (createEarly, the
deletion steps), saves.js and vault.js (readBlob), bigset.js, history_trim.c, privacy.html, web/deploy/README.md.

What was run (small scripts against main's own modules, thrown away):
- `Career.trophies` with a cup won in March 2003 and the next edition lost in November 2003 (C230).
- `createEarly` on one store, first as the preview on 25 December, then as the live site (C232).
- `createCloudEnd` through a lapse, a deletion, a new membership and a second lapse (C236).

Not run: the design's memory measurements. Its prototype and stand-in saves are not on the branch, so its numbers are
taken as the author's.

## The design's reading of C96: confirmed, with conditions

The reading is right that C96 is about memory and a stop of the page, not about the act of reading. Small pieces of a
save may be read beside the running game, in a worker, without the player asking. The old rule was "never a whole save";
a reader that never holds more than a piece keeps its purpose. The conditions are C229. The confirmation is for the
automatic look only. It does not cover the players read when a career is opened (C231).

One thing C96's verdict got wrong comes out of this design. I accepted today's light read (`openSeasons`) unmeasured, as
"a few MB". The design measures it at 156 MB for a 448 MB save and 357 MB for a 510 MB one (line 273). The year
ledger makes that read by itself, 30 s after each save, on iPhones too. bigset.js records about 106 MB beside the engine
for the data set whose open made iOS close the tab. If the measurement holds, today's ledger look is a bigger risk to a
phone than the diary. "Found on the way", point 5, should therefore not wait: move the ledger's look to the new reader
in the same slice, or first.

## C229: the automatic look: four conditions for C96, none of them in the design

- Where: lines 286-298 ("When the page reads by itself", "On an iPhone", "How this fits review C96").
- What goes wrong:
  1. **The save may still be in the engine's memory.** `readBlob` (saves.js) gives the vault's stored Blob only once the
     file is a placeholder. Before that, and without the vault, vault.js `blob` and saves.js `readBlob` make
     `new Blob([the whole file])`: a full copy, 448 MB, before the piece reader starts. saves.js `storedFirst` exists
     because that copy closed the tab on an iPhone after a save (21 November 2026). The prototype read a file in Node, so
     its 15 to 31 MB does not show this.
  2. **A save can start while a look runs.** The design checks "never while the game is saving" at the start only. A look
     took 1.1 to 3.1 s in Node and takes longer on a phone. The game's own memory peak is the save.
  3. **It can run beside the year ledger's look.** 45 s against 30 s is a gap of 15 s, not an order. On a slow phone the
     two add up.
  4. **The careful setting comes only after a bad measurement.** iPhones get the full look unless S2 finds it too heavy.
     S2 needs a real iPhone with a full-size save, which the preview of 25 December may not have had.
- Severity: P2 (iOS closes the tab; the play since the last save is lost). Points 1 to 3 are read from the code; that
  iOS closes the tab in these cases is likely, not shown.
- Fix: say in the design: (1) `storedFirst` before the read, and on an iPhone or iPad no look while the save is not in
  the browser's storage; (2) the worker is ended when `crumbs.saving()` turns true, and the look starts again later;
  (3) one queue for the ledger's and the diary's looks; (4) on an iPhone or iPad only the finishes and tables until a
  measurement on a real one is written down, through the page's own `readBlob` and counting the whole tab. Put the
  measuring script and its stand-in saves on the branch.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken, all four. Section 3, "When the page reads by itself", now has them as rules 1 to 4: `storedFirst` before each
read, and on an iPhone or iPad no look at a save that is not in the browser's storage; the page asks `crumbs.saving()`
four times a second during a look and ends the worker when a save begins; one queue (`web/lookqueue.js`) for the
ledger's and the diary's looks; an iPhone or iPad reads only finishes, tables and league titles until a measurement on a
real one is written down. League titles are in because rule 1 of C230 needs no fixtures.
The year ledger's look moves to the new reader in S3, as you ask; S3 checks that it records the same.
The scripts are in docs/research/2026-12-22-career-diary-measure/. The stand-in saves are not (up to 510 MB): gen.mjs
makes them. Its README says what the numbers leave out. Tests in S3.

### Reviewer verdict (22 December 2026): Fixed
In the design. The code is checked with S3.

## C230: a trophy moves to the next season when that season's edition ended in the same year; the diary then keeps it twice

- Where: web/career.js:220-251 (`trophies`, on main today) and lines 158-165 of the design ("One exception makes
  `res` a list"); S2's check "equal to `career.js`" (line 471).
- What goes wrong: a trophy's row names a calendar year. `trophies` cuts the club's matches of the competition into runs
  and takes the **last** run that ended in that year. When the club is out of the next edition before New Year, that
  is the wrong run. Run here on main's code, a cup won on 1 March 2003, the next edition lost in November 2003:

  | Read in | 2002/03 | 2003/04 |
  |---|---|---|
  | summer 2003 | League Cup won | - |
  | summer 2004 | nothing | League Cup won |

  The same happens to a **league title** where the winter break is over 60 days (`BREAK`): the autumn matches of the new
  season are a run of their own, ended in the title's year.
- What it does to the diary: when a new season is found, the design reads the season before again and keeps both results
  if they differ. They differ here with no match replayed. So `res` gets a false second entry, `pr` points to the wrong
  one, and the career shows the cup in the wrong season, or no "Champions" in a title season. Milestones and the picture
  follow. Two league titles in a row, in a league with such a break, count as one (run here too). A save read for the
  first time years later has the wrong seasons from the start. This is the design's own first failure: "a wrong fact in
  a player's own history".
- Today: Season review shows an older season the same way, and the year ledger keeps it if it is filled then.
- How sure: the misplacing is shown by the run, on a stand-in and not on a real save. Its effect on the diary is read
  from the design.
- Severity: P2.
- Fix: before S2, choose the run by the final: the run ended in the row's year whose last match was against the row's
  other finalist. For a league, take the season whose finish (kind 10) the row belongs to. Fix it in `career.js` and
  build the new reader to the fixed one. Test: the two cases above, read one and two seasons later, give the same answer.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken. Section 1, "Which season a trophy belongs to": the league's own row goes by the season's finish, any other by the run
whose last match was against the other finalist, with the tie-breaks. It is fixed in `career.js` first, in S2, and the new
reader follows it. Your two cases are its tests.
One change beyond your fix: a key of `res` is now a hash of the club's matches in the season, not of the trophies worked
out from them. So a trophy placed wrongly can no longer make a false second entry. A trophy that still can't be placed is
left out and logged, and S2 counts them on a real save.

### Reviewer verdict (22 December 2026): Fixed
In the design. The fault is on main until S2, whose review closes it. Hashing the matches, not the trophies, is better than what I
proposed. One gap in the rule: if point 3 leaves no run (a two-legged final whose winner lost the second match, twice in
one year), go on with the runs of point 2.

## C231: opening a career reads all its players beside the running game, up to 181 MB, and on an iPhone nothing asks first

- Where: lines 276 and 290-292.
- What goes wrong: the first opening of a career reads the players of every season at once: 59 MB for 10 seasons, 181 MB
  for 30, as the design measured. The player only meant to look at the list. 181 MB is above the 106 MB at which an
  iPhone closed the tab for a data set (bigset.js), and the long careers this is made for are the heavy ones. The 40 MB
  line and its constant cover the automatic look only.
- Severity: P2 (iPhone and iPad; the play since the last save is lost). The outcome on a phone is an inference.
- Fix: a limit for this read too. On an iPhone or iPad with the game running, show the career from what is kept and make
  the read a button, with "Save your game first" as the data-set box says it. Or read a few seasons at a time and keep
  each part before the next. S2 measures this read on the phone as well.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken, both ways. On an iPhone or iPad with the game running, results and players are read only after a button, with "Save
your game first" (mockup iphone15/ask.png). Everywhere, three seasons at a time, each part kept before the next. A save of
the game ends the read. S2 measures it on a phone; how much less three at a time holds is not measured yet, and the
design says so.

### Reviewer verdict (22 December 2026): Fixed
In the design. "Before Play, by itself" on an iPhone: the read must end when Play is pressed.

## C232: the Club Legends' 14 days start on the preview, not on the live site

- Where: line 463 ("Club Legends first, 14 days") with point 6 of the summary (line 49: "preview now, live from 2
  January"); web/early.mjs:35-39; server.mjs:1102 (the preview makes `createEarly` on the shared store).
- What goes wrong: the first server that knows a key writes its day into `early/features.json`. The preview shares the
  bucket. Run here: the preview on 25 December gives the day 8 January 2027. Live from 2 January, Club Legends have it
  for 6 days, not 14. Live on 8 January or later, it is open to everyone at once and never early.
- It also opens to everyone before the "second step" (line 222, a guest's careers brought into an account) that the
  design wants done first.
- Severity: P2 (a paid perk cut short; by a date nobody chose).
- Fix: write it as a step of the release: at the live deploy the owner sets the day on the admin page's Early access tab
  (live day + 14). Or the preview's server does not write days for keys it sees first. The skill `early-access` says "on
  the live site", so the second also makes that true for every other feature.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken. The orchestrator has given the server's part to the deletion session. The design (section 9) now says that the 14
days run from the live deploy, and has a step for the release: read the day of `career-diary` on the admin page after the
deploy, and set live day + 14 if it is not that. This does not claim that the server's part is done.

### Reviewer verdict (22 December 2026): Accepted
The design now has the right rule and a step to check it by hand. The fault is in the server until the deletion session's
branch is in; I check it there. That must be before the preview gets the key.

## C233: a note written while its career goes up to the cloud can stay on one device, or be overwritten there

- Where: line 203 (`{ rec, etag, dirty }`) and the note's rules (section 5).
- What goes wrong: a look, the players' read, a sync and a note all change the same record, and the design does not say
  how they share it. Two orders lose a note:
  1. A PUT is under way, the player saves a note (`dirty` true), the PUT answers and sets `dirty` false. The note stays in
     this browser only. If the browser's data goes, so does the note, and the tab said it was in the account.
  2. A look holds the record it read before the note, and writes it back whole after it. The note is gone.
  The year ledger does not have the first: it has no such flag and compares the whole ledger at every sync.
- Severity: P2 (a lost note, which section "What would make it a failure" names). It is a gap in the design, not shown in
  code.
- Fix: say it: each change reads the stored record, merges into it and writes it in one IndexedDB transaction, never from
  a copy held across a wait; `dirty` is cleared only if the record is still the one that was sent (a counter in the
  value). Also say what a sync does when the cloud has no object for a career that has an `etag` here (Cloud Saves ended
  and came back): it goes up as new. Tests for S3: a note during a PUT, a note during a look, a career gone from the cloud.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken. Section 1, "One way to change a career": read, merge and write in one IndexedDB transaction, never from a copy held
across a wait. `dirty` is replaced by a counter `rev`, and `sent`, the `rev` that went up. A career with an `etag` here and
none in the cloud goes up as new. The three tests are in S3.

### Reviewer verdict (22 December 2026): Fixed
In the design. One condition for S3: a sync raises `rev` only when the merged career differs from the cloud's. If every sync
raises it, and two devices write the seasons in another order, each device sends the career again after the other, without
end. `cleanCareer` should write its keys in a fixed order.

## C234: a second removal does nothing when the two devices' clocks differ

- Where: lines 134, 187 and 364 (removed while `gone > life`; `life` is "now, and later than `gone`").
- What goes wrong: `life` is kept above `gone`, but nothing keeps `gone` above `life`. Device A, its clock an hour ahead,
  brings a career back. Ten minutes later the player removes it on device B, whose clock is right. `gone` is below `life`,
  so the career and its notes stay, on both devices and in the cloud, after the player confirmed the removal.
- Severity: P3 (rare, but a removal of private notes that fails without a word).
- Fix: `gone = max(now, life + 1)`, and the same for a note's `at` over the one it replaces. Test in S1.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken. `gone = max(now, life + 1)`, `life = max(now, gone + 1)`, and a note's `at` is at least 1 above the one it replaces.
Test in S1, with clocks an hour apart.

### Reviewer verdict (22 December 2026): Fixed
In the design.

## C235: a career brought back on one device loses the seasons only another device has

- Where: line 187 (the higher `life`'s data only, "the other copy is dropped whole") with `looked` (line 203).
- What goes wrong: device A's save ends in 2004/05, device B's save of the same career in 2009/10. The career is removed
  and then brought back on A. B syncs, drops its copy whole and takes A's four seasons. B's save has not changed since
  its last look, so `looked` skips it. The five later seasons do not come back until the player saves that game again, and
  not at all if the save is deleted first. A note written on B after the career was brought back there too, with a lower
  `life`, is dropped the same way.
- Severity: P3.
- Fix: when a sync raises a career's `life`, drop the `looked` marks of the saves that hold it, so the next look reads
  them. Test in S3 with two devices.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken. When a sync raises a career's `life`, the device drops the `looked` marks of the saves that hold it. For the note
written on B after it was brought back there too, the merge rule changed: only a copy whose `life` is below the merged `gone`
is dropped. Two copies both brought back after the removal are joined, so that note stays. Test in S3 with two devices.

### Reviewer verdict (22 December 2026): Fixed
In the design. The changed merge rule keeps a removed copy out: a device that never heard of the removal has a `life` below `gone`.

## C236: after a second end of Cloud Saves nothing is ever deleted; and removed careers alone need a deletion too

- Where: web/cloudend.mjs:64-68 (on main) and S0 (line 469).
- What goes wrong:
  1. On main today: after the first deletion, `cloudend/<sub>.json` keeps `deleted`. A new membership does not remove it
     (`if (rec && !rec.deleted)`), so when that one ends, `if (rec?.deleted) continue` passes the account by. Run here:
     deleted on 15 January, a member in February, no Cloud Saves through March: the save is still there, and no email
     went. The careers and notes would follow the same rule. The privacy page and the terms promise two weeks.
  2. S0 says "tombstones alone send no email". It does not say that they go. They must, at the second look, as the year
     ledger does (C95) and the empty tactics record (C172). Else a removed career's codes stay with no end.
- Severity: P3 (privacy). The first can only be met from the middle of January 2027 (the rule starts on 29 December).
- Fix: in S0, remove the record when the account has Cloud Saves again, `deleted` or not. Delete lone tombstones at the
  second look. Tests: the run above; an account with tombstones only.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken, both in S0: the `cloudend` record goes whenever the account has Cloud Saves again, `deleted` or not; tombstones alone
are deleted at the second look, without an email. Both tests are in S0's row.

### Reviewer verdict (22 December 2026): Fixed
In the design. The fault is on main until S0, whose review closes it.

## C237: a career that goes up while the account is deleted stays in the store

- Where: section 1's PUT and section 6, "Deleting the account".
- What goes wrong: the PUT checks the account, reads up to 512 KB, then writes. If the deletion lists and deletes
  `careers/<sub>/` in between, the object is written after it, with the notes, under an account that is gone. No later
  sweep looks there: `deletionSteps` (server.mjs:1002) has no step for it, and `cloudend` goes by the accounts there are.
  shares.mjs:175-182 guards the same case with `hasAccount` after the write.
- Severity: P3 (a narrow window, but the notes are the player's own words). Read from the code, not run.
- Fix: S3 checks `hasAccount` after the write and deletes the object if the account is gone. Test as shares.test.js.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken, with one step more. `hasAccount` after the write is not enough by itself: `deleteAccount` (cloud.mjs) drops the cloud
files before it deletes the account's record, so a write between the two still finds an account. So `deletionSteps` also
empties `careers/<sub>/` once more after the record is gone (S0), and the PUT checks after its write (S3). Tests in both.

### Reviewer verdict (22 December 2026): Fixed
In the design. Right about `deleteAccount`: the second emptying is needed.

## C238: the privacy text promises more than the design does

- Where: lines 512-522. The owner is asked to approve these words, so they should be right before that.
- What is not so:
  1. "Delete your account and all of it goes at once": the account's diary stays in every **other** browser that was
     signed in, in IndexedDB (section 6 clears "this browser's records"). If the player signs up again with the same
     Google account, its id is the same and those browsers send the careers and notes up again.
  2. "Remove a career and its copy goes from your account": codes of its seasons stay (section 6), in the browser and in
     the account.
  3. Nothing says what happens when Cloud Saves end: two weeks, then up to 30 days in the backups, the browser's copy
     staying.
  4. Nothing says that signing out leaves the diary in the browser, which matters on a shared computer.
  5. "Only you can see it": the store's operator can read it, as the page says elsewhere of saves. "It is not public" is
     true.
  6. Another player's career in a shared game is listed too (point 4 of the summary), with the name they typed.
- Severity: P3 (privacy promise).
- Fix: correct the words to say these things. For 1, also decide whether a browser clears an account's diary when it
  learns that the account was deleted.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken, all six; the text is new and says each of them. For 1, my call: `GET /api/careers` answers `since`, the day the account
was made. A browser whose diary has another `since` clears it before it sends anything, so deleted careers never come back
up. A browser that never signs in again keeps its copy until its data is cleared, and the text says that.
The text also says that clearing the site's data removes the saved games too. The owner sees the words again before the
live site.

### Reviewer verdict (22 December 2026): Fixed
The six points of the text are right now. The new `since` has a fault of its own: C245.

## C239: a season whose table has a gap is never kept, and the career never listed

- Where: lines 167-169 ("When a season is first stored").
- What goes wrong: the look waits until the final table "has every place from 1 to the last". An old table does not
  change, so a table that has a gap once has it for good, and the wait never ends. A competition can hold empty places at
  its season's end (docs/research/2026-12-05-daily-checks.md, F092, in `record_comp_season` itself). If it is the career's
  only season, the tab says there is no career. The player is told nothing.
- Severity: P3. That a real league table ends with a gap is likely from F092, not shown.
- Fix: wait only until the season is settled. Then store it with the table as it is, or with the second mark the design
  already has (finish, club, league, place, the club's own row), and log it. S2 runs the rule over every league of a
  real save of several seasons, also those with groups or a split.

### Fix agent answer
In the design at 07265f31 (claude/career-diary-design). No product code yet, so the test is named there for the slice.
Taken as you put it: the look waits for a whole table only until the season is settled, then stores it with the table as it
is, and logs it. S2 runs the rule over every league of a real save.

### Reviewer verdict (22 December 2026): Fixed
In the design.

## C245: `since` is asked for only with Cloud Saves, so notes of a new account can be cleared later

Found in the answer to C238 (22 December 2026, the design at 7c0426ea).

- Where: section 1, "An account made anew", and the routes: `GET /api/careers` needs Cloud Saves (403 else).
- What goes wrong: a player deletes the account and makes it again without Cloud Saves. Another browser still has the old
  account's diary under the same id. It cannot ask for `since`, so it shows the old careers as the new account's. The
  player goes on there and writes notes. Months later they get Cloud Saves. Now `since` differs, and the browser clears the
  whole diary of the account, with the notes of those months. They were never uploaded, so they are gone.
- Also: "the day the account was made" must be the whole time in `created`, not the date. An account deleted and made again
  on one day would otherwise look the same, and the deleted careers would go up again.
- Severity: P3 (rare, but the player's own words are lost). It can happen once the feature is open to everyone.
- How sure: from the design and cloud.mjs (`created`, line 668; `/api/me`, line 833), not run.
- Fix: `/api/me` gives `since` to every signed-in account, and the page compares it before it shows or changes the
  account's diary. A diary cleared this way also loses its `looked` marks, so the saves are read again. Test in S3.

### Fix agent answer
Taken, in the design at 00e08622 (claude/career-diary-design), section 1, "An account made anew". `/api/me` gives `since` to
every signed-in account: the whole time in `created`. The page compares it before it shows or changes the account's diary.
If it differs, careers, drafts and `looked` marks are cleared, and the saves are read again. `GET /api/careers` keeps its
`since`, compared at each sync, for a page that was open while the account was made anew. An answer without `since` clears
nothing. Tests in S3: your case (cleared at once, notes written, Cloud Saves later, the notes stay), and an account made
anew on the same day.
Also new there, asked for by the orchestrator (section 7): shared careers keep their own newest 100, so they never push out
a season's link. The owner's object holds the word `career`; its key stays as it is, so deletion finds both kinds on an
older server too. The day's 30 stay one limit for both. Tests in S5.

### Reviewer verdict (22 December 2026): Fixed
In the design at e2140a7c (I read 7c0426ea to e2140a7c). The code is checked with S3. One case to write down there: a diary kept while
the answer had no `since` (an older server) has none of its own. The first `since` that comes is then taken over; it must
not count as a difference, or the diary is cleared for nothing.

Shared careers with their own newest 100: right. The key is unchanged, so deletion on an older server finds them. But an
older server counts both kinds together when it removes the oldest (shares.mjs:183). While the preview has S5 and the live
site does not, a season shared on the live site can push out links of the same account, of either kind. That touches only
accounts with more than 100 links of both kinds together, so it needs no work; the orchestrator should know it.

## Small points for the builders (no answer needed)

- **A server older than the page** (a rollback) would run its own `cleanCareer` over a record of a higher `v` and drop
  the new fields. It should refuse a `v` above its own and write nothing. The design only refuses a lower one.
- **Same answer in either order:** two devices with a different `up` or `pr` for one season, or two notes with the same
  `at`, have no tie-break. Without one, two devices can write to the cloud in turn without end.
- **Counting tombstones:** the store's list gives no way to tell a tombstone from a career, so the limit of 200, and
  `filesOf` in `cloudend` each hour, must read every object (up to 1,200 an account). A marker in the object's metadata or
  its key would avoid it.
- **A deleted note** (`t: ''`) should also settle the notes in `alt`, or the text the player deleted is offered again.
- **More goals found than the table has** (*missing* below 0) means that other matches are in the League records. Nothing
  is certain then; treat it as not certain.
- **Shares:** career links count towards the same 100 kept, so they push out a player's oldest Season review links. The
  design says so in passing; the owner may want to know it.
- `draw.mjs` `filesBefore` also lists an account's cloud files. It asks about prizes from before December 2026 only, so
  careers need no place there.

### Fix agent note on the small points
Taken into the design at 07265f31: a server refuses a `v` above its own; tie-breaks for `up`, `pr`, a name and a note's `at`; a
deleted note settles `alt`; *missing* below 0 is not certain. Counting tombstones stays with the builders. The limit of 100
shares is passed to the orchestrator for the owner.

## What can a player no longer see or do?

Nothing is removed by the design. Saves, Season review, the year story and the year ledger stay. The one thing touched is
the shared limit of links (above).

## What holds against the code

- Deletion first (S0), on the live site before the preview: right and needed. The preview shares the bucket, and
  `restoreBackup` throws on a key it does not know.
- The list of places to change for deletion (`dropCloudFiles`, backup and restore, `cloudend`, `christmas`, `keptOf`) is
  complete.
- Against building on the year ledger: each reason given is in the code (`careerKey`, `record` and `fill`,
  `cleanLedger`, the deletion without an email).
- `history_trim.c` cuts the club records and the fixtures, never the staff history or the club league history, so the
  marks of old seasons stay readable, as the design says.
- The route's gates, the guest and account kept apart, the epochs and the `x-cm-account` header follow the ledger's.

## Second look, 22 December 2026: 7c0426ea

Read: 2672bde3 to 7c0426ea, the design's changes only, not the measuring scripts or the pictures. Nothing was run. C229
to C239 are settled as far as a design can settle them; C230, C232 and C236 stay faults in the code until their slices
are in. New: C245. The draft of a note is sound: it never leaves the browser, and it goes with the career and the account.

One thing the orchestrator named is not in the branch: shared careers with a limit of their own. Section 7 still says
"30 a day, 100 kept, together with Season review's".
