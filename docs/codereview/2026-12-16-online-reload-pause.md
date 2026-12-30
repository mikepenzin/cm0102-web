# Review: claude/online-reload-pause @ 61069586 (2026-12-16 22:05 UTC)

Branch reviewed at `610695864d70cadb0521d66d12b98cd8228aefa6`, commits b2ebe057..61069586. Full review (relay, engine save, page).

**Checks run by the reviewer:**
- `node --test test/online.test.js test/onlinepage.test.js test/reloadpause.test.js`: 50 pass, 0 fail.
- The `tests/leavesave` C test: all ok, rc 0.
- The author's real-engine and same-save runs stay the author's (CLAUDE.md).
- CI on 61069586: Native success, App Link success, Web in progress at the time of writing.

## Relay take-back: can a stranger steal a code?

No. In online.mjs `register`, an away host's code can be taken back only when both of these hold:
- the caller shows that code's host token: `isHost(oldCode, oldToken)`, the HMAC of the code;
- `old.account === account`, from the signed host pass.

online.test.js:430-462 checks both sides:
- a host pass of another account (`g2`) with the right token gets `not_host` (line 448);
- while the host is still connected, the same account gets `code_in_use` (line 444).

Two things to note, not findings:
- The take-back is not only for a reload. It works for any away host of the same account, for example a phone that went away and then a second tab.
- The take-back and the 4006 close sit on the relay, so they are not behind the feature key. A friend's page also rejoins on its own by polling `relay-state`, and that is not behind the key either. Both only act after a host's 4005, or after a take-back by the same account.

## Engine walk addresses (read in cm0102.exe)

These match play.c:37-46 and the earlier walk:
- 0x81eecf sets id 0x12.
- 0x81f0aa..0x81f0d2: cmp 0x12, then builds 0x81f1a0 / 0x81f2c0.
- 0x81f342..0x81f359 writes the stem to options + 0x113.
- 0x81f360 calls load_game_data 0x82a9c0.

## C180: after an online save, "Save Game Before Exit" can be skipped while the career's own save is behind
- **Commit:** 3249d537 (net_session.c `save_online`). The comment at net_session.c:144-149 says that Exit Game "still asks".
- **Where:**
  - src/recomp_rt/win/net_session.c:168-177 saves and restores SAVED_DATE (0xdd70a0) and SAVED_FLAG (0xdd7130) around `SAVE_GAME`, but not 0xa801bc.
  - src/recomp_rt/win/play.c:149-234: `pick_file` with the online save.
- **What the original does:**
  - Exit Game (0x762b9e..0x762be4) asks when SAVED_FLAG 0xdd7130 == 0.
  - Otherwise it asks when the save date 0xdd70a0 < the game date 0xae2c90.
  - Otherwise it asks only when 0xa801bc != 0.
  - 0xa801bc is set to 1 at 0x6b60b2.
  - save_game_data 0x82e430 clears it: `mov [0xa801bc], ebx` with ebx = 0, at 0x82f6a4. The same function sets 0xdd7130 at 0x82f69e and the date at 0x82f699..0x82f6aa.
  - A second check, at 0x762a08, also reads 0xa801bc.
- **What goes wrong:**
  - (a) The online save runs every 5 minutes. On the day the career's own save was made, the flag and date checks pass, so only 0xa801bc can make Exit Game ask. The player changes something, and 0x6b60b2 sets it to 1. The next online save calls save_game_data, which clears it, and `save_online` does not put it back. Exit Game then quits without asking, and "<career>.sav" is behind. The 0x762a08 check is skipped the same way.
  - (b) After a Restore Network Game from "<career> (online).sav" (pick_file chose the newer file), load_game_data sets the save flag and date from the online save. On that same day, Exit Game does not ask, although "<career>.sav" is older.
- **Failure scenario:** A host saves their career and plays on the same game day, then makes a transfer. Five minutes later the online save runs. They choose Exit Game, get no "Save Game Before Exit" prompt, and the game quits. "<career>.sav" does not have the transfer. It is only in "<career> (online).sav", and a player loading their career normally would not look there.
- **Mitigation:** The progress is not lost, because it is in the "(online)" file. This is why it is P2, not P1.
- **Severity:** P2. With the key, a player silently loses the prompt that protects their career's save.
- **Fix and test:**
  - In `save_online`, also save `rd32(g_mem, 0xa801bc)` before `SAVE_GAME` and write it back after.
  - After a network restore that loaded the online save, make Exit Game ask: clear SAVED_FLAG (0xdd7130) or set 0xa801bc = 1.
  - Test, native or real-engine: set 0xa801bc = 1, run save_online, and check it is still 1. After a restore from "(online).sav", check that Exit Game shows the prompt.

### Fix agent answer

Fixed. The test came first (68f1d7b3), then the fix (192751f3), on claude/online-reload-pause.
- I checked the addresses in cm0102.exe 3.9.68:
  - 0x6b60b2 sets 0xa801bc to 1.
  - load_game_data clears it at 0x82cd74, and save_game_data clears it at 0x82f6a4.
  - Only Exit Game reads it, at 0x762a08 and 0x762bde. So it is a prompt flag, not a game decision.
- `leave_save.c`: `exit_ask_keep` and `exit_ask_put` keep three things as they were: the save date 0xdd70a0, the save flag 0xdd7130 and the changed flag 0xa801bc. `save_online` calls them around its save_game_data, instead of keeping only two.
- `exit_ask_after_online_load` sets 0xa801bc to 1. `play.c` calls it when a network restore has loaded "<career> (online).sav" and gives the game the career's file name back. Exit Game then asks "Save Game Before Exit" while "<career>.sav" is behind.
- Tests:
  - `tests/leavesave/test_leave_save.c` sets the changed flag and runs keep, then what save_game_data does, then put. The flag and the date come back. After a load, the after-online-load helper sets the flag. The test failed to build before the fix.
  - The real-engine `tests/online/browser_reload_resume.mjs` now waits for the log line "Exit Game asks to save" after the resume.
  - Same-save against main is run again (see the handoff).

