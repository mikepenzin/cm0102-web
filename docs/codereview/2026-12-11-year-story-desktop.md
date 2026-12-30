# Review: claude/year-story-desktop @ 8d6b2cda (the story's sides on a laptop)

Reviewed: 2026-12-11 10:45 UTC.
- Commits: af0433f (the sides carry the slide's colours, and a click on them no longer closes the story) and 8d6b2cd (the 1440 x 900 shots).
- Based on main 5d00e7c8.
- The removal of C93's backdrop close was the owner's decision (11 December 2026). The orchestrator relayed it, so it is not a finding here.

## Checks run

On 8d6b2cda:
- `npm test`: 655 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: ok.
- `christmas-check.mjs`: 221 ok, all ok.

I also ran a probe in christmas-check's own harness, on a laptop (1440 x 900) and an iPhone 13:
- I opened the story, waited out the intro, and pressed ArrowRight 6 times, 60 ms apart.
- The backdrop held up to 7 layers during the presses. 0.9 s later it held exactly 1 layer, and that layer matched the current slide: `ys-bg-gold` for the cabinet slide.
- Escape closed the story, and the focus went back to `help-open`.
- Reopening the story left exactly one layer, `ys-bg-green`.
- On the phone, the frame width equals the viewport width (390 = 390), so the backdrop is hidden behind it. The phone layout is unchanged: the frame CSS is untouched, and the backdrop is absolute and `pointer-events: none`.

## The points asked about

- **Paint and layout cost:**
  - `setBack` runs from `draw()` and the intro only. `draw()` runs on a slide change or a language change, not every frame (yearcard.js: `go`, `onLanguage`, the read's end).
  - It does nothing when the colour is unchanged.
  - Each change appends one absolutely positioned layer inside an `overflow: hidden` box. That box is `pointer-events: none`, sits outside the frame's flow, and only `opacity` changes on it. So it causes no layout of the frame, and the fade is an opacity transition.
  - Older layers are removed after 600 ms, so the count settles at 1 (probe).
- **C93 drag-select:** a text drag from the note onto the sides keeps the story open. The C93 check is still in christmas-check and passes. With no backdrop close left, it can no longer regress.
- **Focus and Escape:** both work. On close the focus goes back to the opener (probe, and the existing focus checks pass). Escape is the dialog's own.
- **What can a player no longer see or do?** A click on the sides no longer closes the story. That is the owner's decision. The X, Escape and a swipe down still close it, and the X is visible on every slide. Nothing else is removed.

## Merge with claude/year-story-invite

- This branch's own changes merge cleanly with the invite branch.
- The only conflicts are C102's: yearcard.js has one, the `mountYearCard` signature. loader.js has the same 3 as the invite branch against main, because this branch is on main.
- I merged 18c16ed0 into 8d6b2cda and resolved the conflicts as C102 describes:
  - `npm test`: 656 pass, 0 fail.
  - i18n: ok.
  - `christmas-check.mjs`: 244 ok, all ok. That run covers the invite's "Watch your year" story closing with the X, and the laptop sides.
- Whichever of the two merges into main second needs C102's resolution, then a christmas-check run on the merged head.

## Remarks (not findings)

- **R1: layers during fast taps.** Fast taps stack up to one full-width layer per tap (7 in the probe), each with `filter: brightness() saturate()`, for at most 0.6 s. That is a short paint burst on a laptop and nothing more.
- **R2: hidden on phones but still painted.** On a phone the backdrop is fully covered by the frame, but it is still painted on every slide change. A `display: none` for `.ys-backdrop` in the existing `max-width: 600px` rule would save that. Optional.

No findings.
