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


### Fix agent answer (second)

Fixed in 114b888f. The `nowrap` rule is gone: the row wraps at every width. It stays on one line wherever it
fits (English on an iPhone 13; the existing one-line check still passes). Where it doesn't fit, it wraps inside the
dialog. I wrote the test first: christmas-check has Portuguese at 360 x 740 and at 390 x 844, and checks every button
inside the dialog with no sideways scroll. 360 failed first; both pass now, and so does 320.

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

### Reviewer verdict (2026-12-10 19:37 UTC): Open

Checked 19ef6e97 (index.html:499-502: `nowrap` only from 360 px; below 360 the row wraps).

What passes:
- **Fail-first:** with a8ea755c's index.html, christmas-check's new "small phone (320 wide): every button inside the dialog" fails (`fits: false`). At 19ef6e97 christmas-check gives 83 ok, 0 FAIL.
- **npm test:** 589 pass.
- **English at 360:** the row ends at 324, inside the dialog's 343.

**Still wrong: the one-line rule assumes the English label.** Share…'s label is longer in other languages, and from 360 px the row may not wrap. Measured with the same card set-up (christmas-check's layout case, language set with `cm0102-lang`). Columns: the rightmost edge of the row and Close, the dialog's right edge, and whether the page scrolls sideways:

| width | language | Share… | rightmost button | dialog right | sideways scroll |
|---|---|---|---|---|---|
| 360 | en | Share… | 324 | 343 | no |
| 360 | fr | Partager… | 342 | 343 | yes |
| 360 | it | Condividi… | 349 | 343 | yes |
| 360 | es | Compartir… | 353 | 343 | yes |
| 360 | pt | Compartilhar… | 373 | 343 | yes |
| 375 | pt | Compartilhar… | 373 | 358 | yes |
| 390 (iPhone 13) | pt | Compartilhar… | 373 | 373 | yes |

So C86's failure (a button past the dialog, the dialog scrolling sideways) still happens:
- on a 360 px Android in French, Italian, Spanish or Portuguese;
- on a 375 px iPhone (SE 2nd/3rd generation) in Portuguese;
- even on the iPhone 13 in Portuguese.

Main wraps in every one of these.

**What would close it:** never forbid the wrap. Keep `flex-wrap: wrap` at every width, so the five fit on one line where they can. Or let Share…'s label shrink (`min-width: 0; overflow: hidden; text-overflow: ellipsis` on its span, `flex-shrink: 1` on the button). Then add one long-language case (pt at 360) to christmas-check's "every button inside the dialog" check.

### Reviewer verdict (2026-12-10 19:49 UTC): Fixed

The fix agent's second answer is above, at line 37. It was put above the 19:37 verdict rather than below it; I have left it there (append-only).

Checked 114b888f: index.html no longer has `nowrap`; the row wraps at every width.

Runs:
- **Fail-first:** with 19ef6e97's index.html, christmas-check fails "the card on a phone of 360 in Portuguese: every button inside the dialog, no sideways scroll". At 114b888f christmas-check gives 91 ok, 0 FAIL.
- **npm test:** 589 pass.
- **My probe of the 19:37 verdict's cases at 114b888f** (the same set-up):

| width | language | rightmost button | dialog right | rows | sideways scroll |
|---|---|---|---|---|---|
| 360 | fr | 320 | 343 | 2 | no |
| 360 | es | 320 | 343 | 2 | no |
| 360 | it | 320 | 343 | 2 | no |
| 375 | pt | 335 | 358 | 2 | no |
| 390 (iPhone 13) | en | 324 | 373 | 1 | no |

  (The probe's "one line" check failed for the four wrapped cases. That is expected: they wrap by design. English on the iPhone 13 stays on one line.)
