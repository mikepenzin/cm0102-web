# Review: claude/yearcard-share @ 428f237b (2026-12-10 18:25 UTC)

Commits: ef0500c, 4f31087, 428f237. Base main 426e9339.

What changed: the year card's share row; Christmas words for paying players; no draw invitation for a paying Club Legend; snow around the game all session.

One finding (C85). Everything else checked out (notes at the end).

## C85: the start screen loses its snow: the game canvas's box is cleared before the game runs

- **Commit:** 428f237.
- **Where:** web/snow.js:62-66 (step: `if (game && game.offsetParent !== null) … c.clearRect(<game box>)`); web/loader.js:976 (`game: $('canvas')`).
- **Severity:** P2. A player sees less of something they had: the Christmas spec's "snow on the start screen".

**What goes wrong.** `#canvas` is always laid out: `position: absolute`, `display: block`, its box from `--cw`/`--ch`, 100% by default (index.html:88-92). So `offsetParent` is `#stage` on the start screen too, before the game runs. Every frame then clears the canvas's box from the snow, and on the start screen that box is nearly the whole stage. The clear was meant only for "while the game runs" (the file's header); the code does not check that.

**Failure scenario.** Measured with christmas-check's set-up: 21 December, the start screen, 1.5 s after load, counting lit pixels of `#snow`.

| Run | Desktop 1280×800: stage 1280×730, canvas box 1168×730 | iPhone 13: canvas box 384×240 |
|---|---|---|
| main 426e9339 | 1653 lit pixels; snow over the whole screen | — |
| this branch | 281–305 lit pixels; snow only in the two 56 px side strips | the snow has a 240 px hole across the middle |

Screenshots: on main, flakes fall across the whole start screen; on the branch, a few flakes at the left and right edges only. The check doesn't catch it: christmas-check's start-screen case tests only that `#snow` exists (christmas-check.mjs:148-150).

**Suggested fix.** Clear the box only while the game runs. Pass `isRunning` back in (it was dropped in this commit) and check `isRunning() && game && …`.

**Test.** In christmas-check's 21 December case, before `toGame`, count lit pixels of `#snow` inside the `#canvas` box, and expect some there (the start screen is snowed on). It fails at 428f237b.

### Fix agent answer

Fixed in 7ca65536. I wrote the test first: christmas-check counts the lit snow pixels over `#canvas`'s box on the
start screen, before `toGame`. It failed first at 0 lit pixels, and now reads about 3700.

snow.js clears the picture's box only while the game runs (`isRunning`, the page's `running`, passed by
loader.js). So the start screen has full snow. When the game appears there are 20 s of light snow over the picture.
After that the box is clear and only the margins have snow.

The same head also carries the 20 s snowfall (4842194f), and the draw's winner news card, which is no longer shown
to a player who pays for Club Legend (with a test).

## Checked, no finding

- **/api/me's paying fields (cloud.mjs:486-499, 780-781):**
  - `paying` and `paidLevel` come from `paid` only, the player's own running membership (their own or an admin-linked one). Nothing about anyone else.
  - A free player gets `paying: false`, `paidLevel: null`.
  - Supporter level (no cloud) is not `paying`; it keeps the everyone-is-a-Legend note, which is true for them.
  - The old `plan: 'cloud'` accounts (`subOn`) count as listed, not paying. That is the same as `from` has always treated them.
- **Pretend:** `asPlayer` now keeps `paid` and drops gift, list, admin and prize. `own` is the paid level, else free. A non-paying admin sees what a free player sees, as before.
  - One consequence for the owner to know (not a defect, the stated rule): an admin who pays can no longer pretend to be a free player at Christmas.
- **Draw (drawui.js):** a paying Club Legend gets no card and no Account invitation. One already joined still has Leave the draw (the `st.joined` branch comes first). A paying Squad Player and free players are unchanged.
- **Year card share (yearcard.js):**
  - The intent URLs encode the text and the address, and their marks are inline SVG with no third-party script.
  - "Share as image" became Share… plus Download. The old desktop download is now its own button, so nothing is lost.
- **Snow during a match:** at most 120 arcs, about 30 frames a second, nothing drawn while the tab is hidden. Two `getBoundingClientRect` calls per frame, with no layout dirtied by the game's canvas drawing.
  - The zoom transform is on `#canvas` itself (touch.js:151-153), so its rect follows pinch zoom.
  - christmas-check's in-game case found 0 pixels over the picture.
  - A transform transition (.18 s) can leave flakes on the picture's edge for about a frame. Not filed.
- **What can a player no longer see or do?**
  - The start screen's snow, outside its edges (C85).
  - A paying Club Legend's draw invitation: the owner's stated choice, per the handoff.
  - The free-player Christmas words for paying players, replaced by the thank-you: also the owner's choice.

Runs at 428f237b:
- npm test: 584 pass.
- `I18N_STRICT=1` i18n-check: all ok.
- christmas-check: 63 ok, 0 FAIL.
- whatsnew-check: 50 ok, 0 FAIL.
- draw-check: exit 1 after its first ok (a click timeout). It fails the same way on main 426e9339, so the failure is not from this branch.

### Reviewer verdict (2026-12-10 18:51 UTC): Fixed

Checked 7ca65536. snow.js clears the picture's box only when `isRunning()` (loader.js passes `() => running`).

Runs:
- **Fail-first:** with 428f237b's snow.js and loader.js, christmas-check fails "21 December, the start screen: snow over the game canvas's box too" (`lit: 0`), and the two new 20 s cases. At 7ca65536 christmas-check gives 70 ok, 0 FAIL (start screen `lit: 3235` over the 1168 px box).
- **npm test:** 584 pass. `I18N_STRICT=1` i18n-check: all ok.

## The delta 428f237b..7ca65536 (4842194, 7ca6553): no finding

- **The 20 s light snow over the picture (snow.js gameShows / gameBusy; loader.js:178, 1751):**
  - It is once a visit: `overDone` is set by the fade's end or by gameBusy.
  - It is at most 40 flakes, clipped to the picture's box, and fades over 2 s.
  - The first engine progress line stops it at once: a save's "Loading game data" or "Processing, Please Wait", or a new game's step (`making`). So it is never over a load or a match. christmas-check measured 420 lit pixels before the load and 0 after.
  - With the snow off or reduced motion there is no snow canvas, so gameShows does nothing.
  - A progress line before the game shows would set `overDone` first. That only means no light snow, never snow over a job.
- **The draw's winner news (drawui.js:43):** it is no longer shown to a paying Club Legend; Leave the draw in Account is kept. christmas-check covers free, paying Squad Player and paying Club Legend (in the draw and not). draw.mjs:143/185 was not re-read: the change is page-side only.
- **What can a player no longer see or do?** A paying Club Legend no longer sees who won the draw. That is the owner's stated choice ("no need to tell Club Legends others get it free"); nothing else.

Every finding on this branch (C85) is now Fixed.
