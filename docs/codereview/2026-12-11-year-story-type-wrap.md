# Review: claude/year-story-type-wrap @ 88d9a6b2 (a word too long for its line is made smaller)

Reviewed: 2026-12-11 19:58 UTC.

**Commits.**
- 4509be5 is the fix.
- 88d9a6b merges main c187b32e into the branch, cleanly: compared with c187b32e, the head differs only in this branch's three files (yearcard.js, index.html, christmas-check.mjs).

**What was run where.**
- The runs below were on 4509be5f. Its yearcard.js, index.html and christmas-check.mjs are the same as on 88d9a6b2.
- The full CI on 88d9a6b2 is the orchestrator's to report.

## Checks run

- `npm test`: 659 pass, 0 fail.
- `christmas-check.mjs`: 258 ok, all ok.
- Fail-first: christmas-check with main's (5a19ab0e) yearcard.js and index.html FAILs "the story in no, 300 wide with a wider font: no word off the side" and the same check in sv, each with `["type"]`. That matches CI's failure.

### Probe: the look where the slide fits

I stepped through every slide of a rich year. On each slide the probe recorded:
- which `.ys-type`, `.ys-h` or `.ys-big` elements got an inline font size or `ys-break`;
- the slide's zoom;
- any element whose content is wider than its box.

The probe ran on the branch and on main's code:

| Case | Branch | Main |
|---|---|---|
| en, iPhone 13 | Only the work slide is zoomed (0.9697). Nothing shrunk. | Identical |
| en, 1440 x 900 | Nothing touched | Identical |
| de, iPhone 13 | Nothing touched | Identical |
| no, 360 wide, letter-spacing .12em (CI's wider font) | Work zoomed 0.9574, as on main. The type slide's `.ys-type` goes from 43.2 px (12vw) to 39.5 px, about 91%, and nothing overflows. No `ys-break` is needed. | The type slide has 1 element overflowing its box: CI's bug |

So the look is unchanged wherever the slide fits. Only the element whose word overflows changes, and only that element's type size.

## What I checked in the code

**`.ys-type { max-width: 100% }`.**
- `.ys-type` is inline-block, so it used to grow wider than the frame, past the side, where the slide's zoom never saw it.
- Capped at the frame's width, the word now overflows inside its own box, so `scrollWidth > clientWidth` can detect it.
- Where the word fits, the cap changes nothing (the probe's identical rows).

**The loop and its cost.**
- Each element is reset first (`fontSize = ''`, `ys-break` removed). It then shrinks proportionally, at most 6 rounds, floored at 60% of its full size.
- A round only runs while the element overflows.
- The three classes give a handful of elements per slide.
- fitSlide runs when a slide is drawn (`go` / `draw`), from the frame's ResizeObserver, and once at `fonts.ready`. It doesn't run per frame.

**No layout loop.**
- fitSlide changes font sizes and the zoom inside `#yearcard-frame`. The frame's own size is fixed (`height: 100%`, a width from the viewport), so the ResizeObserver on the frame doesn't fire again because of it.
- The reset at the start keeps a repeated call idempotent.

**The fallbacks.**
- `.ys-h` already had `overflow-wrap: anywhere`, so its long words break rather than overflow, and the loop rarely acts on it.
- `.ys-big` is `nowrap`: an overlong number now shrinks to fit before the slide's zoom.
- `.ys-break` (`overflow-wrap: anywhere; hyphens: auto`) is the last resort below 60%.

**What can a player no longer see or do?** Nothing. Every slide shows the same text. A word that used to run off the side is now fully visible, slightly smaller.

No findings.
