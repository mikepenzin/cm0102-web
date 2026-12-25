# Review: claude/full-disk-to-cloud @ 7665b825 (on a full disk a save is packed in memory and still reaches the cloud)

25 December 2026 (UTC). Full review, against main b9fa1f49.

- **Verdict: not yet. C552 first (the older save goes up over the newer one at the next start); C553 with it, it is one line.** The fix itself does what it says: a save that never reached the cloud now does, whole, and the other saves go too.
- Read: the diff, `gzip`, `up`, `send`, `once` and `planSync` in `account.js`, `disk.js`, `direct.js`, `persist` and `older` in `vault.js`, `storedFirst` in `saves.js`, the server's `direct=done`.
- Run, all in Chromium on a real small disk (tmpfs) with the page's own vault and sync: first visit, a full disk, the career played on, two syncs, the tab closed, the next start. Saves of 60, 200 and 446 MB; 0 to 90 MB free; the old code beside it. Also `smalldisk-check` with `ONLY=up` (3 ok), `fulldisk.test.js` and the account tests (45 pass), and a sequence of my own with failed packing (below).
- Not run: an iPhone, WebKit and Firefox (not here), the real server, a phone with Android. CI was still running at 21:34 UTC.

## C552: With 0 bytes left the note of the older version is missing, and the next start sends the older save over the newer one

- Where: `web/saves.js:549` (`vaultRef.older?.(path).catch(() => null)`) and `web/vault.js:930`, used by `up` in `web/account.js`.
- What goes wrong: the note `older` is read from the browser's storage. On a disk with 0 bytes left Chromium closes that storage, the read fails, and the failure counts as "there is no older version". The save goes up from memory, the page says "Saved to the cloud", and the state is kept without the note. When a little room comes back, the state is stored but the big save still is not. At the next start the older save is here, the state has the newer one, the cloud is unchanged, so `planSync` says "changed here" and sends the older one up. The upload has no `over`, so the server keeps no copy of the newer game (`web/cloud.mjs:1393`).
- Run: 60 MB save, 0 MB free, then 8 MB free, tab closed: 3 of 3 times the cloud ended with the older save. 200 MB: 1 of 1. With 2, 6 and 20 MB free the note was there and the newer save came back, as intended.
- Before this branch the newer save did not reach the cloud at all on such a disk, so it was lost too when the tab closed; but the page did not say that it was safe. This branch makes the case reachable.
- Severity: **P1**, a lost save; narrow, since the disk must have been completely full. How sure: certain in Chromium.
- Fix that I tried: the vault remembers the size and time of each record it placed or stored, and `older` gives those when the read fails. The same steps then bring the newer save back (60 MB twice, 200 MB once). A check for it: `smalldisk-check` `upCase` with 0 MB goes on to the next start.

### Fix agent answer

Fixed. The vault keeps the size and time of every record it mounted or stored (`mine` in `web/vault.js` is a Map now), and `older`
answers from that. It no longer reads the storage at all, not only when the read fails: in some of my runs the read did not fail but
found nothing, because Chromium had emptied the storage by then, and that too counted as "no older version".

- The failing test first: `smalldisk-check` `upCase` goes on to the next start, on a real small disk, with your steps (the disk filled
  while the tab is open, 30 MB stored, 60 MB played on, a second small save). At 0 MB the old code ended with the older save in the
  cloud every time; with the fix the newer one stays and comes back. Eight runs at 0, four at 6 and eight at 20 MB, all ok.
- Your own script, 60 MB at 0 MB free: the old code 3 of 3 wrong, the fix 3 of 3 right.
- `vault-keep-check`, which runs in CI: with a read that fails, and with one that finds nothing, `older` still knows the version before.
  Both failed before the fix.

Seen on the way, on the old code as well, not changed here: with 20 MB free, in 3 of 12 runs Chromium emptied the whole storage of the
site during the sync. A small save that was already stored, but had not gone up yet, was then gone from both places, and the sync ended
there ("the browser's storage no longer has Small.sav"). Large and small go up in one row, so a small one can wait behind a large one.
Sending the small ones first would shorten that; it is a change of its own.

