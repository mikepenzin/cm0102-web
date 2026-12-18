# Review: claude/sudden-stop-diagnostics (sudden-stop diagnostics)

Reviewed 2026-12-18 15:23 UTC by the review agent. Branch claude/sudden-stop-diagnostics at 172c23f1, cut from main cb3d4dbe. Commits:
6fe166c5 (research), 2dc0df3f (Reporting-Endpoints and crashreport-check), 172c23f1 (diagnostics). Full review.

**No findings.**

## What I checked

- Tests at 172c23f1:
  - npm test: 1008 pass, 0 fail.
  - stopdiag.test and crashreports.test together: 19 pass.
  - crashreport-check (real Chromium, NODE_PATH=$(npm root -g)): all ok. A crash, a killed renderer and an oom each
    reach /api/crash, and the page names `https://localhost:<port>/api/crash`.
- Fail-first: with cb3d4dbe's breadcrumb.js, lastvisit.js, server.mjs and loader.js, crashreports.test fails "a page
  served at another address than the site's own names its own address", and stopdiag.test fails.
- Not run here: breadcrumb-check (needs the engine; the author's). Web CI on 172c23f1 was in progress at this review.

## Cost on a phone

- Writes:
  - Before: the breadcrumb's write every 5 s plus the tail's every 10 s, three per 10 s, and one per progress line
    (`visit.step`).
  - Now: one write every 5 s (`visit.batch` around `crumbs.tick()` and `aliveNow()`; nested batches write once), and
    still one per progress line. The step and the tail go in the same write (`loader.js` `log`).
  - Writes per minute fall from about 18 to 12, plus the progress lines as before.
- Size: the same mark as before. The tail is at most 30 lines of 300 characters (lastvisit.js foldTail), so under
  about 10 KB per setItem.
- localStorage is the right store here. A synchronous write is the one that survives a tab killed right after it;
  an IndexedDB transaction still open at the kill is lost.
- CPU:
  - The tail is folded and scrubbed again only when the log has changed (`same`, logCount/tailCount). During play
    the log does change, so that is at most once every 5 s plus once per progress line. The engine writes a progress
    line when a stage is named and when one of 2 s or more ends (display.c:301 and 322), so about one a second at
    the most.
  - Measured on this machine, one withoutNames of 30 lines of 300 characters takes 1.7 ms with 20 known names,
    7.5 ms with 200 and 54 ms with 1000 (namesIn lists the saves, backups/ and Databases/). A phone is a few times
    slower.
  - Non-blocking: if reports show players with hundreds of backups, cache the compiled name patterns in redact.js
    between calls with the same names.
- The input listeners are passive, capture-phase and only store a time. The whole-tab measure never runs today
  (`tabMemoryHow` needs crossOriginIsolated, which the site is not).

## Privacy

- The new mark fields are numbers (`workAgo`, `inputAgo`, `tab`) and `gameDay`.
  - `gameDay` must match GAME_DAY: a weekday, a day, a month, a 4-digit year and a part of the day, letters and
    digits only. activityLines checks it again before it reaches a report.
  - No path or file name can pass that pattern.
- The tail goes through the same `scrub` (withoutNames with namesIn) as before. A reused tail (`same`) is the one
  already scrubbed from the same lines. `begin` clears `seen`, so a new visit never reuses an old tail.
- The new log line "page: the tab's memory in a sudden stop's report: …" holds no player data.

## Reporting-Endpoints

`server.mjs` now names `https://<Host>` when the Host header passes `^[\w.-]+(:\d+)?$`, and the canonical address
otherwise. Before, the canonical address came first.
- cm0102.app: Host is cm0102.app, so the reports go to the same origin.
- preview.cm0102.app: same origin, and the same as its CM_PUBLIC_URL.
- cm0102-web.fly.dev: same origin. Before, it named cm0102.app, a cross-origin endpoint that Chrome preflights and
  /api/crash refuses. All three are served by the same app as their /api/crash, so the reports land in the stats of
  the app that served the page.
- A forged Host only changes the header in the forger's own response. `/` is not held in a shared cache (Fly, no CDN in
  web/deploy/README.md).
- Local http: it names https://localhost, which receives nothing. That was the same before when no canonical was set.

## What a player can no longer see or do

Nothing.
- `log()` keeps every line it kept before (keepLine), and the progress side effects (newGame, step, dlEnd, snowBusy)
  are unchanged.
- The log gains two kinds of line: "page: the tab's memory in a sudden stop's report: …" and "page: after
  Processing, Please Wait: …", which before never appeared because of the regex.
- Nothing on screen is removed.
