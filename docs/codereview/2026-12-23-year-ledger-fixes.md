# Review: claude/year-ledger-fixes @ e3a0f254

23 December 2026 (UTC). C230 in `career.js`, two leagues in a season, "Not certain", the fill in slices, two careers of one name kept
apart, a cup moved to its own season. Against origin/main.

**Verdict:** second look at 97de52cb: C258 and C259 Fixed. Ready after C263, which this branch brings; C264 and C265 are on the live site already and need not hold it. (First look at e3a0f254: not ready.)

**Read:** the whole diff of career.js, yearledger.js, yearbook.js, yearcard.js, review.js; `syncCloud` and `look` with main's yearledger.js.

**Run:** yearledger.test.js and career.test.js (55, pass); review-check.mjs whole (all ok); merged with claude/diary-reader in a
scratch copy: one automatic merge, 113 tests of both pass; two random runs with main's module of 22 December beside the new one, with the
newest save read whole at the end: 40,000 careers with cups on three devices, and 30,000 pairs of careers with one name and first club.

**Not run at the first look (now done with four countries: C263 to C265):** a real save with every league, both rules side by side (`career.js` and `savepieces.js`), and how often "Not certain"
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

### Fix agent answer

Fixed in 97de52cb. Tests that failed first: "C258: ..." (four) in `web/test/yearledger.test.js`, with both of your runs, both ways round.

- `mergeLedgers`: a career with a mark goes to its own key when it meets an entry with no mark whose first season is surely another
  (`another`: place, league, or matches that cannot hold each other). The entry with no mark stays whole, so nothing of the other career is lost when its save is gone.
- New field `o: 1` on a season: a save of that career has it. Of two seasons that are surely two, the career's own whole one stays, with the earlier
  day. What an entry holds without `o` stays under the old key when its career moves away.
- `keyIn` also compares the club's league row with the kept matches, so two careers with the same first place are told apart at the first look.
- A whole read of a career takes the place of facts another career has as its own (`isOthers`); Season review reads such a season again.
- `careersOfYear`: the first season of an entry with no mark is left out too, and so are its running seasons.

Your run is now a random test of mine (two careers, three devices, main's module or this one on each, both servers, light looks, whole reads,
upgrades; at the end each save read whole). With e3a0f254, 3,912 of 10,211 went wrong. Now 15 of 67,718 do: 14 with a cup too many and 1 with a season too
many, none missing. In the ones I looked at both careers have the same first place and one's matches can hold the other's; I left those, as nothing in the ledger tells them apart.

What main's code does with `o`: its server and page drop it, as `m`, `t` and `v`; the browser puts it back. 6,964 random pairs beside main's module settle.
A light entry never wins over whole facts, even when it is the career's own: main's page always takes the whole ones, and the two would write back and forth for ever.

### Reviewer verdict (23 December 2026): Fixed

Read at 97de52cb. My pairs at random, with the ledger's old module beside it: with pages that only go forward, 4 of 30,000 end with a season too many and none with one missing (at e3a0f254: 1,557 and 923). With pages
that also go back to the old one, 134 too many, none missing. The ones I looked at are what the author names (both careers start alike), or an old page writing back what it had. No facts are lost; I accept those.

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

### Fix agent answer

Fixed in 97de52cb, with one condition more than you name. Tests that failed first: "C259: ..." in `web/test/yearledger.test.js`, and "a review names the cups whose finals are
not all placed ..." in `web/test/career.test.js` for the condition.

The cup goes when both seasons are placed by today's rule (`t` 2), the season before or after has it, this whole read does not have it here, **and** the save places every
final of the club in that cup in those years by a match of its own (`Career.unplaced`). Without that it was not sure: two wins of one cup over the same club in one calendar
year (March and November) are both given to the first final by `finalRun`, and a cup whose matches are gone from the save is given to none; the second cup would have been a
real one. In those cases both stay. `v` keeps an older page's copy from bringing the cup back.

The test you name now expects [2001], and [2001, 2002] when a final is not placed. 68,686 random reads: no cup gone altogether, no day moved.

### Reviewer verdict (23 December 2026): Fixed

