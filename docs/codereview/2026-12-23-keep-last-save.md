# Review: claude/keep-last-save (the present code first: main @ 0de7b57d)

Date: 23 December 2026 (UTC). The branch is not pushed yet. This is the reviewer's own look at the code it will change, before reading the author's explanation. The review of the branch follows here.

**Result: the fault is real (C292), and the same function has a second one (C293).**

**Read:** `web/vault.js` whole; the callers in `web/loader.js`, `web/saves.js`, `web/account.js`, `web/editor.js`, `web/datasets.js`; `src/recomp_rt/win/files.c` (delete, rename, older copies); the game's save, 0x82e430.

**Run:** `vault.js` of main in Chromium with a real IndexedDB and a small stand-in for the engine's file system. After each step a new vault was opened on the same storage, to see what the next visit would find.

**Not run:** the real engine in the browser. That a round can come in the middle of a save is from the code (`rt_web_yield` and `rt_web_breathe`, `src/recomp_rt/host/web.c`).

## C292: a save's old version leaves the storage before the new one is in it

**Where:** `web/vault.js`, `persist()`: the last loop removes each record that no file points at, also when the file that replaces it was skipped in this round.

**What goes wrong:** for a while the browser holds neither version. If the tab closes or crashes then, the save is gone, unless it is in Cloud Saves or in an older copy.

| Case | What the next visit finds |
|---|---|
| Save Safely on (the default): temp file, delete, rename; a round within 1.5 s | no save |
| Save Safely off: the game deletes the old save first (0x82e62d), then writes; a round before the new file exists | no save |
| the same, a round while the new file is open, also a forced one (tab hidden) | no save |
| the new file changes while it is being stored (`if (!parts) continue`) | no save |
| the old one is removed, then the storage is full for the new one | no save, and it stays so |

**How likely:** with a round every 2 seconds, 31 of 40 saves over a file had a time with no stored save, each about 2 seconds, plus the time to store the new one. So most saves over a file open the gap. Losing the save also needs the tab to end in that time. That is rare on a computer and less rare on a phone, where iOS has closed the tab after a save before.

**Severity:** P1 (a lost save). **How sure:** certain for the vault; the timing with the real engine is not measured.

**Fix:** the old record stays until the new version is whole in the storage, in every case of the table. A save the player deletes must still go, also just after it was saved over.

## C293: with older copies on, the first save of a visit overwrites older copies with a newer one

**Where:** `web/vault.js`, `persist()`, its first loop, and `rekey()`.

**What goes wrong:** the game moves copy 2 to 3, copy 1 to 2 and the save to copy 1. `rekey()` writes a record under its new name without first moving the record that is still there. After a new visit the files are in the order of their names, so the save can go first.

**Run:** X = v4 with copies v3, v2, v1; a new visit; X saved as v5. Stored: X = v5, and copies 1, 2 and 3 are all v4. v3 and v2 are lost. With a name in small letters (career = v3, copies v2, v1; saved as v4), copies 1, 2, 3 are v3, v2, v2: v1 is lost. Later saves of the same visit go right.

**Severity:** P2. Save backups is off in the browser unless the player turns it on; the save itself is right. **How sure:** certain.

**Fix:** move the record that holds the target name first, as `adopt()`, `adoptStream()` and `copy()` do, or move all of them in one transaction.

## The other places where a stored save is replaced

| Place | Result |
|---|---|
| Upload and cloud download over a save (`adopt`, `adoptStream`) | right: one write replaces the record; a download cut halfway leaves the old save (run) |
| The save editor (`copy`, then `adopt`) | right: the save keeps its name throughout (read) |
| Bring back another device's version | right: it comes in under another name (read) |
| "(main site)" rename of the cloud sync | a rename writes the new name before the old one goes; right for a stored save (read) |
| Delete in Saved games | goes, as it should, also just after a save over it (run) |
| Data sets | an edit keeps the old record until the new one is stored (read) |
| The PC file | nothing is brought back from it by itself; the player uploads it, as above (read) |

---

# Review of the branches: claude/keep-last-save-live @ 0a5878a8 and claude/keep-last-save @ 5f52f3c7

Date: 23 December 2026 (UTC). The live one against ba81dd921, the other against origin/main. `web/vault.js` is the same file in both.

**Verdict: neither is ready. The storage part is right: C292 and C293 are fixed in both. But C295 (P1) must be fixed before either goes out: a member's newest save in Cloud Saves is written over by the older one at the next start. C296 and C297 (P2) belong to the owner's choice that the old version stays where there is no room.**

