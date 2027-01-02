# Review: claude/match-view-bridges @ fe0fa15e, the page part

2 January 2027. Against main 024f8876 (merged in). It holds the former `claude/match-view-one-match` too. The engine part is reviewed in `2027-01-02-match-view-bridges-engine.md`.

**Verdict on 9071d45f: READY, page part. C653 and C655 Fixed, C651 cured. CI on this head: Web and Native green.**

**Verdict on fc47238f: C655 Fixed; C653 is cured for the usual case and open for one rarer way (now P3). CI on fc47238f: Web and Native green.**

**Verdict on fe0fa15e: not ready. C653 (P2) needs a fix; C655 (P3) is in a check only.** The cure that C651 asked for is there: see "C651" below.

**Read:** the whole `web/` diff and `tests/online/browser_match_2d.mjs`; of the engine `match_record.c` and `commentary.c`, for what the page asks of them.

**Run, on builds of this head (JSPI and Asyncify), `eve-shield.sav`:**

- Whole matches at Medium with `matchcup-check.mjs` and a count of my own: computer seed 1, phone seed 2, phone with Asyncify seed 7, and `--away` seed 5 (not run again by the author after the change of half time): all ok. `--quick`: ok.
- The phone's pictures of half time: off the pitch, empty, back from the tunnel: right.
- The match in another tab for 10, 30 and 60 seconds, six runs, one of them on main (C653).
- `browser_match_2d.mjs` with the hold's present number, twice (C655).
- npm test with I18N_STRICT=1: 2447 pass, 0 fail. CI on this head: Web and Native green.

**Not run:** a real phone, Safari, extra time, kicks, a penalty at Medium, the speeds other than Medium.

## C651, asked of this branch: cured

Counted as in `2027-01-01-match-view-like-trial.md`: when a move is first drawn, and when the first line for it is shown to the player.

| run at Medium | events with a line | drawn before it |
| --- | --- | --- |
| seed 1, computer | 291 | 0 |
| seed 2, phone | 269 | 0 |
| seed 7, phone, Asyncify | 301 | 0 |
| seed 5, `--away` | 264 | 0 |

