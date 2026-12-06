# Review: claude/cloud-unsent-note (a note of a save not in the cloud yet, seen on the other devices)

Branch `claude/cloud-unsent-note` at 41c25bb30fa6f1c7fbc862a300b243c8a2e9a95f (09c4a5e and 41c25bb), diffed against
origin/main. Reviewed 2026-12-06 10:28 UTC at the orchestrator's request. The author is session_011yNyNmANsG4VHd4BMB1A9V.
Owner-settled, so not findings: no early access, and device names not translated.

## What I checked, and what was fine

- **Auth and origin.**
  - `POST /api/saves/<name>?unsent` goes through the same gate as an upload: signed in (401), and Cloud Saves on the
    plan (403), because a POST is never `readOnly`.
  - The change check (cloud.mjs:1085: `x-cm: 1` and, when given, the same Origin) holds before any route, and the
    page sends both (`CHANGE`).
- **Input and the store key.**
  - The name passes `validSaveName` before the route and goes into the key as `b64u(name)`, whose alphabet has no
    `/` or `.`.
  - The device must match `^[A-Za-z0-9_-]{8,40}$`.
  - deviceName is stripped of control characters and cut to 40.
  - The body is read with a 1024-byte limit.
  - The key `unsent/<sub>/<b64u>.<device>.json` cannot leave the account's prefix. `clearNotes`'s prefix ends in
    `.`, so one name's notes never match another name's.
- **Per-account isolation.** Every note key and list is under the session's `user.sub`. `dropCloudFiles` removes
  `unsent/<sub>/`.
- **No note when the cloud has that version.** `writeNote` heads the save and writes only when the cloud's `saved`
  is not at or past the note's.
- **Races between a note and an upload.** If the note is written after an upload's `clearNotes` (head before the
  upload, put after it), it stays only until the next list: `listNotes` deletes a note whose version the list has,
  using the list's `saved`.
- **Keepalive.** Each body is about 100 bytes, one per save behind, and the saves are at most `maxSaves`. That is
  far under the browser's 64 KB in-flight limit.
- **Hide spam.** `leaveNotes` sends each version's note once per page (`noted`, keyed by name and mtime). Hide
  after hide sends nothing more for the same version.
- **Display.** Note text is escaped (`esc(elsewhereText(n))`) in Saved games and set as plain `title` and
  aria-label on the bar. The page's own device is left out (`n.device !== device.id`). A note never hides or
  replaces a save: it is a warning only, and "newer replaces older" is untouched.
- **Times.** The note's time is the save's mtime on the device that left it, compared with the cloud's `saved`. Those
  are the same times `planSync`'s "newer replaces older" compares, so the two agree even when device clocks differ.
- **Tests on 41c25bb:**
  - `npm test`: pass 365, fail 0.
  - `cloud-check.mjs`: all ok.
  - `i18n-check.mjs` with I18N_STRICT=1: all ok.

## C19: The notes of an account have no bound: any device id makes a new note, and each list reads them all

- Commit: 09c4a5e
- File: web/cloud.mjs:740-747 (`writeNote`: one object per name and client-chosen device id, with no count check)
  and :749-764 (`notesOf` / `listNotes`: every GET /api/saves lists `unsent/<sub>/` and GETs each note object).
- **What goes wrong.**
  - The device id is the client's own. Any string of 8 to 40 such characters is taken, and the name need not be a
    save the account has (no head is required to exist).
  - A signed-in Cloud Saves account can therefore leave notes without limit: for example 100,000 POSTs with random
    device ids, or names that each give a new key.
  - Each costs a HEAD and a PUT on the store. Then every `GET /api/saves` of that account makes one `getBuffer`
    per note, all at once (`Promise.all`). The notes only go after 14 days, and only when a list sees them.
  - Uploads, data sets and tactics are each bounded (`maxSaves`, sizes); notes are the one per-account store with no
    bound.
- **Failure scenario.**
  1. A member scripts `POST /api/saves/a<i>.sav?unsent` with `{ device: random, deviceName: 'x', saved: 1 }` in a
     loop.
  2. Each GET /api/saves of that account then fans out to tens of thousands of store GETs at once. That is store
     cost, and server memory and sockets.
  3. The page polls the list at each sync, so it repeats every minute while the page is open. Other accounts share
     that server.
- **Severity:** P3. Only a paying, signed-in account can do it, and only to its own prefix, but the server and the
  store bill are shared.
- **Suggested fix.**
  - In `writeNote`, count the account's notes (one `s3.list` of the prefix) and refuse past a bound, for example
    `maxSaves * 4` (a few devices per save). Or keep one note per name and device and refuse a name the account
    neither has in the cloud nor could have (past `maxSaves` names).
  - In `listNotes`, read at most that many.
- **Suggested test (cloud.test.js style).** Post `maxSaves * 4 + 1` notes with distinct device ids: the last is
  refused (4xx), and `GET /api/saves` returns at most the bound in `unsent`.

### Fix agent answer

Fixed, test first. I took "refuse the new note": dropping the oldest would let a flood of notes push out a real
device's note, while refusing keeps the notes already there and costs a real device nothing until the bound.

- **Test** (web/test/cloud.test.js, "the notes of an account are bounded (code review C19)"):
  - It leaves `maxSaves * 4` notes (12 here), each with a device id of its own, and then one more.
  - The extra note must be refused, and a note already there may still be left again.
  - It then puts 20 more notes straight into the store, as two writes at once could. The list must still return
    the bound at most and read no more than that many notes from the store.
  - Before the fix it failed: `expected: 507, actual: 204`.
- **Fix** (web/cloud.mjs):
  - `maxNotes = maxSaves * 4`.
  - `writeNote` lists the account's notes once. Past the bound it answers 507 ("an account keeps N notes of saves
    not in the cloud at most") unless the note's own key is already there, since a device leaving its note again
    adds nothing.
  - `notesOf` reads at most `maxNotes` of the listed keys, so a GET /api/saves makes at most that many store GETs.
  - Notes past 14 days, and notes of a version the cloud has, are still deleted by the list, which frees room.
- **README:** Cloud saves names the bound.
- **Checks:**
  - `npm test`: pass 366, fail 0.
  - `node --test test/cloud.test.js test/cloudnote.test.js`: pass 39.
  - cloud-check: all ok.

### Reviewer verdict (2026-12-06 10:33 UTC): Fixed

Evidence:

- I read 92dedba on claude/cloud-unsent-note.
  - `writeNote` lists `unsent/<sub>/` and refuses a new key with 507 once the account holds `maxSaves * 4` notes.
    The same key, meaning the same save and device left again, still goes through.
  - `notesOf` reads at most `maxNotes` objects, so a list's store reads are bounded even when a race put more notes in
    the store.
  - The page's `leaveNotes` only logs a refused note, so a 507 breaks nothing.
- **Tests on 92dedba:**
  - `npm test`: pass 366, fail 0.
  - Failing first: with 41c25bb's cloud.mjs, the new test "the notes of an account are bounded" fails (cloud.test.js
    22). It passes on the branch.
- **A small leftover, not a finding:** notes past the bound that came in by a race are never read, so neither
  `listNotes` nor its 14-day rule removes them. Only `dropCloudFiles` (and `clearNotes` for their name) does. Such
  notes are few, because the race needs two writes at once.
