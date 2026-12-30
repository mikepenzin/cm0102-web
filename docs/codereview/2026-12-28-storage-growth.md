# Review: claude/storage-growth @ bd51d86b

28 December 2026 (UTC). Base: main 31cf351e. One commit.

**Verdict: ready once the Web CI is green. No findings.**

**Read:** the whole diff; `web/disk.js` whole; its callers (`account.js` gzip, `report.js`, `saves.js` storeSaveStream); `openDB` in `web/vault.js`; the page's end and return in `web/loader.js`; `web/direct.js` (what a stalled upload does).

**Run in WebKitGTK 2.52.6** (MiniBrowser with the author's features, a temporary folder of its own for each run, the real `disk.js` of main and of this head, a small server that takes the upload and says its hash):

| | main 31cf351e | bd51d86b |
|---|---|---|
| 4 uploads of 60 MB: left in WebKit's temporary folder | 241 MB | 1 MB |
| 3 uploads of 210 MB: left there | 631 MB | 1 MB |
| what the browser counts as used meanwhile | 399 to 840 MB | 0 MB |
| most memory of the tab, 90 MB packed with gzip | 183 MB | 233 MB |
| most memory of WebKit's network process, the same | 58 MB | 106 MB |

The bytes that arrived were the bytes that were packed, and no part stayed after `done()`.

**Also run:** 117 unit tests (tempfiles, saves, disk, vault, cloud, reports) pass. CI: Vault 52271009835 green, in WebKit and Firefox too; Web 52271006861: the cloud and the page checks still running when this was written, the other jobs green.

**Not run:** an iPhone; a full disk in a real WebKit (the author's unit test has it).

## The author's three questions

1. **Parts deleted under an upload; a suspended tab's lock.**
   - A tab whose process is stopped in the middle (SIGSTOP, as near to a suspended iPhone tab as this machine gets) keeps its lock. Another tab's sweep in that time took nothing, and the upload ended whole after the tab went on.
   - A browser closed in the middle: its 15 parts went at the next start.
   - If the parts are deleted under an upload all the same, WebKit does not fail it. It stands still until `direct.js` gives it up after 2 minutes, and the save is tried again later. Nothing is lost.
   - The one way I found to lose the lock with the tab alive is a return from the page cache. The site's page loads again there (`pageshow`, for `pagehide` always ends the engine), so it cannot happen today. See the small point.
2. **The storage closed by the browser in the middle.** I killed WebKit's network process, which holds the storage, during an upload. IndexedDB does not open again on that page ("Connection to Indexed Database server lost. Refresh the page to try again"), so files are packed in memory from then on. Main does exactly the same there.
3. **`openDB` from `vault.js`:** no import cycle, for `vault.js` does not import `disk.js`, by reading. With no `onBlocked` it refuses instead of waiting, and the file is then packed in memory.

## Small points (no answer needed)

- `holdTab` keeps its promise when the lock is lost: WebKit rejects the request with AbortError on a return from the page cache, and the tab would then work without a lock. `.catch(() => { holding = null; ok(); })` takes a new one at the next file. I tried it: the other tab's sweep then leaves the parts alone. It matters only if the page ever stops loading again there.
- What earlier visits left in WebKit's temporary folder stays; no page can remove it. A player who asks why the room did not come back should hear that.

## What can a player no longer see or do after it?

Nothing. The log has one line more, and Saved games' "this browser allows about … more" no longer falls with each upload.