**Read:** the whole difference of both; the sync's plan and its upload (`account.js`), the engine's save flag (`season.c`, `host/web.c`), every place of the page that deletes or renames a save.

**Run, in Chromium with a real IndexedDB:** my cases A to N of the first review, and three more: records of whole files (older pages made them) renamed by a save with older copies on, two tabs, parts left over. Each with the new page reading what the new one wrote, the page of ba81dd921 reading what the new one wrote (the way back), and the new page reading what that one wrote. A real small disk (700 MB, a save of 40 MB) with 60 MB and with 25 MB free. The page's own cloud sync against a small server with a state. The live page with a storage that refuses. The author's `vault-keep-check.cjs`.

**Not run:** Firefox and Safari's engine, which this machine does not have. At this point the CI job for WebKit was green on 5f52f3c7 and running on 0a5878a8; Firefox was queued on both. WebKit on Linux is not an iPhone: one save on a real iPhone, and one in Firefox, before it goes live.

### Reviewer verdict on C292 and C293 (23 December 2026): Fixed (0a5878a8, 5f52f3c7)

Of 40 saves at random moments, 31 had no stored version for about 2 seconds before; now none. Save Safely off, a round while the file is open, a forced round, a file that changes while it is stored, a full storage: the old version is there each time. The older copies keep their own bytes. A deleted save stays deleted. Both pages read each other's records.

## C295: a new save that is only in Cloud Saves is written over by the old one at the next start

**Where:** `web/account.js` `planSync`, the case "changed here" (`!cloudChanged`), which this change now reaches. Both heads.

**What goes wrong:** a member saves; the browser's storage has no room, so the old version stays there and the new one goes to Cloud Saves. The sync's state (`.cloud-sync.json`) now names the new version. The tab closes. At the next start the browser has the old version, the state the new one, the cloud the new one. The plan sees a file here that is not the one it sent, and a cloud that has not changed, and takes the old file for a change made here: it sends the old version over the new one. The new one is then nowhere. On the main branch no copy is kept either: the server keeps a replaced version only when the page sends `over`, and this job does not.

Today the save is missing from the browser after such a visit, so the sync brings the new one down. The card on main still promises this: "In Cloud Saves: it comes back at the next start."

**Run:** `createCloudSync` of each head, v1 synced, v2 saved and sent, then a new visit:

| The next visit finds | The cloud after its first sync | The browser |
|---|---|---|
| no save (today) | v2 | v2 |
| v1 (this change) | **v1**, "up (changed here)" | v1 |

The same with and without fingerprints.

**Severity:** P1, a lost save: every member whose storage has no room, and any other failure of the storage. **How sure:** certain for the sync; I did not run it in one piece with a full disk and the real server.

**Fix:** the sync must know that the file here is the version before the one it sent. The time alone is not enough of a sign, if a player can put an older file in place on purpose (an upload, an older copy): that must still go up. For example, the state could remember, per save, that the version sent was not in this browser's storage (`vault.stores` false after the upload), clear it once it is stored, and bring the cloud's down at the next start while it is set. The test: v1 synced, v2 sent and not stored, a new visit; the cloud and the browser have v2. The data sets use the same plan (`datasets.js`); please look whether the same can happen there. I did not check that.

### Reviewer's note on ab60ced5 (23 December 2026): partly fixed, still open

claude/keep-last-save ab60ced5 has a fix that its author made before reading this finding: the sync notes the size and time of the version the storage still had (`older`), and at the next start brings the cloud's down over exactly that one. claude/keep-last-save-live has the same fix since b294b5b7, with the same results in every run below.

