# Another device's save written over unseen (cloud saves, 23 December 2026)

**Seen:** cloud-check.mjs waited 60 s, once, for "the other device's version kept, this one's refused" (Cut 2001-09-01.sav), and went on with failures. It looked like a sync that stands still. It is not: the page had nothing left to wait for. It had already taken the other device's version for its own, and its log says so: `Cut 2001-09-01.sav: up (changed here)`, where a save changed on both sides is `kept twice`.

**What went wrong (web/cloud.mjs, the last step of an upload, ?direct=done):** the server checks that the cloud still has the version the page knew (head), copies the upload into its place (copy), removes the upload (delete) and tells the page the version now in the cloud (head).

1. Another device's save that lands after the copy and before the last head: the page is told that device's version as its own. Its next save finds nothing changed and goes up over the other's. No "(other device)" copy, no message.
2. Another device's save that lands after the check and before the copy (through the server: before the write): it is written over at once.

Either way the other device's save is gone from the cloud under that name. In that device's browser it stays until the game is started there again: its record says the save is in the cloud and unchanged here, so the cloud's version (this device's) then replaces it (account.js planSync, "changed in the cloud, not here"). What may be left are the browser's own older copies of the save (from before this one). The time in between is a few requests to the store, more when the store is slow. It takes two devices of one account that send the same save name within that time.

**Shown:**
- `web/test/cloudrace.test.js`: the page's own sync on two devices, the real server, the stand-in store. The second device's sync starts right after the nth store request of the first one's upload, for every n. On the code before: lost after head, copy and delete (direct), after head (through the server), after copy and delete (two servers).
- cloud-check.mjs with 1.5 s put between the copy and the last head: the code before fails with the very lines of the first sighting, and with "both versions" of Harbour City; the code after passes whole.

**Fix (the server only; the page is unchanged):**
- the page is told the version that was written here (the copy's own ETag), unless the store still has that very file (then the store's word, as before);
- the check and the write of one file take turns in the server (`inTurn`), so the second device is told `changed` and keeps both.
- Data sets have the same steps and got the same fix; the test covers saves.

**Left open:** two server machines have no turns in common, so the second case stays possible between them: the preview beside the main site (one bucket), or a second machine of the main site. A copy on a condition (If-Match on CopyObject) would close it; Tigris has not been shown to honour that. (Bringing a file back from the backup does not need it: Tigris documents a rename with If-None-Match, `cloud.mjs` moveFree, 23 December 2026.) An upload through one server that looked (head, then the list of a new save) before a version is brought back through the other, and writes after it, still goes over the version brought back: the time between those requests, milliseconds; `web/test/restorerace.test.js` prints where.

**Not known:** whether a player ever lost a save this way. Nothing in the server's log tells it.
