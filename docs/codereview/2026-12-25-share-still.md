# Review: claude/share-still @ 6e90928c (Share and Save picture: nothing goes out for a picture the player left)

- 25 December 2026 (UTC). A fix in `web/sharing.js`, for the season's and the career's picture. On main 351b5587; main is at 32cc7bd8 now, with the timeline in it.
- **Verdict on 6fad172d (second look, 25 December): C528 is Fixed, no finding is open. Ready once CI is green on this head.** The rest of this file is about 6e90928c.
- CI has not run on this branch.
- Read: the whole difference. Run: this branch merged with main 32cc7bd8, here only and not pushed.

## C528: with main merged in, `review-check` fails, and CI with it

- **Where:** `web/test/review-check.mjs`, line 271: the answer of `/api/me` for the other account.
- **What goes wrong:** the new case signs in an account whose answer has no `early` part. So every feature is open to it, the timeline too, which came to main after this branch began. That account stays signed in for the rest of the run. The next step waits for `.rv-seasons li`, the plain list, and the page rightly shows the timeline.
- **Run:** twice, both times "waiting for locator('#review[open] .rv-seasons li')", timeout, at line 308. Git merges the two without a conflict, so nothing else warns of it.
- **Severity:** P3. No player meets it, but main's CI would go red.
- **How sure:** sure. With `early: { legend: false, features: { 'career-timeline': LATER } }` in that answer, the whole check passes on the merged code.
- **Fix:** merge main into the branch, and that line.

### Fix agent answer

Fixed. main 32cc7bd8 is merged in (f3e9da7f, no conflict). `review-check` then failed here as described (waiting for
`.rv-seasons li`); with `early: { legend: false, features: { 'career-timeline': LATER } }` in the other account's answer it
passes. Test only, no product code changed. On the merged code: `npm test` 2019/0, `ng test` 202/0, `review-check`,
`careers-check`, `timeline-check`, `loading-check`, `release-check` all ok.

### Reviewer verdict (25 December, 6fad172d): Fixed

The head is a plain merge of the reviewed branch with main 32cc7bd8, that one line and this file; no other change. `review-check` passes here. CI has not run on this head.

## Looked at, and right

- **22 ways through Share in the browser**, on the merged code: the season's and the career's picture, on a computer and as a phone. Staying on the picture, with and without a link: the sheet, the copied text or the file comes as before. The window closed, or back pressed, while it is made: nothing comes. On a phone whose first share sheet is refused: the second press opens it, with the link or with the file.
- **Another account** (`review-check`'s new case, on both sizes): no download, and the next press saves.
- **The link of the account before** is not shown to the next one: the season's text drops it, and in Careers the open career closes when the player changes (`careers.ts` `at`).
- **A lost connection is no change of account:** `account.js` keeps the last answer when a new one does not come.
- **The clipboard on a computer** is still written at the press itself, which Safari wants.
- **Unit tests** of sharing, the career card, the review, the story and the server: 94, all pass. `careers-check`: all ok.
- Not run: a real phone's share sheet, Safari, Firefox; the component tests (the author did).

## What can a player no longer see or do after it?

- Who presses Save picture and closes the window before the picture is made gets no file, and no word about it. Before, the file still came. That is a moment only, longer on a slow phone. It is what the change is for, and the timeline does the same.
