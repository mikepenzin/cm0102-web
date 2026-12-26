# The large game files with little free disk (26 December 2026)

**The question.** Some browsers do not keep `language.ldb` ("Cache.put() encountered a network error", a Chromebook, 4 December 2026). At
which free space does each browser refuse which size, and does it take the same file in parts, as the saves are kept? Marks: **[M]** measured here.

## The answer

- **With less than about 4 GB of free disk Chrome keeps no single file of 12 MB or more**, in its cache or, as a Blob, in its database. 10 MB went in. The disk's
  own size makes no difference (32, 63, 250 and 1,000 GB). Chrome's `estimate()` does not show it: it still names 10 GB of room or more. **[M]**
- **The same bytes in parts of 4 MB are kept in both, down to 1 GB free, 467 MB of them too**, and are there after a new start of the browser. **[M]**
- **Firefox 162 refuses neither way**, down to 1 GB free. **[M]** Safari was not measured.
- Two game files are that large: `language.ldb` (195 MB) and `staff.dat` (37 MB). Such a player downloaded 232 MB again at every visit, and the tab held them in
  memory.

## 1. What the storage takes [M]

`kept.mjs`: a page of its own, the browser's profile on a file system of its own in a file (`mkfs.ext4` on a sparse file, mounted, filled with `fallocate`, so the
machine's own disk is not filled). Chrome 136 and 159, Firefox 162, Linux.

| Free at the start | Chrome: a whole file in the cache | Chrome: 195 MB as one Blob in the database | Chrome: 195 and 467 MB in parts, cache | 195 MB in parts, database |
|---|---|---|---|---|
| 8 and 6 GB | all sizes to 195 MB | yes | yes | yes |
| 5 GB | all sizes to 195 MB | no (by then 4 GB were left) | yes | yes |
| 4.3 GB | 12 to 195 MB | | yes (195) | |
| 4, 3.5, 3, 2.5, 2, 1.5, 1 GB | to 10 MB; 12, 16, 20 MB and more refused | no | yes | yes |

Chrome 159 at 5, 3 and 1.5 GB, Chrome 136 at all of these; not every size was tried at each. Firefox at 6, 4, 3, 2 and 1 GB: everything was kept (it packs what it keeps, and the test's bytes pack
well, so its "used" figures are low). Storing 195 MB at 6 GB free took 0.4 s whole and 0.7 s in parts in Chrome, 1.0 and 1.3 s in Firefox; reading it 0.2 and 0.2 s, 1.0 and 1.1 s.

## 2. What was built (`web/gameparts.js`, `claude/large-files-kept`)

- **A game file over 8 MB goes into the same cache in parts of 4 MB**, as it comes, in every browser. The cache and not the database: the other game files are there, and the
  saves' database stays as it is.
- **A copy kept whole before stays and is used.** Nothing is downloaded again, and no parts are stored beside it. A file is kept when all its parts are.
- **Saves come first.** When a write of a save (the vault) or of the user folder finds no room, the two files leave the storage, once a visit, and the write tries again 3 and 12 s later. That device
  does not store them for 30 days; it reads them into memory, as before.
- **The way back:** `CM_GAME_PARTS=off` (`web/deploy/server-settings.txt`), whole as before; parts that are there are still read. An older page does not know the parts: it removes them and
  downloads the two files once.
- **A file that is gone in the middle of a game** comes from the server as it did. With little free disk Chrome does not make a Blob of a large download either
  ("Failed to fetch"), and the game stopped on its own box (`Setup..cpp 1672`): now the file is read as it comes, into memory (`retry.js`).

## 3. With the real engine and files [M]

One run each. Chromium 159, JSPI and Asyncify (`CM_ASYNCIFY_READS=all`); the tab's memory at most, MB.

| | First visit, main | here | Later visit, main | here | Downloaded at a later visit, main | here |
|---|---|---|---|---|---|---|
| 2.5 GB free, JSPI | 874 | 545 | 623 | 249 | 232 MB | 0 |
| 2.5 GB free, Asyncify | 1,230 | 687 | 712 | 261 | 232 MB | 0 |
| 20 GB free, JSPI | 757 | 481 | 249 | 250 | 0 | 0 |
| 20 GB free, Asyncify | 1,126 | 398 | 262 | 271 | 0 | 0 |

A new game (JSPI): 888 on main and 723 here at 2.5 GB free, 723 and 732 at 20 GB. The first visit's download took as long (3.1 to 7.1 s on this machine, the order of the runs mattering more). The first visit's peak is lower as the page no longer reads
a second copy of the body beside the one the cache takes. Firefox 162, 2.5 GB free: 493 and 481 at the first visit, 391 and 435 at a later one (at another moment: while it reads the files), nothing downloaded in either.

The files taken out of the cache at the start screen, then a new game (`drop.js`), 2.5 GB free: it reaches its first news in both engines.

## 4. Seen on the way, not changed

- **The page's copy for a start without a connection is not kept either** with little free disk ("not kept for a start without a connection: NetworkError"): the engine is one file of 48 to 56 MB. Such
  a player cannot start without a connection. The same parts would do.
- **Chromium deletes the whole storage of a site** that it promised nothing when the disk is under 2 GB or 10 % free (`web/test/lowdisk-check.cjs`). These files make such a disk 232 MB
  fuller. The page cannot see the free space, so it cannot leave them out for that.

Check: `web/test/largefiles-check.cjs`; `web/test/gameparts.test.js`, `web/test/retry.test.js`, `web/test/vault-check.cjs`.
