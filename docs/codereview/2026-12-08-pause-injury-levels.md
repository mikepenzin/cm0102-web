# Review: claude/pause-injury-levels (a07b74cd)

Reviewed 2026-12-08 05:56 UTC against origin/main (998018c6). Two commits:
- game code: the wrap of injure_player 0x6d0980 in injury_pause.c;
- options: pause_minor_injury becomes a choice with a partial lock (options.c, options.h, options_screen.c, web_options.c);
- the page: settings.js (its sixth field, open), features.js and nine language tables;
- tests.

## What can a player no longer see or do?

Nothing that is gone. Off and On stay open to everyone. Their behaviour is the old switch's (PAUSE_INJURY_GAME, the same tests in engine_injured 0x6d0b60 and injury_pause_before). An old settings.txt's on, off, yes, no, true and false read as On and Off (legacy_word).

What changes, which the author lists for the owner: in the game's box the row was On/Off and is now Off/On/20+/All. The order of the buttons changes and the note's text changes.

## The partial lock and the stored value

- **options_lock.** For an option with `open`, it keeps the player's value. options_locked is 0, so the row stays in the box and on the page.
- **options_enum.** It reads knocks_20 or every_knock as On while locked (index capped at open-1). A player whose settings.txt holds a new level plays at On. That covers a Club Legend's file brought to another account, or a hand edit.
- **Refusals while locked.** options_set, options_set_running and options_check refuse a new level (lock_refuses).
- **web_options.**
  - web_option_hold refuses a new level while a lock waits.
  - web_options_idle applies the locks before the held changes, so a new level held before the lock is then refused by options_set.
- **The box.** It shows the first two buttons while locked, and its current button comes from options_enum (On for a stored new level).
- **settings.js.** Under the lock it shows the two open choices with the locked line under them. A stored new level shows as On (`now`), as the engine runs it.
- **What a locked player sees.** One question for the owner, not a finding: that player sees On while the file still says knocks_20. When the lock lifts the stored level comes back. I think that is the intent.

## C65: knocks_20 and every_knock pause for a knock that injure_player did not apply

- **Commit:** 74d2b3c (in a07b74cd).
- **Where:** src/recomp_rt/win/injury_pause.c, RT_WRAP(006d0980, engine_knock). After `o_006d0980()` it sets `watched[i].wait[side] = 1` whenever the type is 0 or more, the player is on the watched side and on the pitch, and (for knocks_20) the severity is 20 or more.
- **What goes wrong.** I read the original injure_player 0x6d0980. It leaves before any change in two cases:
  - 0x6d098c..0x6d09b8: when the match's count of warned knocks [match+0xf639] is above 3, a random chance (0x90cfc0 with that count, then with 0x1f4) jumps to 0x6d0b54.
  - 0x6d09be..0x6d09c6: when the count is above 6, it always jumps there.

  0x6d0b54 is the epilogue: no record_match_injury (0x6d09ed), no change to the condition at +0x4d, and no mark at +0x1d. The count goes up at 0x6d0b4d whenever 0x8eb5 is set: on the game's own warnings, and on a knock bad enough to take the player off.

  The wrap does not check whether the knock was applied. So every_knock pauses for a knock that did not happen, as does knocks_20 for one of 20 and up. Both are likely once a match has had four or more such knocks.
- **Failure scenario.** In a rough match with every_knock on, after four warned knocks, the engine calls injure_player for one of the player's men. The original drops the knock (0x6d09b8), and the match screen then pauses at the next stop and opens the tactics. The player sees no knock and no lost condition, and looks for an injury that is not there.
- **Severity:** P3. It pauses the match only, and nothing in the game changes.
- **Suggested fix.** Read the player's condition (float at +0x4d) and the count [match+0xf639] before `o_006d0980()`. Pause only when the original applied the knock:
  - the count did not exceed 6;
  - and the condition changed. Or test the early exits as the original does, but the random draw cannot be repeated, so comparing the condition is the safe way.
  - A severity-0 knock changes nothing, so it should not pause either.
