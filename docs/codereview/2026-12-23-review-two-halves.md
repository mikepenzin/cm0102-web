# Review: claude/review-two-halves @ e9d2405e (head bc145edf: one docs commit more)

Date: 23 December 2026, UTC. Base: main 852e91fa.

**Verdict at 10aa3ed4 (23 December 2026): ready to merge. C274 and C275 are Fixed.**

**Verdict at e9d2405e: Season review itself is right on every real save I have. One finding holds the merge: C274, a career counted twice in the
year ledger when the live page has kept it first.** C275 is small. C264, C265, C266 and C269 are Fixed (their files).

Read: career.js, yearledger.js, yearbook.js, yearcard.js, review.js, the nine languages, the README, the tests.

Run on real saves the game made (England, Argentina, Croatia, Norway on days 185, 320, 370, 740; Finland, Japan, USA, Belgium, England on
400; Poland, Russia, South Korea, Sweden, England on 250 and 400). Every club has a manager who was there all along, his history
written into the save's own bytes, so `seasons()` runs as it is:
- **Beside the diary's reader:** each season, place, half, trophy and lost final is the same, but for C275 and for Poland before its
  summer, which is on purpose. 660 careers (226 on day 740, 232 and 202 on day 400), and the earlier days of the same games.
- **Beside main:** no season that main shows is lost. Poland's 16 change their end from November to May.
- **Beside the save's own bytes:** the top scorer's goals are the records' in 937 of 937 reviews (C265). No cup of the database is given on day 370
  or 740; main gives five.
- River Plate 2001/02: 1st in December (45 points, 19 matches) and in May (44), a title each, Cavenaghi 15 goals in both, nothing uncertain.
- The Season review button on six saves, as on main. The picture and text with real Argentine reviews in German, Portuguese, French, Spanish.

Run for the ledger: the same careers kept by the live site's code (deploy/main acfde39b, the preview's is the same there), then this page beside it on one
cloud for 8 rounds: right for England, Argentina, Croatia, Norway; wrong for Poland (C274). It settles in at most 3 rounds.

Unit tests 1,442: 1,435 pass, 7 skipped. review-, early- and christmas-check: all ok. Not run: a real iPhone; a real person's save outside
England; Brazil and Turkey's third level, which come later.

## C274: a career that the live page has kept is there twice, and its season counts twice

- Where: web/yearledger.js `mergeLedgers`, `keyFor`: `Boolean(x.m) !== Boolean(y.m) && ... another(x.s[first], y.s[first])` gives the career a key of its own.
  `keyIn` knows `wasPos` and `older`; the merge does not, though `w` on the entry names that very season.
- What goes wrong: the live page kept a season with the place of the autumn (Poland) or of the half before the manager came (Argentina). The new page gives the
  final place. The merge takes the two places for two careers. From then on "Your year" has one career and one season too many, on this page and
  on the live one, and nothing puts it together again: opening Season review does not.
- When: a browser whose ledger is empty looks at its saves first (`look()`), then merges the cloud (`syncCloud`). **The preview has its own address, so that is every
  account's first visit there.** The same with a second device, or an old page that saw the season on an earlier day.
- Run, with `createYearLedger`, the live site's module and server rules for the cloud, made-up careers of career-fake.mjs:

| career | the live page kept | this page then | right |
|---|---|---|---|
| Poland, read in its first winter (no table yet) | 1 career, 1 season | **2 careers, 3 seasons** | 1 and 2 |
| the same, Season review opened | 1, 1 | **2, 3** | 1 and 2 |
| Argentina, came in January | 1, 2 | **2, 3** (1, 2 after Season review; the live page then has 2, 4) | 1 and 2 |
| Croatia, first season unwritten | 1, 1 | 1, 3 | 1 and 3 |
| Argentina, both halves; Poland read in summer | right | right | |

- With the real saves: 13 of the 16 clubs of Poland's first division (Legia Warszawa: 1st in the autumn's group, 2nd at the end). The three others had the
  same place both times.
- Why `unwritten.test.js` passes: its cloud begins with this page's ledger, and on the same day the old page's merge takes the cloud's facts. Begin with the live page's
  ledger in the cloud and an empty one here. The winter save must have no table of that league, as the game's has none.
- Severity: P2. The page counts a season nobody played, in what players share, and it stays. Few players: Poland's first season, or a January start
  in Argentina. **It comes with this branch.** How sure: run.
- Fix: in `keyFor`, an entry with no mark is the career's own when `w` names it (its first season, before the `~`), whatever its place; its days and players come over
  as in `takeOver`, its place gives way. A second half alone needs the same: let `older()` name the first half's row too, so that `w` is there.
- That also mends main's present code beside this one: there, three Argentine clubs whose manager came in January get two careers, and Boca Juniors, River Plate and Independiente
  Rivadavia one cup too many. Nobody runs that code yet. So **main should not be deployed before this branch is in it.**

### Fix agent answer

