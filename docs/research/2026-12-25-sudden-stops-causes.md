# Sudden stops: why the game stops for players, and what would solve it

25 December 2026. Research and proposals only: nothing here is built, deployed or merged. Branch
`claude/sudden-stops-causes`, docs only. The experiments' scripts are in `docs/research/2026-12-25-sudden-stops-causes/`.

**Corrected on 26 December 2026** after its review (`docs/codereview/2026-12-26-sudden-stops-documents.md`, C566 to
C568). This document's own session was out of room, so the session of `docs/research/2026-12-26-stop-experiments.md`
made the corrections, on the branch `claude/stop-experiments`, which carries this file since then. Three things
changed, each marked "corrected" where it stands. The numbers counted from the reports are as they were.

1. **The fix of the count does not go to the live site by a promote.** A promote would bring the whole preview. It needs
   a small branch of its own from what the live site runs ("In short" 7, section 9 no. 1, "Needs the owner"). It was
   done that way on 26 December: 3d9540e8, live since that morning (`deploy/main` f8cb11ff).
2. **Memory on the phones was not seen, which is less than "seen to be small".** The phones' "JavaScript heap" values
   in the reports are rounded and up to 20 minutes old ("In short" 5, sections 3, 4 and 6).
3. **That the live site counts every browser closed in the background is measured on Linux only,** and supposed for
   Android. The estimate of 15 to 35 crashes rests on it ("In short" 3 and 6, sections 4 and 5).

**Added the same day by this document's own session**, which checked the three findings for itself and had the reports
to count from (it read them once more, section 1). Each addition is marked "added":

- for 2: how many of the phones' numbers are rounded, counted from the reports, with Chromium's lines and a run here
  (section 3, "The JavaScript heap of a phone, counted"), and the four players' numbers one by one (section 6);
- for 1: how much a promote would bring, counted on the whole history, and a trial of the fix on the live site's commit
  (section 9, under the table);
- for 3: the same mark at the row of the 896 MB block, which was also measured on Linux only ("In short" 5, section 4),
  a sentence in section 7, and the third way of section 11.

Every statement carries a mark: **[M]** measured in this session (the script or the count is named), **[R]** read (file and
line, or the source's address), **[S]** supposed. Line numbers are of main at `b9fa1f49` (the cited files are the same
at `ddb499bd`). The reporters are "player A" to "player D" by number of reports, and letters after that; no id, name or
save name is in this file.

## In short

1. A "sudden stop" is counted when the next visit finds the mark of a visit that did not take its mark off. That is a
   count of pages that ended without their close handler, not of crashes. **[R]**
2. Of the 167 in the newest 200 reports, **7 are crashes that Chrome itself confirms**, and 5 more are very likely
   crashes (an iPad, a 2 GB Chromebook). Five of the seven happened **at the very start of a visit** (0 or 1 minute
   in), as the engine starts or opens a save. **[M]**
3. **75 came back minutes or hours later.** On the live site's page code every browser that is ended after the game
   went to the background is counted as a sudden stop; with main's code none is. **[M] on Linux, [S] on Android**
   (corrected, C568: a phone writes the mark at another moment, section 7, and whether its "away" gets to the disk
   first was not measured; experiment 5 of section 7, with a phone, settles it). Most of these 75 are likely such
   closes. **[S]**
4. **73 came back within 16 seconds**, 54 of them from players A and B. Their pattern is: open the save, play a few
   minutes on a match day, end, be back in 4 to 9 seconds, open the same save again, up to ten times in a row. Chrome
   sent no crash report for any of the 54, though Chrome 159 on Android sends one when a tab on screen dies. **[M] [R]**
   So either the page is left and opened again at once (on purpose, to play a match again, or by accident, with
   Android's Back gesture), or the tab does die and their browser is one that sends no crash reports. I think the first
   more likely. **[S]** The fix that is on main tells which, within days of going live.
5. On the four 8 GB phones memory was **not seen** to end the game, which is less than "seen to be small" (corrected,
   C567; this point said "memory is not what ends the game" there). What the reports show: the engine's memory never
   grew, the saves are 30 to 167 MB **[M]**, and memory that the engine only reserves cost nothing where that was
   measured, on Linux (**[M]** there, **[S]** for a phone: added). What
   they cannot show: what the page holds outside the engine (the game's working files, a save being written, saves
   coming from the cloud). The phones' "JavaScript heap" values in the reports are no measurement of that: all are
   steps of Chrome's rounding, and Chrome repeats such a value for 20 minutes
   (`docs/research/2026-12-26-stop-experiments.md`, section 2). **[R]** Counted since (added): 123 of the 127 Android
   reports carry such a step, and 95 of them the lowest one, the 10 MB of the page's start (section 3). **[M]** Memory
   does end it on small computers (2 and 4 GB), and may be part of the crashes at the start. **[M] [S]**
6. My estimate hangs on point 4. If players A and B leave the game themselves, **15 to 35 of the 167 are real crashes**
   and 110 to 140 are closes or kills in the background. If their tabs die, 70 to 90 are crashes. At least 12, at most
   96. **[S]**, section 5 says how, and what the 15 to 35 rests on: neither leg of it is measured on a phone
   (corrected, C568).
7. What would help most, in order: put the already built fix of the count on the live site, as a small change of its own
   (corrected, C566: not by a promote); collect a few numbers for every visit for a week; after a real stop, tell the
   player what was kept and offer the last save; then look at the memory at the engine's start with the real engine.
   Section 9.

## 1. What was looked at

- **The reports.** The newest 200 of `/api/admin/errors` and each one's log (`/api/admin/report?key=`), GET only, read on
  25 December 21:47 UTC. They span 19 December 15:54 to 25 December 20:19 UTC. 167 are sudden stops, of **38**
  reporters (the brief said 37). The other 33, by the server's own kinds: 11 memory, 9 device (one 4 GB computer whose
  browser refuses 896 MB at the start), 6 bad call, 5 crash, 2 page. **[M]** The same list by state
  (`?state=claude`, `notneeded`, `fixed`, `nofix`) gave no older report. Nothing was refused. No save was fetched. The
  copies were in this session's scratchpad only and are deleted. Added: for the counts of section 3's new part the
  reports were read once more on 26 December 02:09 UTC, the same way. 166 of the 167 stops were still in the list,
  nothing was refused, and those copies are deleted too.
- **The code**: `web/lastvisit.js`, `web/breadcrumb.js`, `web/loader.js`, `web/stats.js`, `web/stats.mjs`,
  `web/server.mjs`, `web/sw.js`, `web/README.md` (lines 2031 to 2078, 479 to 492), `docs/web-port/memory-reserve.md`.
