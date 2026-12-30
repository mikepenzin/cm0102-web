# Review: claude/online-pass-await (light pass, with the gate in mind)

Branch head c9fa91dbdfb42ae19736ddfff5bbd4adecb5aad8, cut from main. Commits: f26c25b2 (the test) and c9fa91db (the
fix). Reviewed 2026-12-14 18:35 UTC.

## The fix

`web/onlinepass.mjs:65` is now `const user = await userOf(req)`. The site passes `cloud.liveUserOf`
(server.mjs:1051), which is `liveSession`, an `async function` (cloud.mjs:354).

Before the fix, `user` was a Promise:
- A signed-out request passed the `!user` test and got 403 `need: legend` in place of 401.
- `planOf(Promise)` gave no member level, so no one could get a pass.

The gate failed closed: nobody was let in who should not have been.

## Checks, in a worktree of the head

- **The relay tests.** `node --test test/online.test.js` gives 18 tests, 18 pass.
- **Fail-first.** The new test fails against main's `onlinepass.mjs`: "expected 401, actual 403".
- **The full suite.** `npm test` gives 769 tests, 762 pass, 7 skipped, 0 fail.
- **CI.** No CI run is listed for this head.

## The other callers

These are every caller of `userOf` and `liveUserOf` in `web/*.mjs` on the head.

The async `liveUserOf` is used by three consumers, and all of them await it now:
- `backgrounds.mjs:127`;
- `shares.mjs:143`;
- `onlinepass.mjs:65`.

`server.mjs:201` (`liveUser`) awaits it too.

The other calls use `cloud.userOf`, which is synchronous: `server.mjs:650, 728, 1038, 1045`.

The relay app (`online.mjs`) has no accounts and calls neither. So nothing else in the slice-1 code has the same
problem.

No findings. What can a player no longer see or do? Nothing. The fix gives members the host pass they could not get
before.
