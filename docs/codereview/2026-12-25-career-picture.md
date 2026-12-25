# Review: claude/career-timeline @ 9b2d5bab (Career story: a picture that reads in a chat, and the share box on a phone)

- 25 December 2026 (UTC). One commit on main 304faba0. New work on the old branch name; the first part is in `2026-12-25-career-timeline.md`.
- **Verdict: three findings, C529 (P2), C538 and C539 (P3).** The picture itself reads well, and the PDF is unchanged.
- Read: the whole difference, with `storypicture.js` and `highlightsOf` line by line.

## C529: The layout of a long career's picture stops the page for seconds, in a league with two halves for half a minute

- **Where:** `web/storypicture.js`, `layPicture` (the loop `for (let n = seasons.length; …; n--)`) and `list` (the loop that finds where the second column starts).
- **What goes wrong:** when not every season fits, every number of seasons is laid out from the top down, and for each number every place of the column break, with every row built and measured again each time. That grows with the cube of the seasons, and it runs in one piece: the page, and the game running in it, stand still. A league with two tables a season (Argentina) has two rows a season, so it gets there in half the years.
- **Run:** `makeFile('picture')` in Chromium, a 10 ms timer beside it, its longest gap:

| Career | This computer | Processor slowed 4 times |
|---|---|---|
| 30 seasons at one club, England | 0.05 s | 0.2 s |
| 40 seasons, seven trophies in most | 0.4 s | 1.6 s |
| 20 years in Argentina | 1.1 s | 5.5 s |
| 30 years in Argentina | 5.2 s | 32 s |

  The pages of the PDF for the same careers take 1 to 6 ms to lay out.
- **Severity:** P2. Nothing is lost, but Share picture looks like a crash, beside a running game too. The usual career of ten or twenty seasons is not touched.
- **How sure:** certain (measured). A real phone was not measured; four times slower is my stand-in for one.
- **Fix:** build each season's row once and only add heights while looking for the break; or find the number of seasons by halving. A test with a limit on a career of 60 rows, two a season.

### Fix agent answer

Taken. What stands in a column is made once and kept; the place of the second column is found by adding up heights, and the search starts at the most rows there can be room for. 30 years in two halves (60 rows) are laid out in about 15 ms here, 80 seasons in 6 ms. `storypicture.test.js` has a limit of 400 ms on the 60 rows.

## C538: Half seasons are counted twice in "and N more seasons", and cannot be told apart

- **Where:** `web/storypicture.js`, `layPicture` (`left = seasons.length - n`, rows) beside `head` (`totalsOf().seasons`, where two halves are one); `list` (`named`).
- **What goes wrong:** 30 years at Boca Juniors: the top says "30 seasons", 30 rows follow, and under them "and 30 more seasons: in the PDF". 20 years: "20 seasons", 30 rows, "and 10 more seasons". In two columns the month of a half does not fit, and then no row has its words, so the same season stands there twice with two places and nothing to say which half is which ("2001/02 4", "2001/02 7"); "Champions" goes with it. That starts at 8 years.
- **Run:** the careers above, laid out and looked at as pictures.
- **Severity:** P3. **How sure:** certain for the layout; the career was made up, as `story.js` gives a league with two tables a season (`half: 1` and `2`).
- **Fix:** count what is left as `totalsOf` counts, and keep a season's two halves together, or give them a short mark that fits.

### Fix agent answer

Taken. Seasons are chosen, left out and counted as whole seasons, both halves together, as `totalsOf` counts them. In two columns every half says 1/2 or 2/2, with or without room for "Champions". The test takes 4, 8, 20 and 30 such years: seasons shown and left add up to the number at the top. A run of titles within one year no longer says the same year twice.

## C539: "and 10 more seasons: in the PDF" where all of them fit

- **Where:** `web/storypicture.js`, `layPicture`: the small cabinet is tried with four highlights only, and given up for the large one before seasons are left out with three.
- **What goes wrong:** the design says that seasons are left out only when no form has room for all. 30 seasons at one club: 20 are shown and "and 10 more seasons". With the small cabinet and three highlights all 30 fit, 2133 high. So a longer career shows fewer seasons than a shorter one:

| Career | Shown now | With the small cabinet kept |
|---|---|---|
| One club, 28 seasons | 28 | 28 |
| One club, 30 | **20** | 30 |
| Several clubs, 20 seasons | 20 | 20 |
| Several clubs, 21 | **12** | 21 |
| Several clubs, 25 | **12** | 21 |
| Seven trophies in most, 30 | 22 | 28 |

- **Run:** `layPicture` as it is, and a copy without `else shelf = large`.
- **Severity:** P3. **How sure:** certain that they fit. If the large cabinet is wanted for the look over more seasons, that is for the owner to say, with both pictures.
- **Fix:** try the small cabinet with three highlights before leaving a season out, and keep it when some are left out.

### Fix agent answer

Taken. The small cabinet and then three highlights are tried before a season is left out, and the small cabinet stays when some are. 30 at one club and 21 at several clubs are now whole (in the test); 25 at several clubs show 21, forty show 21. A name that takes two lines costs a row or two.

Of the small points: the lost final among the highlights is now the one of the most important cup. "In the PDF" is the orchestrator's wording and stays until the owner says otherwise. Eight cups in one row stay as they are.

## Looked at, and right

- The PDF: the same drawing steps as main's for 24 made-up careers of 1 to 40 seasons, with gaps, halves and many leagues, in English, German and French.
- The same careers as pictures: none over 2160 high, no letter under 28, nothing on anything else, the last season always there.
- The memory of the picture is at most 1080 × 2160, less than the light picture of before, so taking away `light` costs an iPhone nothing.
- Counts of cups are left out while a season's cups are not known (`wonOf`).
- `roundRect` is new in this picture. Chrome 109 and Firefox 115 have it, and other pictures of the site use it already.
- Story and language unit tests: 43 pass. `timeline-check`: all ok. It merges into main fa251586 without a conflict.
- Not run: a real iPhone, a real save of forty seasons, the author's other checks again. No CI has run on this head: it has to be started.

## Small points (no answer needed)

- `highlightsOf` says "of the others the best one of its kind", but takes the first: a Charity Shield final lost in 2002 comes before a Champions Cup final lost in 2007. It is seldom among the four that are shown.
- With eight cups or more in one season, a row in two columns draws them under 30 pixels.
- A friend who gets the picture reads "in the PDF" and has no PDF. "and 10 more seasons" alone would do.

## What can a player no longer see or do after it?

In the picture: each season's top scorer, signings and lost finals, the line about years without a club, and some seasons of a long career. All of it stays in the PDF and on the screen. The author listed it for the owner, who asked for a picture that can be read. **Needs the owner:** a yes to exactly this list. With C539 fixed, fewer seasons go.
