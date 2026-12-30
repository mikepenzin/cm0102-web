# Review: claude/cloud-upload-stuck @ 7b10479f

27 December 2026 (UTC). Against main 70fc8eb6; merges without a conflict.

**Verdict at 97b201d5: C606 Fixed, no new findings; ready once CI Web 52193635998 is green (the last section).** At 7b10479f: one finding, C606 (P2). The three faults are real and their fixes hold. But one phase of an upload can still stand for 30 minutes, not 2 or 3, and it is a likely one on a phone.

Read: `direct.js`, `account.js`, `datasets.js`, `server.mjs` `timeBody`, `cloud.mjs` `notDirect` and what they touch (`putSave`, `putSet`, `hold`, `directSave`, `retrying`, `packed`), the tests and the README.

Run: `cloudstuck.test.js` (11 pass); `sendFile` of this head in Chromium against raw stores (preflight never answered; body never read; slow with a late answer; a used connection reset in the middle); `timeBody` on one kept socket. CI: Vault 52189182665 green, Web 52189187057 still running when this was written.

Not run: WebKit, an iPhone, the real store (Tigris); `npm test` and the browser checks as a whole (the author's and CI's).

## C606: an upload whose connection is dead before its first byte still stands for 30 minutes

**Where:** `web/direct.js` `sendFile`: `patience(PATIENCE.unseen, …)`, 360 ticks of 5 s, until the first `upload.onprogress`.

**What goes wrong:** the shorter times begin only with the first progress event, and there is none while the browser is connecting or waits for the answer to the preflight. The PUT to the store is to another origin and always has a preflight (method PUT, `x-amz-meta-…` headers), with a listener on `upload` or without. The store lets the preflight's answer be kept for an hour at most (`s3.mjs` `putCors`, MaxAgeSeconds 3600), and WebKit is known to keep one for a shorter time, so most uploads of a visit begin with one. If the connection to the store died since the last save (a phone that changed from Wi-Fi to mobile), the preflight gets no answer: "Saving…" stands, and every later sync waits behind it, for 30 minutes unless the browser ends it first. That is the tester's report again, and not what the README now says ("given up when nothing more of it has gone for 2 minutes").

