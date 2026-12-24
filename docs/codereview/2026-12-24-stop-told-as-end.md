# Review: claude/stop-told-as-end @ 40f8c29e

24 December 2026 (UTC), by the second reviewer. One commit on main fb98d46b: `web/loader.js`, `end-check.mjs`, the stand-in
engine, the Vault workflow, README and the skill `web-checks`.

**Verdict: ready to merge, for the main site too.** No finding.

**Read:** the whole diff; in `loader.js` `fail`, `blocked`, `onExit`, `onAbort`, `stoppableSleep`, `letEngineGo`, `letPageGo`,
`rtRestart`, the move to another tab; `engine.js`. In the live site's Asyncify engine (mxy9b7rc) `callMain`, `callUserCallback`,
`handleException`, `maybeExit`, `abort`, `handleSleep`, `doRewind`, `whenDone`: the commit message describes them rightly.

**Run here:** the live site's own engines (files read by GET, kept here) with this branch's page and with main's, in Chromium, a stop
put into the game's sleep. The answer of the page, and the reports sent with statistics allowed:

| Case | main | this branch |
| --- | --- | --- |
| Asyncify, an error (`RuntimeError`) | "The game ended", 0 reports | "The game stopped", its error, Send to the developer, 1 report |
| Asyncify, an error without a value | "The game ended", 0 | "The game stopped", 1 |
| Asyncify, the engine's `abort()` | "The game ended", no button, 1 | "The game stopped", the button, 1 |
| Asyncify, `exit(0)` | "The game ended", 0 | the same |
| Asyncify, `exit(3)` | "The game ended with code 3", 1 | the same |
| Asyncify, the page left (`pagehide`) | nothing told | the same |
| JSPI, an error; one without a value | "The game stopped", 1 | the same |
| JSPI, an abort | "The game stopped", **2** | 1 |

Exit Game pressed in the game's own menu and confirmed, on both engines: "The game ended", no report. Restart Game on both: the page
loads again and the game starts. The abort of the JSPI rows is a stand-in (`onAbort`, then the error). `end-check.mjs` here all ok; CI's
Firefox and WebKit jobs are green on this head.

**Not run:** an online game with two players; a real Firefox or Safari with the real engine (CI's run uses the stand-in); a phone.

## What was asked

- **An online game's end:** the page has no end of its own for it. It closes the game through Restart Game (`onlineui.js`), which loads
  the page again; Exit Game is the same `onExit(0)` as alone. By reading.
- **A page closed during it, or the game moved to another tab:** `engine.letGo` is set first, so the errors of the engine the page took
  apart are not told.
- **Where `whenDone` never answers:** as on main. Nothing waits for it: `engine.ended` is only waited for where the sleep can be ended
  (`engine.stoppable`), which is JSPI alone. An engine that ends before its first sleep is told by `onExit` or by `callMain`'s own error.

## Small points (no answer needed)

- An error while the engine rewinds its stack (Asyncify's state 2; a "too much recursion" of Firefox could fall there) does not reach
  `whenDone`, and `onExit` does not come either: the picture stands still and the page says nothing, on main as here. Shown with an
  error thrown at that moment; how often it happens to players is not known. The window's `error` event does get it, so a look there
  at `Asyncify.state` could tell it, in a change of its own.

## What can a player no longer see or do after it?

Nothing. "The game ended" no longer stands where the game had stopped.

## The old code beside the new

Nothing new is stored. The preview and the live site can run it apart.