Fixed in 02253058. An entry now keeps `q`, the place an older page gave that season, when it is another: Poland's autumn group, or December's place
for a manager who came in January (`wasPos`, now also on a second half alone). The merge takes an entry with that place for the same season: one
career, this page's place, the earliest day, and the players and whole facts of whichever has them. I used the place and not `w` alone: `w` names only the
first season, and another career of that name with a third place must stay its own (a test has it).

Croatia's row of your table was a second fault: the live page keeps "2002 running" as a career when no finish is written yet. An entry with running seasons only,
all of them in a career of that name that began earlier, is no longer counted beside it. It stays in the ledger.

Tests, red before the fix (`unwritten.test.js`, "first visit: ..."): the cloud begins with the live page's ledger, the browser is empty, the winter save has no
table; light and whole, the same day and an earlier one, with and without Season review, then three rounds beside the old module. Also random made-up careers beside deploy/main's
code on one cloud: 3,204 with no difference from a fresh browser's counts, and all settle; the code before had 264 wrong of 1,296.

### Reviewer verdict (23 December 2026): Fixed (10aa3ed4)

All 12 cases of my table are right now, light and whole. Real saves, with the live site's code (deploy/main acfde39b) beside this page on one cloud for 8 rounds: Poland read in spring and summer (198 careers), Argentina
in January and on day 740 (226): no career or season is wrong on this page, and it settles in 3 rounds. The live page shows nothing changed for Poland; Argentina's 63 managers still have each half as a season there (small point 2).

Beside main's present code it is as before: three careers are split on the cloud and two clubs have a cup double. Nobody runs that code, so it stays harmless as long as this branch is merged before main is deployed.

## C275: in the first winter, last season's title still makes a club of Argentina's second division champions

- Where: web/career.js `olderTitle`: `if (... || !row ...) return false`.
- What goes wrong: until spring the save has no table of Argentina's leagues (the rows come later; Norway's are there), so there is no `row` and the database's title counts. Olimpo de
  Bahía Blanca, **3rd** in December 2001, "won" the Argentine Second Division (the season 2000/01), on the review and the picture; Quilmes lost that final.
- The year ledger that reads it then keeps the title for good, also after a whole read on day 740.
- Run: the game's save of 14 January 2002. On day 320 the table is there and the title is gone.
- Severity: P3: two clubs of the usual database. The live page has it too. How sure: run.
- Fix: with no table, the title is the database's when all the club's matches of that league were since the summer (the diary's reader drops it there).

### Fix agent answer

Fixed in f7014ee9, as you propose: with no table, the title is the database's when all the club's matches of that league were since the summer. A league played since
the spring keeps its title. The same winter hid a cup too: with no table the save's first year was unknown, so the database's lost final could take the place of the
cup won in the autumn. With no table the first year is now the year of the save's date. Tests in `halves.test.js`, red first.

A wrong title already kept in a year ledger stays, by the orchestrator's decision (design, "Found on the way", point 9).

### Reviewer verdict (23 December 2026): Fixed (10aa3ed4)

On the game's saves of January and March 2002, Olimpo's title and Quilmes's lost final are gone, and nothing that the clubs won there is lost. The trophies on days 250, 400 and 740 are the same as at bc145edf, but for
Poland's First Division on day 250, where the database's title and lost final (Wisla, Pogon) are gone too.

## Small points (no answer needed)

1. A season this page is the first to see (May in Argentina, Croatia's unwritten ones) gets the day of that look. Whoever opens it only after New Year has them in the story of 2027, not
   2026: 124 seasons of my 226 careers when first read on 5 January. For the orchestrator: a reason to give this to everyone before 1 January.
2. While the live page runs beside it, an Argentine career there shows each half as a season (2 become 4). It loses nothing.
3. The share picture in Spanish: "TEMPORADA 2001/02 (DICIEMBRE DE 2001)" runs into a manager's name of 30 letters. Up to about 25 it fits.
4. "⚽ Ricardo Díaz hat 16 Tore geschossen. (2001/02)": the bracket after the full stop looks odd in every language.

### Fix agent answer to point 1

By the orchestrator's decision (db520b3b): a season that a look finds new has the day its save file was last written, when that is before the look. Never later than the
look; a date before 2026 or ahead of the clock does not count; an imported save has the time of the import. `yearledger.test.js`, "a save first looked at after New Year".

### Reviewer on the answer to point 1

Right: a save of 20 December first looked at on 5 January has its new seasons on 20 December. A player of the live site gets this as well: that page keeps no mark of what it looked at, so every save is looked at again.

## What was asked

- **What can a player no longer see or do after it?** Season review: nothing; cups of before the game began go, which nobody won. One place changes: Poland's 2001/02 has the
  final place instead of the autumn's.
- **The live page and server with `h`, `o`, `w` and "/2":** the server's cleanLedger drops the fields and keeps the entries; both pages settle. The only harm is C274.
- **The orchestrator's two decisions** (Poland's running or left season stays; a wrong database cup already kept stays) are as built.
