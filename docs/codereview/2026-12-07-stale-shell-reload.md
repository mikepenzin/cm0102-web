# Review: claude/stale-shell-reload (2026-12-07 17:35 UTC)

Branch claude/stale-shell-reload, head 9aa5ee029c2b9d18c0ccc952ad7e4d383b5e9ba5 (F1, reports cq13xz and 8axdjz): one
commit on main 174062f9. I read the diff and the code it relies on:
- release.js reloadForNewer and fromServer;
- loader.js download (the size errors at :918, :924 and :958), the start's catch, guardLeave, and where Squad Hub and
  Saved games are mounted;
- primeOffline (loader.js:1056);
- sw.js (fetch, keptFirst, serverFirst, fromCopy);
- server.mjs /version.json, files.json release, and SHELL.

No actionable findings. On the orchestrator's questions:

- No reload loop:
  - The guard is written before the reload (`setItem` before `reload()`). If the write throws (a private window, or
    storage that is off), there is no reload at all: release.js, "no guard against a loop: no reload".
  - A read that throws also gives no reload.
  - sessionStorage belongs to the tab and outlives location.reload(), so a reloaded page that is still stale sees the
    guard and shows the error instead.
  - A missing key reads as -Infinity, so the first time goes ahead. A garbage value gives NaN, and `NaN < STALE_MS`
    is false, so it goes ahead once and then writes a good value. Neither can loop.
  - After 10 minutes one more reload is allowed. That is at most one reload per 10 minutes per tab, and only on a real
    release difference.
  - stalepage.test.js covers these cases (2/2).
- Never during a game or with unsaved work:
  - The only call is in start()'s catch around the game files' download, before runEngine, so `running` is false.
  - Squad Hub and Saved games are mounted only in runEngine (loader.js:1490-1512) and hidden at the start
    (loader.js:1798), so nothing can be edited at that point.
  - Note, not a finding: a player could have Help's Send to the developer open and be typing while the files load.
    The reload would drop that note. The failure ends the download early, and the report is more likely written after
    the error box, so I leave it as a note.
- A real short download is not masked:
  - The reload needs two things: the size error after download's own tries (`again: true`), and /version.json
    naming a different release from files.json. Both come from releaseOf(inv), server.mjs:596 and :620.
  - On a page of the server's release, a real short file shows the same error as before.
  - With no answer (offline, or the server failing), it is the error as before.
  - A stale page with a flaky connection reloads once, then shows the error if it is still short.
- The fix works for the reported case:
  - /version.json is not in SHELL or in primeOffline's list, so even a tab whose page came from the kept copy
    (keptFirst) gets it from the server, not the cache.
  - The reloaded navigation is serverFirst. If the server answers within 6 s, it takes the new page; if not, the copy
    again, then the guard, then the error.
  - files.json has carried `release` since 3f8e312 (3 December), so kept copies from before that would not reload.
    That is negligible.

Tests on 9aa5ee02, in a separate worktree:
- stalepage.test.js: 2/2.
- web/ npm test: 405 pass, 0 fail.
- Not run: page-check. The loader's regex on the error key is checked here by reading; there is no browser test of the
  stale-copy path.