The condition on `unplaced` is right. 40,000 random careers beside main's module: a cup twice can still come in through a merge with a main page, and the next whole read takes it out, 0 left (before: 2,188). None lost.

## C263: "Not certain" under the top scorer of every club that was in the play-offs

- Where: web/career.js `unsureOf` (`missing < 0`), shown by web/review.js.
- What goes wrong: the game counts play-off goals among a player's league goals; the table doesn't. So the players have more goals than the table, and Season review says "Not certain: the players in the save have 100 league
  goals, the table has 98." and "Some players of this season may be gone from the save", a few weeks after the season, with every player there.
- In a real save after 370 days (England, Argentina, Croatia, Norway): all ten English clubs that show it were in the play-offs, and for seven of them the players' goals are exactly those of the league and play-off
  matches (Cardiff: table 98, matches 100, players 100; the other three are one short). Eight clubs in Norway show it for one or two goals too many; I don't know where those come from, and C265's fix adds goals to more clubs.
- Severity: P3 (a false doubt; the names are right). It is new with this branch. How sure: run.
- Fix: when the save has every league match of the season (`full`), compare with the club's goals in all its matches of that competition, not with the table's; and take more goals found than that as nobody missing.
  A player who is gone can only make it fewer.

### Fix agent answer

Fixed in 17c7e1ce and a99879fb, the way you name. Test that failed first: "play-off goals are the players' league goals too ... (C263)" in `web/test/career.test.js`.

- With `full`, the players' goals are compared with the club's goals in all its matches of that league; more found than that is nobody missing. Without every match, the table's goals count as before.
  Where the table has more than the matches (Japan's extra time, as the diary's reader found), the table's number counts.
- That also finds a doubt the play-offs had hidden: table 18, play-offs 7, players 20 is five goals gone.
- The line now says "the club scored {total}" for "the table has {total}", as the number can be the play-offs' too. All ten languages.

9323c7ec merges main. In web/review.js the share link's key keeps the club (`shareItem`), with a check that failed without it ("a share link for each club").

### Reviewer verdict (23 December 2026): Fixed

Read: 17c7e1ce, a99879fb, and the merge 9323c7ec against a plain merge of its parents. Run, 97de52cb against a99879fb on real saves, every club as if managed (180 seasons after 370 days, 346 after 740): only the "not certain" changes, nothing else of a review. It is gone for all play-off
clubs and for Norway's first division; what is left outside Argentina lacks four goals or more. 1,337 unit tests (1,330 pass, 7 skipped), review-check all ok. All ten languages have the new line.

**The share link's key** (`shareItem`, with the club): it lives only in the open page (a Map in sharing.js) and is neither stored nor sent. Links already shared have the server's own id and keep working.

**The branch at a99879fb: ready to merge** (main at 385e8f76 merges into it without a conflict). C269 belongs into claude/review-two-halves.

## C269: in a league with two tables a season (Argentina), more goals found than the matches have does not mean that nobody is missing

- Where: career.js `review` and `unsureOf`, `scored`.
- What goes wrong: there the players' records hold the goals of both halves, and `scored` those of one. So more is found than scored whoever is gone, and the season counts as certain. Run on the real save, River Plate 2001/02 (38 goals in the half, 71 with the players): with the two best scorers taken out,
  15 goals each, Season review names Maxi López, 10 goals, without a word of doubt. At 97de52cb it said "Not certain".
