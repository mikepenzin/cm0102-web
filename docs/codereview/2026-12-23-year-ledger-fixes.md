# Review: claude/year-ledger-fixes @ e3a0f254

23 December 2026 (UTC). C230 in `career.js`, two leagues in a season, "Not certain", the fill in slices, two careers of one name kept
apart, a cup moved to its own season. Against origin/main.

**Verdict:** not ready. C258 loses a career's seasons and cups for good, C259 leaves a cup in two seasons. Season review itself has no finding.

**Read:** the whole diff of career.js, yearledger.js, yearbook.js, yearcard.js, review.js; `syncCloud` and `look` with main's yearledger.js.

**Run:** yearledger.test.js and career.test.js (55, pass); review-check.mjs whole (all ok); merged with claude/diary-reader in a
scratch copy: one automatic merge, 113 tests of both pass; two random runs with main's module of 22 December beside the new one, with the
newest save read whole at the end: 40,000 careers with cups on three devices, and 30,000 pairs of careers with one name and first club.

**Not run yet:** a real save with every league, both rules side by side (`career.js` and `savepieces.js`), and how often "Not certain"
shows there. It is being made; what it gives is added here, and a finding from it would get its own number.

## C258: a new browser's career is replaced by the other career of its name, with its cups, and is never read back

- Where: web/yearledger.js `mergeLedgers` (`o.s[sk] = first.p === 1 ... : first`), with `look` before `syncCloud` in web/yearbook.js.
- What goes wrong: main's page keeps both careers of one name and first club under one key, with no mark. A new page that
  looks before it has the cloud gives that key to the career it reads first. The merge then takes, season by season, the earliest day, so
  the other career's facts go under the first one's mark. Run, both careers "M", Leeds, 2001:
  1. The laptop, with main's page, has kept career B: places 9 and 7, no cup. It is in the cloud.
  2. The phone, with the new page and nothing kept, reads A (2nd with the League Cup, then champions with the FA Cup), then B. Right: A has the key, B has `~bbbbbbbb`.
  3. It merges with the cloud. A's entry now holds B's places 9 and 7, under A's mark. Both cups are gone.
  4. Both saves are read whole again: nothing changes (`join` finds another season, so the kept one stays).
  The year's story then has 3 seasons and no cup; right is 4 seasons and two cups.
- The other way it goes too far: the laptop gets the new page and reads A (`~aaaaaaaa`), its old entry of B stays with no mark, and the
  phone's merge makes `~bbbbbbbb`. Nobody owns the old entry any more, but its first season always counts (`sk === first ||` in
  `careersOfYear`): 5 seasons and 3 careers, a cup of that season twice.
- In the random runs, with no page ever going back to the old one: 923 of 30,000 pairs ended with a season missing, 1,557 with one too many.
- What it does to a player: a restart with the same name and club is common. Nothing shows the ledger yet, so today nobody sees it. But the facts are overwritten in the cloud, and December's story is built on them.
- Severity: P2 (kept data lost for good). How sure: run.
- Fix: when one entry has a mark and the other has none, a season that is surely another one (`sameSeason` false) must not take its
  place: keep the marked career's facts, and give the unmarked entry's season to nobody or to the career whose facts it has. A later whole read of a career with its mark
  should also win over facts that aren't its own. In `careersOfYear`, the first season of an entry with no mark is left out too when an own entry has the same one.
  Tests: the two runs above, both ways round, then the pairs at random.

## C259: a cup that main's page has kept in two seasons stays in both, however often the save is read

- Where: web/yearledger.js `settle` (the walk along seasons that `had` the cup), and the test "the season before had its own already".
- What goes wrong: the usual way C230 shows on main is a cup kept **twice**, not moved. Season review opened each summer:
  1. Summer 2002: the League Cup of March 2002 is kept in 2001/02. Right.
  2. Summer 2003: the next edition was lost in autumn 2002, so main's rule puts the same cup in 2002/03. 2001/02 is whole and is not read again. Two cups.
  3. The new page reads the whole save, with the mark and every match: 2001/02 has the cup, 2002/03 has none. The ledger keeps both, and asks again
     at every Season review (`t` is taken off). Run three times: the same.
- It also comes from one right entry and one wrong one: the new page has 2001/02 right, main's page has kept only 2002/03, wrong. Main's merge takes both. Of the
  40,000 random careers, every wrong end was a cup too many (2,188: 1,548 where a main page had read twice, 640 through such a merge). **None was lost.**
- Severity: P3 (nothing shows the ledger yet; a later story would count such a cup twice). How sure: run.
- Fix: a cup asked about goes when both seasons are read whole by today's rule (`t` 2, the same records, the same mark), this read has it in the season before and
  not here. If this season had won it too, its row would be the newer of the two in the save. The test named above then expects [2001].

## Small points (no answer needed)

1. A first season played again from an older save makes two careers in the year card, where it was one. The README says so; it is on purpose.
2. Before this, the light read after a save had four small parts; now it reads the clubs' league rows too. claude/ledger-light-read replaces that read; I look at its memory there.

## The old code beside the new

Main's server drops `m`, `t` and `v`; the next new page puts them back, once each, and it settles (6 rounds in each of the 70,000 runs).
Main's page takes `<key>~<mark>` for one more career; it shows nothing of it. The two findings are what it does beyond that.

## What can a player no longer see or do after it?

Nothing. Season review gains a second season in a year with two clubs, and the line "Not certain". Names, picture and shared text stay.
