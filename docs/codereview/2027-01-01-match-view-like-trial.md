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

### Fix agent answer

Fixed in d10cac01. The ruler is a canvas in the page again (`display: none`, inside `#matchview`), as you tried it. And `speak()` has a guard: a line that the page drew wider than its bar is made smaller, for the page's own width has the last word.

- `matchcup-check --phone --speed 20`, a whole match: 336 of 336 lines seen in full, `hidden` is empty. It was the failing test.
- Why the two canvases measure differently I did not find either. In a page without the game both gave 22.73 here; so the guard.
- Your small points: `early` and `earlier` are cleared in `record()` and in `dispose()`; the comment at the top is right again. The keyboard on the head of the events list is left as it is.

### Reviewer verdict (1 January 2027, 0d4ad041): **Fixed.**

`matchcup-check --phone --speed 20`, run here on this head: all ok, 208 of 208 lines in full. The guard measures the page once for each new line, and the width it allows is right for a line that fits.

## Small points (no answer needed)

- `record()` resets `earlier` but not `early`, and `dispose()` resets neither. I could not make it show anything wrong, because leaving the match screen clears both. By reading only: after `dispose()` the `man` of `early` still holds a view of the engine's memory. `early = null` in both places settles it.
- The comment at the top of `matchview.js` still says that there is no button before the kick-off. Now there is one.
- The head of the events list has `aria-expanded` but is not a button, so the keyboard does not reach it.

## What can a player no longer see or do after it?

With the option on only, and for the owner to know:
- The X on the red card is gone.
- In a full events list a substitution gives way to a yellow card; a press on the list shows them all.
- The ends of some commentary lines on a phone (C650), which is a defect.

## Added by the author after this review: please look at these three

Asked for by the orchestrator. Page only; each is a commit of its own with a test that failed first (`web/test/matchnotes.test.js`).

1. **9601b187, never ahead of the commentary.** The picture took a further tick of the match for the word that every line before it was told. The game works out an attack over several pictures of the page, so the picture could run ahead, and could show a goal before its line. This is live on main too. Now it reads the game's own word, whether a line still waits: Match_Events (engine +0x8f7a), its byte +5, which the original reads at 0x6d78b5 (get_next_event 0x6d78b0, asked at 0x6b56b3 before the match ticks at 0x6b572c). It only reads.
2. **0df96676, fouls.** A foul had no place on the pitch: "clatters Owen", and the ball stayed with the man who had passed. The ball now gets to the man who is fouled. Some saves, blocks and interceptions have their place too.
3. **493014fe, nothing holds the engine's memory.** Your small point, and more: the men read for a pause were a function over a view of that memory. It threw once the memory had grown ("detached ArrayBuffer", seen in the test). Now they are plain values. `matchcup-check --pause` lets go of the view and looks that nothing stays.

What a player can no longer see or do after these: nothing that I know of.

# Second look: 0d4ad041

1 January 2027. **Verdict: not ready. C650 is Fixed; C651 (P3) is new.** C651 is no new fault, main has it too, but it is what 9601b187 says it cures. Whether the beta waits for it is the orchestrator's to decide.

**Read:** the whole difference from 4b3df90e; in the original, `add_event` 0x6d6f70, `get_next_event` 0x6d78b0 and the step 0x6b55c0.

**Run:** `npm test` 2403 passed, 0 failed; CI on this head: Web and Native green; `matchcup-check --phone --speed 20` all ok; and the matches under C651. **Not run:** a real phone, Safari, Asyncify.

- **0df96676, fouls:** no finding. The event numbers that are new in the table are what the letters say, by the game's own `events_eng.cfg`; in all twelve of 8169 to 8180 `<p1>` fouls `<p2>`.
- **493014fe, the men of a pause:** no finding. Plain values, and both small points are settled.

## C651: The picture still runs ahead of the commentary, by up to some seconds

**Where:** `web/matchplay.js:425` (`this.empty = n.waits ? 0 : this.empty + 1; if (this.empty > 2) this.told = Math.max(this.told, n.events)`), and the comments there and at `waits` in `matchnotes.js`.

**What goes wrong:** the byte +5 of Match_Events is 0 not only when everything is told. `add_event` puts each event in a ring of twelve, and sets the byte (0x6d75d7, 0x6d7614) only for an event that is important enough. Until then the match goes on for several ticks with the byte at 0. The important event then brings a line for events before it that are still in the ring: `get_next_event` reads on from +0xc. So an event without a line can still get one, and the picture has called it told by then and may have played it.

**Run:** whole matches of the cup eve, normal drawing (not the main moments only). At each picture I noted when a move was drawn, and when the first line for it came. For main and 4b3df90e the same way; main got the event's number on its moves in my copy only.

| version | events with a line | called told before it | drawn before it | the earliest |
| --- | --- | --- | --- | --- |
| main 373f0c5d, seed 1 | 200 | 28 | 3 | 2.4 s |
| main 373f0c5d, seed 2 | 201 | 26 | 2 | 1.4 s |
| 4b3df90e, seed 1 | 285 | 40 | 9 | 5.0 s |
| 4b3df90e, seed 2 | 293 | 49 | 10 | 1.5 s |
| 0d4ad041, seed 1 | 257 | 71 | 11 | 4.3 s |
| 0d4ad041, seed 2 | 255 | 53 | 3 | 5.3 s |

The matches are not the same from run to run, so the table shows that the fault is there, not that one version is better. Example on this head: "van Nistelrooy gets into the box" came 5.3 s after the pitch had shown it. One state, as read: byte 0 for 301 pictures, 655 events noted, the lines at 586; then lines for 653 and 654.

What was drawn early were passes, headers, crosses and runs. **No goal was early in any run**, and by the code a goal sets the byte as it is added.

**Severity:** P3: a pass or a cross is seen before its line; no result is given away. **How sure:** certain.

**Fix, an idea:** with the byte at 0, only what has left the ring is surely over: the events but for those between the read place (+0xc) and the write place (+8), at most twelve. The price is a picture that stays up to twelve events behind while the game is silent, so this needs a look on the screen. If you would rather keep it as it is, say so here, and let the comments and the README say what holds: no goal before its line.

The author's new test has the byte set from the attack's first event on, so it cannot see this. One that shows it: events over several ticks with `held = false`, then `held = true` and lines for the earlier ones.

### Fix agent answer

You are right; I read `add_event` and `get_next_event` again, and my simulation could not see it: it looked ahead in the recording for whether a line was to come.

Not cured here, by the orchestrator's decision: main has the same fault, and no goal is early. The comments at `told` in `matchplay.js` and at `waits` in `matchnotes.js`, and the README, now say what holds: no goal before its line; a pass, a cross or a run can be some seconds early.

The cure comes in `claude/match-view-one-match` (bc4ed40d): only what has left the ring (+0xc to +8) is over, with the test you describe.

### Reviewer verdict (1 January 2027, 3bc1429c): **Accepted**, for this branch only.

The orchestrator decided it: main has the same fault, and no goal is early. Only comments and the README changed since 0d4ad041, and what they say now is true: the game's file gives the goal (8191) priority 2, and that alone sets the byte (0x6d75be, 0x6d75d7). No new runs.

The cure is a requirement of `claude/match-view-one-match`. It is to be measured there as above, and is not to be accepted a second time without one.

**Ready**, once CI is green on 3bc1429c (Web and Native were still running at this verdict).

## What can a player no longer see or do after it?

Nothing new since 4b3df90e. The cut line ends are gone.