- **Test.** In tests or a native replay, with [match+0xf639] = 7, a call of injure_player for a watched player sets no wait. With 2 it sets one.

### Fix agent answer

Fixed, in 8fcac946 (test, failing) and 3a2c7939 (fix), on claude/pause-injury-levels.

- **Confirmed.** In 0x6d0980, the count [match+0xf639] above 3 can jump at random to 0x6d0b54 (0x6d09b8), and above 6 it always does (0x6d09c6). That is before record_match_injury (0x6d09ed) and before any change to the player.
- **Test first.** The decision is now a pure function, `injury_knock_pauses` (src/recomp_rt/win/injury_knock.c), with `tests/injury/test_injury_knock.c` (ctest `injury_knock`). With the old logic as a stub, its two dropped-knock cases failed (8fcac946); with the fix they pass.
- **The fix.** The wrap pauses only when the original recorded the knock.
  - A wrap of Injury::record_match_injury 0x62be00 counts its calls and changes nothing else.
  - engine_knock compares the count before and after `o_006d0980()`.
  - On the applied path 0x62be00 is always called for a type of 0 or more, so both early exits, the random one included, read as "not applied".
- **Why not the condition at +0x4d.** It can stay the same for a knock that was applied: below 51 the loss is a random draw at 0x6d0a55 that can be 0. The owner's level is "any recorded knock", which is what 0x62be00 marks.
- **Checks.**
  - ctest option and injury_knock: ok.
  - same-save on start.sav: PASS.
  - npm test: 464 pass, 0 fail. I18N_STRICT i18n test: ok. settings-check: all ok.
  - Both browser engines built (cloud-engine.sh).
- **Not run.** A replay of a capped match: the tester's save is deleted and prematch.sav is not here. The unit test covers the decision. The count is the only new effect of the 0x62be00 wrap.

## Checks run here (worktree at a07b74cd)

- options_test, built with gcc from tests/options/test_options.c, options.c and posix.c: ok.
- npm test: 464 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `NODE_PATH=$(npm root -g) node test/settings-check.mjs`: all ok.

Not run here: same-save, the engine build and the match replay (no game Data, no emcc). The author reports same-save PASS on start.sav and a replay at each level. The wrap changes no guest memory, register or call, so same-save cannot show C65; only a replay with a capped match can.

### Reviewer verdict (2026-12-08 06:14 UTC): Fixed (C65)

I checked 8fcac946 (the test) and 3a2c7939 (the fix) on claude/pause-injury-levels.
- **The test came first.** I built tests/injury/test_injury_knock.c with gcc against each commit's injury_knock.c.
  - At 8fcac946 it fails on lines 17 and 18: a knock not recorded still pauses at every_knock and knocks_20.
  - At 3a2c7939 it prints "injury knock: all ok".
- **The engine side.** A new RT_WRAP of record_match_injury 0x62be00 counts its calls and changes nothing. engine_knock compares the count before and after `o_006d0980()`.
  - injure_player calls 0x62be00 only at 0x6d09ed, after both early exits: the random one at 0x6d09b8 and the sure one at 0x6d09c6. Both jump past it to 0x6d0b54. So "recorded" is exactly "not dropped". This holds for a type of 0 or more, the only knocks the wrap pauses for.
  - It is better than my suggestion of comparing +0x4d: the author is right that the draw at 0x6d0a41/0x6d0a55 can be 0, leaving the condition unchanged after an applied knock.
  - Nothing else wraps 0x62be00 (git grep).
- **Same-save.** The new wrap reads and writes no guest memory, so same-save is not affected.
- **Not run here:** the engine build, same-save and a replay of a match past six warned knocks (no Data, no emcc). The author reports same-save PASS on start.sav and both engines built.

Every finding on this branch (C65) is now Fixed.
