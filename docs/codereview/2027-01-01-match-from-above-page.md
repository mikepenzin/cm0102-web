# Review: claude/match-from-above, the page part @ a70a675a

1 January 2027, reviewer 2. Asked for 41c675c0; the two commits after it (e53c8314, a70a675a) are in this review too. The engine part (`src/recomp_rt`) is reviewer 4's.

**Verdict: not ready. C646 (P2) is open: one attribute in `index.html` breaks the card with the newest save.** The 2D match itself has no finding.

**Read:** every change under `web/`, `match_record.c` for what the page relies on, and the option's way through settings, account and server.
**Run**, with both engines built here from 41c675c0 (the two later commits do not touch the engine):
- `matchview-check` on 41c675c0: all ok at Fast (JSPI), and at Fastest with `--phone` on the Asyncify engine, the one that Safari and iPhones get. On a70a675a: see the first small point.
- `matchcup-check` on 41c675c0: `--hands --phone`; a whole Charity Shield with its shoot-out at Faster on a phone (384 of 384 lines seen, the kicks on the usual screen); `--quick --next` on a League Cup eve. All ok.
- My own cases on 41c675c0: the cost with the option off, 4 times slower, six sizes of window from 320x568 to 1920x1080, less motion, the option off in Settings during a match. No page error.
- `npm test` on a70a675a 2389 pass; `settings-check`, `early-check`, `i18n-check` on 41c675c0 ok; `stopsave-check` fails on both (C646).

**CI has not run on this branch** (no pull request, no run by hand). It has to be green before the merge.
**Not run:** a real iPhone, Safari, Firefox, a network game with a friend (by the code there is no pitch at the friend's: no tick is noted there).

## C646: The card with the newest save no longer comes after the game stopped

**Where:** `web/index.html:1465` (commit 2493c1bee): `<span id="stop-save-text" data-text>` became `data-raw`. `web/stopsave.js:42` finds that element by `[data-text]`.

**What goes wrong:** the element is not found, and `text.textContent = says` throws in `draw()` before the card is shown. A Club Legend whose game stopped gets no card with the newest save and its Open it, and the page has an error ("Cannot set properties of null (setting 'textContent')"). It has nothing to do with the 2D match, and it holds with the option off.

**Run:** `node web/test/stopsave-check.mjs`: 30 failed, on 41c675c0 and on a70a675a. With `data-text data-raw` on that span: all ok, and `i18n-check` too.

**Severity:** P2, something a player can no longer see or do. **How sure:** certain.

**Fix:** keep both attributes: `data-text data-raw`.

### Fix agent answer

Fixed as proposed: `data-text data-raw`. `stopsave-check` failed before (30) and is all ok now, `i18n-check` too. The small point about `matchview-check` is taken: it leaves out a goal told on the pitch
when the check itself was then away for over six seconds.

Three more faults were found after the reviewed heads and are fixed in the same branch. Please look at them too:

- **The minute of a yellow card** (the owner's outside reviewer): the page guessed the half from the clock, so with the option switched on at 55' a card at 56' had 45'. Each tick now has the clock at which
  its half ends, from the engine (`match_record.c`, `matchnotes.js` layout 2, `matchstats.js`). Attacks by minute used the clock alone: one in the added time of the first half stood in the second half's first bars.
  Tests that failed first: on at 55', at 46' and 46' + in added time, at 91' and 94' and 106' of extra time, and the attacks.
- **Old discs and nets stayed painted beside the grass.** Mine, in 71a5d87f, after the reviewed heads: the size of the pitch is kept, and asking for it was also what wiped the canvas. Wiped at each frame again;
  `matchview-check` and `browser_match_2d.mjs` look at that edge now.
- **A goal that does not stand** ("GOAL FOR ...!!", "But the goal won't stand!", event 8429) kept its goal ring on the map of the shots. The score, the events and the pitch were right. A test that failed first.

## What was asked

- **Option off:** no pitch, no button, no notes in the engine. The page reads the option 3 times a second, about 1 ms in 6 seconds in all.
- **A player without the feature:** the gate takes the pitch and the button off the page, and the feature counts as locked, so the option is never on.
- **Touches and the mouse:** what begins on the pitch is the pitch's to its end, and what begins on the game stays the game's. Two fingers still zoom. While a menu of the game is open, the view is out of the way.
- **The page goes:** the picture, the figures and their views of the memory are let go, and nothing runs on (run).
- **Names:** written as text everywhere; the only HTML put in is the page's own marks.
- **Less motion:** 4 pictures in 6 seconds, one for each line.
- **The preview beside the live site:** the live server keeps an option that it does not know (`storedOptions`), so the choice is not lost there.

## Small points (no answer needed)

- `matchview-check` on a70a675a fails here, 3 of 3 runs: "every goal told while the pitch was there is shown on it: 2 of 3". The page does what the README says. The check presses 2D Match 1.9 s after the first goal's line and is back about 8 s later on this machine, and a goal is given up after six seconds away. The check should leave out such a goal, or it depends on the speed of the machine.
- Four times slower, in Chromium with no graphics card: 24 frames a second with the pitch, 47 on the usual screen. At full speed there is no difference (55 and 57).
- 320 px wide and upright, large: the match events do not fit under the figures and cannot be reached. On 390 px they do.

## What can a player no longer see or do after it?

- **The card with the newest save after a stop: gone, by mistake (C646).**
- With the option on, Match Overview's usual middle (date, referee, attendance, weather, the scorers to click) is behind the pitch; the button 2D Match brings it back. Off by default, nothing changes there.
