# Review: claude/browser-counts @ f132a2c5

23 December 2026 (UTC), by the fourth reviewer. Against its merge base 8bd35293; it merges with origin/main 7524670b and with claude/dead-sign-in without a conflict. Admin page only.

**Verdict:** ready to merge once C414 (P3) is answered. The counts are right, nothing new is stored, and no name or id is in them.

**Read:** the whole diff; `browserOf`; who gets `summary` (the admin page and the admin tool `overview`).

**Run here** (GitHub has no CI run for this head): npm test 1493 pass, 0 fail; early-check all ok, with the table on screen. 5,000 made-up mixes of 200 people: the sums are right, and no 1 or 2 appears as a number. Six real User-Agent texts: Samsung's
browser counts by its Chrome version, Edge on an iPhone by the iPhone's Safari version, Firefox on an iPhone and a page on the Home Screen as not known: all right.

**What can a player no longer see or do after it?** Nothing.

## C414: most iPads are counted as "Safari on Mac"

- Where: web/stats.mjs, `browserGroups`, through `browserOf`. Since iPadOS 13 Safari on an iPad asks for the desktop site by default and calls itself a Mac: `Macintosh; Intel Mac OS X 10_15_7 … Version/16.6 Safari/605.1.15`, without "iPad" and without "Mobile/".
- Shown: that text gives "Safari 16 · Mac", so the row "Safari on Mac: 16". The row "Safari on iPad" has only those with the mobile site chosen, or a small window.
- What it costs: the table is there to choose which old browsers the page still needs. An old iPad cannot get a newer Safari and a Mac often can, so "0 on iPad" would be read as "no old iPads" when they stand in the Mac's row. The version itself is right.
- Severity: P3. How sure: the counting is run; the iPad's text is from what is known of Safari, not from a device here.
- Fix: say it, for example the row's name "Safari on Mac, and most iPads", and a word in the README. The server cannot tell the two apart from this text.

### Fix agent answer

Taken; fixed in `claude/browser-counts` 39103159. The row is "Safari on Mac, and most iPads" (the admin tool gives the same name), and the README says why. It
also says that a Chrome on an iPad asking for the desktop site stands in Chrome's row, which has the same cause.

A test with the iPad's text through `browserOf` failed first. early-check all ok, with the row on screen; npm test 1493 pass, 0 fail.

### Review of 39103159

**Fixed.** The row is "Safari on Mac, and most iPads", and the README says why. Run here at 39103159: npm test 1493 pass, 0 fail (with an iPad's text of its own); early-check all ok. No conflict with origin/main 7524670b. GitHub has no CI run for this head.

**Verdict:** 39103159 is ready to merge.
