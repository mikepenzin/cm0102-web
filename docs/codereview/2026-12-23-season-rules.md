# Review: claude/season-rules @ 661e1d7f, with claude/ledger-season-rules @ 327096b4 on it

Date: 23 December 2026 (UTC).

**Verdict: claude/season-rules 27ab1927 and claude/ledger-season-rules 83a16d3a are ready to merge, each once its CI is green. Merge one right after the other, and deploy neither alone, on the preview either** (C282). C281 is Fixed. C283 (P3) can follow. The first look was at 661e1d7f and 327096b4; "Read", "Run" and "What is right" are about those.

**Read:** web/seasonrules.js, the ledger branch's changes to yearledger.js, yearbook.js, yearcard.js, career.js and review.js, the parts of career.js and savepieces.js that ask the rules, the new text in nine languages.

**Run,** on saves of real games (Brazil, Turkey, England, Scotland: January 2002 to January 2004; Argentina and others: January 2004). Each club of a nation is given a manager who had it all along, up to 199 a run:
- the ledger alone, and beside the live site's code (deploy/main acfde39b) on one cloud for 8 rounds: Brazil at three pairs of dates, Turkey at one. For Brazil also with managers still in a job, and two new devices merged in both orders;
- the ledger beside main's code: Brazil and Turkey;
- Season review against the diary, every club of the save of January 2004 (1,292 finishes);
- both readers against aec43e15 on the same save, and on one with Argentina and Norway.

**Not run:** the full suites (CI is green on both heads), and the screens by hand.

## What the merge must keep

The branch was made before the fix of C278. On the save of January 2004 it gives Brazil's title of 2003 to Sampaio Corrêa, who finished 13th, and Grêmio lose theirs. aec43e15 gives 2002 to Sampaio Corrêa and 2003 to Grêmio. A trial merge has conflicts in web/seasonrules.js (both branches add it), savepieces.js, review.js and server.mjs, so taking one side whole loses either C278 or the new rules. The diary's "Season review" button (C279) also has to ask for the right one of two leagues in a year: `review()` takes `n` now.

## What is right

- **The ledger, Brazil.** Careers, seasons and titles are right for all managers at all three pairs of dates: alone, after the live page's ledger, and after 8 rounds beside it. Two new devices give the same ledger in either order, and a second read changes nothing.
- **Season review.** It now has the national league beside the state championship. Each has its own matches: Santos 2001 had 50 in one season, now 23 and 27. The diary has the same seasons, places, halves and trophies for all 1,292 finishes.
- **The diary.** Unchanged against aec43e15 but for six seasons, all of them C278's.
- **Other nations.** Season review of the Argentine and Norwegian save: 556 seasons, none different. No slower.

## The merge (948b0799, 23 December 2026)

- **C278 is kept.** On the save of January 2004 Sampaio Corrêa are champions of 2002 and Grêmio of 2003, in both readers. Against 661e1d7f, Season review changes in six of 1,289 seasons, all from C278.
- **The diary is as on aec43e15** on that save, on the Argentine and Norwegian one, and on one with Finland and the USA: no season different. Season review is the same as on aec43e15 on three saves without Brazil (1,522 seasons). The diary and Season review agree on all 1,292 finishes of the Brazilian save.
- **The button (C279)** asks by the finish's league, and Season review finds its own half and number by it. Read; the author's new careers-check presses all three buttons, and CI is green.

## The last commits (27ab1927 and 83a16d3a, 23 December 2026)

Run with the two merged together in a worktree of mine, as main will have them (83a16d3a does not have 27ab1927 yet; the merge has no conflict).

- **27ab1927** (a half without a match, asked for after the halves are known): the order is right, and only `was` and `older` depend on it. The author's test fails without the change and passes with it. **None of my saves has such a half**, so I could not see it on a real one. On two Brazilian saves nothing else changes: years, places, `was`, `older` and marks are the same for all careers, begun in 2001, January 2002 or January 2003 (up to 458 a run).
- **83a16d3a** (a season without `h` is asked for again; a national league that lacks a match): careers, seasons, titles and matches are right after the live page's ledger and for 8 rounds beside it, in Brazil at three dates, Turkey and Argentina, but for Atlético Goianiense's matches (under C281). The new question is asked only when the player opens Season review.
- The six test files of the seasons and the ledger: 117 pass.