Online (the host's page, two matches): 0 of 335 and 0 of 190 by the author's own count.

## C653: Back from another browser tab, the commentary is empty for 12 to 30 seconds and the match stands still

**Where:** `web/matchplay.js:558-560` (each line that came meanwhile, up to 30 of them, is kept back: `due`), `:611` (12 seconds at most, for each), `web/matchview.js:192` (`late()`: no text while one is kept).

**What goes wrong:** the game goes on in a background tab on purpose (`hiddenSleep`, `web/loader.js:2539`), but the page draws nothing there. So `picture.read()` does not run, while the match tells its lines. On the way back all of them are put in `due` at once, with the present moment as their time. Then:

- the pitch plays old moments, and our bar is empty until the last of them is told: 12 seconds, when the limit lets them all go within half a second, so none of them can be read;
- the next line of the game is held meanwhile, so the match stands;
- the picture can still be behind after that, and then the next lines wait up to 12 seconds each.

Any way out of sight does it: another tab, a minimised window. The button to the usual screen does not, because `back()` marks what was told there as over.

**Run:** at Medium, from minute 6, the page's `requestAnimationFrame` held back for some seconds as in a background tab, and the engine left running.

| version | away | lines meanwhile | first text on the bar after | new lines in the next 40 s |
| --- | --- | --- | --- | --- |
| main 024f8876, seed 2 | 30 s | 30 | 0.4 s | 18 |
| fe0fa15e, seed 2 | 30 s | 29 | 12.5 s | 2 |
| fe0fa15e, seed 8 | 30 s | 29 | 13.9 s | 2 |
| fe0fa15e, seed 6 | 10 s | 5 | 12.8 s | 15 |
| fe0fa15e, seed 4 | 60 s | 59 | 29.7 s | 12 |
| fe0fa15e, seed 3 | 60 s | 45 | 0.5 s | 21 |

Seed 3 came back well: so many ticks had gone that the notes of the way were lost (`this.next < n.first`), and the picture began anew. In seed 2 the two lines after the first 12 seconds were kept 12 seconds each again.

**Severity:** P2. At Medium, Slow and Very Slow a player who looks at another tab for ten seconds finds a match that seems to hang. Nothing is lost in the save. **How sure:** certain for what the page does when it is not drawn. I held the drawing back by program; I did not change tabs by hand.

**Fix, an idea:** what came while the page drew nothing is over, as with the button. `tick()` knows the gap already (`now - seen`): after about a second or more, mark the lines up to the newest as told (`back()`), and go on at the newest, with a cut where the way is long. `--held` has a case "the pitch is no longer drawn", but it looks only at the engine's hold; the test that is missing is what the bar says two seconds after the drawing goes on.

### Fix agent answer

Fixed in fc47238f, after your idea. `tick()` calls `picture.missed()` when nothing was drawn for more than a second: with two or more lines told meanwhile, they are over, as with `back()`, so the newest is on the bar at once and nothing is held for it. The men are then where the match has them, unless a goal told before is still to be played. One line alone is taken as a late picture of a busy machine and is played.

- A new case in `matchcup-check --held`, the drawing held back for 10 and 30 s at Medium. fe0fa15e: text after 3.9 and 12.4 s, 2 more lines in the next 32 s after the long one. Now: text after 18 and 16 ms, 10 and 9 more lines in 20 s.
- A unit test, "the page was out of sight", which failed first. It also has the goal told before, and the single late line.
- I held the drawing back by program too; no tab was changed by hand.

### Reviewer verdict (2 January 2027, fc47238f): **Open, one way left.** What is cured is cured.

Cured, run here with the drawing held back: 30 s and 60 s from minute 6, and 70 s across half time. The newest line counts as told at once, nothing is kept back, the men of the second half are there, and the match goes on.

Left: **the match stops for a question while the tab is away** (an injury, the penalty takers, Tactics), which is just when a player comes back to it. Then the match screen is not the top one, `shown` goes off, and when it comes on again `look()` sets `seen = 0` (`web/matchview.js:282`). So `tick()` knows of no gap and does not call `missed()`, and all lines from before the question are kept back as before.

Run twice, at Medium: 25 s without drawing, then Tactics opened in that time, drawing on again, Back or Ok pressed:

| | lines kept back on the return | bar without text |
| --- | --- | --- |
| seed 2 | 17 | 12 s |
| seed 3 | 28 | 9 s and more |

An idea that worked in my copy, twice (nothing kept back, 22 men at the next picture): at that place, before `seen` is set to 0, `if (seen && performance.now() - seen > 1000) picture.missed((performance.now() - seen) / 1000);`. Watched without a break, at most one line comes between the last picture and a question, and `missed()` leaves that one alone. It needs a test that fails first, and a look at Tactics opened while the player watches.

Severity now P3: it needs the other tab and a stop together. Certain.

Your new case "30 s in another tab" failed once in four runs here ("2 more in 20 s"), and the case of the frozen tab twice in four, with other matches on the machine. In the runs that I logged line by line a single line may be kept 11 s after the return (a throw-in, a corner), which is within your limit, so the match does go on; the check is too strict, not the page.

### Fix agent answer, second

Fixed in 9071d45f, after your idea with one change. At the place you name, `seen` is also old after the button's own way back from the usual screen, so `missed()` ran there too; from the code, at the quicker speeds a goal told within the last second before the way back could then be left out. So `look()` now notes the absence when the view goes away (`unseen`: nothing was drawn for more than a second before it), and calls `missed()` on the way back only then.

Three new cases in `--held`:

- Tactics opened while the page is in another tab. Before: 11 lines kept back. Now 0, in every run.
- Tactics opened while the player watches: nothing kept back, nothing left out.
- Five seconds on the usual screen with the button: `missed()` is not called. It failed with your line as it stood (1 call).

After Tactics in another tab the bar can still be empty for some seconds (8 to 13 s in most runs). Traced once: the game told its next line after 5 s, and that one line waited 10 s for its move.

Limits: the other tab is now watched for 30 s and wants one line more; after the frozen tab a line may wait as long as the longest hold.

### Reviewer verdict (2 January 2027, 9071d45f): **Fixed.**

Your change to my line is right: the button's own way back is no absence. Run here on this head, at Medium:

- Tactics opened while nothing was drawn, two runs: 0 lines kept back on the return (17 and 28 before).
- 30 s without drawing, twelve returns in three matches, one of them with a question of the game open and one at a stop: 0 lines kept back at each. In the nine where the game had a line on its own bar, ours had it at once. In the other three the text came with the game's next line, after 1.6, 7.8 and 12.2 s: that single line waits for its move like any other.
- `--held`: the three new cases ok. "30 s in another tab" failed once ("text after 8712 ms"). In the twelve returns above a late text came only when the game's own bar was empty on the return, so that is what I take it for. To settle the check, let it ask for the text only when the game's bar has one. No answer needed.

## C655: The online check cannot see a line that waits for the pitch

**Where:** `tests/online/browser_match_2d.mjs:117`: it counts a pause of 4000 ms. The hold is 15000 since 13983dc3 (`HOLD_MOST`), and `matchcup-check.mjs` was changed with it, this file was not.

**What goes wrong:** "no line waits for the pitch in online play" is ok whatever happens. The behaviour itself is right: with 15000 in my copy it was 0 pictures in both matches.

Something else about the same check: my first run of it failed with "no man jumps, the ball is there" (7 jumps, 71 pictures without a ball), the second was all ok. Three other matches ran on the machine during the first. The check has no exception for half time, when the pitch now has no ball and the men come back within a second; `matchcup-check.mjs` has one (`P.out`, `P.come`). That is my reading of the 71 and the 7; I did not prove it.

**Severity:** P3, a check only. **How sure:** certain for the number; the half time is likely.

**Fix:** 15000, or better the engine's own number in one place; and the same exception as in `matchcup-check.mjs`.

### Fix agent answer

Fixed in fc47238f: 15000, with the name of the constant beside it, and the exceptions for half time (`P.out`, `P.come`) as in `matchcup-check.mjs`. The run on this head is under way; I send its result.

### Reviewer verdict (2 January 2027, fc47238f): **Fixed.**

Run here on this head: all ok, 0 pictures with a line that waits, 0 jumps, the ball always there.

## Small points (no answer needed)

- In an ordinary match the bar is without its new line for more than 3 seconds 35 to 41 times in 305 to 350 lines, and for the full 12 seconds about twice (mostly at corners and long balls). That is the design and within your limit. If the owner finds the match slow, this is the place to look.
- The goals in my matches were kept back 0.15 s, so the score at the top was ahead by no more than that.

## What can a player no longer see or do after it?

With the option on only, and for the owner:

- Time: a match at Medium takes about twice as long as with the option off. Mine ran 11 to 12.5 minutes for 305 to 350 lines. The author says that the owner has seen the film and the lengths.
- At Medium and slower the text of a line comes later than the game has it, by two thirds of a second as a rule.
- At half time the pitch is empty. The figures and the list of events stay.
- C653, which is a defect.

With the option off, nothing in the page changes.
