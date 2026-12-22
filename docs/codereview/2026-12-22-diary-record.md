# Review: claude/diary-record @ 3ed017c8

22 December 2026 (UTC). Career diary S1: web/diary.js, web/test/diary.test.js, web/test/diary-fake.mjs, against
origin/main cb84d71b, with the design's changes since 7c0426ea.

**Verdict:** not ready to merge. C246 to C250 first; all are small changes in this one file. The shapes for the screens
work: S4 can build on them. No season or career was lost, doubled in the record, or brought back in anything I tried.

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

## C248: two leagues finished in one season at one club: wins and cups are counted twice

- Where: `careerView`, `totals`. The branch handles this case for the players (`twice`), not for the results.
- What goes wrong: the two seasons' windows overlap (career.js `windowOf`: a finish in November 2025 has all of 2025, one
  in May 2026 has June 2025 to June 2026). Matches and cups of June to December 2025 are in the results of both. Run, with
  the same results in both seasons, 30 wins and two cups: the totals say 60 wins and 4 cups. The milestones follow them.
- Severity: P3 (a wrong fact shown as certain, on the picture too). How sure: the counting is run. How often a save has
  such a season I don't know; S2 should look.
- Fix: S2's reader gives each match and each trophy to one season only (two finishes at one club: split at the first
  finish). Or, here, such a pair counts once and its results are "not certain". Say which in the design.

## C249: the career's best scorer is shown as certain while another may have more

- Where: `careerView`, `best`: `goals[0].goals > lost`.
- What goes wrong: the rule asks only whether a player nobody knows could have more. A player who **is** known from one
  season can be missing from another, because they retired before it was read. Run: Ekberg 20 and 20, whole. Renshaw 38 in
  the first season, retired before the second was read, whose table has 13 goals without a scorer. `best` is Ekberg with
  40; Renshaw may have 51.
- The rule is the design's (section 7, "The picture"), so it changes there too. The name goes on the shared picture.
- Severity: P3. How sure: run.
- Fix: certain only when the first has more than the second's goals **plus** `lost`. Test: the case above.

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