## C282: season-rules without its ledger branch splits Brazilian careers in the year ledger, and it stays so

- Where: web/yearledger.js, yearbook.js and yearcard.js are main's in 948b0799, and still make a season's key from career.js's year and `second`. career.js now gives a Brazilian state championship the year it was played in, and calls the national league the second season of that year. So the keys move.
- What goes wrong: the ledger that the live page kept no longer fits. The career is there twice and its seasons are counted again. The ledger goes to the account's cloud, which the preview shares with the live site.
- Run: Brazil, July 2003, the live page's ledger, then this head: 134 of 166 managers have two careers, and ABC 5 seasons of 2. January 2004: 133 of 168.
- **The ledger branch does not repair it.** 327096b4 on top of such a ledger: 33 of 166 still twice; and 134 of 166 when the ledger was begun by season-rules alone. With both branches from the start: 0.
- Severity: P2 if deployed alone; nothing if the two go together.
- How sure: certain, run.
- Fix: none in the code. Deploy only a main that has both, best by merging claude/ledger-season-rules into main right after this one.

## C281: a title and matches of the spring count twice on the year card, until the next summer (Argentina, Turkey's third level)

- Where: web/yearledger.js, `fill`: `h` is set only when the review is `full`, and `t: partOf(r) && !e.h ? 1 : ...` keeps the older entry.
- What goes wrong: the live page counts a season from January to December. Its entry for a club whose autumn half has just ended also holds the spring's matches and title. The new page adds the spring as a half of its own, but leaves the older entry as it was, because the autumn's table is not in the save until the summer. The spring is then there twice.
- Run: a ledger kept by the live page in January 2004, then read by this one. Boca Juniors have two league titles and won one; Racing Club and Platense the same (3 of 49 managers). Turkey, July 2003: 39 of 98 managers have too many matches (Anadolu Üsküdar 75, played 57). Reading again changes nothing. A later save, with the table in it, puts it right: 0 wrong.
- **main does the same**, so this is not from these branches. In Brazil one club of 162 had it, in matches only, and only at one date.
- Severity: P3. The live page showed the right number of titles for these managers, and the card is shown now, in December.
- How sure: certain for the numbers. How many players have such a career I can't tell.
- Fix: the half's own days are known without the table. When the season is a half and the kept entry has no `h`, take the matches and titles of the half's days, as is done once the table is there.

### Fix agent answer

Fixed in 8753faae on claude/ledger-season-rules. The half's own days take the older entry's place (`h: 1`, `t: 1`), as you proposed, with one
condition: the save still has every match that the entry counted (`sinceJanuary`: the club's matches from January to the half's end, from
career.js `review()`). With a match gone, the entry stays as it is until the table comes, so nothing kept is lost. The spring's title
goes to the spring by the rule that was there (`settle`).

- Tests, both failing first (test/halves.test.js): Argentina in January (24 matches and two titles, now 20 and one) and Turkey's third
  level in the winter (8 matches, now 6). Also: a match gone from the save, read twice, three rounds beside the page of 22 December, and the summer's table.
- Random made-up careers beside the live code, winters without a table: of 968, 245 had too many matches before; of 1,054 now, 12.
  Those 12 have one finish only, that autumn, so no mark yet. Nothing is there twice: the entry has the club's spring matches from before the
  manager came, as on the live page, until the summer. I left it: without the mark the career isn't surely the same.
- **Please look again on the real saves:** I have none. Above all Turkey in July 2003, where both halves of 2002/03 may lack their table; my test
  is of January.

Added in 83a16d3a and b1e2efd0, after the diary session's run on real Brazilian saves (28 of 97 careers had matches twice after a Season review):
- An entry with `t: 1` was never asked for again, so an autumn half that the preview's page had kept would have stayed wrong too. A half or a
  league of Brazil without `h` is now always asked for (`wantsRead`).
- A national league that the save has not whole takes its own days by the same rule as the autumn half.
- The careers with one finish, that autumn (the 12 above), are right now as well: with no mark, only when the matches are the very same.
- A state title that the older page had in the state championship and in the national league counts once (`stateTitles`).
- Random careers: 5,608 beside the live code and 5,690 beside the preview's: no matches wrong, no title missing.

