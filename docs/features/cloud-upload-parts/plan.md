# A large save goes to the cloud in parts, and goes on where it stopped: the plan

Plan only, 28 December 2026; nothing is built, and nothing is built before Wednesday's version is live. Read from `claude/cloud-upload-stuck` at `97b201d5`,
which goes out with that version; this plan builds on it. No player's data and nothing of the live store was read.
The first part is for the owner. The rest is for the builder and the reviewer.

## In short, for the owner

- **The problem.** A large save goes to the cloud in one piece. When the connection breaks at 90 percent, it begins again at nothing. On a phone that is
  the usual case: the screen locks, the player opens another app, Wi-Fi changes to mobile data. A save of 210 MB (about 91 MB packed) needs 6 minutes without a
  break at 2 Mbit/s, 12 at 1.
- **What a player gets.**
  1. **The save goes in parts of 8 MB.** After a break only the part that was on its way is sent again: at most about half a minute at 2 Mbit/s. This also holds after the
     page was closed and opened again, as long as the save has not changed.
  2. **A percentage:** "Saving… 43%" in place of "Saving…".
  3. **The screen stays on** while a large save goes up and the player is looking at the page, so a phone does not cut its own upload.
  4. **A download from the cloud that stands still** is given up after 2 minutes and tried again. Today it can stand for ever.
- **What Wednesday's version does already:** an upload that stands still is given up and tried again. It still begins at nothing.
- **What it does not promise.** An iPhone stops a page that is not in view. The save then waits, and goes on when the player comes back.
- **What can a player no longer see or do?** Nothing goes away.

### What you must decide

1. **The percentage and the screen that stays on: for everyone at once, or for Club Legends first?** *My advice: everyone at once.* They repair something
   players have already. But a player notices them, so by our own rule it is your call.
2. **May we try the parts once in the real store before we build?** With a made-up file, removed afterwards. *My advice: yes.* The preview and the main site share
   that store, so I do not do it without a yes. Without it we learn only at the end whether the store does what its documentation says.

## 1. The steps, and what each costs

The times are for an agent's work with its tests, without the review. The measure is `claude/cloud-upload-stuck`, a change of about the same kind as step 1: about an hour and a half from
the question to the reviewed head, most of it waiting for uploads on a slow line. Together 5 to 6 hours. (My first word to the orchestrator was 2 to 3; that was too low.)

| Step | What | Time | Alone useful? |
|---|---|---|---|
| 0 | The trial in the real store (section 5) | half an hour | decides whether step 2 is built as written |
| 1 | The direct way is not off for the whole visit after one break; a limit for a download that stands still | 1 hour | yes |
| 2 | Upload in parts, going on after a break and after a reload | 3 hours | yes, the main one |
| 3 | The percentage, in ten languages | 1 hour | yes; also without step 2 |
| 4 | The screen stays on | half an hour | yes |

*Recommended order:* 0, 1, 2, then 3 and 4 together. Steps 1 and 2 touch the sync of saves, so each goes to the preview first, for at least a day, with one large save from a real iPhone and one
from an Android phone.

## 2. Upload in parts (step 2)

### The idea

