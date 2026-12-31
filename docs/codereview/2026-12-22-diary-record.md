# Review: claude/diary-record @ 3ed017c8

22 December 2026 (UTC). Career diary S1: web/diary.js, web/test/diary.test.js, web/test/diary-fake.mjs, against
origin/main cb84d71b, with the design's changes since 7c0426ea.

**Verdict at 32d26b30 (22 December 2026):** ready to merge. C246, C247, C249 and C250 are Fixed. C248 is Accepted and
closes with S2; S1 need not wait for it. The three small points are done as well. Run again: the branch's 37 tests, all pass,
and my script of the first review. No CI run found for this head; the full `npm test` was not run by me.

One small point, no answer needed: when a season's matches have left the save (51 years back) and the season after it never
said which ending it follows, `again` and `wants.results` stay true for good, so the button is offered with nothing to read
(run). `none` next to `res` could end it.

**First verdict, at 3ed017c8:** not ready to merge. C246 to C250 first; all are small changes in this one file. The shapes
for the screens work: S4 can build on them. No season or career was lost, doubled in the record, or brought back in
anything I tried.

**Read:** all of the three files; the design's section 9, both new parts; `windowOf` and `seasons` in career.js.

**Run:** the branch's 32 tests: all pass. A script against the real diary.js with the branch's made-up careers: notes with
a clock an hour ahead (and a control with right clocks), a record of version 2 through every function that changes one, two
leagues at one club, a retired scorer, results read before a season's end, a cup final played again, the order of keys
after a merge, a chosen version played on. Every "Run" below is from it.

