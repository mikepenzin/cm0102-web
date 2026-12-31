# claude/large-files-kept @ c8f76c11: the two large game files kept in parts

27 December 2026 (UTC). Reviewer 2. Two commits on 9df26e4e. **Verdict: not ready.** C599 can cost a player every save in the browser. C600 and C601 need an answer, C602 is small.

The idea works: the parts are kept where the whole file is refused, a copy kept whole is used, the way back reads what is there.

Read: the whole diff, `gameparts.js`, `retry.js`, `partsfile.js`, `vault.js` (put, openForGame, readForGame), the start, `download`, `roomForSaves`, `writeFolder` and `leaveStored` in `loader.js`, `sw.js`, the research note.
Run: the cases below, main 9df26e4e beside this head, with the real server, game files of the real sizes and the stand-in engine. Chromium of Playwright 1.63.
Not run again: the author's checks (CI Web 52024361035, green at its second try, and Vault 52024363086, green). Not tried: Safari, an iPhone, a real Chromebook, the real engine.

## C599: 232 MB more on a nearly full disk, and Chrome deletes the saves

**Where:** `web/loader.js` `download` (`inParts`), `web/gameparts.js` `keepStream`. The research note names it under "Seen on the way, not changed".
**What goes wrong:** Chromium deletes the storage of a site it promised nothing when less than 2 GB (or 10 %) of the disk is free. This change stores 232 MB more on exactly the devices with less than 4 GB free. A device that today stays just above the limit goes below it, and the saves go with the game files. The next visit stores the 232 MB again, so it can happen again.
**Run:** the full Chromium, its profile on a disk of its own of 40 GB, a 46 MB save in the vault, no promise (`persisted()` false), one visit with the game on and nothing else done. The two rows differ only in `CM_GAME_PARTS`:

| 2.62 GB free before the visit | Free with the game on | The saves |
|---|---|---|
| off (as main) | 2.13 GB | there after 400 s |
| on (this branch) | 1.90 GB | **gone after 290 s**, with the page open |

One run of each. From 2.12 GB both lose them (1.63 and 1.40 GB free with the game on), so the change moves the line by the size of the files. In a browser with other sites' data Chromium takes the sites used longest ago first, so not every such player loses the saves.
**Severity:** P1, lost saves. **How sure:** sure of the run; how many players are between the two lines is not known.
**Fix:** the page can tell. The start already knows whether the browser gave the promise (`storagePromise`), and a refused whole file is the sign of less than about 4 GB free. With no promise and that sign: do not store the parts, read them into memory as today. With the promise, or with room, store them. A check for it: the run above, by hand like `lowdisk-check.cjs`.

## C600: one refused write, and for 30 days the device downloads 232 MB a visit and cannot start without a connection

**Where:** `web/loader.js` `roomForSaves`, `hadNoRoom`, `barred` in `download`.
**What goes wrong:** the handoff says that this is what happens to such a device today. That holds only below 4 GB of free disk in Chrome. A write is refused for want of room on others too: an iPhone, Firefox, or a Chrome whose allowance for the site is used up. Those keep both files today. After one refusal, also one that passes, each visit for 30 days downloads 232 MB (mobile data too), holds them in the tab's memory, and does not start without a connection.
**Run:** a disk with room, both visits complete, then one folder write refused with QuotaExceededError:

| | Next visit | Then with the server gone |
|---|---|---|
| main | 0 MB downloaded | the game starts |
| this branch | 232 MB downloaded | **"A game file did not load. Failed to fetch"** |

On an iPhone the memory matters most: these files in the tab's memory are what made iOS close it (report 7ksrt3). That part is read, not run.
**Severity:** P2. **How sure:** sure of the table; the iPhone from the code.
**Fix:** saves first is right, the 30 days are not. At the next visit store the files again when there is room for them and for the largest save (`spaceState` in `saves.js` already works that out). What remains, a player who loses the start without a connection for a time, is for "Needs the owner".

## C601: a large file read again from the server stays in the tab's memory, in every browser

**Where:** `web/retry.js` `gameFileBlob` (`readWhole`, `BytesFile`).
**What goes wrong:** main made a Blob of it, which the browser keeps outside the tab. Now it is always bytes in the tab, though only Chrome with little free disk refuses the Blob. `vault.js` keeps what it was given (`node.vaultBlob`) until the page goes. This path is the one for WebKit's NotFoundError (the iPad of 7 December), where memory is shortest.
**Run:** `gameFileBlob` with 195 MB and `fresh`, Chromium, after a collection: the tab's process has 91 MB on main and **293 MB** here.
**Severity:** P2. **How sure:** sure in Chromium; WebKit was not measured.
**Fix:** where parts are kept, stream it into the cache and give `keptFile`. Otherwise the Blob as before, and bytes only when the Blob is refused.

## C602: one part cut short stops every start

**Where:** `web/loader.js` `oneFile`: `(await keptFile(...)).stream()`.
**What goes wrong:** `bigKept` looks only whether the parts are there, `keptFile` also at their sizes and gives null. With the files read into memory (`reads=memory`, or `webkit` in a Chrome without JSPI) the start then stops with "Cannot read properties of null (reading 'stream')", at each visit, and Start again does not help.
**Run:** part 3 of `staff.dat` cut to 1,000 bytes: visits 2 and 3 both stop so.
**Severity:** P3: rare (a browser that crashed as it wrote). A whole file cut short stops main's start too.
**Fix:** null counts as not kept: download it.

## The red page-check, "without a connection (a flight)"

I do not think that this branch caused it, but I have no proof of the cause.
- The text it showed is the one that stands in `index.html`. So `loader.js` had not run in that tab, nor any code of this branch: one of the page's scripts did not come.
- With one script (`polls.js`) refused, or never answered, the page shows that same text and gives no `pageerror`. The check listens only to `pageerror`, so its line had nothing to say.
- 25 rounds of that part here, with other work on the machine: none stuck.

Suggestion: let that case print the requests that failed and those still open. Then the next red run names the file.

## Small points (no answer needed)

- `server-settings.txt` has `main CM_GAME_PARTS=on`. The file itself says that a change on "main" is the owner's decision, so it belongs in the report to the owner.
- The wait in `put` (15 s) looked safe to me: a page that leaves by itself after 15 s asks first about a save that only the tab has, and closing the tab asks too. The player hears of a refused save 15 s later than today.
- The two tabs: only the tab that has the turn downloads and stores, so I saw no way for them to meet at the removal.

## What can a player no longer see or do after it?

Start without a connection, after a refused write (C600). In the worst case, their saves (C599).
