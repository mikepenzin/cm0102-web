# Review: claude/reload-pause-storage-fail @ 26adf537 (2026-12-17 04:56 UTC)

Branch reviewed at `26adf5371d66025a3817dde0c7abab49ac7b232a`: one commit, page code only (web/reloadpause.js, web/onlineui.js, a test), with no engine change. A normal-light review. **No findings.**

**What changed:**
- **reloadpause.js `write`:** it returns true only when the note reads back the same after `setItem`. A null storage, a throw, or a dropped write gives false.
- **`pageHide`:** it holds the game (`stop({reload:true})`) only on true. Otherwise it logs, removes any older note with `clear()` (so an old note cannot offer the wrong game), and leaves normally with `stop()`.
- **onlineui.js Host again:** it reads its sessionStorage note back before anything closes. On a failure it removes the note and shows the steps; the hosted game and the game in play stay as they are, because the `stop()` and `rtRestart` come after the check.

**The C171 test change is right.**
- C171 (2026-12-16-online-button-open-games.md) protected against a page that throws when storage is denied.
- The changed test still runs `pageHide` with a storage that throws on every call, and checks that it returns without throwing and that `pending()` is null. The `allowed` that throws is still checked too.
- Only the result changes: from true (hold) to false (leave). That is the owner's request: with no note, Resume can never be offered, so a hold would only make the friends wait 5 minutes.

**What can a player no longer see or do?** Nothing they could use. Where storage is broken, the friends no longer wait 5 minutes for a Resume that cannot come; they see the host left at once.

**Checks:**
- `node --test test/reloadpause.test.js`: 8/8.
- With main's reloadpause.js: 5 pass and 3 fail (the C171 test, quota, and the dropped write). This is a real fail-first.
- online-check: rc 0, 85 ok, "all ok".
- CI Web was still running on 26adf537 at the time of writing.
