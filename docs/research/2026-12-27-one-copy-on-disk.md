# The game files on the player's disk: one copy, and what a nearly full disk does (27 December 2026)

Measured with Chromium 159 (JSPI and Asyncify), Chrome 136 and Firefox 162 on Linux, the real engine and game files unless said otherwise, one run each. The browser's
profile lay on a file system of its own in a file (`mkfs.ext4` on a sparse file, mounted, filled with `fallocate`), 64 GB large.

## 1. The browser kept every game file twice

The page puts the 764 game files (467 MB) into its own cache (`caches`, "kept" below). Chrome's HTTP cache kept each download too, as the server's answers say that they
never change. `web/onecopy.js` (`claude/one-copy-on-disk`) downloads a file with `cache: 'no-store'` where the page's own cache is going to keep it. MB on the disk after
the first visit, JSPI:

| Free before | HTTP cache, before | now | Kept by the page, before | now | Free after, before | now |
|---|---|---|---|---|---|---|
| 20 GB | 524 | 54 | 524 | 524 | 19,427 | 19,896 |
| 4.6 GB | 524 | 54 | 281 (`language.ldb` refused) | 524 | 3,901 | 4,127 |
| 4.2 GB | 524 | 250 | 244 (both refused) | 281 | 3,528 | 3,765 |
| 3.2 GB | 524 | 287 | 244 | 244 | 2,504 | 2,741 |
| 2.62 GB | 328 | 287 | 244 | 244 | 2,105 | 2,147 |

Firefox: its HTTP cache went from 281 to 7 MB. WebKit (Playwright's 26.6 on Linux, in CI): a plain download did not show up in its cache folder either, so whether Safari keeps a second copy is not known; every file was sent once and the next visit asked for none. The 54 MB that stay are the engine and the page. **A player who was here before keeps the second copy
until the browser throws it out**; the page cannot remove it, but it looks there first when its own cache lacks a file (`only-if-cached`; review C603).

## 2. Why not `no-store` for every download

Where the page's cache refuses a file, Chrome's second copy is what saves the download. How often the server sent the two large files (`language.ldb` 205 MB, `staff.dat` 38 MB):

| 3.2 GB free | First visit | Second | Third |
|---|---|---|---|
| Before | each once | `language.ldb` | `language.ldb` |
| `no-store` always | **each twice** | **each twice** | **each twice** |
| `onecopy.js` | each once | none | none |

At 2.62 GB it was the same, but for the third visit before the change (`language.ldb` twice). So the page first asks its cache to keep a made-up piece of 16 MB. Refused: the two large files come as before, and as
the small ones no longer fill the HTTP cache, it has room for both. The same with Asyncify at 4.2, 3.2 and 2.62 GB.

- **At about 4.2 GB the piece was kept and `language.ldb` was then refused:** it came twice at the first visit (205 MB more, once) and not at the next two.
- **After a day:** not waited for. The files may be used for a year by their header; what throws them out is other sites' downloads, and then the large ones come once more, as before.
- **An interrupted download** starts again from its beginning, before and now: Chrome asks for the rest (`Range`), and the server sends the whole file. If the server learns to answer
  `Range`, this change would have to let Chrome keep the part.
- **A start without a connection** needs the page's own copy, which is as before.

## 3. What Chrome refuses with less than about 4 GB free

A body that comes as a **stream** (a download is one) of 12 MB or more: "Cache.put() encountered a network error". 3.5 GB refuses and 4.3 GB keeps, on disks of 32, 64, 250 and 1,000 GB. The same
bytes given **at once** (an array, a Blob in memory) are kept: 80 MB at 3 GB free. So are parts of 4 MB (467 MB down to 1 GB free). `navigator.storage.estimate()` says nothing of it: 10 GB of room and
more. Firefox refused nothing down to 1 GB.

**Keeping the two large files there all the same was built and dropped** (`claude/large-files-kept`, reviewed in `docs/codereview/2026-12-27-large-files-kept.md`): a later visit's peak fell from 623 to 249 MB of memory, but
232 MB more on such a disk can take it under 2 GB, where Chromium deletes the whole storage, saves too, of a site that it promised nothing (C599). It would be right only with the browser's promise,
and few players have both that and so little room.

## 4. The update of 30 December: main `6430bdcb` beside the live `2cc642fa`

The whole browser profile, MB:

| | Live | Main | Main with `CM_ASYNCIFY_READS=all` |
|---|---|---|---|
| First visit, JSPI | 1,048 | 1,052 | |
| First visit, Asyncify | 1,065 | 1,071 | 1,070 |
| After a new game, Asyncify | 1,074 | 1,079 | 1,079 |

Saves are stored the same way (read in the code, not measured with saves). **After the update the old engine (50 to 59 MB) stays beside the new one until a game has run for a while:** the copy for a start without a connection moves to the
new release only once the Angular screens' files are in it, and those are fetched after a game has loaded (`loader.js` appFilesTaken, keepAppFiles). In the trial it was gone 40 s after a load (606 to 559 MB; the load's log line
was imitated).

**Can the old engine go earlier? Yes, as a later piece.** Not by moving the copy without the screens: a player without a connection would lose screens that they had (review C317). But the 27 files are 0.7 MB
in all: fetched with the rest of the copy, 15 s after the engine started and with the game at its start screen, the copy moves at once and the worker removes the old engine.

## 5. How to measure again

`web/test/onecopy-check.cjs` (a server in front counts what is sent; the page cannot tell a download from the HTTP cache). `2026-12-27-one-copy-on-disk/kept.mjs`: which sizes a browser keeps.
A folder's size: `Default/Cache` and `Default/Service Worker` in the profile. Playwright's browser keeps a smaller HTTP cache than a player's.