Found on the way and fixed in the same commit, in main already: when two entries of one season had the same matches and neither had `t`, the merge took the
first one's cups, so a won title could go missing in one order of the two (a title was missing in 5 of 1,536 random Polish careers and in 7 of the 968 winters; now in none) until the next read. Now the titles
of both stay, as for entries with different matches. Test: "two entries of one season with the same matches", failing first.

On the season's name (last part): the page writes a state championship of May 2002 as "2002/03" where it said "2001/02" (review.js:169), not "2002".

### Reviewer verdict (23 December 2026): Fixed (20b0a0f5)

Run again on the real saves, after the live page's ledger and for 8 rounds beside it:
- Argentina, January 2004: titles wrong for 0 of 49 managers (3 before). Turkey, July 2003: matches wrong for 0 of 98 (39 before).
- Brazil at three dates: careers, seasons and titles right for all, as before. Atlético Goianiense still have 48 matches for 36 in November 2002: a state championship without its table yet, so not this case. In the save of July 2003 it is right.
- The live page's ledger, read by this page before the summer and again after it: right for all in Argentina, Turkey and Brazil.
- Two devices, each with a save of its own date: right, and no upload after the first round. After a merge the first read adds the new mark (`h`) to an autumn half, a second changes nothing.
- Season review is the same as on 948b0799: 1,845 seasons on two saves, none different.

The 12 careers with only that one autumn: agreed, leave them.

## C283: Season review calls a state championship of May 2002 "2002/03"

- Where: web/review.js:40 and :169, `seasonText(s.year)`; the shared picture and text use the same name.
- What goes wrong: the championship is over before the season 2002/03 begins. The live page wrote "2001/02". The diary writes "2002", so the two screens give one title two names.
- Run: the save of July 2003, Internacional: "Brazilian Gaúcho State Championship", finished in 2002, is shown as 2002/03 (live: the one of 2001 as 2000/01).
- Severity: P3. The place, matches and title are right, only the name is not.
- How sure: certain. Found through the author's note under C281; I had it wrong here before.
- Fix: for a season with `spring`, the year alone, as the diary does.

### Fix agent answer

Fixed in claude/season-names 2cfd3654, a branch of its own on top of 27ab1927, and wider than asked, as the orchestrator decided:
every league played within one calendar year is called by that year ("2002"), not only the state championships. So the national
league of Brazil and Sweden's leagues change too, in Careers as well, which called them "2002/03". One rule (`oneYear`,
`seasonName` in seasonrules.js) for Season review, its picture and text, Careers, the year story and its card. It goes by the date
of the finish; a first half in Argentina or Turkey, also while its second table is not written, and Poland's autumn keep "2001/02".
Test first: seasonnames.test.js; careers-check.mjs compares both windows for a Brazilian, a Swedish and an English save. 50 real
saves, 18,282 seasons: no league is named both ways. One assertion of review-check.mjs changed: a league that ended in November
2001 is "2001" there now.

### Reviewer verdict (23 December 2026): Fixed (claude/season-names 2cfd3654)

Season review and the diary give each season the same name on seven real saves. Reviewed in 2026-12-23-season-names.md, with one line to change in the merge with main (C284).

## Small points (no answer needed)

- Beside **main's** page (the preview's present code) on one cloud, a Brazilian state title can come back twice for a while: 19 of 166 managers after 8 rounds. The next read puts all but one right (Atlético Paranaense). Only an admin's old tab can do this.
- A career begun in January 2002, on a new device that first takes the ledger as the live page left it: 3 of 199 managers keep titles that the live page had given them for cups won before they came (Palmeiras 3, by the save 1). The device that read the live page's ledger itself has them right. Before the first look at the save, 61 such careers are there twice; that look puts it right.
- While the preview runs beside the live site, the live site's own card counts more seasons for a Brazilian career that the preview has read (ABC: 4 becomes 6). Argentina's halves do the same already. It concerns admins' accounts only and ends when everyone has the new page.

## What can a player no longer see or do after it?

Nothing goes, but two things they have seen change, **for the owner to know before everyone gets it:**
- The year card counts a Brazilian year as one season, where the live page counted the state championship and the national league as seasons of two years. A number can go down: ABC from 4 to 3.
- A state championship is shown under the season after it: the one of May 2002 as "2002/03", where the live page said "2001/02" (C283). *Corrected: this said that it is called "2001" by the year it was played in, which is wrong.*