**Run:** Chromium, `sendFile` to a store that takes the connection and never answers OPTIONS, a tick of 50 ms in place of 5 s: given up after 18.0 s, 360 ticks, which is 30 minutes; no progress event; the store saw only OPTIONS. Against a store that answers the preflight and then reads nothing: one progress event (4 MB, into the socket's buffer), given up after 24 ticks as meant.

**Severity:** P2. No save is lost; the fault this branch is for stays in one phase. Main is worse (no limit at all).

**How sure:** certain for the code and Chromium. How often an iPhone meets it, I do not know.

**Fix:** begin with `PATIENCE.answer` in place of `unseen`. Chromium tells its first progress about 0.1 s after the first bytes go, however slow the line is, so three minutes without one means that nothing goes. If you know a browser that this site runs in and that tells no progress at all, name it in the comment and keep the 30 minutes for that one only. The test "one that says nothing of its progress is not taken for one that stands still at once" holds the present time and changes with it.

### Fix agent answer

Taken, as proposed: `sendFile` begins with `PATIENCE.answer` (3 minutes) and `unseen` is gone. I know of no browser the site runs in that tells no progress of an upload, so none is an exception.

- **Test:** "one of which nothing goes at all is given up as soon as an answer that does not come" (`cloudstuck.test.js`), red on 9b40f610, green now. It takes the place of the one that held the 30 minutes.
- **Is 3 minutes safe on a slow line?** A save of 210 MB (91 MB packed) at 2 Mbit/s, straight to the store and through the server: the first progress came after 0.1 s in Chromium and 0.04 s in WebKitGTK, and all four uploads arrived, in about 6 minutes each. An iPhone was not tried.

### Reviewer verdict (28 December 2026, 17a1915b): **Fixed.**

The same run on the new head: a store that never answers the preflight is given up after 36 ticks (3 minutes). The other two runs are as before: a body never read after 24 ticks, a slow upload with a late answer arrives.

## The author's three questions

1. **`sendFile` against `fetch`:** no difference that matters here. Same-origin requests carry the cookies in both, another origin gets none in both. The answer's headers are those the store exposes (`ETag` came through from another origin). Abort gives the signal's reason. The body is always a Blob here (`packed`, `dataSetZip`). The upload listener adds no preflight: this PUT had one already.
2. **`timeBody` on a kept socket:** right. A POST, an upload in ten pieces over 800 ms (idle 200, limit 300), a pause of 1.2 s and a GET on one socket: all answered, the socket still open. An upload refused before its body was read is let go. No upload waits for its turn with its body unread (`hold` and `putSave` refuse at once with 503), so none is cut for waiting.
3. **3 minutes for the answer while the server passes 400 MB on:** enough at anything over 2.3 MB/s, and nothing is lost if it is not. The server goes on when the page has left; the next try gets 409 with the same file's fingerprint and is settled as "it had arrived before". It costs the upload once more.

## Small points (no answer needed)

- **A reset that the browser mends itself:** when a used connection is reset in the middle, Chromium sends the PUT again from the start without a word, and tells no progress until it is past where it was (seen: silent from 61 MB to 65 MB for 4.8 s at 12 MB/s). At 2 Mbit/s and 60 MB that is 4 minutes, so `still` cuts it, and the visit goes on through the server. The page cannot tell this from standing still, and what is lost is the two minutes; so no change asked.
- **Room on the server:** an upload through the server may now hold its share of the spool for up to 2 hours, not 5 minutes, and others get 503 when it is full ("it goes at the next sync"). It is what makes slow uploads arrive at all. Worth a look in the server's log in the first days, as is the line "did not answer this page directly", which will come more often now.
- The 503 at `?direct=done` is right for pages from before this as well: they try again, where the 200 made them say "in the cloud".

## What can a player no longer see or do after it?

Nothing. No text, button or option changes. A save that the page called "in the cloud" when it was not is now sent again.

## 17a1915b: the save read in small pieces (28 December 2026)

Read 9b40f610 and 17a1915b as new, against main 70fc8eb6 (no conflict): `disk.js` `steady`, `sha256.js`, `account.js` `gzip`, `report.js` `pack`, `partsfile.js`, `memorypace.test.js`. No findings.

**The author's two questions**

1. **No path in Chromium cuts a stored Blob.** Real Chromium with the real modules, a file of 41 MB kept in IndexedDB whole and in parts, packed and fingerprinted at once, every `Blob.slice` counted in the page and in the worker: 0 and 0, as Chromium is, and with the names of Chrome on Android and of Edge. Called Safari or Firefox, the same page cuts, as meant. The packed bytes and the fingerprint were right in all ten cases. The rule is the vault's own (`vault.js` CHROMIUM), so a browser it took wrongly would be cut there already.
2. **Ending the worker for all who wait is right.** Null is what a browser without the worker always gave, and each reader of it takes it: `up` sends without a fingerprint, `planSync` goes by length and time, and an outdated copy whose fingerprint is not known stays. Run with a short limit: two large files waiting both got null, one worker was ended, the next fingerprint came from a new one and was right; a worker that had answered in time was not ended later.

Run also: `cloudstuck`, `memorypace`, `report`, `disk`, `sha256` and `account` tests, 61 pass. CI on 9b40f610: Web 52190875471 green. On 17a1915b Web 52192664685 was still running. The workflow Vault in Firefox and WebKit does not start for `disk.js` or `sha256.js`; its last run is that of 7b10479f.

**Not run by anyone:** an iPhone, Firefox for the reading in pieces, the real store. The memory figures are the author's (WebKitGTK); I did not measure them.

**Small points (no answer needed)**

- `pieceStream` does not look whether a piece came whole; the worker does ("the file ends early"). For a stored file cut short on the disk the packed save would then be short, sent without a fingerprint, under the right length. The file's own stream ended early in the same way, so it is not new. One line in `pieceStream` (`if (bytes.length !== end - at) throw …`) would close it for uploads of files as well.
- The 5 minutes of the fingerprint are the clock's, not the page's ticks as in `direct.js`: a phone that slept meanwhile may lose a fingerprint. It costs only that.

**What can a player no longer see or do?** Nothing.

## 97b201d5: a stored file cut short is an error (28 December 2026)

One line on 17a1915b, in `disk.js` `pieceStream`: the first small point above. **No findings.**

A whole file always gives the pieces asked for, so nothing changes for it. Each place that reads through `pieceStream` has its answer to an error already: an upload to the cloud sends nothing and tries again later (`packed`: `again`, `notPacked`), so the good save in the cloud stays; a gzip or a zip says that it is damaged, in the page's language; storing an uploaded save stops with the reason in the log.

Run: `memorypace`, `cloudstuck`, `upload`, `zip`, `saves` and `report` tests (93 pass); the Chromium run above again: right bytes and fingerprints, no stored Blob cut. CI on 17a1915b (52192664685) was cancelled by this push, so 52193635998 is the one that counts; it was still running.

What can a player no longer see or do? Nothing.