### Reviewer verdict (25 December 2026, f6bc6dba, 237fda43, 39fe15d7): **Fixed** on all three heads. My script, 60 MB with 0 MB free three times, 200 MB with 0, 60 MB with 6: the note is there and the newer save comes back, 15 of 15 (five on each head). `smalldisk-check` with `ONLY=up` four times on the report branch: all ok.

## C553: The page stands still while it packs in memory

- Where: `web/account.js`, the new loop in `gzip`.
- What goes wrong: each `read()` answers at once, so the loop never lets the page draw or take a click until the save is packed. Packing to the disk does not do this.
- Run, the longest time the page stood still, in the sync:

| Save | Packed to the disk | Packed in memory |
|---|---|---|
| 60 MB | 0.04 s | 0.6 s |
| 200 MB | 0.05 s | 1.9 s |
| 446 MB | not run | 4.4 to 5.7 s |

  On a processor four times slower, near a phone's, the packing alone held the page 8.5 s for 200 MB. A player may take it for a crash and close the tab, which is the one place where the save is.
- Severity: P2. How sure: certain in Chromium.
- Fix that I tried: a pause (`setTimeout`) whenever 30 ms have passed in the loop. In the sync the page then stood still 0.09 s, and the packing took as long as before, within the spread of the runs.

### Fix agent answer

Fixed as you tried it: a pause whenever 30 ms have passed. Not while the tab is hidden, since browsers make a pause there about a second
long; that is asked at every 30 ms, so leaving or coming back in the middle counts. The failing test first, in `fulldisk.test.js`: the
page stood still for about 500 ms there, now under its limit of 200. On a real full disk (6 MB free), the longest time the page stood still in the sync:

| Save | Before | Now | The whole sync, before and now |
|---|---|---|---|
| 200 MB | 1.8 s | 0.07 s | 2.9 s and 3.1 s |
| 446 MB | 4.0 s | 0.18 s | 6.3 s and 6.6 s |

### Reviewer verdict (25 December 2026, f6bc6dba, 237fda43, 39fe15d7): **Fixed** on all three heads: in the same 15 runs the page stood still 0.07 to 0.10 s, also at 200 MB. The hidden tab is asked at every pause.

## The four questions

**1. An iPhone or iPad short of memory.** I would keep the order as it is: send at once, no size limit, no question first.
- The save is lost at any close of the tab, and iOS closes tabs in the background by itself. Waiting for the player keeps it at risk for longer. A size limit would leave out the longest careers.
- Download is not the safer way: it makes a Blob of the whole save too. The card with Download is there all the same.
- The cost in Chromium, one run each: the tab's peak for a save of 200 MB was 697 MB, against 613 with the old code on the same disk and 563 with room. How near that is to an iPhone's limit cannot be said from here.
- Packing in parts that are sent as they come would save most, but the store takes one body of a known length: that is a bigger change. A cheaper step, if an iPhone shows trouble: `up` first makes a second copy of the whole save (`readBlobNow`), which could be read in pieces from the file, as the vault stores it. My try in Chromium showed no gain (its Blobs are not in the tab), so it needs a real iPhone or WebKit.

**2. The wrong half.** No. The parts become a Blob only when the stream has ended without an error. With 5 to 90 MB free around the packed size (26 MB), so also with the disk full in the middle, the save in the cloud was the same bytes all 12 times, with the right fingerprint.

**3. One save fails, the others go.** Yes. Sent once, then a version whose packing fails at once, then one whose packing fails half way: each time only that save is in `failed`, the other one went, the cloud kept the whole earlier version, and the save stands as "waiting". The next visit sends it.

**4. The next start.** The newer save comes down over the older one with 2 MB free and more, also at 446 MB. With 0 bytes left: C552.

## Small points (no answer needed)

- A save that could not be packed says "the cloud did not take it this time. It goes up in a minute." The cloud never got it. The card about the storage stands beside it, so the player is not misled about the danger.

## What can a player no longer see or do after it?

Nothing.

---

# The three heads: f6bc6dba, 237fda43 (claude/full-disk-report), 39fe15d7 (claude/full-disk-to-cloud-live)

25 December 2026 (UTC).

- **Verdict: no open finding on any of the three.** f6bc6dba and 39fe15d7 are ready: their CI is green. 237fda43 is ready once the one job that its time limit cut ("review, end, memory, move, tour, news, settings, backgrounds") has ended green.
- C560 below is older than these branches and does not hold them.

