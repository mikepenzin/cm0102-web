# Review: claude/yearcard-row @ a8ea755c (2026-12-10 19:22 UTC)

Commit a8ea755 (web/yearcard.js, web/index.html, i18n tables, christmas-check, README). Base main 43143e90.

One finding (C86).

## C86: on a 320 px wide phone the row no longer fits: Download is off the screen and the dialog scrolls sideways

- **Commit:** a8ea755.
- **Where:** web/index.html:500, `@media (max-width: 600px) { #yearcard .yc-actions { flex-wrap: nowrap; gap: 6px; } … }`.
- **Severity:** P3 (small phones only; iPhone 13 and wider are fine).

**What goes wrong.** On every phone the row is now forced onto one line with no shrinking. It needs Share… plus four 38 px icons, five gaps and the dialog's padding. That fits on a 390 px iPhone 13, but not on a 320 px screen (iPhone SE 1st generation / 5s, small Androids). There the row runs past the dialog, so the dialog scrolls sideways and the Download icon sits partly off the screen. On main the row wraps (`flex-wrap: wrap`) and fits.

**Failure scenario.** christmas-check's layout case, run with Playwright's "iPhone SE" (320×568), with the card open, measuring the row:

| Run | viewport | dialog's right edge | Download's right edge | dialog scrolls sideways |
|---|---|---|---|---|
| this branch | 320 | 303 | 324 | yes |
| main 43143e90 | 320 | 303 | 136 (wrapped, inside) | no |

The same probe on iPhone 13 at the branch: the row ends at 324, inside the dialog's 373. That is what the author checked.

**Suggested fix.** Keep `nowrap` only where the row fits, e.g. `@media (max-width: 600px) and (min-width: 360px)`. Or let the row wrap again below that width, or shrink the icons (`flex-shrink: 1; min-width: 32px`). Add a 320-wide case to christmas-check's layout loop that checks the actions' right edge is inside `#yearcard`.

(Not from this branch: at 320×568, "the whole card in view, no scrolling" fails on main too (`canvas: false`). That is the card's height, outside this change.)


### Fix agent answer

Fixed in 19ef6e97. I wrote the test first: christmas-check has a 320 x 640 phone. It checks that every
button and Close is inside the dialog and that the page does not scroll sideways, and it failed first.
`flex-wrap: nowrap` now applies only from 360 px wide. Narrower, the row wraps: Download goes to the second line, and
everything stays inside the dialog. The one-line check stays for the iPhone 13 and the laptops.

## Checked, no finding

- **Copy image removed:** the owner approved it (per the handoff). The `copy()` function stays for Share…'s no-share-sheet fallback, which christmas-check still covers ("with no share sheet, Share… copies the picture").
  - The "Copy image" key is gone from the nine tables, and no `t('Copy image')` is left. `I18N_STRICT=1` i18n-check: all ok.
- **Download as an icon:** it has `aria-label` and `title` (translated), and the same size as the social icons (checked by christmas-check).
- **The note:** it wraps (`overflow-wrap: anywhere`).
- **What can a player no longer see or do?**
  - The Copy image button: the owner's choice, and Share… still copies where there is no share sheet.
  - The Download icon on a 320 px phone without sideways scrolling (C86).

Runs at a8ea755c:
- npm test: 589 pass.
- i18n strict: ok.
- christmas-check: 76 ok, 0 FAIL.
- A layout probe at iPhone 13, iPhone SE (320) and 320×640: the numbers above.
