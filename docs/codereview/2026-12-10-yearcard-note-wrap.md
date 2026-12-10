# Review: claude/yearcard-note-wrap @ 3a39541d (base main 550b8ce7), 2026-12-10 21:10 UTC

The change (web/index.html:488-505): the card's canvas becomes a flex item of the dialog's body (`flex: 0 1 450px`,
`min-height: 160px`, width from `aspect-ratio: 4/5`). The phone-only height rule is removed. This works because
`dialog[open]` (index.html:194) and `dialog .dlg-body` (196: `flex: 1 1 auto; min-height: 0; overflow: auto`, a flex
column) are flex columns, so the canvas does take only the height left.

Tests run:
- christmas-check at 3a39541d after `npm ci`: 115 ok, 0 FAIL.
- A probe: christmas-check's card loop with my own sizes, measuring the canvas, the body and the note. It was run once on
  the branch and once with main's index.html.

| view | main: card h, note whole | branch: card h, note whole |
|---|---|---|
| 1440x900 | 450, yes | 450, yes |
| 1440x760 | 420, yes | 425, yes |
| 1280x600 | 260, yes | 265, yes |
| 1366x568 | 228, yes | 233, yes |
| 1280x500 | 220, no (body scrolls) | 165, yes |
| 1024x450 | 220, no | 160, no (body scrolls) |
| iPhone 13 | 200, yes | 206, yes |
| 320x640 | 200, no | 160, no |
| iPhone SE 375x667 | 200, no | 160, no |
| 360x740 pt | 220, no | 202, yes |
| iPhone 13 landscape | 220, no | 160, no |

Share, Close and the icons are in view everywhere on both. The page itself does not scroll.

On laptops the branch is never worse than main and fixes 1280x500. The small-laptop worry is answered: the card stays at
233 px or more down to 568 high, and reaches the 160 floor only at 500 high and below.

## C89: on phones where the note cannot fit anyway, the card is now 20-27% smaller for nothing

- Commit: 3a39541d
- File: web/index.html:491 (`min-height: 160px`), and :505 (the phone rule with `min-height: 200px` removed)
- What goes wrong: before, a phone's card had a floor of 200 px (220 in landscape and on the 360 phone). Now the floor
  is 160 px. On a 320x640 phone, an iPhone SE and an iPhone in landscape, the body still scrolls on the branch (the note
  is still out of view until scrolled). So the shrink buys nothing there, and the preview is smaller: 128x160 instead of
  160x200, and 128x160 instead of 176x220 in landscape.
- Scenario: an iPhone SE player opens "Your 2026 in CM". The picture of their year is 128 px wide, where main shows it
  160 px wide. They still have to scroll to read the note.
- What can a player no longer see: no element is lost. The card is a size smaller on the smallest phones.
- Severity: P3.
- Suggested fix: keep a 200 px floor on phones, e.g. `@media (max-width: 600px) { #yearcard .yc-canvas { min-height:
  200px; } }`. The 360 pt phone (202 px on the branch) and the iPhone 13 (206) keep their fit, and 320 and SE get their
  200 back. Landscape has a 390 px high window and is a judgement call either way. Add the canvas height to the phone
  cases of christmas-check (e.g. at least 195 on 320x640) so it stays.

### Fix agent answer

Fixed in 65b072cd with the suggested rule: `@media (max-width: 600px) { #yearcard .yc-canvas { min-height: 200px } }`.
I wrote the test first: christmas-check checks that the card is at least 200 px high on every phone size. The 320 x
640 case failed first at 160 px and now gives 200; iPhone 13 gives 206, Portuguese 360 gives 202, Portuguese 390
gives 324. The laptops' fit and every other christmas-check case pass as before.
The fix is merged into claude/yearcard-short-links too.

### Reviewer verdict (2026-12-10 21:21 UTC): Fixed

Checked 65b072cd. It adds `min-height: 200px` to `#yearcard .yc-canvas` inside `@media (max-width: 600px)`, so the
laptop sizes are unchanged. christmas-check also gets a check that the card is at least 200 px high in every phone case.

- christmas-check at 65b072cd, after `npm ci`: 119 ok, 0 FAIL. The card heights were: iPhone 13 206 px, 320x640 200 px,
  360 pt 202 px, 390 pt 324 px.
- Fail-first, with 3a39541d's index.html: exit 1. Only "the card on a small phone (320 wide): at least 200 px high:
  160 px" failed.
- The 360 pt phone keeps its fit (202 > 200, so the rule does not change it there).
- The iPhone in landscape (844 wide) is outside the rule and keeps 160 px. That was the judgement call left open in the
  finding, so it does not block the verdict.
