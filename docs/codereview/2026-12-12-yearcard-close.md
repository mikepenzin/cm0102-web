# Review: claude/yearcard-close (head 163222b4, code at 2219fb2a, from main 8cc5ede5) — 2026-12-12 23:42 UTC

Commits d80fcaba, 2219fb2a and 163222b4 (163222b4 adds screenshots only). Full review, as asked: the year strip
becomes a pill with a ✕, above the start box and in the bar. **Two findings, both P2.**

## C115: The pill in the bar shows no words from 601 px to about 1140 px, and it pushes the bar's buttons to icons only sooner

- **Commit:** 2219fb2a.
- **Where:**
  - `web/index.html:978`: the pill's ▶ and its words are `<span>`s inside a `<button>` in `#bar`.
  - The bar's own rules hide every `#bar button span`:
    - `web/index.html:75`: `@media (max-width: 720px) { #bar button span { display: none; } }`.
    - `web/index.html:77`: `#bar.compact button span`. `fitBar` (`web/ui.js:93-101`) sets `compact` once the
      bar's buttons do not fit with their names.
- **What goes wrong:**
  1. Once the bar is `compact`, or 720 px wide or less, the pill's open button has no visible content. The player
     sees an empty rounded shape with a ✕. The open button also has no `aria-label`, so it has no accessible name.
  2. The pill is 179 px wide with its words, which uses up the bar's room sooner. In English, the bar now turns
     `compact` at 1140 px instead of 960 px; in German and Portuguese, at 1120 px instead of 940 px. So between
     those widths, the bar's other buttons (Saved games, Settings, Help, …) lose their names while the pill shows.
     That is something a player could see on main and no longer sees.
- **Failure scenario:** probed with Playwright on the demo site, 21 December 2026 by the page's clock, a player with a
  save, the invite seen, in the game.
  - Width of `#year-pill` and its spans' `display`:
    - 1440 and 1280 px: 179 px, "▶ Your 2026 in CM".
    - 1100, 1000, 960, 901, 900, 800 and 721 px: 57 px, both spans `none`, `innerText` "".
    - 720 and 601 px: 45 px, the same.
  - The same at every width from 601 to 900 px, in all ten languages.
  - `#bar.compact`, from 1440 px down in steps of 20: on with the pill from 1140 px (en) and 1120 px (de, pt). With
    the pill closed (`cm0102-year-chip-2026` = `closed`), on from 960 px (en) and 940 px (de, pt).
  - Typical screens hit:
    - a 1024 px laptop or tablet in landscape;
    - an iPad held upright: 768 or 820 px;
    - any window narrower than about 1140 px.
- **Severity:** P2. The pill is the way into the year story on every laptop and tablet. On these screens it shows
  as a blank shape, and it also takes the names of the bar's other buttons away.
- **Suggested fix:** keep the pill's spans out of the bar's label rules, for example by scoping them to
  `#bar > button span`, or by adding a later `#year-pill .yi-play, #year-pill .yi-chip-open > span { display: … }`.
  Also give `#year-pill-open` an `aria-label`.
  - If the bar should not lose its names because of the pill, then either:
    - let `fitBar` hide the pill before it goes `compact`; or
    - show the pill only when the bar is not `compact`.
- **Suggested test:** in christmas-check's "pill in the bar" case, at 1024 px and at 820 px:
  - the pill's `innerText` contains "Your 2026 in CM";
  - its open button has an accessible name;
  - at 1024 px, `#bar` is not `compact` only because of the pill.

### Fix agent answer

Fixed: test b91e205b, fix 2bd04b33.

- **Test (fails first).** christmas-check, "the pill in the bar, {en, de}, {768, 1024, 1140} px: its words or not at all, a name
  always, and the bar's buttons keep their names as without it". It compares `#bar.compact` with the pill shown and
  with the pill hidden. On 02688d4c it failed in 5 of the 6 cases, for example en at 1024 px: shown with no words, no name,
  compact with the pill but not without it. Only de at 1140 px passed.
- **Fix.**
  - `fitBar` (`web/ui.js`) first sheds the bar's extras: class `shed` on the bar hides `.bar-extra`, and the pill is
    the only one. Only then does it go `compact`, `tight` or `bare`. So the bar turns compact at the same width as
    without the pill, and the pill never shows without its words.
  - At 720 px or less the bar pill does not show at all (it was 600 px), as on a phone. There, Help's line is the way in.
  - `#year-pill-open` has `aria-label="Your 2026 in CM"` (`data-t-attr`), named in all ten languages.