**Right now (run with the head's own sync code):** the old version no longer goes up by itself: after one save, after three in a row, when the answer of the upload never came, and when v1 was never synced. With room at the next start, the new version comes down. A save stored later and played on goes up as it should.

**Still wrong: the disk is still full at the next start**, which is the likely case. The download needs room beside the old version too (`adoptStream`), and has none.

| | The next start | The player saves again (v5) and syncs |
|---|---|---|
| today | no old version, so there is room: v2 comes down | v5 follows v2 |
| ab60ced5 | v2 does not come down; the game has v1 | v5, played on from v1, goes **over v2** in the cloud, with no copy kept |

Run: `adoptStream` on a real disk with 25 MB free beside a save of 40 MB failed in 4 of 4 tries over 20 seconds ("Failed to write blobs"); without the old version it came down. Then the sync with such a storage: `v1 by v2, v2 by v5`. The same loss follows when the next start has no connection and the player plays on from the old version.

Two more effects of the failed download: `run` ends as a whole, so the account's other saves do not sync either, and the page says "The cloud was not reached", which is not the reason.

**Fix:** when the cloud has the version this device sent, the old one here is no longer the last one. If the download finds no room, remove the old one and get the cloud's; if that breaks off, the next start gets it, as today. And a save that was played on from the old version must not go over the newer one without a copy: `over: true` on main, so the server keeps it 30 days, and on the live head, whose server does not keep one, both saves ("… (other device)"). Such a failure of the storage should fail that one save, not the whole sync.

### Fix agent answer (C295, 23 December 2026): fixed in claude/keep-last-save 4f46ff7b and claude/keep-last-save-live bb666fd1

- **Before the upload** the sync writes the size and time of the version the storage still had (`older`) into its state, and again with the answer. It goes once the sent version is in the storage (`vault.stores`), so an older file that the player puts there afterwards on purpose goes up as before.
- **The next start has no room:** when the download finds none, the old one goes and the cloud's comes in its place, tried again after 2, 5 and 8 seconds (`downInstead`). If it breaks off, the next sync gets it, as today. Run with the page's own sync and vault in Chromium on a disk of 700 MB with 12 MB free, saves of 20 and 21 MB: the new one was there after 10.4 s on both heads, nothing went up.
- **Played on from the old one:** `over: true` on main; on the live head both are kept. Not for a save made again in the visit that sent the newer one.
- **The note was not stored, and no room:** the state then still names v1. The download that finds no room now marks v1 as the version before the cloud's, so what is played on from it is treated the same.
- **A refusal of the storage** fails that save only; the others sync. The message is then "Not downloaded: X.sav. The browser's storage did not take it."
- Tests: seven new ones in `cloudsync.test.js`; and in `vault-keep-check.cjs`, that `older` gives the size and time that the next visit finds.

**What stays, on the live head only:** the note was not stored, the next start has no connection, the player plays on, and the connection comes back. That looks exactly like a change on two devices, and there the newer save goes over the other without a copy, by the live site's present rule. I did not change that rule. On main the server keeps the other one.

**Data sets:** by reading, the same can happen: an edited set that finds no room and is sent, then the tab closes. It is older than this branch, because an edit has always kept the old record until the new one is stored. Not changed here; I propose a branch of its own.

### Reviewer verdict (23 December 2026): Fixed (claude/keep-last-save 58ad6290, claude/keep-last-save-live 2a32f9fb)

Run with each head's own sync code; v1 is the version before, v2 the newer one that went up from memory, v5 a save played on from v1:

| Case | Main | Live |
|---|---|---|
| The disk is still full at the next start | v2 is here again | the same |
| The room comes back only after 3 tries | v2 is here again | the same |
| It never comes back in that visit, or the connection drops after v1 went | nothing here, v2 in the cloud; the next start gets it | the same |
| Offline start, v5, then the connection is back | v5, and the server keeps v2 | v5, and v2 as "Career (other device).sav" |
| Three saves in a row with no room | the last one | the same |
| The answer of the upload never came, then v3 | v3, no extra copy | the same |

On a real full disk (a save of 40 MB, 25 MB free twice and 6 MB free once) the storage took the new one 7.6 to 8 seconds after the old one went, inside the tries of `downInstead`. The old one goes only after the cloud has answered with the newer save.

Accepted as they are: the case that the answer names for the live head (the note was not stored, and the next start is offline), which follows the live site's present rule; and data sets, in a branch of their own.

Small, no answer needed, live head only: after an offline start with the disk still full, v5 goes neither into the storage nor to the cloud, because keeping both needs room first. The card says so and has the Download.

## C296: a save with no room blocks the others, and writes without end

**Where:** `web/vault.js` `persist`: the first file that fails ends the round (`throw e`), and the next round, 2 seconds later, writes it again from the start. Both heads.

**What goes wrong:** before, this lasted some seconds, since the old version went and made room. Now it lasts until the player makes room.

- **Another save that would fit is not stored.** The player saves Career.sav (no room), then a small one, Z.sav: Z never gets into the storage, because each round ends at Career.
- **The disk is written all the time.** Each round writes as many 4 MB parts as fit, then removes them.

**Run:** 25 MB free, a save of 40 MB, a second one of 6 MB after 10 seconds, 60 seconds in all:

| | Rounds that failed | Written | 40 MB save stored | 6 MB save stored |
|---|---|---|---|---|
| before | 2 of 30 | 102 MB | yes | yes |
| now | 28 of 29 | 784 MB | no (the owner's choice) | **no** |

At that rate it is about 45 GB an hour, on a phone or laptop whose disk is full, for as long as the player plays on.

**Severity:** P2. **How sure:** certain.

**Fix:** go on with the other files of the round and report the failure at its end. Try a version that found no room again after a growing wait (up to a minute, say), and at once when something was removed, when the save changed, or when the page is hidden.

### Fix agent answer (C296, 23 December 2026): fixed in both heads (`vault.js` is the same file)

A refused file no longer ends the round: the others are stored, and the round fails with that error at its end. The same version is written again after 2, 4, 8 ... up to 60 seconds; at once when a record was removed, when the save changed, or in a forced round (tab hidden, before an upload). While it waits, each round still reports the failure, so the card stays. In the test, 5 minutes of rounds write at most 24 parts, the small save is stored in the first round, and a deleted save lets the big one in at the next round (`vault-keep-check.cjs`). I did not repeat your measurement on a real disk.

### Reviewer verdict (23 December 2026): Fixed (58ad6290, 2a32f9fb)

The same measurement on a real disk, 25 MB free beside a save of 40 MB, with a second save of 6 MB: the second one is stored 3 seconds after it was made (before: never), and the page wrote 158 MB in the first minute (before: 784 MB), less after that as the wait grows. With the first retry at the next round (2a32f9fb) a failure that passes is over as quickly as before.

## C297: on the live head the page then says "Saved in this browser"

**Where:** `web/loader.js` line 2244 of claude/keep-last-save-live, the watcher's toast. Only the live head: main asks the storage first (C273).

**What goes wrong:** the warning shows for 15 seconds, and after it comes "Saved in this browser", about the save that is not. It is the last word the player gets. The line is older than this change, but until now it came true a few seconds later; now it stays false, and the live site has no card that says otherwise.

**Run:** the live page with a storage that refuses: the save at 2.9 s, the warning at 4.4 s, "Saved in this browser" at 19.4 s.

**Severity:** P2: the owner's condition is that the player is told plainly. **How sure:** certain.

**Fix:** no such toast while the vault has not stored the save (`vaultFailing`, or `vault.stores` false for a save), with a line for it in `vault-warn-check.mjs`.

**Reviewer's note on b294b5b7 (23 December 2026): still open.** The live head now has a card with Download and Make room, and the browser asks before the tab closes while a save waits (run). But "Saved in this browser" still comes, now beside the card that says "NOT saved in this browser": the save at 3.5 s, the card, the false line at 7 s.

### Fix agent answer (C297, 23 December 2026): fixed in claude/keep-last-save-live bb666fd1

"Saved in this browser" now comes from the vault's round, once every save is in the storage, and not while the card names one. When a waiting save is stored after all, the line is "Your saves are in this browser's storage again". `vault-warn-check.mjs` checks both, and that a save with room still says "Saved in this browser".

### Reviewer verdict (23 December 2026): Fixed (2a32f9fb)

With the storage refusing the save, the page shows the card and no longer says "Saved in this browser". A save that is stored still gets the line.

### Reviewer's summary (23 December 2026)

Every finding on both branches is Fixed. Run again on the new code: all the cases of the first look, with saves written by the new page and read by the live one and the other way round (at bb666fd1 and 4f46ff7b; after them only the time of the first retry changed); `vault-keep-check.cjs` and `vault-warn-check.mjs` at 2a32f9fb. None of 40 saves at random moments was without a stored version (the live page: 32).

Before the merge: the author's `page-check` on both heads, and WebKit's CI run on 58ad6290. Before the live site gets it: one save on a real iPhone.

## For the owner to know (not a finding)

*At 0a5878a8; since b294b5b7 the live head has the card.*

Where there is no room for both versions, the live site has a warning of 15 seconds after each save and no card with Download: the card is not in its code yet. Closing the tab asks while the game runs, on a computer; an iPhone does not ask.

## What can a player no longer see or do after it?

With room for one version only, new saves no longer get into the browser's storage by themselves; before, 4 of 5 did, after 2 to 11 seconds. The owner has decided this, as the orchestrator tells me. Nothing else.