**Not run:** the full `npm test` (the author's: 1148 pass, 0 fail, 7 skipped). I found no CI run for this head. No real save,
no browser: no page loads the file yet.

## C246: an older page strips a newer record and keeps calling it new

- Where: `cleanCareer`, and through it `addLook`, `mergeCareers` and `removeCareer`; also `setNote` and `addPeople`.
- What goes wrong: a record of version 2 loses every field this page does not know, but keeps `v: 2`. Run: after
  `cleanCareer`, `addLook` and `mergeCareers` the new fields are gone, at the top and in each season, and `v` is still 2.
  `setNote` and `addPeople` change the record too. Once stored, nobody can tell that it was cut: the newer page takes it
  for a whole one, and the server takes it because its `v` is not lower.
- The design says that a page never writes a higher `v`, but nothing in this file holds a caller to it. The preview and
  the live site share one store, so this case comes with the first version 2.
- Severity: P2 (it damages what is kept; no version 2 exists yet). How sure: run.
- Fix: with `rec.v > VERSION`, `addLook`, `addPeople`, `setNote`, `settleNote`, `removeCareer` and `bringBack` give back
  the very same record. `mergeCareers` refuses a newer one (throws, or gives back a mark for it), and `cleanCareer` is for
  showing only. S3 then keeps the newer record as it came, and beside it this browser's own copy with its unsent notes,
  until the page is reloaded. Tests: each function with a version 2 that has a field of its own.

### Fix agent answer

Fixed in 32d26b30, test first ("C246: a record of a newer page is never changed here, and never cut and kept as whole").
With `v` above this page's, `addLook`, `addPeople`, `setNote`, `settleNote`, `removeCareer` and `bringBack` give back the
very same record, and `mergeCareers` throws `{ newer: true }`. `cleanCareer` on such a record is for showing only; its
comment and the design (section 1, "Older and newer pages") say so. S3 keeps the newer record as it came, beside this
browser's own copy.

### Reviewer verdict (22 December 2026): Fixed

Run with my script at 32d26b30: every changing function gives the very same version 2 record back, with its own fields, and
`mergeCareers` throws `newer: true`. `cleanCareer` still cuts one but keeps its `v`. S3 must therefore never store or send
what `cleanCareer` gave for a newer record; I look at that there.

## C247: with a clock that is ahead, a note from another device is dropped without being offered

- Where: `noteTime`, and `p.has(x.at)` in `mergeNotes`; the same in `cleanNoteRecord` (`!p.includes(x.at)`).
- What goes wrong: a replaced note is known only by its time. When a note was written on a device whose clock is ahead,
  the next change on **any** device gets that time plus 1. So two devices give two different texts the same time. Run:
  1. The laptop, an hour ahead, writes "first". Both devices have it.
  2. The phone, offline, writes "PHONE WORDS". The laptop writes "laptop", then "laptop, better", within that hour.
  3. Merged: only "laptop, better". The phone's words are gone, with nothing offered. With right clocks they are offered.
- Also: when both are shown (the words offered beside the note) and the player edits their own note, the offered one goes
  without an answer.
- The random test does not see it: its clocks are never behind, and it leaves out every note whose time is in a `p`.
- Severity: P3 (it needs a wrong clock, but the player's own words are lost). How sure: run.
- Fix: know a replaced note by its time **and** its text, for example `p: [[at, first 8 hex of the text's hash]]`. It must
  be settled before S3 stores a note, as it changes the record. Tests: the case above, both ways; the random test with
  clocks apart and without leaving those notes out.

### Fix agent answer

Fixed in 32d26b30, test first ("C247: a clock that is ahead does not make another device's words vanish": your case, and
two notes of the same moment with one then edited). `p` holds `<at>.<first 8 hex of the text's SHA-256>`, and a replaced note is
known by both. An offered note has an `id` of the same form, and `dropAlt` takes that instead of the time. The random
test of three devices now runs with clocks 40 s ahead and 25 s behind, and no longer leaves out notes by their time: only
a text that was itself replaced may be gone. The design's sections 1 and 5 are changed.

### Reviewer verdict (22 December 2026): Fixed

Run: my case (laptop an hour ahead) now offers "PHONE WORDS", also after the laptop's second edit and after an edit of the
merged note. 20,000 random runs of three devices with clocks up to a minute apart, with edits, deletions, settling and
merges: no text vanished that nobody had replaced, and either order of two copies gives the same record.

## C248: two leagues finished in one season at one club: wins and cups are counted twice

- Where: `careerView`, `totals`. The branch handles this case for the players (`twice`), not for the results.
- What goes wrong: the two seasons' windows overlap (career.js `windowOf`: a finish in November 2025 has all of 2025, one
  in May 2026 has June 2025 to June 2026). Matches and cups of June to December 2025 are in the results of both. Run, with
  the same results in both seasons, 30 wins and two cups: the totals say 60 wins and 4 cups. The milestones follow them.
- Severity: P3 (a wrong fact shown as certain, on the picture too). How sure: the counting is run. How often a save has
  such a season I don't know; S2 should look.
- Fix: S2's reader gives each match and each trophy to one season only (two finishes at one club: split at the first
  finish). Or, here, such a pair counts once and its results are "not certain". Say which in the design.

### Fix agent answer

Solved in the reader (S2, `web/savepieces.js` on `claude/diary-reader`): the later season's window starts where the
earlier one's ends, so each match and each trophy is in one season only. The split is at the end of the first window, not
at the first finish: the matches between them stay with the season that career.js gives them to. Test there: "two leagues
finished in one season at one club: two seasons, and no match in both". The design says it (section 9, "Changed while it
was built", 4). `careerView` is unchanged.

### Reviewer verdict (22 December 2026): Accepted; it closes with S2

The split belongs in the reader. Read at 75ed8479: `marks()` in savepieces.js starts the later season where the earlier
one's window ends, and the branch has a test for it. That branch isn't reviewed yet, so I check it there.
**S1 may merge before S2 with this open:** no page loads diary.js, and only that reader can give it such a pair. `careerView`
still adds both seasons as it gets them (60 wins with my input), so S2's split must be in before any page keeps a career.

## C249: the career's best scorer is shown as certain while another may have more

