---
name: web-checks
description: Which checks to run for a change to the browser page and server (web/), how to run them, how long they take, and the traps they hide. Use before pushing web/ changes, when the full run (run-all.mjs, this project's CI) fails, for "run the tests", "run-all", "page-check", "cloud-check", "editor-check", "scout-check", "early-check", "tour-check", "i18n-check", "screens", "Playwright".
---

# Checks of the page (web/)

All checks run here, not at GitHub (the owner, 2 January 2027). One command, from any folder of the repository:

| Command | What it runs |
|---|---|
| `node web/test/run-all.mjs` | the full set: the parts the branch changes against origin/main, each whole. **web** (unit tests, Angular, every browser check; ~35 min), **native** (ctest; ~2 min), **link** (Rust and end to end; ~1 min). The page's unit tests alone (~4 min) for the files outside web/ that they read: src/, tools/, tests/, server/, skills/, a few docs (`PARTS.unit`) |
| `… --touched` | while you work: the unit tests, and the browser checks for what changed (all of them for a file used everywhere) |
| `… scout-check tour-check`, `… native` | the checks or parts named |
| `… --all`, `… --list` | all three parts; only say what would run |

It sets everything up (npm ci, both Angular builds, Chrome 109 and Firefox 115, Firefox and WebKit, system packages), runs four checks side by side,
each with a limit of three times its usual time and its own log, and prints a line for each as it ends; the failed ones with
their `FAIL` lines, and the result with the commit, come last. Start it in the background with its output into a file (a
foreground command ends after ten minutes), change no file meanwhile (it would say FAILED: the files changed), and run nothing
heavy beside it: on 2 January 2027 a second run in the same container made four checks fail that are fine. Run the full set on the final head before the handoff, and give its last line there (CLAUDE.md). "CI" in this
project's texts means this run.

A new check (`web/test/*-check.mjs`) gets its line in `web/test/checks.mjs` (its time, what it is for, or why it is run by hand)
and a place in web.yml's matrix, which stays for an emergency; `test/checks.test.js` fails without them. web/README.md,
"Tests", says what each check covers.

**Firefox and WebKit.** Six checks (vault-keep, setsync, end, onecopy, packed, publicfiles) run in both too. A cloud session has only
Chromium; the command installs the two beside it at the first need, with the Playwright that is there (30 s, 0.7 GB with the
system libraries). The owner allowed this on 2 January 2027, for our sessions in their own containers, when a check needs them;
Chromium and the cloud environment's settings stay as they are. WebKit is the one nearest to an iPhone's Safari and finds
faults that no other does, but it is WebKit on Linux, not an iPhone. A handoff that touches saves, storage, downloads or the
start names its Firefox and WebKit run, or says there was none (`--chromium-only`; CLAUDE.md).

**What cannot run here:** the Windows and macOS parts of CM01/02.app Link (link-app.yml, started by hand), and what needs the
game files or an engine build in a session that has none (the lines with a `why` in checks.mjs).

Run each browser check as `NODE_PATH=$(npm root -g) node web/test/<name>`, its output into a file, and read the `FAIL`
lines and the last line ("… check: all ok").

| Check | Time | Run it for |
|---|---|---|
| `npm ci` then `npm test` (in web/) | ~3 min | everything; includes the translation tables (stale entries and placeholders fail) |
| vault-check.cjs | ~1 min | vault.js, saves in the browser's storage |
| keptread-check.mjs | ~4 min | vault.js, partsfile.js: how a kept save is read, Chromium's end of the tab, the room a removed save gives back |
| setsync-check.cjs | ~40 s | datasets.js createSetSync: a tab closed before a data set is stored, a set changed on two devices |
| smalldisk-check.cjs | ~40 s | the cloud's save where a real, small disk is full (root or sudo; mounts its own): account.js downInstead, saves.js outOfRoom, vault.js canBeRoom. A stand-in that says QuotaExceededError hides what Chromium really says |
| gonesaves-check.mjs | ~1 min | gonesaves.js, the card for saves the browser deleted, keepAsk in Saved games |
| info-check.mjs `[folder] [code]` | ~1 min | info.js (the ⓘ), what Saved games explains behind it (saves.js savesInfo, savesRisk, markInfo); in a folder: its pictures, in a language |
| lowdisk-check.cjs | ~7 min | notkept.js keepAsk and gonesaves.js against Chromium's own clean-up on a low disk (root or sudo; mounts its own; not in CI). Only the whole Chromium (`channel: 'chromium'`) keeps its promise; the headless shell does not |
| vault-keep-check.cjs | ~30 s | vault.js persist: the version before stays until the new one is stored; `BROWSER=firefox` or `webkit` too |
| onecopy-check.cjs | ~1 min | onecopy.js, the download in loader.js (Linux, root or sudo: a disk of its own) |
| publicfiles-check.mjs | ~45 s | publicfiles.js, the download in loader.js, CM_PUBLIC_FILES: a stand-in bucket that fails in each way; `BROWSER=firefox` or `webkit` too |
| page-check.cjs | ~10 min | loader.js, the start, Saved games, stats.js, report.js, the bar |
| editor-check.mjs | ~2 min | Squad Hub (editor.js, savedit.js, dataset.js), data sets |
| ownclub-check.mjs | ~1 min | Create club and Create player (ownclub.js, clubgen.js, dataset.js's take over; web/app/src/hub/hub-ownclub.ts, own-*.ts, hub-ownplayer.ts), their early access; build first |
| scout-check.mjs | ~2 min | the Scout (scout.js, editor.js), the Membership gate |
| typed-check.mjs `[form]` | ~9 min | the forms of Squad Hub (web/app/src/hub: fields.ts, more.ts, club.ts, member.ts, hub-player.ts, own-details.ts, own-style.ts; hub.js): what is typed, then anything else pressed at once, is in the file; build first |
| early-check.mjs | ~1 min | levels (levels.mjs, cloud.mjs planOf), Give on the admin page, early access (early.mjs, early.js, library.mjs, setspanel.js), admin.html |
| mainsite-check.mjs `[folder]` | ~3 min | the day a new version comes to the main site: the real server over a store as the live version left it, six kinds of player, in the Christmas week and after: nothing names a feature that waits (windows, What's new, server, browser storage), admins and testers have all, the days stay, releases and taking back; any new text that names a feature, early.mjs, whatsnew.js, a route of an early feature; build first |
| release-check.mjs `[folder]` | ~2 min | every key of features.js: nothing of it shows while not released, it is there once released (early.js applyGates, `data-gate`); a new key needs its line in PLACES; build first |
| adminearly-check.mjs `[folder]` | ~1 min | the admin page's Early access tab (admin-early.js, early.mjs change), on a laptop and a phone |
| tester-check.mjs `[folder]` | ~20 s | the tester's role (cloud.mjs setTester, planOf; admin.html People; the account dialog): given, seen, taken back |
| previewplayers-check.mjs | ~1 min | the preview's gate and audience (preview.mjs, server.mjs), its box and notice (preview.js, loader.js) |
| userfiles-check.mjs | ~1 min | the tabs Training, Searches and Printouts of Saved games (userfiles.js), Download all's folders |
| savesroom-check.mjs | ~3 min | Saved games on a phone (index.html, the messages over the list in loader.js drawNotices): a whole save in view, in ten languages |
| review-check.mjs | ~1 min | Season review (review.js, career.js), the Saved games row and its ⋯ menu (saves.js, setspanel.js) |
| noroom-check.mjs | ~3 min | a save of the cloud that finds no room here (account.js noRoom, loader.js roomText): fetched once, its line in Saved games, Try again |
| cloud-check.mjs | ~4 min | account.js, cloud.mjs, billing.mjs, payments, wording of the plans |
| tour-check.mjs | ~1 min | tour.js, the bar's buttons |
| notkept-check.mjs | ~2 min | notkept.js, midsave.js, the storing of the saves in loader.js (sync, storeEverything, leaveStored, the watcher), the start with site data blocked |
| packed-check.mjs `[folder of the old browsers]` | ~10 s | deploy/packs.mjs: the packed game files in the browser; `BROWSER=firefox` or `webkit` too |
| end-check.mjs | ~1 min | how the page tells the end of the game, a refused save and a stop (loader.js fail, onExit, onAbort, callMain; endtext.js), on JSPI and Asyncify; `BROWSER=firefox` or `webkit` too |
| lastclose-check.mjs | ~30 s | lastvisit.js: which ends of a visit the next one calls a sudden stop (tab or whole browser killed, hidden, frozen, closed) |
| stopsave-check.mjs `[folder]` | ~1 min | stopsave.js: the newest save after a stop on the screen, when it says nothing, its early access, its fit on a phone in ten languages |
| whatsnew-check.mjs | ~1 min | whatsnew.js, news.js, cards.js, the order of the panel, the start box, the cards and the tour; toasts (ui.js) |
| settings-check.mjs | ~30 s | settings.js, the Settings dialog (#account tabs), the bar's gear, Help's moved blocks |
| myreports-check.mjs | ~30 s | myreports.js, Your reports in Help, `/api/report/mine` |
| reportlimit-check.mjs | ~20 s | report.js: 20 sent reports a day, the message, what the player wrote kept |
| backgrounds-check.mjs | ~30 s | backgrounds.js, bgpics.js, backgrounds.mjs (sets, own pictures), the start's pictures |
| christmas-check.mjs | ~1 min | Christmas 2026 (christmas.js, christmas.mjs, the Christmas lines in account.js, Help's pretend switch) |
| poll-check.mjs `[folder]` | ~1 min | the site's polls (polls.js, poll.js, polls.mjs, admin-polls.js, web/app/src/poll); build first: `node web/build-app.mjs --check` |
| phonehost-check.mjs | ~2 min | hosting from a phone (phonehost.js, onlineui.js, online.js wake): an emulated iPhone and Android phone away for a minute (`PHONE_AWAY_MS` shortens it) |
| invitecard-check.mjs | ~1 min | the host's invite card (onlineui.js: the card, Copy link, Share, Invite in the bar), on a laptop and an iPhone 15 |
| submenu-check.mjs `<build-web> <game> [folder] [--asyncify]` | ~2 min | a finger on the game's menus (touch.js, submenu.js) with the real engine; needs an engine build and the game files, not in CI |
| app-check.mjs | ~30 s | the Angular screens (appscreens.js, web/app), the keys of a dialog (keyboard.js), the screens' background copy (loader.js, sw.js); build first: `node web/build-app.mjs --check` |
| install-check.mjs | ~30 s | Install the game (install.js, web/app/src/install), the browser tip's button, the icon's shortcuts and the manifest; build first: `node web/build-app.mjs --check` |
| oldbrowsers-check.mjs `<folder>` | ~30 s | every Angular screen in Chrome 109 and Firefox 115 (a new screen: its case there); once before: `--install <folder>`, 400 MB |
| screen-dump.mjs `<review or hub> <file>` | ~2 min | a window that moves to Angular: what a player sees and can press, on main into the file, then on the branch with `--against` |
| addleagues-check.mjs | ~40 s | Add leagues to a career (leaguespart.js, leaguesadd.js, addleagues.js, web/app/src/leagues), Squad Hub's start; build first: `node web/build-app.mjs --check` |
| careers-check.mjs | ~30 s | the Career diary (diarybook.js, web/app/src/careers), Season review's opening on a season; build first: `node web/build-app.mjs --check` |
| timeline-check.mjs `[folder]` | ~30 s | the career's timeline in Season review and in Careers, its PDF and picture (story.js, storydraw.js, storyblocks.js, storypicture.js, storypdf.js, storyfile.js, web/app/src/timeline); in a folder: its pictures; the same build first |
| planner-check.mjs | ~30 s | the Squad planner (planner.js, web/app/src/hub/), the row of Squad Hub's tabs; the same build first |
| loading-check.mjs | ~2 min | what is on its way in Careers and Season review: the trophies' pictures (app/src/trophies.ts, trophyart.js), the loading sign (app/src/loading.ts, ui.js waitingHtml, `data-coming` in index.html), every Angular screen's first opening (appscreens.js); the same build first |
| careers-account-check.mjs | ~20 s | the Career diary in the account (diarybook.js sync, careers.mjs), Delete account (server.mjs deletionSteps, account.js); the same build first |
| progress-check.mjs | ~30 s | Progress between saves (squadbook.js, squadread.js, squadchange.js, web/app/src/hub/hub-progress.ts), Squad Hub's tabs that are Angular screens; the same build first |
| tabs-check.mjs | ~1 min | the rows of tabs (index.html `.tabs`, `.ed-tabs`), a tab's name in any language; the same build first |
| hub-look-check.mjs | ~3 min | how Squad Hub fits its words in every language (`.ed-head`, `.ed-grid`, what is beside a list), on two phones and a laptop; the same build first |
| unavailable-check.mjs | ~25 s | Squad Hub's tab Injuries and bans (unavailable.js, web/app/src/hub/hub-unavailable.ts); the same build first |
| i18n-check.mjs | ~1 min | any text a player reads (see the web-languages skill); with the Angular tab of Squad Hub: build first, `node web/build-app.mjs --check` |
| screens.mjs `<folder> [code]` | ~2 min | the look: it lists a button whose text is off its middle and a row (flex or grid line) whose items are not level; with a language, a cut or off-window label; build first: `node web/build-app.mjs --check` |

The Angular screens' component tests: `npx ng test` in `web/app` (after a build, which installs). Tests of the build's output:
`node web/test/app-build.mjs --again`; their size against the budget: `node web/test/app-size.mjs`. For a new or changed screen also
`NODE_PATH=$(npm root -g) node web/test/app-measure.mjs` with nothing else running: give its times and Settings' in the handoff.

Unit tests alone: `ls web/test/*.test.js | xargs node --test`.

## Traps

- **`npm ci` first** (web/): the server's one dependency, `@napi-rs/canvas` (yearlink.mjs, the year card's link
  preview), is in `package-lock.json`; without it `test/yearlink.test.js` fails, and the server itself falls back to the
  plain card.

- **Exact English in checks.** cloud-check, tour-check, scout-check and billing.test.js wait for exact sentences;
  reword a text and grep `web/test/` for its old words. (Runs #128 and #129 failed on a reworded membership note.)
- **A second visit starts at once.** The start box shows only while game files are to be fetched; a check that opens a
  second page in the same browser context waits for `#go` *or* `window.__fake` (see scout-check's `editorOn`).
- **Keys.** keyboard.js's guard stops the page's keys at the window before an element's own listener; a part of the
  page that wants a key registers through `onPageKey` (the tour, Squad Hub's tabs).
- **Playwright and the page's account.** `/api/me` can be played by `ctx.route` (scout-check); a change of account
  reaches the page through `new BroadcastChannel('cm-account').postMessage({ ok: true })`.
- **A check that kills a tab** does it with `crashTab` (test/crash-tab.mjs): a late answer for the dead tab can otherwise end
  the check inside Playwright ("Assertion error", "Invalid InterceptionId").
- **The stand-in site** (test/demo-site.mjs) has accounts, a Buy Me a Coffee offer and a library; `startDemoSite({
  withLibrary: false })` for a server without one.
- **Screenshots** for a person: deviceScaleFactor 2; `screens.mjs <folder> <code>` shoots every screen in a language
  on a laptop, a phone upright and sideways.
- **A check that fails in the full run and passes alone** is not "only load": a player's old phone is as slow. The run names it
  ("second try"); look at its first log, and fix the wait in the check or the page.