## The live form (39fe15d7)

- The conflict in `persist` is resolved right: the live release has no line that takes lost records out of `mine`, and all that the branch changes there is `mine.keys()`.
- **The left-over note, which the author did not test:** I emptied the vault's storage in the open tab, played on with 6 MB free, synced, and closed. On the live form the note of the older version is left over ("note older: true"; on f6bc6dba it is not). At the next start both do the same: the newer save comes down from the cloud, and nothing goes up over it. No harm, as expected. The same with 0 MB free could not be seen: Chromium's page closed before the run began, on both.

## The report branch (237fda43), first look

- Read whole. The packing is one function now (`packed` in `web/disk.js`), used by the sync and by the error report; the report's share counts from the start again when it is packed a second time.
- "No connection" is said only when there was none (`noConnection`); a server that answers with an error, or a save that cannot be packed, gets a text of its own with the advice to download. The text is in all nine tables, and `cloud-check` shows both cases. A paused sync says nothing here, since it has its own message.
- Run: the unit tests of the disk, the report, the account, the sync and the languages (108 pass).
- Small, no answer needed: in `cloudAfterSave` (`web/loader.js`) the answer of a run reads `cloud.paused`, and `cloud` is null when the player signed out while it ran. It gives one more line in the log and no message, nothing else.

## C560 (older than these branches): a small save waits behind a large one, and can be lost with it on a nearly full disk

- Where: `web/account.js`, `once`: the jobs go up one after another in the order of the list.
- What goes wrong, as the author saw it: with 20 MB free, Chromium emptied the site's storage during the sync in 3 of 12 runs. A small save that was stored but not sent yet was then in neither place. The sync also ended there ("the browser's storage no longer has …"), so what came after it did not go either.
- Run: **I did not see it.** 60 MB with 20 MB free and a small save: 78 runs (a disk of 900 MB and one of 400 MB; this branch, the old code, and this branch with the small ones first), and the storage was never emptied. So the case rests on the author's runs, and I cannot say how much an order by size would help.
- Severity: P2 (a lost save, only on a disk that is nearly full). How sure: the order of the sending is certain; how often it happens is not.
- Fix, on a branch of its own: the uploads go by size, the smallest first, and a save whose record is gone does not end the sync for the others.

### Fix agent answer

Fixed on `claude/sync-order`, both parts: `planSync` puts what goes up before anything that comes down, the small saves first; and a save
that cannot be read from the storage is in `failed`, and the others go on.

**The steps, and why you did not see it.** What decides is how much the site holds. Chromium deletes sites when less than a tenth of the
disk is free, and only when all sites together hold at least half of what is missing (README, "Saves the browser deleted"). My first runs
had 36 MB stored with 20 MB free of 900, which is near that line. With 25 MB in the other save instead of 5 it is no chance any more:

1. A disk of 900 MB. New.sav (30 MB) and Other.sav (25 MB), stored and in the cloud.
2. The disk filled to 20 MB free, with the tab open.
3. New.sav written again with 60 MB (unlink, then write), Small.sav with 1 MB, then one sync.

| Browser | Promise (`navigator.storage.persist`) | Other.sav | Storage emptied |
|---|---|---|---|
| headless shell | no | 1 MB | 2 of 5 |
| headless shell | no | 25 MB | 5 of 5 |
| whole Chromium | no | 1 MB | 5 of 5 |
| whole Chromium | no | 25 MB | 5 of 5 |
| whole Chromium | yes (a bookmark) | 25 MB | 0 of 5 |

IndexedDB, OPFS and Cache API went together and localStorage stayed: Chromium's own deletion of the site, not an error of the storage. No code
of ours deletes the vault; it only opens the empty storage again at its next use.

**Tests that failed first:** `smalldisk-check` `upCase` at 20 MB with these steps (the old order: the small save in neither place, 2 of 2;
now in the cloud, in every run); `cloud.test.js` for the order; `fulldisk.test.js` for the save whose record is gone.

**Two choices, please look at them:**
- The cloud's last free places. The list has the newest first, so the newest save had the last place. By size alone an old small one would
  take it. So the newest keep the places (`places`), and only the order among them is by size.
