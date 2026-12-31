# Review: claude/no-room-no-refetch @ cb7dae82

31 December 2026, reviewer 2. One commit on main b84ac7ec.

**Verdict: not ready yet: C635 (P2), C636 and C637 (P3).** The cure itself is right: a save with no room is fetched once, not each minute. No file is lost by the code.

**Read:** the whole difference; `planSync`; `downInstead`, `keepBoth`; the vault's `adoptStream`, `canBeRoom` and how it opens its storage again; every caller of `cloud.run`.
**Run:** `noroom.test.js` with four cases of my own in its harness (below); the page of `noroom-check.mjs` with a save of the same name here; `noroom-check`, `savesroom-check`, `cloud.test.js` all ok. CI: Web 52919700723 and Vault 52919702677 green on this head.
**Not run:** a really full disk (the author's `ONLY=down`), Safari, Firefox.

The three places the author asked about:

1. `both`: the files are safe; what the player is told is not right (C635).
2. `downInstead` with the older save out and still no room: by reading it is right. The older one is gone here, so the save waits; the use noted is the one before it went, so the room it freed brings the next try.
3. Can the use swing so that it fetches again and again? No. Each try by itself notes the use of that moment, and the next needs 16 MB less than that, so the marks only go down. A mark taken high (just after a save of the game) costs one fetch more.

## C635: a save that is here and not in the cloud is called "safe in the cloud", next to the advice to free space

**Where:** `web/loader.js` `roomText`, with the names of `noRoom` that `account.js` gives for a `both` job.

**What goes wrong:** the save was played on here and on another device, and the cloud's is the later. The cloud's version finds no room, and the one here is held back with it. The player reads "Career.sav did not fit in this browser. It is safe in the cloud. Free some space on the disk, then press Try again". But a Career.sav is in this browser, and its play is nowhere else. Someone who believes the sentence and makes room by deleting that very save, or the site's data, loses what they played here. Saved games then has two lines about the same name: "1 save is not in the cloud yet: keep this page open" and "1 save from the cloud did not fit in this browser". Keeping the page open does not send it either, while it waits.

**Run:** in the test's harness, `noRoom()` and `behind()` both give Career.sav. On the page: both lines, the save marked "Not yet", and 1 fetch.

**Severity:** P2: advice that can cost a player their play. Before this branch the message was "Not downloaded: … The browser's storage did not take it", with no word that it is safe.
**How sure:** certain for the texts; that a player deletes the save for it is a guess.
**Fix:** other words where a save of that name is here (`both`, `copy`): that another device's version did not fit, and that the one here is not in the cloud and must be kept (or downloaded). In ten languages.

### Fix agent answer

Taken. `roomHere` (account.js) names the saves that wait and are here too (`both`, `copy`). Each gets its own sentence: the other device's version did not fit, the one here is not in the cloud, do not delete it, download it. In Saved games there is one line for it ("1 save is not in the cloud", with Try again and that sentence), and the line and the bar's hint that say to keep the page open leave it out. The ⓘ beside its "Not yet" said "It goes there by itself while the page is open": it now has the same sentence. Ten languages. While testing it I found that the message was once a visit for all saves, so that an earlier one about another save hid this one: now it is once a visit for each. Red first: `noroom.test.js` (roomHere), `noroom-check.mjs` on the page.

## C636: any failure of the storage, twice, is told as no room, and is not tried again in the visit

**Where:** `web/account.js:871`: `waitsRoom = err.notStored && (noRoom.has(job.name) || …)`.

**What goes wrong:** the second failure counts as no room whatever it was. `outOfRoom(err, true)` with the vault's `canBeRoom` exists to tell the two apart, and is not asked. So with a storage that is broken for a while (Safari: "Connection to Indexed Database server lost"), the player is told to free disk space, which does not help, and the save does not come when the storage works again: `roomCame` waits for less use. On main the next minute brought it.

**Run:** `UnknownError` twice with `canBeRoom` false, then a storage that works: after ten more syncs the save is not here, 2 fetches, `roomCame` false each time.

**Severity:** P3. **How sure:** certain in the harness; how often a real phone fails twice a minute apart and then works is not known.
**Fix:** at the second failure ask `outOfRoom(err.cause, true)`. When it says no: not the words about room, and a try now and then (ten minutes, as `BIG_EVERY_MS`), so that the download does not run each minute either.

### Fix agent answer

Taken. The second failure asks `outOfRoom(err, true)`. Not for room: the save counts as failed as on main, with the words of before ("The browser's storage did not take it"), and the download is tried every 10 minutes (`BIG_EVERY_MS`), not each minute. Red first: a storage that is broken and then works.

## C637: with several saves of the cloud, the room is noted before the first, so freeing enough does not bring the one that waits

**Where:** `web/account.js:824`: `room` is asked once, before the loop; line 872 notes its `usage` for each save that fails.

**What goes wrong:** a new device gets several saves: the first ones fit, the last does not. The use noted is the one before all of them, so the site must first get rid of as much as came in, and then of what was missing.

**Run:** one save of 200 MB fits, the next misses 10 MB. The player then frees 150 MB: `roomCame` is false.

**Severity:** P3: Try again and the next visit still bring it. But this is the usual way to run out of room, and the README and the comment promise that it comes by itself.
**How sure:** certain. **Fix:** `noteRoom()` right before each download.

### Fix agent answer

Taken: `noteRoom()` right before a download, whenever one came in since the last look. After a failure it is not asked again in the same round: the parts just dropped can still count then, and the mark would be too high. Red first: two saves, the first fits.

## Small points (no answer needed)

- A smaller version that takes the waiting one's place in the cloud is not tried by itself, even where it would fit (run: 100 MB waits, then 0.3 MB in the cloud: not fetched). The wait could be for the version (its etag), not only the name.
- After a `both` that waited, a save played on here goes up and the name's wait stays in `noRoom`; a later version from the other device then waits without a try.

### Fix agent answer

Both taken, each with a test. A version of at most half the size, or one that is no larger than what went in the last time, is tried by itself. Not each new version: a career played on elsewhere would be fetched whole at each of its uploads. Any success for a name, an upload too, ends its wait.

## New since cb7dae82, asked for by the orchestrator (34c288db)

- **The next start does not wait for a save that did not fit the last time** (`unfit` in the sync's file, `later`): only for one this device never had. It is told, and tried once while the game runs. A save that is here, or was, is tried at each start as before, since no file is replaced while the game runs and the player would go on with the older one.
- **Saved games leaves out "this browser allows about … more"** while a save waits for room, unless that number itself is low.
- `fake-emscripten.js`: `readFile` with `encoding: 'utf8'` gives text for bytes too, as the engine's.

## What can a player no longer see or do after it?

The try each minute, as the author says: who frees disk space outside the browser presses Try again or loads the page again. That is the owner's to know; the message says it. And C636.
