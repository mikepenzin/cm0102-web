# Sudden stops "while in the game" (jspi engine): what they are, two players, what to do

18 December 2026. Research only: no code changed. Sources: the 38 reports of the two players the owner flagged (state
`claude` and the earlier `notneeded` ones of the same two browsers), and the 157 sudden-stop reports in the admin
errors list (its last 200 reports, 11 to 18 December), read through the support token. No player id, email or save
name is copied here: "Android player" and "Windows player".

## Summary

- A sudden stop is not an error the page saw. It is the absence of a goodbye: the page wrote a mark in localStorage
  while the game ran, and the next visit found it still there, so the last visit ended without `pagehide`. That
  happens when the tab's renderer process dies: a crash, the system killing it for memory, or a close or reload of a
  page whose renderer did not answer. A normal close, reload or navigation takes the mark off. A stop while the page
  was hidden is not reported (Android gets the "closed in the background" line, then no report).
- **Android player: a real crash, not a close.** Today's three stops are three tries of the same save in six minutes.
  Each tab died a few seconds after the last memory breadcrumb (6, 9 and 10 s before the next visit's report, which
  comes after a page load), while on screen, at the same point: just after the load ("Processing, Please Wait"), before
  the first day finished. On 17 December two tries of an earlier save both died at the same point too, after "Sunday 26th
  February 2006 (Afternoon)". A later try got past it. The memory numbers at the last breadcrumb are modest (engine
  memory 896 MB and never grown, guest heap 79 MB, engine's own heap 60 of 240 MB, JavaScript heap 10 MB). So either the
  peak is in the ≤ 10 s after the breadcrumb, or the renderer died for a reason other than memory. The data cannot tell
  which (below).
- **Windows player: most likely real crashes, with signs of a machine short of memory.** The bursts are visits of 0 to
  3 minutes, restarted within about a minute, dying at many different points (during the load, after Processing,
  after "Saving game data"). The same "Processing, Please Wait" took 2.3 s to 86.3 s on this machine (13 December:
  6.4, 86.3, 24.4, 13.1, 5.5, 14.2 s in one visit): a tenfold spread that looks like paging. On 12 December the engine
  still took 1,920 MB (0.8.1 layout), which Chrome on Windows counts against the tab at once. Today's single stop came
  90 minutes into a session, 23 s after the last breadcrumb, after a save: one stop, not a pattern by itself.
- **Android is most of it, across players.** Of the 157 sudden stops in the list: Android 88 (17 players), Windows 32
  (10), Mac 18 (6), iPhone 15 (8), ChromeOS 4. 149 of them on the JSPI engine, 148 "in the game".
- **Chrome's crash reports, shipped 17 December, matched none of them.** Not one report in the list has the `chrome`
  field (the server's join to a crash report from the same browser near the time). The header is live on `/`
  (`Reporting-Endpoints: default=… crash-reporting="https://cm0102.app/api/crash"`). Either no crash reports arrive at
  all, or Chrome sends none for these deaths. The support token cannot read `/api/admin/stats`, so I could not see the
  "Chrome's crash reports" counts: an admin can, and it decides which.

## 1. What "sudden stop" means in our code

`web/lastvisit.js` (`mountVisitMark`) and `web/loader.js` (around lines 110 to 175 and 2880 to 2920):

- `visit.begin` at the click on Start (`loader.js`, `visitBegan = Date.now()`), then `visit.step` at each of the
  game's long stages ("Loading game data", "Processing, Please Wait"; a stage that ends, "… took n s", sets the step to
  `in the game`). Each writes the mark `cm0102-visit` into localStorage, with the tab's own id.
- Heartbeat (`aliveNow`, every 10 s, and at once on `visibilitychange` and `freeze`): the mark gets `seenAt`, `ran`,
  `navigator.deviceMemory` and the log's last 30 lines (folded). This is the only time log lines are written: **up to
  10 s of the log before a stop is never in the report.**
- Memory breadcrumb (`breadcrumb.js` `createCrumbTracker`, every 5 s and at a change of phase): engine memory
  (`HEAPU8.buffer.byteLength`), guest heap high-water, engine's own heap and its room, the JavaScript heap (Chrome),
  the save loaded and one being written. No log lines.
