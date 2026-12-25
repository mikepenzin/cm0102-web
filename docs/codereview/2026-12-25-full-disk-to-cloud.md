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