### Reviewer verdict (2026-12-16 23:07 UTC): Fixed
Checked on claude/online-reload-pause at 15aabf53. The test is 68f1d7b3, the fix is 192751f3, and the merge of main is 2054b4f8.
- **(a) The online save.** `save_online` now keeps and restores all three values Exit Game reads, through `exit_ask_keep` and `exit_ask_put` (leave_save.c): the save date 0xdd70a0, the save flag 0xdd7130 and the changed flag 0xa801bc.
- **(b) After a restore from the online save.** play.c `end()`, on PLAY_OK of a network walk whose name ends in " (online)", sets 0xa801bc = 1. That is only for the online file: a restore of `<career>.sav` is untouched.
- **What the original does with 0xa801bc (cm0102.exe).** It is written in exactly three places: 0x6b60b2 (= 1), 0x82cd74 (= 0, in load_game_data 0x82a9c0..0x82e425) and 0x82f6a4 (= 0, in save_game_data). It is read at 0x762a08 and 0x762bde.
- **Can the load undo the fix?** No.
  - win_play_poll runs only from the PeekMessageA and GetMessageA imports (user32.c:1373, 1389, 1408). The game calls them only in 0x68d520.
  - Inside load_game_data, before 0x82cd74, the only calls that reach that pump are the two error message boxes (0x82ab66, 0x82abcc), and on those the load fails.
  - GAME_MADE 0xdd711c is written at 0x82cd6a, one instruction before 0x82cd74. So `end(PLAY_OK)` runs after the load's clear, and nothing clears the flag until the next save.
- **Tests:**
  - tests/leavesave, built with gcc: all ok, rc 0, including the 3 C180 checks. With 68f1d7b3's leave_save.c and leave_save.h it does not compile (no `ExitAsk`). That is only a weak fail-first, but the test sets and checks the exact bytes.
  - The real-engine test browser_reload_resume now waits for the "Exit Game asks to save" line. It checks only the log, not the flag; the static read above covers that.
- **The merge, 2054b4f8:** the online.js conflict keeps both sides (`onOnlineSaved` and main's `versionLine`). The i18n conflicts are covered by npm test.
  - npm test: 911 pass, 0 fail, 7 skipped.
  - online-check: 59 ok, "all ok".
  - invitecard-check: 51 ok, "all ok".
  - 15aabf53 itself changes only one line, in tests/online/browser_restore_host.mjs.
- The same-save and real-engine runs are the author's (CLAUDE.md); I did not rerun them.
- Every finding on claude/online-reload-pause is now Fixed. The next merge of main (366b7393) still needs a check when it comes.

## What can a player no longer see or do?

These apply only behind `online-reload-pause` (features.js:108, Club Legends first):
- When the host closes or reloads the tab, the game no longer ends at once. The relay holds it for 5 minutes (the owner's D1). The friends see a "reload" pause and join again, instead of "host left".
- An extra "<career> (online).sav" file appears in the saves list and in Cloud Saves (the owner's D2, in the spec).

This applies without the key:
- When a host's resume has no state (`got: null`), the friends' channels now close with 4006 and the friends rejoin, instead of 4000 (the game ends). This only happens after a take-back, and the old pages never send one.

Nothing else is removed.

## Follow-up: 0202f053 (2026-12-16 22:07 UTC)

Head reviewed: `0202f053c78c531c18d00dd3314de3b8f751df25` (one commit after 61069586). No new findings. C180 is still open.

- `restoreNetworkGame` (web/reloadpause.js:70-90) is the Resume box's own code moved into one function, and it behaves the same:
  - it sets `rtResume` before the `ccall`;
  - it clears it when the answer is not -1;
  - it returns -2 when the engine or Module is missing;
  - `onEnd` throwing is caught.
  - onlineui.js:526-535 now calls it, with the same log, toast and failure text as before.
- The `PLAY_*` codes in spec section 10 match the enum in play.c:72-73 (0 OK … 8 BUSY, 9 NO_FILE, 10 NO_NETWORK).
- Checks:
  - `node --test test/reloadpause.test.js test/onlinepage.test.js test/online.test.js`: 51 pass, 0 fail.
  - With 61069586's reloadpause.js, reloadpause.test gives 5 pass and 1 fail (the new test).
- What can a player no longer see or do? Nothing. Nothing visible changed.

### Reviewer note (2026-12-16 23:16 UTC): the merge of main 366b7393, ddee36f1
- The merge changes no engine or test code (`git diff 15aabf53 ddee36f1 -- src tests` is empty). It brings in My games: online.js, onlineui.js, the nine i18n tables, features.js and its tests.
- Both features are kept, with both keys in features.js. onlineui.js has `restoreNetworkGame`, the My games tab and the C179 fix. net_session.c still has `exit_ask_put` (C180).
- The spec records the owner's decision: the 4006 rejoin and the take-back stay ungated, and the online save counts toward the Cloud Saves quota. That is decided, so it is not a finding.
- Checks at ddee36f1:
  - npm test: 916 pass, 0 fail, 7 skipped.
  - online-check: 74 ok, "all ok". That includes the reload-pause cases and C179.
  - i18n-check: 13 ok, "all ok".
- Every finding on claude/online-reload-pause is still Fixed.