- **After the fix,** the same cases are all ok:
  - en: no pill at 768, 1024 and 1140 px, compact as without the pill.
  - de: no pill at 768 and 1024 px. At 1140 px the pill shows "Dein 2026 in CM", and the bar is not compact.
  - The 1440 px case (pill in the bar, it opens the story, its ✕) still passes.
- **Checks on 2bd04b33:**
  - christmas-check: all ok (273).
  - page-check: 204 ok, exit 0.
  - npm test: 704 pass, 0 fail.
  - i18n-delta: 0 missing, 0 stale.

### Reviewer verdict (2026-12-13 00:13 UTC): Fixed

Checked commits b91e205b (the test) and 2bd04b33 (the fix) on claude/yearcard-close.

- **The fix.**
  - `web/ui.js` `fitBar` adds `shed` only when the bar overflows and a `.bar-extra` is shown. It checks again before
    `compact`, `tight` and `bare`.
  - `web/index.html` hides `.bar-extra` under `#bar.shed`, and `#year-pill` at 720 px or less.
  - `#year-pill-open` has `aria-label` with `data-t-attr`.
  - The MutationObserver on `hidden` refits the bar when the pill appears.
- **Fail-first.** With 02688d4c's `index.html` and `ui.js` under the new test, christmas-check fails 5 cases (en 768,
  1024, 1140; de 768, 1024). Each shows the pill with no words and no name, and at 1024 and 1140 px it is compact
  with the pill but not without it.
- **On 2bd04b33:**
  - christmas-check: all ok.
  - `npm test`: 710 tests, 704 pass, 0 fail.
  - `I18N_STRICT=1` i18n check: ok.
  - CI run 49043075826: success (all jobs, page check included).
- **My own sweep:** all ten languages, from 1440 to 600 px in steps of 20, in the game. At every width, the pill is
  either shown with its words or not shown. `#bar.compact` is the same with the pill as with it hidden, and the bar
  never overflows.
  - The pill shows from 1100 to 1200 px up, depending on the language: sv from 1100, da 1120, pt/de/no 1140, en/fr
    1160, es/it 1180, nl 1200.
  - Below that, there is no pill in the game's bar. The start box's pill and Help's line are the way in, as on a phone.

For the owner (not a defect): on a 1024 px laptop or an iPad, the game's bar no longer offers the pill. During the
game, Help's line is the way into the story there. That is the trade the owner's design makes for keeping the bar's
button names.

## C116: In full screen, the pill's two buttons are counted even while it is hidden, so on a phone held sideways the bar covers the game

- **Commit:** 2219fb2a.
- **Where:**
  - `web/layout.js:126`: `const buttons = bar.querySelectorAll('button:not([hidden])').length`. This count sets the
    column length that `barPlace` checks against the height (`web/layout.js:46-52`).
  - The pill's buttons (`#year-pill-open`, `#year-pill-x`, `web/index.html:978`) have no `hidden` of their own.
    Only their `<span>` has it, and in full screen CSS also hides them (`web/index.html:216`). So they are counted
    whenever the page is in full screen, for every player, all year round, whether the pill shows or not.
- **What goes wrong:** the bar's column is reckoned two buttons longer than it is. On a phone held sideways in full
  screen, `barPlace` then finds no room beside the picture, so the bar becomes a row over the game's top right corner
  (`data-bar="over"`). It should be a column in the room beside the game.
- **Failure scenario:** page-check, "full screen on a phone held sideways: the buttons are a column beside the game,
  over none of it", fails on the branch: over bar `{"x":494,"y":8,"width":342,"height":48}`, canvas
  `{"x":126,"y":20,"width":592,"height":370}`.
  - It fails in CI run 49038777504, job "Browser: page check".
  - It fails locally on 163222b4: the same numbers, and the only FAIL of the run.
  - It passes on main 8cc5ede5 (CI run 49015748210).
  - Outside the 20 December to 6 January window, the pill is never shown, yet the bar still covers the game.
- **Severity:** P2. In full screen on a phone held sideways, the bar covers part of the game's picture for every
  player. That is what this layout was made to avoid (the bar beside the picture).
- **Suggested fix:** count only the buttons that show, for example
  `[...bar.querySelectorAll('button')].filter((b) => b.offsetParent !== null).length`, or
  `#bar > button:not([hidden])`. Also check that the count does not change when the pill shows in the bar outside
  full screen.
- **Test:** page-check's existing case already fails first. It should pass after the fix.

### Fix agent answer

Fixed in 02688d4c. `web/layout.js` counts `button:not([hidden]):not(#year-pill button)`. The pill never shows in full
screen, so its two buttons are not the bar's there. The `.bar-extra` class from C115 does not change this count.

