# Review: claude/match-view-like-trial @ 4b3df90e

1 January 2027, against main 373f0c5d. Page only.

**Verdict: not ready. C650 (P3) is open: on a phone the ends of some commentary lines are cut off, and `matchcup-check --phone --speed 20` fails on it.** The four places the author named have no finding.

**Read:** every change under `web/`, and the changed checks.

**Run** (engines built here from 513e6ba6; the branch does not touch the engine):
- `matchcup-check --phone --speed 20`, the cup eve: FAILED here (twice), all ok on main 373f0c5d.
- `matchcup-check --quick`: all ok. `npm test`: 2401 passed, 0 failed. CI on this head: Web and Native green.
- `MatchPlay.way`, watched at every frame of two whole matches on a phone (about 24,800 frames each, `next` drawn in about 6,000): it never led to a touch whose event was untold, nor to one that an untold event had changed.
- The option switched on after the final whistle: the pitch stands with 22 men, and the events with substitutes have their names. In the next match, before the kick-off, the game's own overview is there, with the yellow button and no old pitch.
- The list with 24 made-up events, phone and desktop: a press opens it, a finger and the wheel scroll it, the next press closes it. The game's screen stayed the same.
- An online match whose friend has the feature and the option on: no pitch and no button at the friend's. `browser_match_2d`: all ok.
- Elements of the page over a whole match with extra time: the pitch keeps 167 from the 10th minute to the end; only the two charts grow, by a mark for each attack or shot (50 and 52 at the end). The next match starts with 4 and 24.
- `?pitch=canvas`, by reading: `flatTest` is false off the preview, before it reads the address or the storage.
- Latest Scores in a pause: no pitch and no button over it. A press on a team opens the club; I found no way from there to another match's screen.

**Not run:** a real phone, Safari, Firefox; the Asyncify engine; `?pitch=canvas`; the 4x slowed timing.

## C650: On a phone the end of some commentary lines is cut off

**Where:** `web/matchview.js:160` (`g = document.createElement('canvas').getContext('2d')`), used by `speak()` at line 196. Before, `g` was the context of the pitch's canvas, which is in the page.

**What goes wrong:** `speak()` measures the line with `g` and makes the letters as large as the bar allows. A canvas outside the page measures narrower than the page draws, so the line is wider than its bar and `text-overflow: ellipsis` takes its end.

**Run:** in the game's page with Playwright's phone settings, "van Nistelrooy has the ball on the half-way line", bold, width per pixel of letter size:

| measured on | phone | desktop |
| --- | --- | --- |
| a canvas outside the page (this branch) | 22.73 | 22.73 |
| a canvas in the page (main) | 23.18 | 22.73 |
| the text as the page draws it | 23.18 | 22.73 |

- The whole match: 266 of 269 lines seen in full here, 269 of 269 on main. The three are in the check's `hidden` list, e.g. "Michael Owen lays it right to El-Hadji Diouf".
- Another run, to the 45th minute: 5 different lines wider than the bar (350 to 352 px in 349), none on main.

**Severity:** P3: the last letters of a line, on a phone, with the option on. **How sure:** certain in Chromium with phone settings; a real phone was not tried. Why the two canvases differ there I did not find out.

**Fix:** measure on a canvas in the page. One with `display: none` inside `#matchview` measures 23.18, and with it no line was cut in the first 12 minutes of the same match (I tried it and put the file back). `matchcup-check --phone --speed 20` is the test that fails first.

## Small points (no answer needed)

- `record()` resets `earlier` but not `early`, and `dispose()` resets neither. I could not make it show anything wrong, because leaving the match screen clears both. By reading only: after `dispose()` the `man` of `early` still holds a view of the engine's memory. `early = null` in both places settles it.
- The comment at the top of `matchview.js` still says that there is no button before the kick-off. Now there is one.
- The head of the events list has `aria-expanded` but is not a button, so the keyboard does not reach it.

## What can a player no longer see or do after it?

With the option on only, and for the owner to know:
- The X on the red card is gone.
- In a full events list a substitution gives way to a yellow card; a press on the list shows them all.
- The ends of some commentary lines on a phone (C650), which is a defect.