The store takes a file in parts (S3 "multipart upload"): begin, send each part with its own signed link, finish. Tigris lists every one of these calls as supported, the list of parts already there
too ([S3 API](https://www.tigrisdata.com/docs/api/s3/)). The bytes still go straight from the browser to the store.

**Going on after a reload needs no copy on the phone.** The page packs the save again and works out the fingerprint (SHA-256) of each part. A part whose fingerprint is the one noted when it was sent is
not sent again. This works because a browser packs the same save into the same bytes. Measured on 28 December 2026, 200 MB, Chromium 159 and WebKitGTK 2.52: the same parts at each of three
runs, with pieces of 4 MB and of 1 MB, with pauses, and after a reload. Chromium's bytes are not WebKit's, and an update of the browser may change them; then the fingerprints differ, and the upload begins again.
It never mixes two packings. Packing again took 2 to 3 seconds here; a phone was not measured.

**It also needs less memory.** Today the whole packed save is held (on the disk where the browser can, else in memory) before the first byte goes. In parts, only the part on its way is held.

### The page (`direct.js`, `account.js` `up` and `send`)

1. The fingerprint of the save first, as its metadata goes with the first call. (Today it is worked out while the save is packed.)
2. `POST ?direct=parts { rawSize, saved, base, sha256 }`: the checks of `?direct=put`, then `{ key, upload }`.
3. Pack (`steady(blob)` through `CompressionStream`), cut into 8 MB. For each part: its fingerprint; the same as noted: skip; else ask for a link (`?direct=part { key, upload, n, size }`) and
   send it with `sendFile`, which already knows when it stands still. Then note `{ n, sha, size }`.
4. One part at a time at first. Two at once would hide the pause between parts on a fast line, but doubles what a break costs.
5. A part that breaks is tried again as a request is today (`retrying`), then at the next sync, a minute later.
6. `POST ?direct=done { key, upload, base, over }`.

- **The note** goes into `state.saves[name].sending`, which exists for this very purpose (size, time and fingerprint of the version on its way): `{ key, upload, parts, at }` more. It counts only for the same version of the
  save, less than 20 hours old.
- **Only for large saves:** raw size over 32 MB. Smaller ones and data sets (48 MB at most, zipped) go in one piece as now.
- **Too large:** the packed size is not known at the start. The page stops when the parts pass the limit (`limits.packed`) and says so as today (`tooBig`).
- **The way through our server** stays as it is, in one piece, for a network that blocks the store.

### The server (`s3.mjs`, `cloud.mjs` `directSave`)

- `s3.mjs`: begin (with the metadata), list parts, finish, abort, list unfinished; `presign` with a part's query.
- **The page is not trusted for the parts.** At `done` the server asks the store for its list of parts and finishes with that. The number of a part is at most 51 (400 MB in 8 MB, and one), its size is signed into its link, and the
  key must be the account's own (`incomingOf`). After finishing, everything that `done` does today runs unchanged: the size, the save's header, the version (409), the count (507), its place.
- **A link for each part,** asked for when it is sent: 15 minutes for 8 MB is enough from about 0.08 Mbit/s up. Today one link has to last for the start of the whole file.
- **Unfinished uploads must be cleaned up by us.** They are not files yet, so `s3.list('incoming/')` does not show them. Two places need the new call: the sweep of uploads older than a day (`sweepIncoming`, every 6 hours), and **the deletion of an account** (which
  empties `incoming/<account>/`), or parts of a deleted player's save would stay behind in the store. A test for each, failing first.

### Older pages and a way back

- An open page of the version before asks for `?direct=put`, which stays.
- A new page on a server without the parts gets 400 at `?direct=parts` and sends in one piece. So either side can be taken back alone.
- `CM_DIRECT=off` turns the parts off with the rest.

### What could go wrong

| Risk | What stops it |
|---|---|
| Parts of two versions of a save in one file | The note holds the version (size, time, fingerprint); another version begins anew. After finishing, the server checks the save's header as today; the fingerprint in the metadata is the page's own word, as today |
| The store has a part that the page did not note (the answer was lost) | It is sent again; the store keeps the last one of a number |
| `done` answered, the answer lost | As today: 409 with the same fingerprint, "it had arrived before". The finish itself, asked twice, must be harmless: a test |
| The ETag of a file sent in parts is not the MD5 of its bytes | The server uses ETags as names of versions, not as MD5. To look at: `trimReplaced`, which takes two copies with one ETag for the same version, and whether a copy on the store keeps such an ETag |
| Two tabs send the same save | Each has its own `upload`; the version check at `done` lets one through, as today |

**Looked at and left out:** packing each part as a file of its own, which would need no packing again. Several gzip files one after the other are not read by the browser's own unpacker: both Chromium and
WebKitGTK refused two in one (tried on 28 December 2026).

## 3. The small ones

- **The direct way after a break (step 1).** `turnOff` in `direct.js` sends everything through our server for the rest of the visit after one lost connection. That is meant for networks that block the store. New rule: off only when
  nothing has gone to the store in this visit; when something has, the connection is simply bad: try again directly. Off lasts 10 minutes, not the visit.
- **A download that stands still (step 1).** `request` limits the time until the headers come, not the body. The readers of a cloud save (`account.js` `down`, `downloadCloudSave`) and of a data set (`datasets.js` `fetched`) get the same patience: no
  bytes for 2 minutes, counted in the page's ticks, is a lost connection. What happens to the save that is here does not change.
- **The percentage (step 3).** `sendFile` hears the progress already; the parts give it across the whole save. The size of the packed save is not known until its end, so the share is that of the *raw* save packed and sent so far. It never goes
  back in one try. In the Cloud column of Saved games, in the bar's line, and at the start ("Saving {name} ({i} of {n})"). New texts in all ten languages; the column is narrow on a phone, so `screens.mjs` in German, Dutch and French.
- **The screen (step 4).** `leaguespart.js` `screenOn` does it already for adding leagues: move it to a file of its own and use it in both. Only while a save over 32 MB is on its way, the page is in view, and for 20 minutes at most, for the battery. Safari has it from
  iOS 16.4, a Home Screen icon from 18.4 ([Can I use](https://caniuse.com/wake-lock), [Safari 18.4](https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes)); elsewhere nothing changes.

## 4. Checks

- **Unit tests** against the stand-in store, which has to learn the parts first (`test/fakes.mjs` `fakeS3`): a break in part 7 of 12 sends 7 to 12 and no more; the same after a reload; a changed save begins anew; a changed packing begins anew; a page that names a wrong number, size or key
  is refused; the sweep and the deletion of an account leave no unfinished upload; a server without the parts; a lost answer of `done`.
- **Real browsers on a bad line,** Chromium and WebKitGTK, 210 and 600 MB at 1 and 2 Mbit/s: a break every minute, a line that dies, a reload in the middle. Today's result for the comparison: with a break every minute it cannot arrive, as each try begins at nothing. The scripts of
  `claude/cloud-upload-stuck` were not kept in the repository; a check `upload-check.mjs` should be, with a small save, in CI.
- **Memory** in WebKitGTK, as in `web/README.md` ("The tab's memory while a save goes up"): 610 MB more for a save of 210 MB now. The goal is under 400.
- `cloud-check`, `setsync-check`, `smalldisk-check`, `notkept-check`, `page-check`, the languages, and phones on the preview.

## 5. The trial before step 2

One made-up file of 20 MB under `incoming/`, in three parts, from a small script with the site's own store settings. To find out:

1. Does a browser get through with a part's link (CORS as it is set now)?
2. The smallest part. Amazon wants 5 MiB, except the last ([limits](https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html)); for Tigris I found no number.
3. Does the move to its place (`RenameObject`, with its condition) work for a file made of parts, and is the metadata kept?
4. Does a copy on the store keep the ETag?
5. Do unfinished uploads show in the list, does abort remove them, and does Tigris remove or bill them on its own? I found nothing on that.

If 3 fails, `placeUpload` has its way by copy already. If 1 fails, step 2 cannot be built like this, and steps 1, 3 and 4 still can.
