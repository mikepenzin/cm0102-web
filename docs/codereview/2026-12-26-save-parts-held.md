# Holding the handles of a save's parts: claude/save-parts-held @ c68fc659, claude/save-parts-held-live @ b117fec5

26 December 2026 (UTC). Base: main 2ff2b223, and the live code 2ded988b. The two diffs are the same but for the `checks:` line of `web.yml`.

**Verdict, claude/save-parts-held: not ready** (C575, C576). **Verdict, claude/save-parts-held-live: not right to put live by itself yet**, for the same two.
With both answered nothing speaks against the live form going alone: the storage's format does not change, so the old code and the new
read and write the same records side by side.

What the branch does do: the second read of a save by the game after the start no longer ends the tab (0 of 3 runs, main 2 of 2).

- Read: both diffs whole; `web/vault.js` (records, probe, mount, persist, sweep, put, del, dropParts), `savesInStorage` and its callers, `stopHere`, `myTurn`, `web/move.js`.
- Run: below, with the branch's real `vault.js`, Chromium 159.0.8154.112, on its new store (SQLite) and the old one (LevelDB with files).
  `parts-held-check.mjs 20` and `partsheld.test.js`: ok on both heads. On c68fc659: `smalldisk-check.cjs` all ok; the unit tests of
  vault, gonesaves, move, loader, year card and parts held: 35 of 35.
- CI on both heads: only "Vault in Firefox and WebKit", green. The workflow Web was not run on either.
- Not run: the whole unit suite (cut off by my time limit), the real page with the engine, a phone, an account change (no code for it in the diff).

## C575: The start's own walk is not held: the check after it still ends the tab

**Where:** `web/vault.js` `records()` (the cursor over every record, parts included), called by `mount()` before `probe()` of each file.

**What goes wrong:** the walk gets a Blob for every part and drops it. When the browser collects those as the check reads the same parts,
Chromium ends the tab: the player opens the site, or reloads it, and gets the browser's crash page. `holder` first holds in `blobOf`, one step too late.

**Run:** `2026-12-26-save-parts-held-start.mjs` (6 saves of 25 parts, 40 small files; the page does only `createVault`, `open`, `mount`,
then reloads itself; `MODE=start GCAT=walk`: a collection is forced as `dropUnnamedParts` gets its keys, then a wait of 0 to 1.5 ms).
45 to 55 s a run, "Bad blob references in BlobRegistry::Register":

| `vault.js` | New store | Old store |
|---|---|---|
| main 2ff2b223 | 4 of 6 ended | 3 of 3 |
| **c68fc659** | **7 of 24** | **6 of 6** |
| live 2ded988b | | 2 of 2 |
| **b117fec5** | | **2 of 2** |
| trial: the walk holds what it read | 0 of 12 | 0 of 6; on the live form 0 of 4 |
| trial: the walk leaves the parts out | | 4 of 5 ended |

A collection forced before the walk ended none (0 of 3 each: main, the branch, the first trial).

**Severity:** P2. **How sure:** certain that it can end there. How often without a forced collection is not known: the author's 102 loads with the
handles held had none. The rates above are of forced runs, so they do not compare the branch with main for a player.

**Fix:** the walk holds too: in `records()` collect the blobs by id (`partsId` from the part's key, or the record's key for a file stored
whole) and `holder.hold` each at the cursor's end. That is the first trial; `vault-check.cjs` and `parts-held-check.mjs 15` were ok with it.
Only leaving the parts out of the walk is not enough (second trial). And a check of the start: `parts-held-check.mjs` reads after the
start, so it is green on this head.

**Added 26 December, 11:10 UTC: no forced collection is needed.** claude/stop-experiments (section 12) runs the vault's own start with nothing forced, garbage made by a timer, 60 saves of 25 parts, five tests at once.
Run again here with its `vault_start.mjs` (`STORE=old CHURN=2`, 60 s a run):

| Code | A newly launched browser for each start | The page loads itself again |
|---|---|---|
| **c68fc659** | **4 of 5 ended**, after 1, 1, 13 and 35 starts | **4 of 5**, after 3, 28, 29 and 40 |
| the first trial (the walk holds what it read) | 0 of 5, 244 starts | 0 of 5, 422 starts |

So on a busy machine it comes by itself, and the first trial held here too. That document has another way, a check that joins nothing (none of 17 runs). Either answers this finding if the new head stays up in this test, in both
columns; the check that joins nothing does not rest on time, and the walk that holds does.

## C576: A tab that only read a save keeps its room on the disk after another tab removes or replaces it

(Found also by the owner's outside reviewer; the orchestrator says new heads for it are coming.)

**Where:** `web/vault.js` `savesInStorage` (`holder.hold`); the only release from outside is `vault?.letGo()` in `stopHere`, for a tab that had the game.

**What goes wrong:** a player opens the year story before the game in tab B, which reads the saves, and leaves that tab open. In tab A they
delete a save to make room. Its room does not come back while tab B is open. The same for the version a save replaces. Nothing tells them why.

**Run:** `2026-12-26-save-parts-held-two-tabs.mjs`, a 40 MB save, small writes in tab A and collections in tab B: main gives the room back after 30 s
(both stores); c68fc659 not in 60 s (both stores), and at once or within 30 s after tab B closed.

**Severity:** P3: it takes two tabs and the story, and costs at most the versions tab B read. On a nearly full disk it is the room the player just made.
**How sure:** certain for the storage code; the two real pages were not run.

**Fix:** let go when the story's reads are done, or tell the other tabs which ids went.

## Small points (no answer needed)

- `web/move.js` `exportFiles` (Download all on the move card) also reads and joins parts, and is not held. I could not end a tab there: 4 runs of 60 s
  with forced collections, 9 to 12 loads of 40 exports each, main and the branch alike. Not proved safe.
- A reader on its way while its save is replaced: every read good, no tab ended (5 runs c68fc659, parts of 4 KB). The first read after a store: none ended either, but nor did main, so that run says nothing for the holding.
- Safari and Firefox: `isChromium` is false for them (Chrome on iPhone too), so no channel is made.

## What can a player no longer see or do after it?

Nothing is taken away. C576 is the one thing that gets worse.
