# Review: claude/live-small-fixes @ c15a1278, and its merge into main, claude/live-small-fixes-into-main @ e6e9a1ae

Date: 24 December 2026 (UTC).

**Verdict: no finding on either. The first is ready for the main site once its CI is green, and on the owner's yes. The second can go into main: nothing of the live branch is missing there.**

## claude/live-small-fixes c15a1278

83c8f3e8 (reviewed today, no finding), with 119625fc (reviewed on 23 December, no finding) and one line of a check.

**Read:** the difference to 83c8f3e8: 8 files, of the site only `loader.js` and `saves.js`; `keepAsk` in it is the one of 119625fc.

**The conflict in `loader.js`:** resolved rightly. Firefox's question now comes from `saySaved`, which speaks only when every save is in the storage. So it no longer comes for a save that the disk did not take, which it would have with the line of 119625fc as it was.

**Run:** storagequestion-check 5 of 5, vault-warn-check 9 of 9, setsync-check 24 of 24, vault-keep-check 14 of 14, the unit tests of saves, cloud sync and data sets 51 of 51. `engine-guard.sh ba81dd92 c15a1278`: no engine is built. CI: unit tests green, the browser jobs were running and Firefox and WebKit waiting.

**Not run:** page-check to its end (CI has it), a real Firefox, a phone.

## claude/live-small-fixes-into-main e6e9a1ae

**The tree** is that of main 26360725, exactly.

**Is anything missing in main?** I compared both ways: each line that the live branch adds to ba81dd92 and that main does not have word for word, and each line that it takes out and that main still has.
- Added: what is left in `loader.js`, `saves.js`, `account.js` and `datasets.js` is what the message says. Main has the same thing in its own form: `createKeeper` and `keepAsk` in `notkept.js`, and the 30-day copy of the server in place of a second file.
- Taken out: three lines that main still has, two of them comments and one a line of another function. No old fault is left in main.
- The live branch's own checks on main: storagequestion 5 of 5, setsync 24 of 24, vault-keep 14 of 14, vault-warn 8 of 9, cloudsync 22 of 24. The three that fail are the two differences named in the message.

**What it is for works:** `promote-guard.sh` accepts e6e9a1ae with 2a32f9fb, with 83c8f3e8 and with c15a1278 as the live commit.

## Small points (no answer needed)

- **On a newer main, do not repeat the merge with `-s ours`, as the message advises.** An ordinary merge of e6e9a1ae is enough: git sees that it changes nothing against 26360725. Tried with a newer main that changes `loader.js` and `saves.js`: no conflict, and the result is the newer main word for word. It is safer too, because `-s ours` drops without a word whatever came to the live branch meanwhile.
- After a full disk, when there is room again, the live branch says "Your saves are in this browser's storage again", and Firefox's question comes only with the next save. Harmless.

## What can a player no longer see or do after it?

Nothing. In Firefox the question about the storage comes with the first save that is stored, and not at the start, as on main.