- **The live site's page code.** `lastvisit.js`, `breadcrumb.js`, `loader.js` and `sw.js` of the live site are byte for
  byte those of commit `d66862e1` (24 December). **[M]** (`diff` of the served files against `git show d66862e1:web/…`.)
  The live `lastvisit.js` has no last note (`createLastNote`): that is on main and the preview only. **[R]** Since
  26 December the live site runs `2ded988b`; these four files are the same there. **[M]** (added)
- **Chromium's source** at the branch point of Chrome 159 (branch 8154, commit
  `5abc82b75a12aba2070f008c93349d463e81dc10`, from `https://chromiumdash.appspot.com/fetch_milestones?mstone=159`), read at
  `https://chromium.googlesource.com/chromium/src/+/5abc82b75a12aba2070f008c93349d463e81dc10/<path>`.
- **Experiments** in Chromium 159 on Linux with an Android phone's emulation and the stand-in engine (section 7).
- **Not at hand:** an Android phone, an iPhone, Windows, the game files, and the admin statistics (the support token
  reads the error list only, `web/server.mjs:460-461`). So the totals of Chrome's crash reports are not known here.

## 2. How a sudden stop is counted

- The page writes a mark into localStorage (`cm0102-visit`) when the game begins to load (`web/lastvisit.js:123`), a
  heartbeat with the memory breadcrumb and the log's last 30 lines every 5 s (`web/loader.js:204`), `away` when the page
  goes to the background (`web/loader.js:180`, `web/lastvisit.js:132`), and takes the mark off at `pagehide`
  (`web/loader.js:176`, `web/lastvisit.js:128`). The next visit that finds a mark reports "sudden stop"
  (`web/loader.js:3563` and below). **[R]**
- So every end without `pagehide` is counted, whatever ended the page. And an end is only counted when the same browser
  opens the game again within a day (`web/lastvisit.js:11`, `DAY`). **[R]**
- **The live site and main differ.** On the live site a mark that says "on screen" is a sudden stop. On main the page
  also keeps "here", "away" or "closed" in IndexedDB (`createLastNote`, `web/lastvisit.js:47`), and a visit whose note
  says away or closed is not a sudden stop (`isSuddenStop`, `web/lastvisit.js:172`). **[R]** The difference is
  measured in section 7.
- **What limits the list.** Only players who allowed statistics; 3 reports a visit (`web/stats.js:21`); 20 automatic
  reports of one person and cause a day, more are only counted (`web/stats.mjs:66`, `459-465`); the list keeps 200
  (`web/stats.mjs:61`). Player A has 31 on 22 December: the day's count is in memory and starts again when the server
  restarts, so the list can hold fewer than a player sent. **[R] [M]**
- **A report has** the browser and system (`browserOf`, `web/stats.mjs:226-234`), the engine, the message and the log. It
  does not have: which Chromium browser it is (Chrome, Brave, Vivaldi, Edge on Android, Samsung Internet and an app's
  built-in browser all read "Chrome n · Android" there **[R]**), whether the game ran as a tab or as the installed app,
  how the next visit began (a reload, a new start), or a time on each log line.
- **"At work"** in a report says only that the engine's loop ran in the last 2 s (`web/loader.js:2336`, a sleep that
  came more than 8 ms after the last). It is "at work" in 145 of 156 reports that have it. It does not tell a match
  from a menu. **[R] [M]**
- **Chrome's own crash reports.** The game's page (`/` only) names `/api/crash` in `Reporting-Endpoints`
  (`web/server.mjs:959`, `318-321`). The server keeps the reason, the path, the browser, the time and whether the tab
  was on screen (`web/stats.mjs:628-673`). A stop is joined to a crash report by the same browser text and time only:
  90 s before to 5 min after the visit was last alive (`web/stats.mjs:97-98`, `678-691`). No id joins them. **[R]**
  `web/test/crashreport-check.mjs` passes here: a crash, a killed tab and an out-of-memory each bring a report to the
  server in Chromium 159 on Linux. **[M]**

### What Chrome 159 does when a tab's process dies (read in its source)

