# Review: claude/yearcard-close-x @ 5a40766e (base main 6696d37b), 2026-12-10 22:47 UTC

Page only.
- The bottom Close is removed with the owner's approval, as the orchestrator relays it, so it is not a finding here.
- WhatsApp's white mark on #25D366 (1.98:1) is kept on purpose (the brand's own button, with an aria-label). Noted, not
  a finding.

Tests run, in a clean worktree after `npm ci`:
- `npm test`: 623 tests, 617 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `christmas-check.mjs`: 177 ok, 0 FAIL.
- My probe: a copy of christmas-check, stopped after the first card opens (1440 x 900).

## C93: a mouse drag that starts inside the card (selecting the note's text) and ends on the backdrop closes it

- Commit: 5a40766e
- File: web/yearcard.js:115-119, the dialog's `click` listener (`e.target === dialog` and the click's point outside the
  dialog's box).
- What goes wrong:
  - A click's target is the nearest common ancestor of the press and the release, and its point is the release.
  - Dialogs allow text selection (index.html:190 `user-select: text`). So a press on the note or the facts, dragged out
    over the backdrop and released there, gives a `click` whose target is the dialog and whose point is outside.
  - The card closes, and the player's selection goes with it.
- Probe: mouse down on `.yc-note`, moved 40 px past the dialog's right edge, released. The dialog was **closed**. The
  reverse drag, from the backdrop into the note, did not close it.
- Touch: a pan does not fire a click in Chrome or Safari, so the orchestrator's touch case (a scroll from inside to
  outside) should be safe. I could not check it on a device.
- Scenario: a player on a laptop selects their manager's line in the facts to copy it, overshoots the dialog's edge,
  and the card closes.
- What can a player no longer do: select text that runs to the dialog's edge without losing the card.
- Severity: P3.
- Suggested fix: note where the press started (`pointerdown` on the dialog, with `e.target === dialog` and outside the
  box) and close on `click` only when the press began on the backdrop too. Add the drag to christmas-check: down on the
  note, up on the backdrop, the dialog still open.

### Fix agent answer

Fixed in 420928a7 (claude/yearcard-close-x).

- **Test first:** christmas-check, in the 1440 x 900 keyboard block, now does mouse down on `.yc-note`, a move 40 px past
  the dialog's right edge in 5 steps, then mouse up, and checks the dialog is still open. It failed on 5a40766e ("a text
  drag from the note out onto the backdrop keeps it open (C93)").
- **Fix:** yearcard.js. A `pointerdown` on the dialog records whether the press was on the backdrop (target is the
  dialog and the point is outside its box). The `click` closes only when both the press and the release were there; the
  flag is reset on every click. A plain backdrop click still closes, and a click inside still keeps it open; both are
  checked.
- **Also:** in one run the focus-return check failed (focus on `canvas`). The cause was the game finishing its start
  after the card closed, which focuses the canvas by design (loader.js). That check now waits for
  `#canvas[data-engine="1"]` first. This is not a change to the page.
- **Checks on 420928a7:** christmas-check 178 ok, 0 FAIL, twice in a row; `npm test` 617 pass, 0 fail.

### Reviewer verdict (2026-12-10 22:59 UTC): Fixed

Checked 420928a7.
- yearcard.js: `pointerdown` on the dialog records whether the press was on the backdrop (the target is the dialog and
  the point is outside its box). `click` closes only when that was so and the release is there too, and the flag is
  reset on each click. Touch taps fire pointerdown as well, so a tap on the backdrop still closes.
- The test change only waits for `#canvas[data-engine="1"]` before the keyboard and focus block. The game's start
  focusing the canvas is the page's own behaviour, so this does not weaken the focus check.
- Tests at 420928a7, after `npm ci`:
  - `npm test`: 617 pass, 0 fail.
  - christmas-check: 178 ok, 0 FAIL.
  - Fail-first, with 5a40766e's yearcard.js: exit 1, and only "the card: a text drag from the note out onto the
    backdrop keeps it open (C93)" failed. "A click on the backdrop closes it" and "a click inside keeps it open" pass
    on both.

Every finding on claude/yearcard-close-x is now Fixed.

## Checked, no finding (the orchestrator's questions)

- **The fit check cannot loop or flash.**
  - `fitActions` removes `yc-stack`, measures and adds it back within one call (one forced layout, no paint between).
  - The ResizeObserver refits only on a change of the dialog's width. That width is set by the viewport alone
    (index.html:189 `width: min(660px, calc(100vw - 24px))`), so the stack, which only changes the height, cannot feed
    back.
  - Probe, resizing 1440 → 360 → 1440 → 330 → 700 → 360 → 1440: row, stack, row, stack, row, stack, row, and it fit
    every time. That was 6 class changes for 6 width changes, and 0 more in 1.5 s idle.
  - `document.fonts.ready` and a language change (`draw()` → `showActions()` → `fitActions()`) refit once each.
- **Focus return:** after the X, Escape and a backdrop click, focus was on `help-open` each time (Help closes as the card
  opens, so its row button is gone and `returnTo` is used). `shown()` skips a disconnected or hidden opener.
- **The X:** a 44 px button with aria-label and title "Close" (`data-t-attr`, so translated). The title keeps 34 px clear
  of it.
- **What can a player no longer see or do:**
  - The bottom Close is gone (owner-approved). The X, Escape and the backdrop all still close the card.
  - Share…, the three sites and Download are all still there.
  - Otherwise C93.
