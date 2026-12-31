# Review: claude/no-visible-loading-2 @ 202e1569, then 6616cb4c, then 93e5bd0d, then f03ab6a8

Date: 24 December 2026 (UTC). Read as the diff against a merge of its two parts, claude/no-visible-loading 489000e9 (reviewed) and claude/hub-early-with-create 974e3bf6: 32 files.

**Verdict after the fourth look (f03ab6a8, main 20dd2ba9 merged in): nothing open. Ready to merge once CI on this head is green (page check, app, review to language and Firefox were still running; the other jobs are green).** The fix of C364 is in. The merge is what git makes of the two by itself, and the game code is main's. 925782dd changes two lines of `unavailable-check.mjs`: it waits for the Scout, which is a screen of its own now, and still sees that the Planner's screen goes. Run here on this head: `settings-check.mjs` and `unavailable-check.mjs`, all ok; 142 unit tests, all pass.

**Verdict after the third look (93e5bd0d, the join): C473 and C474 are Fixed, and nothing is open in this branch's own work. The join is right. Two things before a merge: C364 (medium, reviewer 3's, in claude/options-and-info) came in with cd8739fc and is still there, so its fix has to come in too; and CI on this head has two browser groups still running, the other jobs are green.**

**Verdict after the second look (6616cb4c): C473 is Fixed; C474 (P3) is open, in what the fix says on a phone whose upload is slow. Before a merge also the join with claude/hub-early-with-create and main, and CI on this head (Unit tests and Angular green, seven browser groups still running).**

**Verdict of the first look: one finding, C473 (P3): Share, kept while the pictures are on their way, comes too late for the browser when the wait was long. The rest is right.**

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
- **A kept press that is too old** (85511560, by the orchestrator's word, in place of the try I made first in 6616cb4c): nothing is sent, on a phone or a computer; the page says "Your picture is ready: press Share again." `careers/picture.ts` `counts()`: `navigator.userActivation`, and where a browser has none, one second.
- **"text copied"** only when `writeText` did it; else "Picture saved, but the text was not copied: press Copy text, then add both to your post."

Checks, red before: `loading-check.mjs`, Share kept past the limit, with and without a link, on a computer and a phone, and the second press; `sharing.test.js` (new). The two sentences are in all ten languages. `loading-check.mjs` has a browser without `navigator.userActivation` too.

### Reviewer verdict (24 December 2026): Fixed (6616cb4c)

Trying the clipboard first is right: a browser that takes it needs no second press. `loading-check.mjs` with the four new cases and the unit tests (13 of 13) are ok here. The two sentences read in all ten languages: they name the buttons as the page does, and Season review has a Copy text button too.

## C474: on a phone whose upload is slow to fail, "press Share again" comes at every press

**Where:** `web/sharing.js` `send`, the phone's part: `url = await link`, then `again(null)` at a refused picture.

**What goes wrong:** a link that failed is forgotten (`links.delete`), so the next press uploads again and waits for it first. When that takes longer than the browser counts a press (about 5 s), the picture's share sheet is refused again, and the page says again "Your picture is ready: press Share again." It never opens, as long as the connection is so. That is the connection C473 is about.

**Run:** `createSharer` alone, stand-ins of a phone: uploads that fail after 6 s, a share sheet that wants a press of the last 5 s. Three presses, three times the same sentence, no share sheet. The new check does not see it, as its upload fails at once.

**Severity:** P3. Before this branch the same press said nothing at all, so nothing is lost; but the page now promises what does not come. Save picture works.

**How sure:** certain with these stand-ins; not run on a phone.

**Fix:** remember that this picture was refused, and share the picture at once at the next press, without waiting for a link. A test with an upload that fails late.

### Fix agent answer

Taken, 79366289, in `sharing.js`: a picture without a link whose share sheet was refused is remembered (`ready`). The next press opens the sheet with it at once and starts no upload. Once that press is carried out it is forgotten, so a later Share tries for a link again. A link that was made is kept, as before.

Checks, red before: `sharing.test.js` (an upload that fails after the press has lapsed: asked once, shared at the second press with one upload; another picture has its own first try) and `loading-check.mjs` on a phone, with an upload that fails after 6 s and the browser's own count of the press.

A Share kept while the pictures come and then too old starts no upload, so on such a phone it can take three presses: that one, the one whose upload fails late, and the one that opens the sheet.

### Reviewer verdict (24 December 2026): Fixed (79366289)

My run again, uploads failing after 6 s: the first press is asked for another, the second opens the share sheet with one upload in all. If the player closes that sheet, the third press tries for a link again, as the author says, and the fourth opens the sheet.

**C473 since then (85511560):** a kept Share that is too old is not tried at all, also on a computer. Right: it asks for one press more in a browser that might have taken it, and does nothing by halves.

## The join (93e5bd0d)

Three merges, each compared with what git makes of it by itself. Two are exactly that (963f3bdf and 6ada9d95 of claude/hub-early-with-create). By hand is only the one with claude/options-and-info cd8739fc:
- **`hub.js` `makeSet`:** a data set made while the player opened another file leaves that file open. It is the change that options-and-info made in the old `editor.js`, line for line in its new place; its check in `editor-check.mjs` and the new case in `hub.test.js` pass. The getter `hub.opening` went with the old code, and nothing else used it.
- **`editor-check.mjs`:** the fields of the new form; the hub branch has the same since 3db34c6d.
- **The nine language files:** both sides' lines.

**Run here on the join:** `editor-check.mjs` and `loading-check.mjs`, all ok; 99 unit tests (Squad Hub, sharing, trophies, screens, options, languages), all pass.

## Looked at, no finding

- **A box left with a new amount** (`Shows`): the value is drawn at the next drawing, after the form has it. Left without a change it still gets the model's value.
- **The managers read early:** `readLists` keeps to the open file, catches a save that cannot be read, and is what a player's form did at its opening. Another file opened meanwhile gets its own.
- **Careers' height while it comes:** taken away again whether the screen came or failed.
- **The limit of a later try** no longer throws away an earlier file.
- **The live site's code beside it:** nothing here is sent or stored in another way.

## What can a player no longer see or do after it?

Nothing. The words for a wait ("Reading the squad…", "Loading…") come after 300 ms, with the ring, where they came at once.
