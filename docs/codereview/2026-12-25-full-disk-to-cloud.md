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

### Fix agent answer

**Fixed**, with your order and one plan for this, C560 and the finding below: see "One order, and its cases". The test runs whole devices against the
real server (`web/test/cloudorder.test.js`, the first two), was red with every upload first, and is green now.
I took your fix as it is; I know no better one. Its two open ends are in the table.

## C562: The check for C560 can pass without testing it

- Where: `web/test/smalldisk-check.cjs`, `upCase` at 20 MB: it starts the headless shell, and does not ask whether the storage was emptied.
- Run: on my machine it is green with the order of before too, 2 of 2; four more runs with its log show the storage whole. With `channel: 'chromium'` the order of before fails, 3 of 3.
- Severity: P3 (a check, nothing a player sees). How sure: certain here; on the author's machine the shell did empty it.
- Fix: that case in the whole Chromium, and a line that says whether the storage was emptied, so that a run without it does not count as a pass.

### Fix agent answer

**Fixed.** The 20 MB case runs in the whole Chromium and has a line of its own: the storage was emptied, or the case fails. Three runs of three:
emptied, and the small save in the cloud. With main's code the same check fails (emptied, the small save not there).

## The three questions

1. **The last free places:** right as it is. The newest new saves keep them.
2. **A never-sent save not before a smaller changed one:** right.
3. **All uploads before the downloads at the start:** no, that is C561.

## Small points (no answer needed)

- By reading: the jobs "kept twice" and "set aside" also send a save under a new name, and `places` does not count them. With one place left an older new save can now take it before them. The copy then stays in this browser, and the page says that the cloud is full.

## What can a player no longer see or do after it?

The career from another device at the start, in the case of C561. Nothing else.

---

# From the owner's outside reviewer, on 27fcbfea: a conflict at a full cloud

> Reserve cloud space for conflicting saves too. The new order lets a small new save take the last available slot before a newer career's conflict is
> resolved. keepBoth() can then overwrite the original even if uploading its other-device copy returns 507. Require a successful copy upload (or a
> verified server backup) before replacing the original, and keep the conflict pending across retries until then. Test with one free slot, a
> conflicting career, and a restart.

### Fix agent answer

**Right, and fixed.** It covers the "small point" above too.

- **What went wrong:** `keepBoth` wrote the cloud's etag into the state, tried the copy, and sent the save here whatever the answer was. With no place for
  the copy, the other device's career was then only in this browser. A sync cut in between did the same at the next start, as an ordinary change.
- **Now** (`overCopy`): the copy goes up first. Where it has no place, the save here goes with `x-over`: the server copies the replaced version to its backup
  before it writes, and refuses (409) when that copy fails. Refused, the save waits. `beside` in the state names the copy until it is in the
  cloud, over a restart too, so there is no second "(other device)" and no unkept overwriting.
- **Places:** the conflicts have theirs before new saves do.
- **A 507 is no longer tried again** after 3 and 10 s: the start of the game waited 13 s for the same answer.
- **The player reads** (ten languages): "{name} was also saved on another device. That version is kept as {other}, but only in this browser: the cloud holds {n}
  saves at most. Remove one from the cloud, and it goes up." It does go up by itself then. The server's own line does not come on top.
- **Older than this branch: yes.** With no place left, main (53086981) and the live code (39fe15d7, which has the same `keepBoth`; tested) do it as well. With one place left it
  takes a new save that is newer than the career (main and live fail these tests, `cloudfull.test.js` on the live branch). Live has no server copy (`writeOver` came later), so the live form, `claude/full-cloud-conflict-live`
  from 39fe15d7, leaves the save here waiting until the copy is in the cloud or the player deletes the copy.
- **Data sets:** not concerned; `datasets.js` keepBoth looks for a safe copy already (C500).

# One order, and its cases

Small saves up; down what another device changed of the saves here; kept twice and set aside; large saves up; down what is new; last, new saves without a place.

| Case | What happens | Test |
|---|---|---|
| A large unsent save never gets through, a newer career on another device | the career comes down first; the upload fails after it | `cloudorder.test.js` 1 |
| The same, "Start without them" | the same | 2 |
| One free place, a small new save, a conflict, three starts | the other device's version has the place, the small save waits | 3, 10 |
| No free place, three starts | the server keeps the replaced version, once; one copy here; one message | 4 |
| No free place, the sync cut in the middle | nothing went over; the next start ends as above | 5 |
| No free place, the server cannot keep the version | nothing goes over, over three starts, one copy; it ends once the server can | 6 |
| A place is made | the copy goes up by itself | 7 |
| The player deletes the copy before the end | it does not come back; the server keeps the version | 8 |
| The order itself | as above | 9 |
| Disk nearly full, a small unsent save beside a large one | the small one is in the cloud before the storage is emptied | `smalldisk-check.cjs`, 20 MB |
| **Open:** disk nearly full, a **large** unsent save, a download at the start | can be lost, as on main | none |
| **Open:** a save **under 20 MB** that never gets through | ends the sync before the downloads (C561 for a small file) | none |