- **Android.** `ChildProcessLauncherHelper::GetTerminationInfo`
  (`content/browser/child_process_launcher_helper_android.cc:191-216`): a process that dies while the app is in front
  and the tab is visible gets `TERMINATION_STATUS_OOM_PROTECTED`, whatever killed it ("waitpid does not work on
  Android"); in the background it gets `NORMAL_TERMINATION`. **[R]**
- `RenderFrameHostImpl::MaybeGenerateCrashReport` (`content/browser/renderer_host/render_frame_host_impl.cc:17740-17900`):
  `OOM_PROTECTED` makes a crash report (reason out of memory, unresponsive, or none), unless the browser itself was
  closing the page. `NORMAL_TERMINATION` makes none. On a computer a crash, an out-of-memory and a kill by the
  system (SIGKILL) make one; a tab ended from the Task Manager does not. The report says whether the tab was visible. **[R]**
- `TabWebContentsObserver.primaryMainFrameRenderProcessGone`
  (`chrome/android/java/src/org/chromium/chrome/browser/tab/TabWebContentsObserver.java:174-228`): a tab on screen shows
  the sad tab and waits for the player's tap; a hidden one is marked to reload when it is shown again. **[R]**
- So in Chrome 159 itself, on Android, **a tab that dies on screen leaves a crash report, and one that dies in the
  background leaves none.** **[R]** Not measured on a phone. Reports wait in the browser's memory for about a minute
  before they are sent (`web/stats.mjs:96`), so a browser that is itself killed in that minute sends none. **[S]**
- Brave took the Reporting API out (its own note, `https://brave.com/privacy-updates/5-grab-bag`), so a Brave tab that
  dies sends nothing, and reads "Chrome 159" in a report. **[R]**, not checked on a current Brave.

## 3. The 167 in numbers

All **[M]**, counted from the reports with a parser in the scratchpad (not kept: it read private logs).

**By system:** Android 127, Windows 16, ChromeOS 13, Mac 4, iPad 3, Linux 3, iPhone 1. **By browser:** Chrome 159 on
Android 107, "Chrome 148" on Android 18, Chrome 159 on Windows 14, Chrome 158 on ChromeOS 9, Chrome 103 on ChromeOS 3.
**Engine:** JSPI 164, Asyncify 3. **Step:** "in the game" 160. **Device memory:** Android 8 GB 123 and 4 GB 4 (Chrome
on Android tells 8 at most **[S]**, so 8 means 8 or more).

**By reporter:** A 56, B 19, C 17, D 15, two with 7, eleven with 2 or 3, and 21 with one.

**By day** (all stops, of them back within 16 s, without A and B):

| | 19 | 20 | 21 | 22 | 23 | 24 | 25 Dec |
|---|---|---|---|---|---|---|---|
| all | 18 | 21 | 16 | 46 | 31 | 17 | 18 |
| back within 16 s | 6 | 9 | 3 | 27 | 20 | 5 | 3 |
| without A and B | 11 | 9 | 16 | 14 | 17 | 12 | 13 |

Without players A and B the count is flat: 9 to 17 a day.

**How long until the player was back.** Each report says how many seconds lay between the last breadcrumb and the
visit that reports (at most 5 s of it is the breadcrumb's own age). This is the most telling number in the reports:

| back after | Android | Windows | ChromeOS | Mac | iPad | Linux | iPhone | all |
|---|---|---|---|---|---|---|---|---|
| 16 s or less | 64 | 5 | 0 | 0 | 3 | 1 | 0 | **73** |
| 17 to 120 s | 7 | 6 | 6 | 0 | 0 | 0 | 0 | **19** |
| 2 to 15 min | 9 | 1 | 3 | 0 | 0 | 1 | 1 | **15** |
| 15 min to 4 h | 32 | 3 | 4 | 1 | 0 | 1 | 0 | **41** |
| over 4 h | 15 | 1 | 0 | 3 | 0 | 0 | 0 | **19** |

(The iPad's three have no breadcrumb; their report says "last alive 0 min ago".)

- **The 73 fast ones:** A 44, B 10, D 4, the iPad 3, C 1, five other Android reporters 1 each, Windows 5 (four
  reporters with a Chrome crash report and one without), Linux 1. Player A's values: 4 s four times, 5 s thirteen
  times, 6 s nine times, 7 to 9 s thirteen times, 11 to 13 s five times. A page that ended on screen and was opened
  again about 4 seconds later gives exactly this.
- **The 19 of 17 to 120 s:** a 4 GB Chromebook 6, an 8 GB Windows computer 6, A 5, B 1, one more Android.
- **The 75 slow ones:** 28 reporters; C 16 (of its 17), D 11 (of 15), B 8, A 7.

**Memory in the reports.** Engine memory is exactly the 896 MB it starts with in 149 of 163 reports; it had grown (to
1056 MB, twice to about 1220 MB) in 14 reports of 9 reporters, none of them A to D. The guest heap's high-water has a
median of 79 MB (over 256 MB in 3: a 2 GB Chromebook and two Macs). The engine's own heap: median 61 of 240 MB. The
JavaScript heap is at most 37% of its limit in every report but that Chromebook's; that holds for the computers
only (corrected, C567: the phones' values are rounded and up to 20 minutes old, so they are no measurement of the
game; `docs/research/2026-12-26-stop-experiments.md`, section 2). A save was being written in 3; the
phase was "saving" in 8, and none of the 8 came back fast.

**The JavaScript heap of a phone, counted** (added 26 December by this document's session, for C567).

- The engine memory, the guest heap and the engine's own heap above are the engine's own counts, exact in every
  browser (`web/breadcrumb.js:31-34`). The JavaScript heap is Chrome's `performance.memory`
  (`web/breadcrumb.js:35-37`). **[R]**
- Chrome gives the exact number only to a page whose process is locked to its site. Any other page gets it rounded up
  to one of 100 fixed steps, the lowest 10,000,000 bytes, and gets the same value for 20 minutes
  (`third_party/blink/renderer/core/timing/window_performance.cc:358-367`; `memory_info.cc:45-46`, `80-105`,
  `118-166`). The value is kept for the tab's process (`memory_info.cc:71-74`), so a page that is opened again in that
  process can tell the number of the page before. On a computer Chrome locks every site, on Android only some
  (`docs/process_model_and_site_isolation.md:141-143`, `156-176`). **[R]**, in Chromium's source at the commit of
  section 1.
- Run here in Chromium 159 with `docs/research/2026-12-26-stop-experiments/jsheap_steps.mjs`: a page that is not
  locked says 10,000,000 bytes at its load, again with 300 MB of typed arrays, 10 s later and after a reload. A locked
  page says 315.5 million bytes with them. **[M]**
- In the reports **[M]** (the second reading; all 127 of Android were still in the list):
  - Android: in **123 of 127** reports, of 18 reporters, the number and its limit are both steps. Four reports of two
    other reporters carry an exact number: 55 to 110 MB.
  - Windows, ChromeOS and Mac: exact in all 29 that have the number. Of Linux's three, two are steps (one reporter:
    a browser that does not lock the site; an Android browser that asks for the desktop site reads "Linux" **[S]**).
  - Of the 123, **95 say 10 MB**, the lowest step: the heap as the page began. Visits under 20 minutes say 10 MB in
    94 of 104; the other 10 carry a higher step. Counted on 26 December: nine of them are one reporter's (C: 117 to
    527 MB), one is another's at 20 MB. Chrome keeps the rounded number for 20 minutes in a process, so 10 MB says
    "a process under 20 minutes from its first reading" and C's numbers say "a process that was not new" (measured
    with a small page on 26 December, and `third_party/blink/renderer/core/timing/memory_info.cc:71-94` in Chromium
    159.0.8154.112; an earlier version marked the reason as supposed). Visits of 20 minutes or more say 133 to
    326 MB in 18 of 19.
  - Where one log holds two or more of these numbers, they are all the same in 72 of 86 Android logs, and in 1 of 11
    on computers.
  - The four exact numbers are those of the two reporters whose reports carry an account's id; the 18 reporters with
    a browser's id have the 123 rounded ones. So signing in goes with the exact number, as Chromium's rule says; two
    reporters only. (Withdrawn on 26 December by this document's session: "Player C is signed in with cloud saves and
    gets the rounded number all the same." C is not signed in: all 17 of C's reports carry a browser's id. The
    sentence rested on a log line that every visit writes at its load.)
- So a phone's number says nothing of the game in a short visit. In a long one it says: at some moment of the last
  20 minutes the heap was at most this, and more than the step below (about 6% less). The number counts typed arrays,
  so a save held in memory is in it; its limit is the heap's alone (`memory_info.cc:48-56`). **[R]** What a phone's
  tab holds as a whole is in no report.

**Save size against minutes** (the brief's "larger saves ran longer"): under 50 MB 23 stops of 5 reporters, median
3 min; 50 to 100 MB 89 stops of 9 reporters, median 5 min; over 100 MB 26 stops of 9 reporters, median 30 min. But the
first two groups are players A, B and D. Without the four heavy reporters the medians are 138, 21 and 37 min (4, 19
and 11 stops): no trend that the data can carry. No stop with a save over 100 MB came back fast.

**Chrome's crash reports joined: 7.**

| reporter | system, memory | reason | minutes in | what the log shows last |
|---|---|---|---|---|
| Q | Windows, 16 GB | none | 0 | the engine had just begun; JavaScript heap 180 MB |
| AF | Windows, 16 GB | none | 0 | "starting the engine"; JavaScript heap 1561 MB |
| AI | Windows, 32 GB | none | 1 | the game opens a save from its start screen |
| C | Android, 8 GB | none | 0 | the engine had just begun; JavaScript heap 527 MB (a rounded number: section 3) |
| D | Android "148", 8 GB | out of memory | 0 | the engine at its start screen |
| Y | Windows, 4 GB | out of memory | 110 | a new season's setup |
| G | ChromeOS 103, 2 GB | out of memory | 30 | a save of 270 MB; engine memory 1056 MB |

Five of seven are in the first minute of a visit. The first four came back in 3 to 11 s, as did Y. Every tab was on
screen where the report says. None is of player A or B.

**Added on 26 December by the session of `docs/research/2026-12-26-stop-experiments.md`.** The four reports with reason
"none" are all in minute 0 or 1. Since that day one way is known in which Chromium itself ends a tab at such a moment
with memory to spare, and reports it without a reason: the page joins the parts of a stored save
(`docs/research/2026-12-26-first-minute-memory.md`, section 1, on `claude/first-minute-memory`; who reads a save so on
the live site, and Chromium's source for the report: section 3 of the stop experiments' document). The fault needs a
stored save whose parts are joined at a moment when the browser is behind: right after a collection in the page, or
while the device's processors are busy (the stop experiments' section 3; an earlier version of this note named the
collection only). At a start that is shown with the site's own storage code on made-up saves; the real page with 27 real
saves stored ended in none of 155 starts, 59 of them on a busy machine (the other session's run of 26 December), so
there it is not common. One of the four fits by what was read (AI: a save was being opened). This document's session
read the logs of the other three again on 26 December for that question: AF ended in the vault's check of the stored
saves or right after it, before the engine ran, and Q and C within 4 and 5 s of the engine's start, with that check just
done and no further read to be seen (the table, and what follows from it: section 3 of the stop experiments' document,
"What fits, and what does not"). So one more fits by its place, and two share only the kind and the moment (review C571;
the first version of this note said "it fits these four"). It is proved for none, and a tab that crashes by itself is
reported the same way.

## 4. What can end a page without its close handler (question 1)

"Trace" is what our data would show. "Seen" is whether the 167 show it.

| What ends it | Where | Trace | Seen |
|---|---|---|---|
| **The system kills the tab's process on screen** (memory, or a fault in the browser) | all | mark "on screen", fresh; back in seconds (the player taps Reload; an iPad reloads by itself); a Chrome crash report with reason none or out of memory **[R]** | yes: 7 confirmed, 5 at the start of a visit; the iPad's 3 **[M]** |
| **The system kills the tab in the background** | Android, iPhone, ChromeOS | mark says away: a log line, no report; no Chrome crash report **[R]** | not counted by design, so its number is not known |
| **The whole browser is ended after the game went to the background**: the player swipes it away, the phone frees memory, a battery saver or a cleaner app ends it | Android most, any | live site: a sudden stop, every time; main: "closed in the background", no report. Both **[M] on Linux, [S] on Android** (corrected, C568); back minutes to hours later, or seconds when the player opens it again at once; no Chrome crash report | fits the 75 slow ones, and the fast ones of A and B if they reopen at once **[S]** |
| **The whole browser dies on screen** (its own crash, a restart of the device, a flat battery) | all | a sudden stop on both; the mark on disk is 4 to 40 s older than the end on a computer **[M]**; no crash report | cannot be told from the row above |
| **A hang that the player ends** by closing the tab | computers most | a sudden stop whose last heartbeat is as old as the hang **[M]** (57 s for a hang closed after 10 s and read 45 s later; 13, 33 and 63 s for a hung page killed after 10, 30 and 60 s) | fits the 19 of 17 to 120 s; a Windows reporter's log shows steps of 18 to 75 s **[M]** |
| **Memory: the 896 MB block** | Windows | every page of it counts at once (`docs/web-port/memory-reserve.md`) **[R]**; refusal at the start, or out of memory later | yes: the 9 "device" reports, and Y **[M]** |
| the same | Android, ChromeOS, Linux, Mac, iPhone | only written pages count: on Linux a block of 896 MB that is made and not written adds 0 to 2 MB **[M]**; not run on the others **[S]** (added, the same kind of mark as C568) | the engine's memory stayed at 896 MB on the four phones **[M]**; what the phone counted for the tab is in no report |
| **The tab's whole size**: the engine's code, the canvas, sound, the JavaScript heap, cloud saves in memory | small devices, and the start | out of memory in Chrome's report; a large JavaScript heap in the breadcrumb | yes at the start: 1561 MB of JavaScript heap at a crash in the first minute on Windows **[M]**, and 527 MB in a phone's report, which was really reached at some moment of the 20 minutes before. The 10 MB of the phones of A, B and D is the value of the page's start, repeated: it says nothing about the game (corrected, C567) |
| **An idle tab that grows** (6 MB a minute, 230 MB more after 40 minutes) | Chrome | explained in `docs/research/idle-memory-growth.md` (timers of the engine's sleep); its fix is in the live page code (`tickTimer`: `web/loader.js:2314-2318` on main, `1812-1816` in `d66862e1`) **[R]** | not tested here |
| **JSPI** (a fault in the browser's stack switching) | Chrome | a crash with no reason at any time in the game, JSPI engine only | not seen: the confirmed crashes with no reason are all at the start; 164 of 167 are JSPI, so there is no group to compare **[M]** |
| **The graphics process** dies | all | the page lives on with a lost picture; the player reloads, the close handler runs | would not be counted **[S]** |
| **Timers** slowed or frozen in the background | all | the heartbeat pauses; nothing ends | not a cause **[S]** |
| **Storage writes** (a save being stored) | all | phase "saving" and a size being written | 8 in phase saving, 3 with a write; none came back fast **[M]** |
| **A service worker update** | all | none: a new worker only gets a message from the page (`web/loader.js:1865-1867`); the page reloads when the player presses its update button (`web/loader.js:829`), and a reload runs the close handler | not a cause **[R] [M]** |
| **A reload, a closed tab, another page opened** | all | none, with the page idle or busy up to 10 s at a time, on the live code and on main **[M]** | not counted, on a computer |
| **Pull to refresh** | phones | none: the page turns it off (`web/index.html:159`, `overscroll-behavior: none`) **[R]** | no |
| **iPhone and iPad**: the system ends the page for its memory ("A problem repeatedly occurred") | iOS | a sudden stop, back at once; WebKit sends no crash report | the iPad's 3, all while the game files were read **[M]** |

Two things about the installed app follow from the code. The manifest starts it full screen (`web/manifest.webmanifest:5-7`),
so it has no address bar and no reload button. And I found no button of the page whose purpose is "back to my last
save": the page's own reloads that I read belong to an update, the cloud sync, the account, out of memory, new
pictures, the editor, and the game's own Restart Game (`web/loader.js:829, 958, 1157, 1206, 2458, 2533, 2619`), and each
runs the close handler. **[R]** So a phone player who wants to go back to the last save in the middle of a match has the
game's own Load Game, the Saved games window, or closing the app and opening it again. Which of these the game allows
during a match was not looked at.

## 5. How many are crashes, how many closes (question 2)

| group | stops | what they are | mark |
|---|---|---|---|
| Chrome's own crash report | 7 | crashes | **[M]** |
| the iPad (3, while the files were read) and the 2 GB Chromebook's other two | 5 | very likely crashes for memory | **[S]** |
| back within 16 s, no crash report: A 44, B 10 | 54 | most likely closed and opened again by the player; else crashes in a browser that sends no reports | **[S]** |
| back within 16 s, no crash report: D 4, five Android reporters, Windows 1, Linux 1 | 11 | cannot be told | |
| back in 17 to 120 s | 19 | a hang or a wait that the player ended, a crash page left for a minute, or a close | **[S]** |
| back after 2 minutes or more (without the 4 above) | 71 | most likely the browser closed or killed in the background: the live site counts each one (**[M] on Linux, [S] on Android**; corrected, C568) | **[S]** |

- **At least 12** are crashes (7%). **At most 96** (57%), if every fast one and every one of 17 to 120 s were a crash and
  none of the slow ones.
- **If players A and B leave the game themselves: 15 to 35 crashes** (9 to 21%): the 12, up to half of the 30 that
  cannot be told (11 and 19), and a few slow ones after which the player left. Then 110 to 140 are closes or kills in
  the background.
- **If the tabs of A and B die: 70 to 90 crashes**, the 54 more.
- I think the first more likely (section 6), and it is not proven. Both stand on a second leg too: that the slow ones
  are mostly closes. Section 11 says how each can be wrong. The fix on main settles both once it is on the live site
  (a small branch of its own, section 9): after it, a stop that is still reported ended on screen.
- **What the 15 to 35 rests on (added, C568).** Three things, none of them measured on a phone. That players A and B
  leave the game themselves: read from the crash reports that did not come and from their pattern **[S]**. That the
  71 slow ones are closes or kills in the background: the live code counts such a close as a stop in the Linux runs
  **[M]**, and for Android that is supposed **[S]**, because a phone writes the mark at another moment (section 7).
  And "up to half of the 30 that cannot be told, and a few slow ones": a guess **[S]**. If the second fails on
  phones, slow ones are stops on screen, and the number moves towards the 96.

## 6. The four heavy Android reporters (question 3)

All **[M]**, but the row of the JavaScript heap is no measurement of the game (corrected, C567: its values are all
steps of Chrome's rounding, which Chrome repeats for 20 minutes). None has a save being written at the end. None is
near a memory limit as far as the reports can show, which is the engine's memory; what the page holds outside it was
not seen.

| | A | B | C | D |
|---|---|---|---|---|
| stops | 56 | 19 | 17 | 15 |
| browser | Chrome 159 | Chrome 159 | Chrome 159 | "Chrome 148" |
| device memory told | 8 GB | 8 GB | 8 GB | 8 GB |
| days with reports | 3 (11, 31, 14) | 5 | 5 | 5 |
| minutes of a visit, median (range) | 4 (0 to 49) | 2 (0 to 10) | 14 (0 to 566) | 10 (0 to 18) |
| back within 16 s | 44 | 10 | 1 | 4 |
| back after 15 min or more | 5 | 4 | 14 | 11 |
| within 10 min of the report before | 36 of 55 | 10 of 18 | 0 of 16 | 3 of 14 |
| last input before the last heartbeat, median | 3 s | 1 s | 10 s | 6 s |
| engine at work at the last heartbeat | 56 of 56 | 19 of 19 | 15 of 16 | 15 of 15 |
| save loaded | 50 to 59 MB | 30 to 40 MB | 140 to 167 MB | 91 to 97 MB |
| guest heap high-water | 73 to 112 MB | 42 to 47 MB | up to 95 MB | up to 103 MB |
| JavaScript heap as the report has it (rounded, up to 20 minutes old; counted again, added) | 10 MB in 47; 141 to 273 MB in 9 | 10 MB in all 19 | 10 MB in 1; 117 to 527 MB in 16 | 10 MB in all 15 |
| last progress line: the save's load / a save / a game day / none | 31 / 9 / 12 / 4 | 10 / 7 / 2 / 0 | 9 / 0 / 5 / 3 | 5 / 0 / 2 / 8 |
| same game day as the stop before | 3 of 10 | 0 of 1 | 0 of 3 | 0 of 2 |
| Chrome crash report | 0 | 0 | 1 | 1 |

- **A and B are one pattern.** Short visits whose only progress is the load of the save (28 of A's 38 visits of 6 min or
  less), 34 of those 38 followed by a return within 16 s, in chains (A: one of 10, one of 6, four of 4; B: one of 7, one
  of 4). Most of A's visits before a fast return ran 2 to 4 minutes (24 of 44). The longer visits end after a save or a
  game day, most on Saturday, Sunday or Wednesday of the game (A 18 of 24, B 8 of 8). Once A's game went back from
  5 February to 30 January of the game: what was played since the save was lost, or given up. The engines differ (A 2
  versions, B 5), the days differ, the phones differ.
- **For "they leave the game themselves":** no crash report in 54 ends, where C's and D's browsers sent theirs; visits
  of 35 and 49 minutes between the chains; small saves and an engine memory that does not grow (the rest of the tab is
  not seen, section 3); the same on two phones. A match played
  again from the save gives this, and so does a game that is left by accident: the page does not handle Android's Back
  (no `popstate` or `pushState` in `web/*.js` **[R]**), and the game has its menu at the left edge, where that gesture
  begins. **[S]**
- **Against it:** two of A's fast returns ended while the save was still loading, and four within a minute of the
  load. Nobody leaves there to play a match again; an accident or a dying tab ends there too. And 31 such ends in a day
  is a lot to do on purpose. The research of 18 December read the same pattern in another player as crashes.
- **C and D are another.** They come back after hours, almost never at once (C: 1 of 17 within 16 s; D: 4 of 15): a
  browser that was closed or killed while the game was not in front **[S]**. That is a supposition and no report marks
  it (added on 26 December by this document's session, counted again that day): at the last write the page was in the
  background in none of C's 17 and D's 15, the game was at work in 30 of the 31 that say, and the player's last input
  was 0 to 60 s before it (C) and 0 to 12 s (D). So at the last write the game was in front and the player at it; "not
  in front" would need the leaving to be lost between the page and the disk, which section 7 leaves open for a phone.
  C plays the largest saves of the four (the report's
  JavaScript heap was 527 MB once: reached at some moment of the 20 minutes before, by what is not known; an earlier
  version said here that C is signed in with cloud saves, which this document's session withdrew on 26 December);
  C's one
  fast return is a crash that Chrome confirms, at the engine's start. D's log holds 54 lines of a `TypeError` of the
  page (`Cannot read properties of null (reading 'dataset')`), which is a defect of its own and not the stop; D's one
  confirmed crash is also at the start.
- **What they have in common:** Android, 8 GB or more, JSPI, engine memory 896 MB throughout. **What they do not:**
  the browser (D), the size of the save (30 to 167 MB), how long a visit lasts, how fast they are back.
- A turn of the phone is not the trigger: 12 of A's fast returns came after a turn and 23 without; B never turns.

## 7. What was reproduced (question 4)

Chromium 159.0.8154.112 on Linux, headless and with a window, an Android phone's emulation, the stand-in engine
(`web/test/demo-site.mjs`). Scripts: `docs/research/2026-12-25-sudden-stops-causes/`.

### Run here

`ends.mjs` (how a visit ends and what the next one says), on main's page code and on the live site's (a worktree of
`d66862e1`, `REPO=`). All **[M]**:

| How the visit ended | live code | main |
|---|---|---|
| a reload; the tab closed; another page of the site opened; the page idle or busy 0.1, 0.5, 2 or 10 s at a time | nothing | nothing |
| the tab crashed, or its process killed, on screen | sudden stop (mark 1 s old) | sudden stop |
| the page hung 10, 30, 60 s, then its process killed | sudden stop (mark 13, 33, 63 s old) | sudden stop |
| the page hangs, the tab is closed 10 s later | not run | sudden stop (old mark) |
| the whole browser killed on screen, 8 to 130 s into the game | sudden stop (mark on disk 4 to 40 s old at the kill) | sudden stop |
| the page went to the background, the whole browser killed 0.3, 2, 6, 15, 45 s later | **sudden stop, all five** | closed in the background, all five |

The last row is the count's fault on the live site, and its fix, side by side. On Linux the mark on disk was 8 to 52 s
old in that row: Chrome writes localStorage late. On Android Chrome writes it when its activity stops
(`docs/research/2026-12-23-android-stops.md`, section 4 **[R]**), which is why a phone's mark is fresh. That part
cannot be run here. So for a phone the last row is supposed, not measured (added, C568): whether the page's "away" is
on disk there before the browser is ended is not known. Experiment 5 below settles it.

`memory.mjs` (the tab's process in a memory cgroup with a cap over what it has). All **[M]**:

| case | result |
|---|---|
| a WebAssembly memory of 896 MB made, not written, cap 300 MB | the process stays at 194 MB; 2 MB charged; nothing dies |
| the same, then written 16 MB at a time, cap 300 MB | killed after 288 MB written; the next visit: sudden stop, mark 7 s old |
| cap 700 MB | killed after 688 MB written; sudden stop, mark 4 s old |
| cap 1500 MB, 1024 MB written | lives |
| a JavaScript heap of 256 MB at most, filled | the tab dies in 5 s; sudden stop; the breadcrumb says 257 of 352 MB |

So the reserved block is free on Linux, and a tab that the system kills for memory is counted with a fresh mark and
tells nothing of its size in the breadcrumb unless it is the JavaScript heap that filled. The stand-in is honest for
these two points only. It says nothing of how large the real engine's tab is.

`web/test/crashreport-check.mjs`: passes (section 2).

### Needs the game files (for session_011yNyNmnayUsUPzfDcWPKyJ)

None of these was run: the game files and an engine build are not on this machine.

1. **The tab's size at the start.** The lead of this research is five confirmed crashes in the first minute.
   `tools/research/idle-memory/idle_probe.mjs` already starts the real engine and writes each process's `RssAnon` a
   minute; run it with `STAGE=page`, `STAGE=start` and `STAGE=game`, `MIN=2`, and read the renderer's peak from the first
   click to the first screen (sample every second for this: the probe's minute is too coarse). Then the same with a
   signed-in player's start as far as a test account allows: a cloud save of 150 MB and more coming or going while the
   engine starts. The question: how high does the tab go in its first minute, and what holds the 1561 MB of
   JavaScript heap that a Windows crash had (and the 497 to 527 MB that player C's phone told at its crash: a rounded
   number, section 3)?
2. **Where a small device dies.** `sh capped.sh <MB> <the probe's command>` puts the whole run under a memory cap and
   says at the end how much was held and whether the system killed a process. Caps of 2000, 1500, 1200, 1000 and
   800 MB for: a new game, a load of the largest save at hand, a season's holiday. At each death: the stage, and what
   `out.json` held last.
3. **How the real engine's visits end.** `BUILD=<build-web folder> GAME=<game folder> node ends.mjs`: the same table as
   above with the real engine (the page busy as the engine makes it, not as a loop does). The cases to watch are a
   reload and a closed tab during "Processing, Please Wait" of a large save: if the engine gives the page no turn for
   longer than the browser waits, a reload there could be counted as a sudden stop. `ends.mjs` waits for "in the game"
   only; a load of a save needs the runtime's test script, as `web/test/breadcrumb-check.mjs` uses it.
4. **The idle growth on the live code**: `idle_probe.mjs` with `MIN=120`, to confirm that the fix that is live holds
   (0.16 MB a minute in `docs/research/idle-memory-growth.md`).

### Needs a phone

5. On an Android phone, with the live site and then with the preview: start the game, open the list of recent apps,
   swipe the browser away, open it again at once. Does the page's log (Help, the log) say "the last visit stopped
   without the page closing"? Expected: yes on the live site, no on the preview. And how many seconds does it take?
   Then the same with Android's Back gesture from the left edge while the game is open, in the installed app and in a
   tab: does the game go away, and what does the log say when it is opened again? That is the cheapest test of what
   players A and B may be doing.
6. With a computer and a cable (`chrome://inspect`, then `Page.crash` on the game's tab): does a crash report of
   "Chrome · Android" arrive (admin statistics, "Chrome's crash reports")? That tests the reading of section 2.

## 8. Against the earlier research

Read after my own list was made.

- `docs/research/2026-12-23-android-stops.md`: its fault in the count, its fix and its table are confirmed here, also
  against the live site's own code, in Chromium on Linux as there. It left open how many of player A's are closes.
  New here: Chrome's source says a tab that dies on screen on Android leaves a crash report, C's one arrived and A's 44
  and B's 10 did not; the time to return splits the reports into three groups; B has A's pattern on another phone. It
  wrote that the page's "hidden" is late against Chrome's write as "an inference from the source": still not measured
  on a phone.
- `docs/research/2026-12-18-sudden-stops.md` judged that week's heavy Android player "a real crash, not a close",
  because the returns took 6 to 10 s and came at the same point of the same save. Both are also what a player gives
  who plays a match again. I think that judgement should be held open. **[S]**
- `docs/research/2026-12-10-report-triage.md` judged the Android stops kills in the background. That fits the slow
  group (C and D), not the fast one.
- `docs/web-port/memory-reserve.md` calls the growth of an idle tab "not attributed" (its section on the idle tab).
  `docs/research/idle-memory-growth.md` has since found the cause and its fix is live. The first file could say so.
- The brief's "saves over 100 MB ran longer": true of the medians, carried by three players (section 3).
- The brief's "Chrome's crash reports matched almost none, and none on Android": 7 now, 2 of them Android.
- The Christmas snow is the last log line of two confirmed crashes at the start. It is logged at every start between
  20 December and 1 January, the daily count without A and B did not rise with it, and it ends by itself. Nothing to
  do, except to look once after 1 January whether crashes at the start became fewer. **[M] [S]**

## 9. Solutions (question 5)

Ranked by what a player gains against cost and risk. Within the limits: the heap stays at 0x30000000 (Q152), no
cross-origin isolation, no feature taken away.

| # | What | For | Size | Risk | A player notices | How we know it worked | Way back |
|---|---|---|---|---|---|---|---|
| 1 | **Put main's fix of the count on the live site** (the last note; built, reviewed, on the preview) | knowing | small: a branch of its own from what the live site runs (`deploy/main`), with 80f2b831 and the four changes of `web/lastvisit.js` after it, reviewed and deployed alone (`cloud-deploy.sh --from`). Not a promote, which would put the whole preview on the live site (corrected, C566) | low | nothing | stops a day fall from about 24 to under 10 **[S]**; A and B stop reporting, or do not, which answers section 5 | the release before |
| 2 | **The numbers of section 10**, for every visit, for a week | knowing | small: page, server, one sentence of the privacy page, a table for admins | low; privacy text | nothing | stops per 100 visits by system, browser, app or tab, save size; under 10% of stops "cannot be told" | take the fields out; the stored ones expire with the reports |
| 3 | **After a stop that ended on screen: say what was kept, and offer the last save.** One line in the start box ("The game stopped. Your save of <when> is here."), the save as the first button, and where Auto Save is off, a hint to turn it on | losing less, telling | small to medium: page, ten languages | low; reverses "the player is told nothing" (5 December) | a line and a button after a stop, nothing else | the share of visits after a stop that load a save within a minute; fewer "my game is gone" messages | the feature's key in `web/features.js` off |
| 4 | **The start of a visit**: with the measurements of section 7 (1 and 2), keep what the page holds in memory low while the engine starts (cloud saves wait until the engine runs, one at a time) | fewer stops | medium; saves and sync, so its own branch and the strong review | medium | a cloud save may arrive some seconds later | confirmed crashes in the first minute per 1000 starts, before and after | a setting; the old order |
| 5 | **Chrome's crash report carries the visit's id** (`window.crashReport.set`; Chrome's Intent to Ship is of 22 January 2026, `https://groups.google.com/a/chromium.org/g/blink-dev/c/UD2RcDSb270` **[R]**; not tried in 159) | knowing | small | low; privacy text | nothing | each crash report joins one visit, with its phase and save size | stop setting it |
| 6 | **A second heartbeat from a Worker**, into IndexedDB: "the page gave no answer for n s" | knowing: a hang against a death | small to medium | low; a write a second | nothing | reports of 17 to 120 s split into hangs and deaths | take it out |
| 7 | **The game's Auto Save on for new games in the browser**, into its own file (`auto_save_own_file`) | losing less | small, engine option | medium: a pause at each save on a phone, storage, and the same-save check (Q152) | the game saves by itself every so often | minutes lost at a stop (section 10) fall | the option's default |
| 8 | **If the phone test shows that players leave the game this way**: Back asks before it leaves the installed app (a history entry of the page), and a plain "Load the last save" in the page's bar | fewer games lost by accident; no need to close the app to go back to a save | small | low; a question where there was none | a question at Back; a button | the fast group goes | the key off |

**What a promote would bring, and a trial of the fix** (added 26 December by this document's session, for C566).

- `cloud-deploy.sh --promote` puts the preview's very image on the live site, with no rebuild
  (`web/deploy/README.md:251-257`; the skill `deploy-preview-and-live`, step 3). **[R]** On 26 December the preview's
  commit (`deploy/preview`, `5155f02a`) holds 1340 commits that the live site's (`deploy/main`, `2ded988b`) does not.
  Without merges, 688 of them change `web/` or `src/`, in 609 files. **[M]**
  (`git rev-list --count --no-merges origin/deploy/main..origin/deploy/preview -- web src`, on the whole history; a
  clone without it counts fewer.)
- The way for one fix of the live site while the preview holds work that is not out yet is the skill's step 2
  (and `web/deploy/README.md:281-282`): a branch from `deploy/main`, the fix picked onto it, the review and the checks,
  `cloud-deploy.sh --from <commit>`, and that branch merged into main as well, because a later promote refuses a
  preview that does not hold what the live site runs. **[R]** The live site's commit does not hold the fix today; the
  preview's does. **[M]**
- The fix is five commits of main, not the three of the brief: `80f2b831` (the last note), `b388fd6d` (review C324),
  `82a5dd06` (a page closed while a cloud save came), `9179c465` and `c63df3d0` (an old mark; told once). Tried here on
  `2ded988b`, in a worktree that was thrown away, nothing committed or pushed **[M]**: the first has conflicts in
  three files (`web/lastvisit.js` in one place, the line that begins `mountVisitMark`, which differs between the live
  site and main; and the lists of checks in `.github/workflows/web.yml` and in the skill `web-checks`). With that one
  place solved by hand the other four apply, `web/test/lastvisit.test.js` passes (25 of 25) and
  `web/test/lastclose-check.mjs` says "all ok". The page's other checks were not run. So it is small, and it is page
  code of the live site: its own review, its own deploy, its own way back (`web/deploy/README.md:152`, "Going back").
- That a player notices nothing is what the fix's own review held it to ("Players see no change",
  `docs/codereview/2026-12-23-android-stops.md`). **[R]**

Not proposed: **cross-origin isolation** to measure the whole tab. It cuts a second window (the sign-in while a game
runs) from the page that opened it, and blocks every outside frame and picture that does not allow it (a video, a
payment page's parts) until each is changed. **[S]**: the sign-in and payment code was not read for this. The lab runs
of section 7 give the same numbers without it.
**A smaller engine memory**: the heap's place is fixed by Q152, and the 896 MB cost nothing where it was measured.

**Order.** 1 now, with 2 on the preview. 3 once the owner has said yes to telling the player. 4 after the session with
the game files has measured the start. 5 and 6 only if a week of 1 and 2 leaves too many that cannot be told. 7 and 8
are the owner's choices.

**What a player can no longer see or do after these:** nothing. 3 adds a line where the owner chose silence, and 7
changes a default of the original: both are under "Needs the owner".

## 10. The numbers to collect (question 6)

The smallest set that would settle the cause in a week. **Per visit that reached the game, sent by the next visit**
(or with the minute's ping), for visits that ended well too:

1. **How it ended**: closed; went to the background and did not come back; ended on screen; the error box. (Today only
   the third is sent.)
2. **Minutes it ran**, and **minutes since its last save**.
3. **Tab or installed app** (`display-mode`), and **which Chromium browser** (`navigator.userAgentData.brands`).
4. **The save in play: its size in MB, how many leagues, which data set, the season.** And the engine's version, the
   system and browser, the device's memory, which the reports have already.

**Per stop, from the visit that finds it:**

5. **How this visit began**: `performance.getEntriesByType('navigation')[0].type` (a reload, a new start, the
   back button), `document.wasDiscarded`, and how many times this tab loaded the page (`cm0102-loads`,
   `web/loader.js:133`, logged today only when memory runs out).
6. **Seconds from the last heartbeat to this visit**, as a number (today it is inside a sentence).

With 1 to 4 for every visit there is a rate: stops per 100 visits by system, browser, app or tab, save size and
leagues. That answers "is it the large games?" and "is it a few players?". With 5 and 6 a stop says whether the same tab
was reloaded or the game was opened anew.

Added: a phone's memory is not in this list, and Chrome's number cannot give it (section 3).
`docs/research/2026-12-26-stop-experiments.md`, section 2, proposes two numbers that the page counts itself; with them
a phone's report would show what the page holds.

**The privacy page.** It touches the sentence of `web/privacy.html:47-48`: "while the game runs, the page tells the
server once a minute how long it was played (while the tab is visible and you use it) and how many saved games, older
copies and data sets your browser keeps, with their total size." It would have to add: how each visit ended, whether
the game ran as a tab or as the installed app, and of the saved game in play its size, its number of leagues, its
season and its data set. No name, no file name. Number 5 of section 9 would also touch `web/privacy.html:77-80` ("We
keep only the kind of crash … No name, account or IP address is kept with it"): the crash report would carry a random
id of the visit.

## 11. Where this may be wrong

1. **The tabs of players A and B die; nobody leaves.** A browser without crash reports (Brave reads "Chrome 159"), or
   an app's built-in browser, with a tab that dies some minutes after a save is loaded, would give the same reports,
   and the ends during the load speak for it. Then 70 to 90 of the 167 are crashes, and the cause is still to find on
   those phones. **The cheapest test: solution 1.** A page that is left hears that it is hidden first, and main's code
   then keeps quiet. If the reports of such players stop once the fix is live, the game was left. If they go on, the
   tab died on screen, and number 3 of section 10 says in which browser.
2. **Chrome on Android does not send what its source says.** I read the branch point of 159, not a phone: reports that
   wait a minute in a browser that the phone kills are lost, and a phone on mobile data may hold them back. Then "no
   crash report" proves nothing on Android and the fast group could be the phone's memory after all. **Test:** the
   owner reads the admin statistics' crash reports by system for the week (two from Android are joined here; how many
   came in all?). Decisive: experiment 6 of section 7, one crash on purpose.
3. **The slow group is not what the live site counts by mistake, and hides crashes of large games** (widened for
   C568 and C567). That the live site counts a browser ended in the background is measured on Linux only. If a
   phone's Chrome has the page's "away" on disk before it is ended, the live site does not count such closes, and the
   slow ones ended on screen: a tab that dies there and a player who then puts the phone away looks like a close.
   Saves over 100 MB have only slow returns here, and a phone's memory is not seen in a report (section 3). Then the
   crashes are many more than 15 to 35, and memory may matter on phones too. **Test:** experiment 5 of section 7,
   five minutes with a phone. After solution 1 the slow ones that are left ended on screen; with the numbers of
   section 10, their rate by save size. In the lab: experiment 2 of section 7.

Also weak: the join of a crash report to a stop is by browser and time, so one of the 7 can be chance, and a crash
report can be missed (30 an address a day, `web/stats.mjs:95`). The reports are a week, and four players are 107 of
167.

## Needs the owner

- **A yes to put the fix of the count on the live site, as a small change of its own** (corrected, C566: it is on the
  preview, but a promote of the preview would bring everything else that waits there). The fix itself changes nothing
  for players.
- **A yes to the numbers of section 10 and the new words in the privacy page.**
- **A decision: tell the player after a stop that ended on screen** (solution 3). On 5 December the owner chose
  that the player is told nothing. This would change that for one line.
- **Five minutes with an Android phone** (experiment 5 of section 7): swipe the browser away while the game is open,
  open it again, and look at the log; then the same with the Back gesture. On the live site and on the preview.
- **A look at the admin statistics**: how many of Chrome's crash reports came from Android between 19 and 25 December?
- Later, the owner's choice: Auto Save on for new games (7); a question at Back and a "Load the last save" button (8).
- Nothing a player has is removed by any of this.
