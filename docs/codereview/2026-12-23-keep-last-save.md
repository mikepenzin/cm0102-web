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