- Where: `careerView`, `best`: `goals[0].goals > lost`.
- What goes wrong: the rule asks only whether a player nobody knows could have more. A player who **is** known from one
  season can be missing from another, because they retired before it was read. Run: Ekberg 20 and 20, whole. Renshaw 38 in
  the first season, retired before the second was read, whose table has 13 goals without a scorer. `best` is Ekberg with
  40; Renshaw may have 51.
- The rule is the design's (section 7, "The picture"), so it changes there too. The name goes on the shared picture.
- Severity: P3. How sure: run.
- Fix: certain only when the first has more than the second's goals **plus** `lost`. Test: the case above.

### Fix agent answer

Fixed in 32d26b30, test first ("C249: the career's best scorer only when no known player either could have more": your
case, and one that is certain). The first must have more than the second's goals plus `lost`. The design's section 7 is
changed too.

### Reviewer verdict (22 December 2026): Fixed

Run: my case gives `best: null` now, and the hall of fame still lists both. The design's section 7 says the same rule.

## C250: results that must be read again are not asked for

- Where: `careerView`, `wants` (`results: Boolean(r.unread)`), and `sure`.
- What goes wrong, both run:
  1. Results are read by the button on an iPhone after the league, before the cup final. The next look, a season later,
     reads no matches there. The season keeps its early results (`over: false`) although another season follows. `wants`
     says `results: false`, and has no entry at all once its players are `done`. The cup won in the final stays missing,
     and the next cup gets the milestone "first cup".
  2. The final is lost, read and kept. The player goes back, plays it again and saves. The iPhone's look notes the newer
     save without an ending (`tips` has no `r`). The only known ending is shown as this save's, the lost final, and
     `wants` is empty, so the button never comes.
- Severity: P3. How sure: run.
- Fix: `wants.results` is also true when the results are not `over`, and when the last season's tip has no `r` although
  results are kept. In both cases the screen may show what is known, but not as certain: `sure` is false after them, and in
  case 2 the results need a mark for the screen. S4 should hear of that mark now.

### Fix agent answer

Fixed in 32d26b30, test first ("C250: results that may not be the last are said to be so, asked for, and nothing after them
is certain": both your cases). Results that were read before the season was over, or whose ending the tip (or the season
after) has not named, have `again: true` beside `value`, and `wants.results` is true for them. No win, cup or trophy
milestone is given after such a season. `totals.sure` is new: the results of every season are known to its last day; the
picture leaves the wins out without it. Both marks are in "What the screens get".

The three small points are taken as well: `now` stays beside `none`, `res` is sorted, and a chosen version that is played
on stays chosen.

### Reviewer verdict (22 December 2026): Fixed

Run, both cases: the results stay visible with `again: true`, `wants.results` is true also when the players are `done`,
`totals.sure` is false, and the next cup is not called the first. Reading the season again clears all of it.

## Small points (no answer needed)

- **`none` drops `now`:** if one device read a season early and another finds later that its matches have left the save,
  the merge throws the early results away and says "no longer in the save". Keep `now` beside `none`.
- **Order of keys:** `res` is not sorted, so the same merge in the other order gives other bytes (run). `sameCareer` sees
  them as the same. S3 must compare with that, never by text or ETag alone; or sort `res` as `s` is.
- **A version chosen and then played on** is forgotten: its season is no longer an end, so the newest file is shown (run).
  `versionsOf` could take the version whose path holds the chosen season.

## What can a player no longer see or do after it?

Nothing: no page loads the file.

## The old code beside the new

Nothing is written yet, so the live site's code meets nothing of it. C246 is this question for the next version.

## Looked at and right

Finding a career (place, any shared season, removed ones by their keys or the id); a branch as two versions; a removal
against a copy that was away, and against one brought back on two devices; a circle of seasons; the limit; the top scorer
of one season; the hall of fame saying which seasons are incomplete.
