# The admin page: slow to load, heavy, and its tabs

12 December 2026. Branch `claude/admin-memory`, for review. The owner's report: Chrome's high-memory warning on the
admin tab, "takes ages to load up on the screen", and "routing issues" (not said which).

## Summary

- **Slow: the server, not the page.** `/api/admin/stats` read some seven records of the store for each account, eight
  accounts at a time, at each request, and the page asked each minute. With 2,000 accounts and a store that answers in
  30 ms: 14,010 store requests and **55 s**; Members and Draw 9 s each (they read every account record again). The page
  showed only "Loading…" (no tabs) for those 55 s. Now the lists come from the store's own list, which names each
  record's version: **0.26 s** and 8 requests (5 s on the first request after a server start, when each record is read
  once).
- **Memory: ordinary use is small and does not grow.** 30 minutes on each main tab, with nothing attached to the page:
  57 to 83 MB before, 39 to 70 MB after (Members about 100 MB in both), JS heap 4 MB, no trend. No timers pile up (one
  interval a page). So the game page's cause (dead timers) is not this page's.
- **Memory: "Show all" in People is the heavy state.** 5,500 rows are 170,000 elements, 320 to 350 MB. Before, the
  whole table was built again each minute: the tab swung between **310 and 700 MB**. Now only the rows that changed are
  built: 320 MB rising to 530 MB over 20 minutes (garbage; 345 MB after a collection). Better, not cured: see "Left".
- **Tabs: six defects, each with a check that failed first** (section 4). The worst for daily use: a tab kept the last
  tab's scroll position, a click on the tab that shows jumped down the page, and a late answer replaced a newer one.
