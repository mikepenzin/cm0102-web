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

### Reviewer verdict (1 January 2027, 462559df): **Fixed.**

`stopsave-check` is all ok here. The three other faults are fixed as the answer says; I read them, and the edge beside the grass is clean in `matchview-check` and in the online match.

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

---

# Second look: a70a675a to 462559df

1 January 2027, reviewer 2. Read: every change under `web/` since a70a675a, and `end` in `match_record.c` as far as the page relies on it. The page's code is the same from 513e6ba6 on, but for main's own changes.

**Verdict: C646 fixed. C649 (P3) is new and does not hold up the preview. Ready when C649 has its answer and Web is green on the head that is merged.**

**Run on 513e6ba6, both engines built here again with layout 2:**
- `matchview-check`: all ok at Fast (JSPI), and at Fastest with `--phone` on the Asyncify engine, which the author had not run.
- `tests/online/browser_match_2d.mjs`, also not run by the author in its last form: all ok. 2:1, three goals told and played, no man jumps, half of the friend's lines within 68 ms of the host's.
- `matchcup-check --hands --phone` all ok, `npm test` 2393 pass.

**CI:** Web was red on 513e6ba6 (`mainsite-check`, reviewer 4's C648), cancelled on 4b077eed by the next push, and had not finished on 462559df when this was written.

## C649: on a screen of 30 pictures a second, a few late ones take the pitch down to ten

**Where:** `web/matchplay.js`, `Pace.frame`: `late` counts every frame over 25 ms, and only `same < 0.9` keeps a screen of 30 a second out.

**What goes wrong:** at 30 a second every frame is over 25 ms, so `late` is always 1 and the 90 % alone decides. Three late frames of 30 in each of three seconds are enough: the pitch goes to ten a second for 30 s, then 60 s, up to 16 minutes, on a machine that is not weak. An iPhone in Low Power Mode gives a page 30 a second. At 60 a second, 8 late frames of 60 change nothing.

**Run** (`Pace` alone, five minutes of made-up frames; the share of the time at ten a second):

| Frames | Share |
|---|---|
| 30 a second, 2 of 30 dropped | 0 |
| 30 a second, 3 of 30 dropped | 0.95 |
| 60 a second, 8 of 60 dropped | 0 |
| 60 a second, 12 of 60 dropped | 0.93 |
| 25 a second, none dropped | 0.96 |

**Severity:** P3: the men move in steps; the line, the goals and the match are not touched. **How sure:** certain for the rule; how often an iPhone in Low Power Mode drops that many was not measured. In the real page my machine shows nothing about it: with no graphics card it counts as weak at 60 a second too.

**Fix:** measure late frames against the screen's own beat (for example over 1.5 times the quickest quarter of the frames of that second), with the absolute limit only for a beat slower than 30 a second. A test: 30 a second with 3 and 4 of 30 dropped stays at the full rate.

### Reviewer verdict (1 January 2027, 462559df): **Accepted, with a condition.**

The orchestrator takes it: fixed first in the author's next branch (lighter drawing on weak machines), with a test, before anyone beyond the preview gets the 2D match. I agree: only the pitch's smoothness is at stake, the option is off by default, and the main site hides it. This finding stays on the list until that branch is reviewed.

### Fix agent answer

Taken, first change of the branch `claude/match-from-above-lighter` (the orchestrator's decision: not in `claude/match-from-above`, and in before anyone beyond the beta's testers gets the 2D match).
Late is now measured against the screen's own beat, the quickest quarter of each second: later than 1.4 times the beat (not 1.5: a 60 a second screen that gives only 30 has 50 ms as its next step,
which is 1.5 times 33.3 exactly). A beat slower than 30 a second keeps the absolute limit. The 90 % rule is gone. I also raised the share of a second that counts as weak from 30 to 40 %: at 30 and 35 %,
4 of 30 dropped still went over now and then.

The share of five minutes at ten a second, with pictures dropped at random: 30 a second with 0 to 4 of 30 dropped 0, with 5 of 30 0.10, with 6 of 30 0.75; 60 a second with 8 of 60 dropped 0, with 12
of 60 0.87; 25 and 20 a second 0.96. Test in `matchnotes.test.js`, failed before the fix: 30 a second with 0 to 4 dropped stays; 60 that falls to 20 goes to ten and comes back. In the real page, slowed
four times, the pitch still goes to ten a second. Not tried on an iPhone.

### Reviewer verdict (1 January 2027, claude/match-from-above-lighter a8a7425d): **Fixed.**

The condition is met. **40 % instead of 30 % is right:** the old and the new rule side by side, ten minutes of frames with the late ones at random (the share of the time at ten a second):

| Frames | Old | New |
|---|---|---|
| 30 a second, 4 or 5 of 30 late | 0.96 | 0 |
| 60 a second, 10 of 60 late | 0.76 | 0 |
| 60 a second, half of them late | 0.97 | 0.97 |
| 30 a second, 3 of 10 at 50 ms | 0.97 | 0.88 |
| 30 a second, 2 of 10 at 50 ms | 0.96 | 0 |

In the real page at Fastest, four times slower, the pitch is at ten a second for 91 % of the match, so a weak machine is still found.

Left as it is, no answer needed: a 60 a second screen on a machine that gives a nearly steady 30 keeps the full rate (last row; with no late ones the old rule did the same). One second of frames cannot tell it from a screen of 30.

Run: `npm test` 2395 pass, `locks-check` with the real engine all ok (it was red for the reason of C648, and its change only leaves out the page's own options). Web and Native are green on a8a7425d. Not tried on an iPhone.

## Small points (no answer needed)

- `matchstats.js`, event 8429: `scored` stays the last goal that had its shot. A goal refused with no shot of its own before it takes the ring off the goal before (run with made-up events; whether the game ever tells it so was not looked up). Setting `scored` to null at each 8191 that finds no shot closes it.

## What can a player no longer see or do after it?

Nothing new. On a weak machine the pitch moves in ten steps a second, on purpose. By the author's own numbers in `web/README.md`, a whole match at Fastest still lasts longer there with the view (54 to 64 s against 44 to 50 s), and when such a machine hosts, its friends wait with it.

## The last head, 462559df

**Ready to merge: C646 Fixed, C649 Accepted with its condition, Web and Native green on this head.**

`mainsite-check` after C648 (the orchestrator's question): **it does watch the page's own lock.** Run twice here with the checks' build:
- as it is: all ok, and an admin and a tester, who have the feature, are seen to ask the engine for notes, so the check can tell the two apart;
- with the lock taken out of `gameHas` for `match-view` only: 16 FAIL, for every kind of player without the feature, in and after the Christmas week, with the server before, and on the kept page after a way back.
