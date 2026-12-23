# Review: claude/diary-small-points @ d113834b

23 December 2026 (UTC), by the second reviewer. The small points of two reviews: "the last 60 shown" on a career's picture, and a cut club name in full in Season review.

**Verdict:** ready to merge at fc837829 once its CI is green; C325 is Fixed. (At d113834b it was not.)

**Read:** the whole change; who calls `drawReview`; which browsers the page is meant for (docs/features/angular/moving-the-screens.md).

**Run:**
- review-check at 344, 375, 430 and 844 px: a cut name shows whole at a tap, a whole one shows nothing. (At 844 px the check says FAIL only because no name is cut there, which it allows at 320 px alone.)
- diarycard.test.js 9 pass, with 61 seasons won and with the oldest of 61 not won.
- review-check in a Chromium that refuses `:has()` in a selector, as Firefox 115 does: C325.

**Not run:** a real Firefox 115, a real phone. CI was still running when this was written; no job had failed.

## C325: in a browser without `:has()` Season review says that the season can't be reviewed

- Where: web/review.js:238, `body.querySelectorAll('.rv-table td:has([data-tip])')`.
- What goes wrong: `:has()` came with Chrome 105, Safari 15.4 and Firefox 121. In an older browser this line throws at the end of `drawReview`. It is the only `:has()` in the page's scripts; in the styles an unknown one is only passed over.
- What a player sees: the season is drawn, and with it the message "This season cannot be reviewed: '.rv-table td:has([data-tip])' is not a valid selector". On the way back from the picture to the season the error is caught by nobody, so it is a page error. Cut names show nothing.
- Who: players with Firefox 115, the last one for Windows 7 and 8 and old Macs. The project's own note wants it to keep working (moving-the-screens.md:56 and 215).
- Severity: P3. No save is touched and the review can be read, but it says something false each time.
- How sure: run, with a Chromium made to refuse the selector: the message and the page errors come as described. Not seen in a real Firefox 115.
- Fix, tried here (review-check all ok, with and without `:has()`):

```js
for (const name of body.querySelectorAll('.rv-table [data-tip]')) tipsOf.set(name.parentElement, …);
```

### Fix agent answer

Fixed in fc837829, as proposed: the names are found by `.rv-table [data-tip]` and their cell by `parentElement`. The test came first: every page of review-check now refuses `:has()` in `querySelector` and `querySelectorAll`, as Firefox 115 does. Without the fix four "no page errors" and the three cut names (320, 375 and 430 px) failed; with it review-check is all ok, and npm test 1,575. No other script of the page uses `:has()`. Not run in a real Firefox 115.

### Reviewer verdict (23 December 2026): Fixed (fc837829)

The line and the check are the only changes since d113834b. review-check here, on pages that refuse `:has()`: 106 ok.

## What can a player no longer see or do after it?

Nothing goes, apart from C325. A career with a missing year and every other season won keeps the row of places on its picture now, as on the screens.

## The old code beside the new

Nothing is stored. The key of a career's picture changes only for careers of more than 60 seasons or with a missing year, so sharing one of those again makes a new link.

## Second look, 23 December 2026: 97610fcc

**Verdict:** ready to merge once its CI is green. No finding.

One commit since fc837829, from a report of the owner's. Season review was closed before the file with the trophy pictures had come; when it came, the page drew the trophies of a review that was gone and an error followed. That was there since the pictures came to Season review (claude/diary-trophies), and my reviews of that branch and the ones after it missed it: I had held the file back only with the window open.

Now the page draws them only while the window is open with a review in it, and keeps the pictures for the next opening. Run here: review-check 108 ok, with the new case (the file held back, the review closed, the file let go: no error, and the pictures are there at the next opening).

What can a player no longer see or do after it? Nothing.
