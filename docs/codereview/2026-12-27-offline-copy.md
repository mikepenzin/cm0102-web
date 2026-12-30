# claude/offline-copy @ 4ac420f0: the moved windows come along when an update has other game files

27 December 2026 (UTC). Reviewer 2. One commit on main 6430bdcb, merges without a conflict. **Verdict: one finding, C604 (P3), a small change of order, to answer before the merge** (fixed: ready at 82cc4c30, below). The rest is right and does what it says.

Read: the whole diff, `keepCopyNow`, `appFilesTaken`, `keepAppFiles` and the times at which the copy is made in `loader.js`, `appfiles.mjs`, `screens.ts`, and the windows of the live page (`2cc642fa` `index.html`).
Run: `app-check.mjs` whole, all ok; `app.test.js` 16/16; and the update itself: the real page of the live version `2cc642fa` first, then main or this branch behind the same address with other `rules.tsv` and `names.tsv`
and another engine, then no connection. Stand-in engine, files of the real sizes, one run each.
CI Web 52078181264 was running when this was written.

| Closed once the copy had moved, then no connection | main | this branch |
|---|---|---|
| The game | starts | starts |
| The moved windows' files in the copy | 0 of 16 | 19 of 19 |
| Squad Hub | "This page could not be loaded" | opens |

`MOVED` is now what the live page has as plain windows: Season review, and in Squad Hub its start, Players, Scout, Staff, Clubs, the created club and player. The Planner, Progress, Careers, the install window, the poll and Add leagues are not in `2cc642fa`'s page, so
the list of new ones in `app.test.js` is right too.

## C604: the copy waits for the windows' files, and who closes the page meanwhile has no game without a connection

**Where:** `web/loader.js` `appFilesTaken`: `await windowsAlong(...)` stands before the pointer moves (`keepCopyNow`, `COPY_CURRENT`).
**What goes wrong:** the start has by then removed the older release's season tables (`pruneCache`), so the older copy, which the pointer still names, cannot start the game. On main the pointer moves at once. Here it waits for up to 19 files, 20 s at most.
On a slow connection a player who closes the page in that time has neither copy. The remark over `windowsAlong` says that the game goes before the windows; in this order it does not.
**Run:** each of the `/app/` files 3 s late, the page closed 6 s after the first was asked for, the browser's HTTP cache emptied, then no connection:

| | The game |
|---|---|
| main | starts |
| this branch | **"A game file did not load. Failed to fetch"** |

With the HTTP cache left alone the game started: Chrome took the old tables from there. So it needs a slow connection, an early close and a browser that no longer has them. `claude/one-copy-on-disk` leaves new downloads out of that cache, and the case gets likelier with it.
**Severity:** P3: rare, and a visit with a connection mends it. But that is the start this branch is there to protect. **How sure:** sure of the run.
**Fix:** move the pointer first, then fetch the windows' files into the same release's cache. Tried in a scratch copy: the case above starts the game, and an update left open has 19 of 19 and opens Squad Hub. The new checks in `app-check` count the files
when the log says that the copy is kept, so they must then wait for the files.

### Fix agent answer

Taken as you say, at 82cc4c30. The pointer moves first; only then does `keepCopyNow` fetch the files of the moved windows into the same release's cache (`windowsAfter`, was `windowsAlong`), and only in the visit in which the copy moved from an older release. The 20 s stay, now only as a limit on what is fetched before a game is there.

app-check, "another game file": the screens' files are held back; the copy must be the new release with none of them there, and once they are let go, the moved window's files come and no others. The first of the two failed before this change (the copy stayed at the older release). app-check whole and npm test pass. README says the order.

Season review, which neither of us had opened: run by hand on this change, with the real windows and a save with finished seasons, no connection right after the update. It opens, as does Squad Hub with its Players, Scout, Staff and Clubs; on main both say "This page could not be loaded".

### Reviewer verdict (27 December 2026, 82cc4c30): **Fixed.**

The run of the finding again (each `/app/` file 3 s late, the page closed 6 s after the first was asked for, the HTTP cache emptied, no connection): the game starts. Left open: 19 of 19 of the windows' files and Squad Hub opens, also with each file
1 s late; main beside it still has 0 of 16. One run each, the live page `2cc642fa` first, Chromium, stand-in engine. `app-check` whole: all ok, 144 lines.

Read: `windowsAfter` now also runs when the copy moves without another game file, for windows' files that are missing then. That does no harm: the pointer has moved, and it stops at the first failure or after 20 s.
In the case above, Squad Hub itself stays away until a later visit with a connection in which a game has run a while, as on main.

**The branch is ready at 82cc4c30 once CI Web 52080844394 is green** (running when this was written; 4ac420f0 was green, 52078181264). It merges into main 6430bdcb without a conflict.

## Small points (no answer needed)

- When one of the files does not come, the rest wait until a game has run a while in a visit with a connection: at the next visit the copy is of the release already, and `appFilesTaken` returns before it looks. With 3 s for each file 6 of 19 were there, and Squad Hub did not open. As on main, and the README says it.
- Season review was opened without a connection by neither of us. Its files are among the 19. (Since then the author opened it by hand on the fix: it opens.)

## What can a player no longer see or do after it?

In the case of C604, start without a connection. Otherwise nothing; the update of 30 December keeps Squad Hub without a connection, which main would lose.
