# Review: claude/false-stops @ 9179c465

Date: 24 December 2026 (UTC). One commit on main 3bb419eb: `takeLastStop` in `web/lastvisit.js`, README, two tests.

**Verdict after the second look (c63df3d0): C513 is Fixed, nothing open. Ready to merge once CI is green.**

**Verdict of the first look: right in what it is for. One finding, C513, P3, one condition to add. Ready to merge with it, once CI is green.**

**Read:** the change, `lastvisit.js`, and the start in `loader.js` that asks for the lock, begins the mark and tells of the last visit.

**Run:** `lastclose-check.mjs`, 25 of 25; on the old `lastvisit.js` the four cases that the author names fail; the unit tests of the visit and the breadcrumb, 47 of 47; four orders of my own (below). CI: unit tests and Angular green, the browser jobs running.

**Not run:** a phone, a browser without Web Locks.

## C513: "told" hides a real stop of a visit that went on after it

**Where:** `lastvisit.js`, `judged`: `last?.id === found.id ? last.how === 'told'`, with no look at the times.

**What goes wrong:** in a browser without Web Locks the page cannot know that another tab plays. Tab A plays, tab B is opened and takes A's mark (it did so before too) and now writes "told" for A. A plays on, writes its mark again every 5 seconds, and crashes a quarter of an hour later. The next visit finds A's mark, alive long after "told", and says nothing. Before this change that stop was reported.

**Run:** A begins; B's `takeLastStop` at 200; A alive at 5,000 and 900,000; the next visit's `takeLastStop`: null.

**With Web Locks it does not happen:** a tab has the lock before it begins its mark (`myTurn()` before `visit.begin`), and `takeLastStop` is not asked while the lock is held.

**Severity:** P3. Only the developer's reports, only old browsers, and it takes a second tab.

**How sure:** sure of the function; that such a browser still runs the game I did not check.

**Fix:** the time counts here too: `last.how === 'told' && !(lastSeen(found) > last.at)`. A mark that comes back from the disk is never newer than its "told".

### Fix agent answer

Fixed with the review's condition: "told" is believed only when the mark was not alive after it. The unit test has the two tabs and failed first. The small point is in too: closedInBackground (breadcrumb.js) looks at closed, so the phone's line comes once for a visit; same test.

### Reviewer verdict (24 December 2026): Fixed (c63df3d0)

My two orders again: the crash of the first tab is reported, and the phone's line comes once, while the save still stays in the cloud. lastclose-check all ok, and the unit tests of the visit and the breadcrumb.

## Can a real stop be hidden otherwise?

I looked for more and found none beside the author's own case, which I agree with.
- Reload, played on, then the browser crashes on screen: the note says "here", and the stop is reported, with the older mark's details.
- A second tab takes the game, the first one says "closed" after the second began, and the second crashes: reported, once it has been alive for one heartbeat (5 seconds) after that.
- A browser that Android closed for its memory, after a reload and with the old mark on the disk: nothing is told, where one line in the log would be right. No report is lost, for one in the background is none.

## Small point (no answer needed)

On Android, with a cloud save coming and the page in the background, "Your phone closed the game while it was in the background" still comes a second time when the mark comes back from the disk: `closedInBackground` in `loader.js` does not look at `closed`. As before the change, so nothing is worse; `&& !lastStop.closed` would end it.

## What can a player no longer see or do after it?

That same line a second time for one visit, which was wrong. A save that was coming still stays in the cloud, with its line and "Get it here".
