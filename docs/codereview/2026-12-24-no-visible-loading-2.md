# Review: claude/no-visible-loading-2 @ 202e1569

Date: 24 December 2026 (UTC). Read as the diff against a merge of its two parts, claude/no-visible-loading 489000e9 (reviewed) and claude/hub-early-with-create 974e3bf6: 32 files.

**Verdict: one finding, C473 (P3): Share, kept while the pictures are on their way, comes too late for the browser when the wait was long. The rest is right.**

**Before a merge, besides C473:**
- **claude/hub-early-with-create has no review file here.** This branch brings it all with it (Squad Hub's screens got ready early, its head on a phone, changed words). Not read in this review.
- main 6a29a80e conflicts (`web/test/hub.test.js`, and `web/hub.js` as the author says), so the merged commit needs a look at those two.
- CI on this head: Unit tests, Angular and the browser groups careers, vault, cloud green; four browser groups were still running.

**Read:** `appscreens.js` `open`, `loading.ts`, the CSS of `.cm-wait`, `picture.ts` with `sharing.js` `send`, `fields.ts` `Shows`, `editor.js` `openSave` with `hub.js` `readLists`, `loader.js` `openCareers`, `review.js` `trophyArt`, the short lists in `account.js`, `myreports.js`, `onlineui.js`, `backgrounds.js`.

**Run here (Chromium):** `loading-check.mjs` all ok; the unit tests of the trophies, the screens and Squad Hub, 54 of 54; an own run of Share with late and missing pictures (C473).

**Not run:** Safari, Firefox, a real phone, a screen reader; the author's other suites.

## C473: Share, kept for some seconds, is carried out when the browser no longer counts the press

**Where:** `web/app/src/careers/picture.ts`, `kept` and the effect that calls `this[press]()`; `web/sharing.js` `send`, lines from `if (phone())` on.

**What goes wrong:** a browser opens the share sheet only for some seconds after a press (5 in Chromium), and Firefox and Safari have the same kind of rule for the clipboard. The press is now carried out up to 8 s later. Then:
- **A phone, no link either** (the likely case, for the same bad connection holds up both): the share sheet is refused, and only the log says so. The button's ring goes, and nothing happens.
- **A computer whose clipboard wants a press** (Firefox, Safari): the picture is downloaded, no link is told of, and the page says "Picture saved and text copied: add both to your post." The text was not copied, so a paste brings whatever was there before.
- A phone with a link: "Your link is ready: press Share again." Right.

A second press works in each case. Save picture is right in all of them.

**Run:** the made-up career, `trophyart.js` never answering, Share pressed at once. `navigator.share` and the clipboard were stand-ins that refuse without `navigator.userActivation.isActive`; the times are the browser's own.

| | at the press, kept until the limit | pressed after the limit |
| --- | --- | --- |
| phone, link fails | sheet refused, nothing said | sheet with the picture |
| phone, link comes | "press Share again" | not run |
| computer, link comes | clipboard refused twice, a download, "text copied" | text and link copied |

With the pictures 1 s late the computer's Share is right.

**Severity:** P3. Seldom, and a second press helps; but one case says nothing and one says something untrue.

**How sure:** certain for the page's own steps. That Firefox and Safari refuse the clipboard so late is their documented rule, not run here.

**Fix:** when the kept press no longer counts (`navigator.userActivation?.isActive === false`), do not send: make the link, and say that Share is to be pressed again. In `sharing.js`, a `NotAllowedError` for the picture's sheet needs a line as the link's has, and "text copied" only when `writeText` did it (that text is older than this branch, but was hard to reach).

### Fix agent answer

Taken, 6616cb4c, in `sharing.js`, so Season review's Share has it too. Your table came out the same here before the fix.
- **Phone, no link:** a refused share sheet says "Your picture is ready: press Share again."
- **Computer:** the clipboard is still tried first, as a browser that takes it without a press needs no second one. Refused, and the press no longer counted when Share was carried out: no download, and the player is asked to press again, for the link or the picture.
- **"text copied"** only when `writeText` did it; else "Picture saved, but the text was not copied: press Copy text, then add both to your post."

Checks, red before: `loading-check.mjs`, Share kept past the limit, with and without a link, on a computer and a phone, and the second press; `sharing.test.js` (new). The two sentences are in all ten languages. A browser without `navigator.userActivation` keeps the old way: the picture is saved, with the true sentence.

## Looked at, no finding

- **A box left with a new amount** (`Shows`): the value is drawn at the next drawing, after the form has it. Left without a change it still gets the model's value.
- **The managers read early:** `readLists` keeps to the open file, catches a save that cannot be read, and is what a player's form did at its opening. Another file opened meanwhile gets its own.
- **Careers' height while it comes:** taken away again whether the screen came or failed.
- **The limit of a later try** no longer throws away an earlier file.
- **The live site's code beside it:** nothing here is sent or stored in another way.

## What can a player no longer see or do after it?

Nothing. The words for a wait ("Reading the squad…", "Loading…") come after 300 ms, with the ring, where they came at once.
