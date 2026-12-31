# claude/firefox-115-timeout @ 96d4e8c6: the seasons no longer move under a press on Review

26 December 2026 (UTC). Reviewer 2. One commit on main c964e8fe. **Verdict: ready.** No finding. CI Web 52004099724 is green in every job.

Read: the whole diff, `seasons.ts`, `timeline.ts`, `timeline.scss`, `loading.ts`. The cause fits: the sign stood in the flow and took its room away as it went, and a press whose two halves land on different elements gives no click.

- **The sign's place:** 22 px high with -22 px under it, in the 22 px that the first club has above it anyway. Free of the name line and of the club, in ten languages at 320, 360 and 390 px, and with "Share the story" open.
- **`press.ts`:** its listeners go with each press; a press that never ends is let go after 3 seconds. A season opened or a window closed meanwhile shows nothing late (`mine !== turn` is asked again), and what was read is kept.

Run on 96d4e8c6: `timeline-check.mjs` and `review-check.mjs`, all ok; `review.spec.ts`, 17 of 17; and my own cases, on a laptop and a phone: a button held beside Review and never let go (the seasons come all the same, 1.8 s after they were read); the window closed while the button is held, and opened again.

Not run: Firefox 115 itself (its author opened a review there 75 times).

Small points (no answer needed):

- The words of the sign are cut on narrow phones, where they went in two lines before. At 360 px by a letter or so (German, Dutch; hardly Spanish and Portuguese); at 320 px in seven of the ten languages, most in Dutch (55 of 273 px). It shows for a moment only.
- The browser check does not hold the second half of the fix. With `await released()` taken out, `timeline-check.mjs` stays green: what is read of its made-up save adds no line, and "First league title", which it looks for at the end, stands there before anything is read. The component test does hold it (1 of 17 fails).

What can a player no longer see or do after it? The last letters of that sign on a narrow phone, for a moment. Nothing else; the sign stands on the left, no longer in the middle.
