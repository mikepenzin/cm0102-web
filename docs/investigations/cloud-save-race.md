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

**Two servers** (the preview beside the main site on one bucket, or a second machine) have no turns in common. The order that lost a save, S1 and S2 the servers:

1. S2, an upload: `HEAD saves/…` (free, or the version the page knew), for a new save also `LIST saves/…`
2. S1 writes that key: another upload, or a version brought back from the backup
3. S2: `COPY incoming/… to saves/…`, or `PUT saves/…`, with no condition: it goes over what S1 wrote, unseen

Closed on 23 December 2026 by a condition on the write of step 3 (`cloud.mjs` writeSave, placeUpload, moveFree): If-None-Match: * where nothing was, If-Match with the ETag looked at where a version was. Tigris documents both for PutObject and for RenameObject (tigrisdata.com/docs/objects/conditionals, /docs/objects/object-rename), not for CopyObject, so a direct upload is moved to its place. Still open:

- A store that does not move on a condition (the server asks once, `renameHonours`): the copy of a direct upload, one server's look and write against another's.
- Regions. Tigris: "When clients in more than one region send conditional writes to the same object, a precondition can evaluate against a stale state" (a global or dual-region bucket, /docs/buckets/locations). The main site runs in Frankfurt, the preview in Amsterdam. Both in one region, or a single-region or multi-region bucket, closes it.
- While one of the two servers still runs the code of before (the preview has this first, the main site later): that server's own look and write stay open (reviewer 4 ran the two side by side).
- Data sets: the turn only. Closed on 24 December 2026, with the tactics (which had no turn either): both are written with If-Match or If-None-Match. The last step of a direct data set upload now writes the bytes that the server read for its check, for a copy takes no condition.

**The live site has two machines in Frankfurt** (seen on 24 December 2026: one started, one stopped, which Fly starts when the first is busy), so this is not only about the preview. They are in one region, where Tigris keeps its word on conditions. The branch the live site ran on that day had none of the conditions yet: there a save, a data set or the tactics written on one machine between the other's look and its write is lost. That takes both machines awake and two devices of one account that send the same file within a few requests to the store.

**Can two servers still lose a save? (24 December 2026)**

- With the condition on the write, on a store that keeps it: no. Tried with a random delay before and after each request to the stand-in store, 360 rounds each of two servers with a direct upload, two servers with uploads through them, and one server with each. Each write over another device's version had looked at that version and had kept its copy (backup/…/replaced/).
- On a store that does not move on a condition, two servers and a direct upload: yes, in 61 of 720 of those rounds, in which both devices were made to send within 70 ms of each other. That is no measure of how often it happens to players. Uploads through the servers lost none there either (their write is a PutObject, with its own condition). Which of the two the real store is, the server's log says at its first check ("the store moves a file only to a free name" or "does not move files on a condition").

**Not known:** whether a player ever lost a save this way. Nothing in the server's log tells it.