- `away`: set from `document.hidden` at each `visibilitychange`. A mark with `away` is "closed in the background", not
  reported as a sudden stop (Android gets the start-box line "Your phone closed the game while it was in the
  background").
- The mark is taken off by `visit.end()`: on `pagehide` (every close, reload or navigation that runs the page's
  handlers), the error box, another tab taking the game, the page's own reloads and hops.
- The next visit (`takeLastStop`, only when no other tab holds the game's Web Lock) finds a mark less than a day old
  and not its own: "sudden stop: the last visit stopped while <step>", with "last alive N min ago, M min after it began
  loading", the tail, the breadcrumb ("…, n s before this visit") and the download breadcrumb. The server notes
  `aliveAt` from "last alive N min" (rounded to minutes) for the crash join (`stats.mjs` `crashOfStops`, 90 s before
  to 5 min after).

What leaves a mark behind (no `pagehide`), on screen:

| Cause | Fits a stop with a restart seconds later? | Would Chrome's crash report say? |
| --- | --- | --- |
| Renderer crash (a bug: V8, JSPI stack switching, GPU) | yes: "Aw, Snap!", Reload | yes, reason empty |
| Renderer out of memory (V8's own limit) | yes | yes, `oom` |
| The system kills the process (Android low-memory killer, Windows commit limit) | yes, on Android Chrome reloads the tab or offers Reload | not certain: an OS kill may not count as a crash |
| A hung page closed or reloaded by the player | only after the player waited; the heartbeat stops when the hang begins | yes, `unresponsive` |
| Whole browser killed or crashed, device off | rarely seconds later | no |
| The player closes the tab or reloads normally | no: `pagehide` runs, no mark | - |
| The player switches app or tab on a phone | no: `away` is set first, no report | - |

The page's main thread is not held by the engine for long: the JSPI engine yields at least every 12 ms when idle and
every 100 ms inside long work (`rt_web_breathe`, `web/README.md` "How it works"), so `pagehide` and the timers run
during "Processing". A close of a busy but breathing page takes the mark off. So a hang is unlikely unless the game
loops somewhere that never reaches a breathe hook.

## 2. The two players

### Android player (Chrome 159, an 8 GB device, a 2001/02 game with changing rules, now in 2006)

17 reports from 14 to 18 December (6 marked `notneeded` before). Times are when the next visit reported.

| Reported | Engine | Last alive | Visit ran | Breadcrumb before next visit | Last line in the tail |
| --- | --- | --- | --- | --- | --- |
| 14 Dec 16:27 | mxk32x9s | 0 min | 147 min | 17 s | a fixture moved, after "Waiting for other players…" |
| 15 Dec 06:55 | mxoafc0o | 0 min | 4 min | 15 s | Sunday 20 Feb 2005 (Evening) |
| 15 Dec 10:24 | mxojsea0 | 204 min | 4 min | 12,265 s | Sunday 20 Feb 2005 (Evening) |
| 15 Dec 14:14 | mxoph7qg | 0 min | 118 min | 18 s | a new version is out |
| 15 Dec 14:18 | mxoph7qg | 0 min | 2 min | 11 s | Processing (after load) |
| 16 Dec 13:41 | mxpve71c | 391 min | 9 min | 23,438 s | on-screen keyboard |
| 17 Dec 07:11 | mxqry8pk | 4 min | 1 min | 258 s | Processing (after load) |
| 17 Dec 12:25 | mxqry8pk | 46 min | 268 min | 2,741 s | Saturday 4 Mar 2006 (Evening) |
| 17 Dec 14:05 | mxqry8pk | 33 min | 68 min | 1,962 s | Saturday 25 Feb 2006 (Evening) |
| 17 Dec 14:10 | mxqry8pk | 1 min | 4 min | 63 s | Sunday 26 Feb 2006 (Afternoon) |
| 17 Dec 14:13 | mxqry8pk | 0 min | 3 min | 9 s | Sunday 26 Feb 2006 (Afternoon) |
| 17 Dec 14:21 | mxqry8pk | 5 min | 3 min | 280 s | Sunday 5 Mar 2006 (Afternoon) |
| 17 Dec 14:33 | mxqry8pk | 0 min | 11 min | 9 s | visible again after 4 min hidden |
| 17 Dec 22:04 | mxqry8pk | 285 min | 6 min | 17,120 s | Saturday 13 May 2006 (Afternoon) |
| 18 Dec 14:38 | mxsxefpk | 0 min | 4 min | 6 s | Processing (after load) |
| 18 Dec 14:40 | mxsxefpk | 0 min | 2 min | 9 s | Processing (after load) |
| 18 Dec 14:43 | mxsxefpk | 0 min | 4 min | 10 s | Processing (after load) |

Reading:

- Not a normal close: none of them is `away`, and a close or reload runs `pagehide`. Many restart within seconds
  (breadcrumb 6 to 18 s before a report that itself comes after a page load): the tab died and the player was back at
  once. That is a crash or a kill the player saw, then Reload. The long gaps (204, 285, 391 min) are the same death with
  the player coming back later.
- The same point, again and again, from the same save. Today: three loads of the same 111.2 MB save, each dying in the
  seconds after "Processing, Please Wait … took 3.8 to 4.4 s", with no day finished. 17 December 14:10 and 14:13: two
  loads of one save, both dying after "Sunday 26th February 2006 (Afternoon)", in the next step; the try at 14:21 got
  past it to 5 March. 15 December 06:55 and 10:24: both after "Sunday 20th February 2005 (Evening)". So the trigger is
  in the game's next step, mostly but not always the same: a day's work is not fully repeatable (the national fill's
  joins differ between today's loads: Turkey 2, then 1), which fits a peak near a limit better than a plain bug.
- What that next step is, I cannot say from the logs: the tail is written every 10 s, and a stage is named in the log
  only after 2 s (`src/recomp_rt/win/display.c`, `STAGE_TELL_S`) or when it ends. After "Processing" the game either
  waited for the player or ran the first day, and the last ≤ 10 s of lines are missing. Today's save is newer than the
  17 December one (111.2 MB against 106.2 MB at 13 May 2006), so the next day is likely late May to July 2006: the
  season's end and the new season with changing rules (new competitions, the 2006 World Cup, the U21 fill) are the
  heaviest days of a year. An inference, not seen.
- Memory: engine memory 896 MB in every report (it never grew), guest heap high-water 78 to 119 MB, engine's own heap
  60 to 61 MB of 240 MB, JavaScript heap 10 MB right after a load (159 to 179 MB after hours). None near a limit of the
  engine. The tab's whole size (what Android counts) is not in the breadcrumb: the touched part of the 896 MB, the
  canvas and GPU, the save's copies during the load. A day that grows the guest heap past 896 MB would show as engine
  memory growth only if a breadcrumb caught it.
- Today's first stop also had the release's copy for a start without a connection made in that visit (it fetches the
  page files and the engine into a cache, small); the two after did not. Not the cause.

### Windows player (Chrome 159, 8 GB or more, a 2026 game with changing rules)

21 reports: 7 on 12 December (an hour), 1 on 13 December, 12 on 16 December (two hours), 1 today.

- 12 December (engine mxi83tw0, the 1,920 MB layout of 0.8.1): visits of 1 to 6 min (one of 32), the next visit
  21 to 65 s after the last breadcrumb; stops after load, during the load, after a save. "Processing, Please Wait"
  25.2 s and 39.8 s where it normally takes 3 to 5 s.
- 16 December (mxpve71c, 896 MB): ten visits in 20 minutes, three of them dying before the game data loaded (the
  download breadcrumb at "engine main", the user folder read), the others after "Loading game data" or "Processing"
  (13.4 to 34.1 s). Then two after 70 and 18 min, after "Saving game data".
- 18 December (mxqry8pk): one stop, 90 min in, after "Saving game data took 3.7 s", 23 s after the last breadcrumb.
  Engine's own heap 131.3 MB of 240 MB (more than the 61 MB of the earlier visits: a new game made in that visit), guest
  heap 115.4 MB, JavaScript heap 116 MB. Not near a limit of the engine.

Reading: not normal closes (a desktop close runs `pagehide`; a hidden tab would be `away`). Deaths at every point of
the load within minutes, and the same stage taking from 2 s to 86 s, point at the machine running out of memory: Chrome
then kills a tab ("Aw, Snap! Out of memory") or Windows refuses it memory. Other programs or tabs are not in our data.
Today's single stop is too few to call a pattern.

### Other players

All sudden stops in the list (157), by system, with the time from the last breadcrumb to the next visit's report:

| System | Reports | Players | ≤ 20 s | 21 to 120 s | > 120 s | no breadcrumb |
| --- | --- | --- | --- | --- | --- | --- |
| Android | 88 | 17 | 32 | 6 | 46 | 4 |
| Windows | 32 | 10 | 7 | 17 | 6 | 2 |
| Mac | 18 | 6 | 10 | 1 | 1 | 6 |
| iPhone | 15 | 8 | 10 | 2 | 3 | 0 |
| ChromeOS | 4 | 4 | 0 | 3 | 1 | 0 |

Android is more than half, and a third of its stops restart within seconds. How many visits each system has is in the
statistics (not readable with the support token); without it the rate per visit is unknown.

## 3. Reproduction

Not done. What it needs:

- The players' saves are out of reach: both reports come from browsers without an account (`a:` ids), and
  `/api/admin/report-save` serves only an account's cloud save. The way to the Android player's save is to ask: an
  answer to the report (`/api/admin/report-answer`, shown on the page that holds that id) asking them to send a report
  from Help with the save attached. That is the owner's call (it writes to a player).
- A comparable save: `web/test/memory-check.mjs <build-web> <game folder> --changing-rules --days n` plays a new
  England game with changing rules on holiday and prints the engine's regions. To reach mid-2006 needs about
  1,600 days (at the 14 days in 24 s of `web/README.md`, about 45 min to an hour), a browser build of the engine (this
  container has no `emcc`) and the game files (not in this container). It would measure Linux Chromium, not the
  Android tab, so it answers "does the season's end in 2006 grow the engine's memory or the tab's", not "why this
  phone". Worth it after the telemetry below if the next reports point at a memory peak.

## 4. Recommendations, by likely impact

1. **Find out whether Chrome's crash reports arrive at all** (an admin: the "Chrome's crash reports" panel of the admin
   page, or `/api/admin/stats` `crashes`). If there are none since 17 December, the pipeline is broken and the cheapest
   fix of detection is there: a check that a renderer crash in Chromium (Playwright, a page with the header on
   localhost, then `chrome://crash` in that tab) posts to `/api/crash`. If crash reports do arrive but none matched
   these stops, these deaths are kills by the system (Android's low-memory killer, Windows' commit limit), which Chrome
   may not report: that points at memory. Cost: minutes for the panel; a small check otherwise.
2. **Keep the last seconds in the mark** (page only, diagnostics, no feature key, like the breadcrumb): write the log
   tail with each breadcrumb (every 5 s) and at once at each `recomp: progress:` line, and add to the breadcrumb
   whether the engine was working or waiting for the player (the busy sign already knows: `ui.js` mountBusy) and the
   game's date if the engine can tell it. Then a report says "died 3 s into Saturday 27 May 2006's processing" or
   "died while the player looked at the news". localStorage writes of about 30 short lines every 5 s: cheap. Also fix
   a small defect found on the way: `logLoadMemory` never logs after "Processing, Please Wait", because the engine's
   line is "Processing, Please Wait ... took n s" and the regex in `loader.js` `log` expects "Processing, Please Wait
   took" (no report has a "page: after Processing" line; "after Loading game data" lines are there). Cost: small.
3. **Measure the tab, not only the engine, on Android.** The breadcrumb has nothing of the renderer's own size on
   Android (`performance.memory` is the JavaScript heap only). `performance.measureUserAgentSpecificMemory()` needs
   cross-origin isolation, which the site does not have. Cheaper: log the touched pages of the engine's regions at
   each breadcrumb (memory-check.mjs already counts them) or the guest heap's current top, not only its high-water.
   Cost: medium (engine export or a page scan of the memory, which must stay cheap).
4. **Tell the player after a repeated stop on the same save.** Like the iPhone line after new-game stops
   (`newGameStops`): after a second sudden stop in a row in the game on Android, a start-box line ("The game stopped
   twice at the same point. Close other apps and tabs, then try again; if it keeps stopping, send a report from Help
   with your save"). It does not fix anything but gets us the save and stops a player retrying in a loop. A text a
   player reads: all ten languages (skill `web-languages`), and an early-access feature with its own key (skill
   `early-access`). Cost: small; the owner decides the words.
5. **Reduce the peak, once it is located** (after 2 and 3, or with the save): the season's end in 2006 with changing
   rules is the first suspect. Engine or game code: the strongest model, `same-save-check`. Cost: unknown until the
   peak is known.

Not recommended now: treating these as player closes (`notneeded`). The timings and the repeat at the same point from
the same save say the tab died.

## Needs the owner

- Whether to answer the Android player's report asking for the save (it writes to a player).
- The words of a start-box line after repeated stops (recommendation 4), if wanted.

## Built on claude/sudden-stop-diagnostics (the orchestrator's go, 18 December 2026)

Recommendations 2 and 3, and a test of 1. Nothing a player sees changes.

- **The last seconds in the mark** (`lastvisit.js` `batch`, `loader.js`): the heartbeat is every 5 s, in one write
  with the breadcrumb (before: the breadcrumb's write every 5 s and the tail's every 10 s, three writes in 10 s, now two),
  and each of the game's progress lines writes the step and the tail at once in one write. The tail is folded and
  scrubbed again only when the log has a new line. With it: `workAgo` (seconds since the engine last worked between two
  sleeps, from the busy sign's measure in `stoppableSleep`), `inputAgo` (the player's last pointer, key, wheel or
  touch) and `gameDay` (the last day the progress lines named: a weekday, a date and a part of the day only,
  `breadcrumb.js` `gameDayOf`). The report says: "page: at the last heartbeat the game was at work (its last work 1 s
  before), the player's last input 35 s before; the last game day in the log: …" (`activityLines`).
- **The memory line after a load** (`breadcrumb.js` `loadDoneStep`): it now comes after "Processing, Please Wait ...
  took n s" too (a test that failed first, `test/stopdiag.test.js`).
- **The tab's memory**: `performance.measureUserAgentSpecificMemory` (Chromium 89 and later) works only in a
  cross-origin-isolated page (COOP and COEP headers), which this site is not, and making it so would touch every
  third-party piece the page loads (sign-in, payments). So the breadcrumb takes `tab` only where it can be measured
  (once a minute: the measure waits for a collection), today nowhere. What each browser gives: Chromium (Chrome, Edge,
  Chrome on Android) the JavaScript heap (`performance.memory`, in the breadcrumb since before), Firefox and Safari
  nothing. The log says which at the start ("page: the tab's memory in a sudden stop's report: …"). The renderer's
  whole size on Android stays out of reach of a page.
- **Chrome's crash reports, tested** (`web/test/crashreport-check.mjs`): the real server behind a local https
  address, the game's page in Playwright's full Chromium 158. A `Page.crash`, the renderer processes killed with
  SIGKILL (as a system kills them) and a JavaScript heap run out each produced a crash report at `/api/crash`, kept with
  its reason (none, none, `oom`) and visibility. Playwright's headless shell sends no reports at all. So the server
  and the header work. One gap found and fixed: a page served at another address than the one its header named (the
  fly.dev address named `https://cm0102.app/api/crash`) gets no report through, because Chrome sends a report to
  another origin only after a CORS preflight, and `/api/crash` refuses OPTIONS (seen: nine OPTIONS, no POST). The page
  now names its own address (`server.mjs`, test in `test/crashreports.test.js` that failed first). The preview names
  its own (preview.cm0102.app) and the main site its own, so the players of these reports were not affected by it.
- Still open: whether Chrome on Android reports a renderer that Android's low-memory killer ends. Desktop Linux does
  (SIGKILL above). If the admin panel shows Android crash reports in general but none near these stops, that is the
  answer.