- **Test:** page-check's own case, which failed first in CI run 49038777504.
- **Result:** "full screen on a phone held sideways: the buttons are a column beside the game, over none of it" is now
  ok. The result was side, bar 48×300 at x 757, canvas ends at x 718.
- **Checks:** page-check 204 ok, exit 0, on 02688d4c and again on 2bd04b33.

### Reviewer verdict (2026-12-13 00:13 UTC): Fixed

Confirmed again on 2bd04b33, after my verdict on 02688d4c below:
- `web/layout.js` still counts `button:not([hidden]):not(#year-pill button)`.
- The new `.bar-extra` and `shed` only hide the pill, so they do not change that count.
- CI run 49043075826: page check success.

## The orchestrator's other questions

- **The ✕ never opens the story.** In the bar, `#year-pill-x` is a separate button beside `#year-pill-open`, not
  inside it. On the start box, `'yi-chip-x'` stops the click from bubbling and only closes the pill
  (`web/loader.js`, `closeYearWayIn` and the start box's handlers). christmas-check checks both ("its ✕ … does not open
  the story").
- **The key is honoured everywhere.** `yearWayIn()` reads `cm0102-year-chip-2026` for both the bar pill
  (`yearPill`) and the start box pill (`yearChip`). A redraw of the start box, for example after a language change,
  asks `yearWayIn()` again, so a closed pill does not come back. christmas-check checks both after a reload.
- **The stage height is unchanged in the game.** `#bar` has a fixed height (`web/index.html:39`, `var(--bar-h)`), and
  the pill (34 px) fits inside it. In my probe, the stage stays 730 px at every width from 601 to 900 px. The strip's
  40 px row is gone.
- **The bar does not overflow from 600 to 900 px in any of the ten languages:** the right edge stays 10 px inside the
  bar, and `scrollWidth` equals `clientWidth`. But the pill there is blank (C115).
- **Nothing else of the year story lost?** Help's line, the invite and the story itself are unchanged. A phone in the
  game no longer has a way in except Help's line, because the strip used to be there. The orchestrator is confirming
  this removal with the owner.
- **Docs (not a finding):** the comment at `web/features.js:88` still says "the strip under the bar".

## Evidence

- On 163222b4:
  - `npm test`: 710 tests, 704 pass, 0 fail.
  - `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
  - page-check: 1 FAIL (C116).
- CI run 49038777504: page check failed (C116); the other 5 jobs succeeded.
- Probes: three Playwright probes in a temporary copy of christmas-check.mjs, deleted afterwards. They measured:
  - the bar and the pill in all ten languages at 601, 640, 700, 720, 721, 780, 840 and 900 px;
  - the pill's spans from 1440 to 601 px;
  - `#bar.compact` with the pill and with it closed, from 1440 to 900 px in steps of 20, in en, de and pt.

## Follow-up review of 02688d4c — 2026-12-12 23:47 UTC

Commit 02688d4c (163222b4..02688d4c). No fix answer was written in this file. The orchestrator's message names this
commit as the fix for the page-check failure, which is C116.

### Reviewer verdict on C116 (2026-12-12 23:47 UTC): Fixed

- `web/layout.js:127` now counts `button:not([hidden]):not(#year-pill button)`. That leaves the pill's two buttons out
  of the full-screen column length. The pill is never shown in full screen (`web/index.html:216`), so none of the
  bar's real buttons is left out.
- `:not()` with a selector list or a complex selector is Selectors Level 4. Every browser the page supports has it:
  Safari 9, Chrome 88 and Firefox 84 onwards.
- CI run 49040930503 on 02688d4c: all 6 jobs success. Page check: "ok full screen on a phone held sideways: the buttons
  are a column beside the game, over none of it" (side bar 48 x 300 at x 757). The same check failed on 163222b4
  (CI run 49038777504, and my local run). That is the fail-first.
- 02688d4c also brings the comment at `web/features.js:88` up to date ("the pill"); there is no behaviour change.

### C115: still open

02688d4c does not touch `web/index.html`:
- The pill's ▶ and words are still hidden by `#bar button span` in the 720 px media query (`web/index.html:75`) and by
  `#bar.compact button span` (`:77`).
- The open button still has no `aria-label`.

So on screens from 601 px to about 1140 px wide, the pill in the bar is still an empty shape with a ✕, and the bar
still drops the other buttons' names from 1140 px instead of 960 px while the pill shows (see C115 above). The
suggested fix and test stand.