## What can a player no longer see or do after it?

With a full cloud, the "earlier" message in the case of a conflict (it was wrong there: the other version is the later one). Nothing else.

---

# claude/refused-copies (from main a1663c28): C563 and C564 on the main form

The orchestrator asked whether copies pile up here too. **Yes, where the server refuses** (it cannot copy the replaced version to its backup): each play on the
other device then brought one more whole copy, "(2)", "(3)". Where it does not refuse there is one, as before.

- **Fix:** as on `claude/full-cloud-conflict-live`. The waiting copy, as it came (`besideAs`), is replaced at a start by the later version, once that is
  stored whole (`down` with `was`: a copy that changed meanwhile stays). While a game runs the save waits for the next start.
- **An unreadable copy** (C564): nothing is lost here, for the server keeps the version or refuses. But a new copy could take the name of an unreadable save
  and go over its record (**C565**). `keepBoth` and `setAside` now leave those names; the list of taken names is one function (`takenNames`), used by the
  third place too, which had it right. Tests, red first: `cloudorder.test.js` and `preview.test.js`.
- **In the same visit** (asked for by the orchestrator after the review of 219cf4e9, where the career waited for the next start): after a cut sync, with the other device
  playing on and a game running here, the later version comes in as a second copy. It and the career go up at once. The copy of before is not sent, is not told
  as waiting, and goes at the next start (`outdated` in the state, `dropOutdated`); played on here, it is a save like any other. One such copy at the most: only when the
  server refuses again **and** the other device plays on once more in the same visit does the career wait for the next start. The page's "It goes up in a minute" is
  not true in that case alone.
- **Tests:** `cloudorder.test.js`, three red first; the one for a copy played on here was green before. Random sequences: 240 on the first head, and
  330 with the reviewer's `2026-12-26-refused-copies-fuzz.mjs` on the last: no version lost, two copies at the most, both careers in the cloud at the end.

## C570: the player deletes the later copy and keeps the earlier; the next start deletes the earlier one too

(The finding is on `claude/code-review`, commit a613631e.)

### Fix agent answer

**Fixed**, with the reviewer's fix. The note names the later version (`later`), and the outdated copy goes only while that one is here or in the cloud's list;
otherwise the note is dropped, and the copy is a save like any other and goes up. Saved games stops saying that it goes as soon as the later one is deleted.

- **The mark** has a text of its own in ten languages: "A later version of this save is kept beside it. This one is removed at the next start, unless you save it again
  in the game." The word at the mark stays "Only here", which is so.
- **Tests, red first:** `cloudorder.test.js` (the later copy deleted, with and without a sync after it; the later copy only here and unreadable) and `info.test.js`.
- **Random sequences** with the reviewer's script, begun with this case, deleting from the cloud too, and with the rule that a copy the player kept, or a later play from it,
  is somewhere at the end: 190, nothing lost. 290953bd loses such a copy in 2 of 80.

# claude/outdated-copy-identity (from main 2ff2b223): the owner's outside finding on C570's fix

`isOutdated` and `dropOutdated` trusted the later copy's name alone. Deleted, and its name given to another career (here or in the cloud): the next start deleted the
earlier copy, the last one of that game.

### Fix agent answer

**Fixed.** The note keeps the later version as it came (name, size, time, fingerprint). The earlier copy goes only when that very version is here, its fingerprint read again
from the file, and the cloud has no other version of its name. In every other case the note is dropped, and the copy is a save like any other and goes up:

- the later copy deleted, played on, renamed, or not to be read (also when it is safe in the cloud: before, that was enough);
- its name given to another career, here or in the cloud; also while the later copy is still here, as the cloud's would take its place in the same sync (found by the random sequences);
- a note of before, with the name alone or none; a version without a fingerprint, or a browser that cannot work one out.

The cost: at times one more copy than needed. The mark in Saved games follows the same note. It does not read the file: with another career of the very same size and
time (to the millisecond) it would say "goes" until the next start, which keeps the copy.

**A second fault of the same kind, older, found on the way:** `beside`. After a cut sync the other device's version waits here as a copy. Deleted and its name reused, or
played on, that name still counted as the copy: the career went over the other device's version, and the server was not asked to keep it (where the copy is only deleted, it is).
Now the copy has to be as it came (`besideAs`, with the fingerprint) in the plan, in `overCopy` and when a save has gone up; else the server keeps that version 30 days.
`remove` also forgets the fingerprint of a deleted file.

- **Tests, red first:** `cloudorder.test.js`, 12 for the outdated copy, 6 for `beside`, and the plan's.
- **Random sequences** (`2026-12-26-name-reuse-fuzz.mjs`): 135, nothing lost. Main 2ff2b223 loses the last copy of a game in 5 of 50.