- **What the numbers stand on.** The data is made up: 6,000 people (1,600 accounts with play, 400 without), 300
  memberships, 200 reports, 40 databases, 6 background sets, 300 draw entries, the store at 30 ms. The live site's
  counts are not known to this branch (the session's token reads only the error reports: 200, 60 KB). The server's
  time goes with the number of accounts: about 27 ms an account before, so 500 accounts were about 14 s.

## 1. How it was measured

`tools/research/admin-memory/admin_probe.mjs` (Playwright, Chromium 147 headless): `web/server.mjs` on this machine
with the checks' stand-in store (`test/fakes.mjs`), filled with the made-up data above, each store request delayed
30 ms and counted. Every 15 s 20 people "play another minute", so each minute's statistics differ, as on a site in use.

- `MODE=server`: each endpoint alone: time, store requests, size.
- `MODE=load`: each tab in a new browser: first paint, the tab's content on screen, the last answer, heap, DOM.
- `MODE=rss`: each tab in a Chrome of its own for 30 minutes with **nothing attached to the page**; each minute the
  renderer's `RssAnon`; a session only at the end, for a forced collection, the heap and the DOM.
- `MODE=soak`: the same with a DevTools session attached. **Its memory numbers are wrong for this question**: the
  session keeps each answer's body (3.2 MB a minute here), and both versions "grew" 3.3 MB a minute to 150 MB. That is
  what Chrome does with DevTools open on this page, not what the page does. Kept for its DOM and heap counts.

"Before" is `origin/main` (9e42f4c) in a second worktree, the same probe.

## 2. Load

Server, each endpoint alone (2,000 accounts, 30 ms a store request):

| Endpoint | Before | After (first request after a start) | After |
|---|---|---|---|
| `/api/admin/stats` | 55.0 s, 14,010 store requests, 3.1 MB | 5.1 s, 2,367 | 0.26 s, 8 requests, 243 KB packed; 304 when nothing changed |
| `/api/admin/members` | 9.2 s, 3,301 | | 0.09 s, 5 |
| `/api/admin/draw` | 9.1 s, 3,445 | | 1.4 s, 305 (one read for each entry: left) |
| errors, library, backgrounds, early | 0.03 to 0.06 s | | the same |

The page, each tab opened in a new browser (first paint 32 to 44 ms in every case, before and after):

| Tab | Content on screen, before | after | Every part answered, before | after |
|---|---|---|---|---|
| Overview | 55.8 s | 0.4 s (5.4 s on a server just started) | 55.4 s | 1.7 s |
| People | 55.3 s | 0.4 s | 55.3 s | 1.7 s |
| Error reports | 55.2 s | 0.4 s | 55.0 s | 1.7 s |
| Members | 9.9 s | 0.25 s | 55.5 s | 1.7 s |
| Draw | 9.9 s | 1.8 s | 55.5 s | 1.6 s |
| Library, Backgrounds, Early access | 0.1 to 0.2 s | the same | 55 s | 1.7 s |

After load: JS heap 4.8 to 4.9 MB (both), DOM nodes 19,500 to 29,300 before and 6,050 to 16,000 after (a tab that does
not show is not drawn), listeners 308 and 292, renderer 39 to 55 MB before and 31 to 54 MB after. Long tasks: 53 to
67 ms once before, none after.

## 3. Memory over 30 minutes (nothing attached)

Renderer `RssAnon`, MB: lowest to highest of the 31 samples, then after a forced collection at the end.

| Tab | Before | After | Before, collected | After, collected |
|---|---|---|---|---|
| Overview | 57 to 76 | 39 to 58 | 51 | 36 |
| People (50 rows) | 58 to 83 | 46 to 70 | 57 | 42 |
| Members (300) | 78 to 117 | 97 to 132 | 68 | 69 |
| Error reports | 58 to 81 | 43 to 65 | 52 | 39 |
| Library | 54 to 75 | 38 to 62 | 53 | 38 |

No trend in either. JS heap at the end 3.6 to 4.2 MB, listeners constant. Members is the same in both: its table is
drawn in both, and a row costs about as much as a People row (below).

People with **Show all** (5,500 rows; 15 and 20 minutes):

| | Range | After a collection |
|---|---|---|
| Before | 305 to 702 MB, up and down every few minutes | 350 MB (188,000 nodes) |
| After | 319 to 531 MB, rising slowly | 345 MB (171,000 nodes) |

A row is about 35 elements and 60 KB; six CSS variants (no collapsed borders, no transitions, no buttons, and so on)
changed it by 2 to 13 %. So the cost is the rows themselves.

## 4. The tabs ("routing")

Found by reading and reproduced by checks in `test/early-check.mjs` (each failed on main):

1. **A tab kept the last tab's scroll.** The page is one document: People scrolled down, then Error reports, opened
   in the middle of its list. Now a tab opened by a click starts at its top, and Back or Forward returns to a tab where
   it was left.
2. **A click on the tab that shows jumped down the page.** `#people` and `#library` are also ids of elements, so the
   browser scrolled to the table's body (354 px in the check).
3. **A late answer replaced a newer one.** Refresh twice, or a change while a slow request was out: the older answer
   drew last. Now each part has one request; an older one is stopped and its answer dropped.
4. **Requests piled up.** A server slower than a minute got a new statistics request each minute on top of the last
   (3 at once in the check), each a full read of the store. Now one at a time; one with no whole answer after 45 s is
   given up (a body that stalls too: the owner's review), and the next minute asks again.
5. **The report box showed another report's log.** Open a report, close it, open a second: when the first one's file
   came later it filled the box under the second's title, and Copy copied it.
6. **Members lost what was typed.** An account id typed into a Link box was wiped at the next minute's refresh.

7. **A report's state came back.** Set to Ask Claude, the report showed Open again (the owner, the same day). The
   statistics' answer that was on its way had been asked before the change; when it came, it replaced the list. On
   main that answer took most of a minute, so nearly every change met one. The other machine's 10 s copy of the states
   does the same for a refresh soon after. Now what the admin set is kept for 15 s over what an answer says. The index
   (`data-state`) was right: it is the row's place in `data.reports`, and a row whose place moves is built again.

Also: an address of no tab (`#nothing`) opened Overview and kept the wrong address; now it says `#overview`.

Checked and found right: a reload on any of the eight tabs stays there; Back and Forward change tabs; each part draws
only into its own tab's element, so no answer lands in another tab; no listeners or intervals are added by a tab
switch or a refresh (listeners 308 at every sample).

**If the owner's routing problem is none of these**, it would help to know: which tab, what was clicked, what showed
instead (blank, "Loading…", another tab, the right tab scrolled somewhere), and whether a reload fixed it. One guess:
before this branch a reload on Overview, People or Error reports showed "Loading…" with no tabs for as long as the
statistics took, which reads as a blank page.

## 5. What changed

Server (`cloud.mjs`, `server.mjs`):
- `snapshot(prefix)`: the store's list names each record's version (ETag); only a new or changed record is read.
  `accounts()`, `memberships()` and the links use it; calls at the same moment share one pass.
- `plansOf(subs)`: every account's level from those lists. The records are handed to `planOf` as its reads, so the
  levels are worked out by `planOf` itself, and nothing of the list goes into the minute's memory that sign-in and
  the players' gates read (review C111: the first version wrote them there, and a list asked before an account was
  deleted put the account back for a minute). A record the list could not read is read from the store, fresh
  (`planOf` says `readFailed` when that fails too).
- `/api/admin/stats` has an `ETag` (a hash of everything but the time of the answer) and answers 304; the admin lists
  go out packed (gzip) to a client that asks for it.

Page (`admin.html`):
- The statistics and the part of the tab that shows first, the other parts after.
- One request a part, a newer one stops the older, 45 s for a whole answer.
- Only the tab that shows is drawn; another is drawn when it opens.
- People, Error reports and Members keep each row under a key: a row that says the same keeps its elements; a row
  whose place changed is moved alone.
- The tabs' scroll, the tab links, the report box, as in section 4. The report's log leaves the page when its box closes.

Nothing an admin could see or do is taken away. Two things read differently: the counts in the other tabs come a moment
after the tab that shows, and "Updated 12:34" is the time of the last check when nothing had changed.

Added on the owner's request the same day: **several reports to one state at once** in Error reports (a box a
report, the head's box or Select all shown, one state control). `PUT /api/admin/errors { keys, state }`, at most 100.

## 6. Left

- **Show all** still costs 320 MB and more for 5,500 people, and rises between collections. The cure is to keep only
  the rows near the window in the page, which would end the browser's own find (Ctrl+F) over all rows: the owner's
  decision, not made here.
- **Draw** reads each entry at each open (1.4 s for 300). `draw.mjs` could use the same list; not touched here, as
  the draw itself reads its entries through the same function.
- **The first request after a server start** reads every record once: 5 s for 2,000 accounts at 30 ms. Over 45 s
  (some 18,000 accounts) the page would give up and ask again; the server keeps reading, so the second request is fast.
  That pass reads five kinds of record 16 at a time each, so up to 80 store reads at once beside the players'
  traffic, once after a start (the 6-hourly membership sweep makes the same pass).
- **The store's list** is trusted to show a write at once (S3 and Tigris say so within a region). A list that lagged
  would show the admin a level a moment old until the next refresh. It changes nothing a player gets: only the admin's
  answer is made from the list.
- **A record the store fails to give** is missing from the admin's lists (People's accounts with no play, Members)
  for that answer, and read again at the next; its level is still read from the store.
- The live site's real counts: the People, Members and Draw counts in the tabs would say how close this data is.