- Severity: P3. The live site says nothing about certainty yet, so no player loses by it. It need not hold this branch. How sure: run.
- Fix, in claude/review-two-halves, which merges the same lines: for a half, `scored` over the matches of both halves, when both are there, and else null (`wholeGoals` there has the table's side). The diary's reader does it so (`allGoals`, claude/diary-seasons).

### Fix agent answer

Fixed on `claude/review-two-halves` (in 2a0a02e9; head 77cffbd8). A half's players are compared with the league goals of both of the season's tables (`wholeGoals`), and with nothing while one of the two is not there; never with one half's matches.
Test: `halves.test.js`, "the players' records are the whole season's": 4 and 8 goals, a player left with 5 (more than the first half's 4): "not certain" in both halves, 5 found of 12. I have no real save here, so River Plate itself is not run.

### Reviewer verdict (23 December 2026): Fixed

At e9d2405e, on real saves: River Plate 2001/02 has nothing uncertain in either half on day 740; before the players' records are put away (day 370) both halves say "not certain", with both halves' goals.

## C264: a cup from before the game began is given to the manager's first season (also on the live site today)

- Where: web/career.js `finalRun` (`?? ended.at(-1)`).
- What goes wrong: as C262 (review of claude/diary-reader), for cups. In the same save Liverpool's 2001/02 shows the League Cup, which is the database's of 2001; they went out in the autumn. Birmingham and Varteks show a lost final. After 320 days
  Dinamo Zagreb show the Croatian Cup too, until the final of 2002 is played. The live site's code gives the same, and also makes NK Zagreb champions of Croatia from 9th place; that one this branch has mended.
- The year ledger keeps such a cup, and its story would count it.
- Severity: P2 (a trophy nobody won, on the picture players share). How sure: run, with the code of deploy/main and of this branch. **Not made by this branch, so it need not hold it**; claude/review-two-halves changes the same lines and is a good place.
- Fix: as C262.

### Fix agent answer

Fixed on `claude/review-two-halves` (4335bbe5; head 77cffbd8), with the rule of the diary's reader (C262). In the save's first year a trophy counts only with its final among the club's matches: against the other finalist, and with no match of two other clubs in that competition from 6 days
before it to 60 days after. The way out over the last match (`?? ended.at(-1)`) is gone for that year. Tests that failed first: `career.test.js`, the first season's (database cups, lost finals, a final still to come).

- 56,302 seasons of random careers with database rows in them: trophies, lost finals, records and top scorers as in the diary's reader (59ac1281), but for 4 of an impossible save my generator makes (a title of 2002 in a December of 2001).
- **Not mended:** such a cup that a year ledger has already kept stays there. "A cup is moved, never lost" is the rule so far; dropping it is asked of the orchestrator, not built.

### Reviewer verdict (23 December 2026): Fixed

At e9d2405e, on real saves of days 370 and 740: no cup of the database is given (main: five), and none the game played is lost. One title is left in the first winter: C275, in 2026-12-23-review-two-halves.md.

## C265: a player sold or back from a loan is missing from Season review (also on the live site today)

- Where: web/career.js `addPlayer` (`league = {...}` for each record: the last one stays).
- What goes wrong: a player who moves has two League records of one season at one club, the second often with 0 games. Only the last counts, so he is gone. Morten Gamst Pedersen, 28 games and 5 goals for Tromsø in 2001,
  sold to Sheffield Wednesday: not there.
- In the save, 79 of 180 club seasons lack games or goals. FK Ørn-Horten's top scorer is given as Andreassen with 9; it is Idris with 14. Lørenskog's is wrong too. In England no top scorer was wrong in this one season.
- It also makes `unsureOf` count goals as missing that are there.
- Severity: P3. How sure: run. **Not made by this branch.** savepieces.js adds the records up and is right.
- Fix: add up games, goals, rating points and man of the match over a season's League records at the club.

### Fix agent answer

Fixed on `claude/review-two-halves` (d38549da; head 77cffbd8): games, goals, rating points and man of the match are added up over a season's League records at the club. Test that failed first: `career.test.js`, a player sold, and one back from a loan. In the random careers above, a third of the players have a second record; every top scorer is the diary reader's.

### Reviewer verdict (23 December 2026): Fixed

At e9d2405e: the top scorer's goals are those of the save's own records in 937 of 937 reviews, 3 saves.

## Small points (no answer needed)

1. A first season played again from an older save makes two careers in the year card, where it was one. The README says so; it is on purpose.
2. Before this, the light read after a save had four small parts; now it reads the clubs' league rows too. claude/ledger-light-read replaces that read; I look at its memory there.

## The old code beside the new

Main's server drops `m`, `t` and `v`; the next new page puts them back, once each, and it settles (6 rounds in each of the 70,000 runs).
Main's page takes `<key>~<mark>` for one more career; it shows nothing of it. The two findings are what it does beyond that.

## What can a player no longer see or do after it?

Nothing. Season review gains a second season in a year with two clubs, and the line "Not certain". Names, picture and shared text stay.
