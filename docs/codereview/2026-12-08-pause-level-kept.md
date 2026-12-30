# Review: claude/pause-level-kept (9b4c4ff7)

Reviewed 2026-12-08 14:03 UTC against origin/main (7e55f1f0).
- 3889cf0d: the tests;
- 9b4c4ff7: pause_minor_injury added to KEPT_OPTIONS (web/gameoptions.js).

## Sync and the stored format

- **Merge on the server.** cloud.mjs setOptions (cloud.mjs:595) merges per option: `{ ...cleanOptions(had.options), ...add }`.
  - A client sends only the options that changed (keep), so a client that does not know the option never removes it from the account.
  - An older page still cached in a tab drops it on read (its own cleanOptions) and leaves it in the account.
  - The server is deployed with the same list (it imports KEPT_OPTIONS), so it accepts the value from this deploy on.
- **The values.** off, on, knocks_20 and every_knock all pass `VALUE` (`[a-z0-9_.]{1,20}`).
- **A device or account with no value.** cleanOptions leaves it out, and withOptions writes no line, so the device's settings.txt keeps its own value or the engine's default off.
  - After a session, loader.js:1578 keeps the file's value (optionsOfText), so the first device to run sends its level to the account. From then on the account's level is written into each device's settings.txt at the start.

## The Club Legends partial lock, with a legend-only level in the account

When an account that is not a Club Legend carries knocks_20 or every_knock:
- withOptions writes it into settings.txt;
- the engine's partial lock keeps the file's value, reads it as On (options_enum caps at open-1), and refuses to set a new level (pause-injury-levels, reviewed under C65);
- the page shows On (settings.js `now`);
- rt_web_options reports the stored word, not the capped one, so nothing writes "on" back over the account's level. The level comes back when the account is a Club Legend again;
- the lock lands when the game first waits for the player (web_options_idle), the main menu at the start, before any match.

So the lock holds.

## What can a player no longer see or do?

Nothing is taken away. One behaviour changes, as for every other kept option: a signed-in player can no longer keep a different pause level on each device. The account's level is written into settings.txt at each start. Display mode is the only option kept per device. I take this to be the point of the change, but it is the owner's call.

## Checks run here (worktree at 9b4c4ff7)

- **The tests came first.** With origin/main's gameoptions.js:
  - gameoptions.test.js fails "every option of Settings follows the player, but Display mode" (7 pass, 1 fail);
  - settings-check fails "signed in: the pause level goes to the account" and "and with the account's pause level".

  At 9b4c4ff7 both pass.
- npm test: 470 pass, 0 fail.
- settings-check: all ok.

No findings.
