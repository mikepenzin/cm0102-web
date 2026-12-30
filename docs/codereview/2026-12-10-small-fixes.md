# Review: three small branches (2026-12-10 20:36 UTC)

From the small-fixes author, each based on origin/main. C68's branch, claude/c68-docs 4a26f9c9, has its verdict under C68 in 2026-12-08-ideas-contract-status-training.md.

## claude/draw-check-fix @ 6566c0cc (test only, a light pass): no finding

- draw-check now presses Start and closes What's new before it waits for `#draw-card` (cards.js holds the card until the game runs). It also closes the Account box that opens again after the sign-in.
- The negative checks ("the winner's card comes once", "the news card comes once in a browser", "paused: no card") now run with the game started, so they are no longer passed only because the card is held back.
- Run: `NODE_PATH=$(npm root -g) node test/draw-check.mjs`: 21 ok, 0 FAIL, exit 0. On main it stopped after its first ok (a click timeout), as noted in 2026-12-10-yearcard-share.md.

## claude/saves-estimate-timeout @ 431fe734: no finding

- saves.js spaceState races `navigator.storage.estimate()` against `ms` (2000), clears the timer in `finally`, and a hang or a refusal both give `estimate: null`, so `low` is false and no warning shows. That is the same as "not told" before.
- With no `navigator.storage`, the call throws inside the `try` and is caught; `clearTimeout(undefined)` is harmless.
- Both callers (loader.js:1325, saves.js:510) use `.then` on the result, so they now always get an answer.
- **Fail-first:** with main's saves.js, saves.test.js fails "spaceState: an estimate that never answers…" (16 pass, 1 fail). At 431fe734 it gives 17 pass; npm test gives 590 pass.
- **What can a player no longer see or do?** Nothing. A slow estimate (more than 2 s) now shows no room figure where it would have shown one late. That is the purpose, and the same as a browser that does not tell.

## claude/report-header @ 057ef261: no finding

- report.js: `where` ends with `, page <release>` (`info.release`, the release the page read from files.json, a server-made string), else "page not told". pageInfo is now pure and exported, and it is tested.
- **Size:** `/api/report/send` keeps `where` up to 400 characters (stats.mjs:272). The longest `where` the page sends ("Settings, a better word") plus the page's details stays well under that, so the release is never cut.
- **Personal data:** none added. A release is the same for every player of a build.
- **Fail-first:** with main's report.js, reportheader.test.js fails (no `pageInfo` export). At 057ef261 npm test gives 590 pass.
- **What can a player no longer see or do?** Nothing (the report's text only).
