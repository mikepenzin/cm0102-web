# Review: claude/storage-messages (head f8e8086b)

Reviewed 2026-12-16 14:05 UTC. Page only, one commit (f8e8086b). No findings.

What I read:
- endtext.js `gameFileUnread`, and its branch in loader.js `onExit`. It is reached only after a non-zero exit, after the memory and refused-load branches. It needs the line "the browser's cache no longer has the game file …" in the last 20 lines; that is the message retry.js:61 and loader.js:1332 throw. A clean exit (code 0) never reaches it.
- saves.js `quotaText` and `noteRoom`. `errText` turns a `QuotaExceededError` (by name) into the new key.
- The vault keeps the browser's own error: `committed` rejects with `t.error` or `r.error` (vault.js:225-231), a DOMException whose name is QuotaExceededError. `adoptStream` rethrows it after dropping its parts, so the check by name sees it.
- `noteRoom` is awaited before the text is made, in the upload path only, with a 2 s cap. Elsewhere it gives the room-less text.

Checks:
- `node --test test/endtext.test.js test/saves.test.js`: 23/23 pass.
- All five new texts are in the nine i18n files.
- Web CI on f8e8086b was in progress when I looked. The real Firefox full-disk run is not done, as the author says.

What a player can no longer see or do: nothing is removed.
- The raw "QuotaExceededError" becomes plain words with the room left. The upload log keeps the raw error and adds the room.
- The end box after an unreadable game file replaces "The game ended with code …" and the game's own box text (e.g. game_config..cpp 131) with what to do. The log still holds the game's box.