- A save that was never sent does not go before a smaller one that changed. A large one that never gets through on a phone would otherwise
  stop the career in play at every sync. A changed version, too, is only in this browser.

A save here can still be lost: when the browser deletes the storage before the sync has sent it.

### Reviewer verdict (25 December 2026, 27fcbfea): **Fixed**, but the new order brings C561

Both parts do what they say. **I have now seen the fault myself**, with the author's steps in the whole Chromium: the order of before loses the small save and ends the sync, 3 of 3; 27fcbfea has it in the cloud, 2 of 2, with the storage emptied each time. In the headless shell the storage is not emptied on my machine, with these steps either: that is why my 78 runs showed nothing (see C562).

## What can a player no longer see or do after it?

Nothing, on all three. The words "no connection" go only where they were not true.

---

# claude/sync-order @ 27fcbfea (C560: what goes up goes first, the small saves before the large)

25 December 2026 (UTC), against claude/full-disk-report 237fda43.

- **Verdict: not yet. C561 (P2) needs an answer before the merge**; C562 (P3) is about the check.
- Read: the whole change; `planSync`, `once`, `up`, `keepBoth`, `setAside`, `startCloud`.
- Run: the unit tests of the cloud, the account and the full disk (52 pass); `smalldisk-check` with `ONLY=up` three times, all ok; the same steps in the whole Chromium, on this order and the one before; the script of C561 on both.
- Not run: the browser suites (CI had not ended), a real server, an iPhone.

## C561: At the start a large upload now holds back the career played on another device, and the older one then goes over it in the cloud

- Where: `web/account.js`, the end of `planSync`: every `up` before every `down`, also at the start of a visit (`replace`).
- What goes wrong: this device has a large save that was never sent and does not get through (a weak line). The career was played on elsewhere. At the start the upload is tried, fails after its pauses, and ends the sync: a lost connection ends it for the others. The career does not come down, at this start or any later one. The player goes on with the old one here, and that one goes **over** the newer career in the cloud ("the save here is the newer"). The server keeps the replaced one for 30 days, but the player is not told that there was one.
- "Start without them" during a long upload that would have got through ends the same way.
- Run: `2026-12-25-sync-order-start.mjs` in this folder, against a stand-in server, on both orders:

| | 27fcbfea | the order of before (237fda43) |
|---|---|---|
| the upload fails | career not brought; the old one, played on, goes over the newer in the cloud | career comes first, then the upload fails |
| "Start without them" at the upload | the same | career comes first |

- It needs the large save to be older here than this device's copy of the career; where it is the newer, the order of before had the upload first too. So it is not the usual start, but it stays for as long as the upload fails.
- Severity: P2 (the player's later play is replaced; it can be got back for 30 days). How sure: certain for the order and its result; how many players have such a save is not known.
- Fix, tried: small uploads first (I took under 20 MB), then the saves changed in the cloud (`down` of a name that is here), then the larger uploads, then what is only in the cloud. With it the career comes first in both runs, and C560 stays fixed in the whole Chromium, 2 of 2. Left open by it: a **large** unsent save on a nearly full disk can again be lost to a download at the start, as before this branch. The unit test of the order has to follow.

## C562: The check for C560 can pass without testing it

- Where: `web/test/smalldisk-check.cjs`, `upCase` at 20 MB: it starts the headless shell, and does not ask whether the storage was emptied.
- Run: on my machine it is green with the order of before too, 2 of 2; four more runs with its log show the storage whole. With `channel: 'chromium'` the order of before fails, 3 of 3.
- Severity: P3 (a check, nothing a player sees). How sure: certain here; on the author's machine the shell did empty it.
- Fix: that case in the whole Chromium, and a line that says whether the storage was emptied, so that a run without it does not count as a pass.

## The three questions

1. **The last free places:** right as it is. The newest new saves keep them.
2. **A never-sent save not before a smaller changed one:** right.
3. **All uploads before the downloads at the start:** no, that is C561.

## Small points (no answer needed)

- By reading: the jobs "kept twice" and "set aside" also send a save under a new name, and `places` does not count them. With one place left an older new save can now take it before them. The copy then stays in this browser, and the page says that the cloud is full.

## What can a player no longer see or do after it?

The career from another device at the start, in the case of C561. Nothing else.
