# The adviser's six experiments against sudden stops: what the code does, what each would save, and one order

26 December 2026, branch `claude/stop-experiments`. Investigation only: nothing in `web/` or the engine is changed, no
deploy, no player contacted, no report, statistic or save of a player read. The numbers of the 167 stops are those of
`docs/research/2026-12-25-sudden-stops-causes.md` (branch `claude/sudden-stops-causes`, 8d4dd176; "yesterday's
document" below). The measuring scripts are in `docs/research/2026-12-26-stop-experiments/`.

Every statement is marked: **[M]** measured here, **[R]** read in the code (file and line; lines as of main a1663c28),
**[S]** supposed. "Stand-in" means made-up bytes or a made-up save in a save's layout: no game file and no real save was
used here. The original's own code is not in this repository: where an address of the original is given, it is the one
that the named file of this project cites, and it was not read again here. The runs that need the real engine were done
by the session that has the game files ("the other session" below; its numbers are marked **[M, there]**): its document
`docs/research/2026-12-26-first-minute-memory.md` and the lines of my probe from its runs A to D, both on
`claude/first-minute-memory`, 7d7117fa. Section 12 has them. Its answers of the afternoon and evening of 26 December are
in that document at ce3502c0 and 3c9f7169 and in two messages; section 12 says which.

## The six at a glance

| # | The adviser's experiment | Verdict | What it would save | Risk | Effort | How sure |
|---|---|---|---|---|---|---|
| 1 | Background analysis off while the game is played, for a test group | **Leave the experiment.** What runs is small. **But fix what it led to:** each look at a save joins the save's stored parts, and at such a join Chromium itself can end the tab (new on 26 December, section 3). The fix is in the vault, for every reader. It is built, reviewed, and on main and the preview (26 December): in Chromium the page no longer makes a Blob from a stored one, at the start's check either. | The experiment: two short peaks of 50 to 70 MB, a third to two thirds of a second for each save that is new; nothing that lasts. The fix: one way in which the tab dies when a stored save is read, with memory to spare. With the real page the lab saw it at the Career diary's moment; with the site's own vault code and made-up saves also at the check that every start makes, in a newly launched browser too, when the test machine was busy; the real page with 27 real saves stored has not shown it at a start (155 starts) | none to saves; switched off, the year ledger and the Career diary learn of a save only at the next start | none for the experiment; the fix is built | What runs: sure **[R]**. Its cost: measured on a stand-in save of 270 MB, on a computer **[M]**; no phone. The kill: measured with the real page, 2 of 41 loads and then 9 of 102 **[M, there]**, and here **[M]** with the site's own vault code through a start, 60 made-up saves, nothing forced: 15 of 20 one-minute runs ended with five tests at once; none of 8 with one test alone on the machine (1,433 starts); alone with four workers or programs counting beside it, 7 of 8. With 27 made-up saves of real size and four workers counting: 3 runs of 3, about one start in 115; idle, none in 439. With the first fix (the handles held, withdrawn) 17 of 20; with the fix as built now none of 8 here and none of 52 there. The real page at a start, 27 real saves stored: none of 155 starts, 59 of them on a busy machine **[M, there]**: too few to show a start safe, enough to show that it is not common. How often a player's start meets it is not known; no phone |
| 2 | The save read cache from 48 MB to 12 MB on mobile | **Do it later, in a better form:** empty the cache when a load has ended, on every device. No experiment with players. | 40 MB stay in the tab after a load, with every save measured. 12 MB "on mobile" would give 32 MB of that and make a load read a third more from the storage; emptying gives all 40 MB and no more reading | low; it is the vault, so the strong review | small | Measured with the real engine **[M, there]** (run B, one run each): fewer pieces do not lower a load's peak (860, 866 and 975 MB with 12, 3 and 1 kept); with one piece a load reads nine times as much and takes 2 s longer; with three it is no slower |
| 3 | Asyncify against JSPI on the affected Android devices | **Leave it.** Nobody to compare with, and the other engine is no lighter and is slower. | nothing: with the real engine the two are within about 30 MB wherever both were measured the same way, Asyncify the larger; it was 16 to 33% slower in Firefox. The fault of row 1 is the page's and the browser's, the same with both engines | medium: a slower game for the test group | none (the test address exists) | sure that the reports cannot answer it (164 of 167 ran JSPI) **[M]**; the engines' memory measured on Linux **[M, there]**; no Android phone measured |
| 4 | Temporary working files to disk | **The large step (the files on disk): not now. A small step later:** give each working file its room at once while a save loads. | The working files are 45, 68 and 151 MB for saves of 38, 118 and 218 MB (about 113 MB for one of 149 MB): they follow the players loaded and the years played more than the save's size, and are never under 33 MB. The small step: 35 MB off the peak of a load with a small or middle save, about 100 MB with the largest, and 4 to 19 MB that today stay for the whole visit | small step: low. Large step: high, every read and write of the game's own files | small; the large step 1 to 2 weeks | Measured with the real engine, four saves, one run each **[M, there]** (run A), on a computer. What a week of play touches: one run (D), 26 to 43 MB of 69 MB, and the save read every file back (section 6) |
| 5 | The additional 115 MB of Changing Rules | **Found and proved (run C): the club records merge at a new game. Do it later, small.** | 50 to 115 MB of the tab in every visit that makes a new game of 2001 (changing rules is on by default); less in a start that also reads a squad database. In the run the game's whole database was read a second time and its largest files were built again, to add 29 clubs and 16 cities | low to medium: engine code at a new game; the merged files must stay byte for byte | small to medium | The code: sure **[R]**. That it is the 115 MB: proved for a start of 2001 **[M, there]**: the engine's own heap is 177.1 MB with the merge and 61.4 MB with it switched off, and the tab 113 to 117 MB lower; one run each |
| 6 | Recovery checkpoints | **Do it, as a decision, not as new machinery:** the Auto Save file is the checkpoint; after a stop, one line and a button. No saves by the clock. | no memory. Progress: the minutes lost at a stop | medium: a save is itself a heavy moment for memory (the tab 133 MB higher for under a minute with a save of 116 MB); a default of the original changes | small to medium | The parts that exist: sure **[R]**. A save's cost: one run in the lab, 1.7 s **[M, there]**; on a phone not measured |

The numbers marked **[M, there]** are the other session's, measured with the real game on a Linux computer. It
corrected its document on 26 December (its test tool had inflated every run that downloads: section 12) and then ran my
runs A to D. This version uses the corrected numbers only.

## In ten lines

1. The adviser starts from "160 of 167 stops happened during ordinary gameplay". Half right: in most of them a game
   was running and was not loading or saving. But most of those stops are not crashes, and of the 7 that certainly are,
   5 came in the first minute of a visit, before any play.
2. So the first thing was yesterday's, and it is done: the fixed count is on the live site since the morning of 26
   December, as a small change of its own and not by a promote (the page's file, fetched at 14:50 UTC, is the new one).
   From then on the count no longer takes a closed browser for a sudden stop. The week's 167 were counted the old way.
3. New today, found by the other session, and second in my order: Chrome itself can end the tab when the page puts the
   stored pieces of a save together into one while the device is busy with other work. It is not memory, and no save is
   lost by it. With the real game the lab saw it at the moment the Career diary reads the save (2 of 41 loads, then 9 of
   102). The live site has no diary. But every start checks each stored save by putting its pieces together, and the
   site's own storage code, run here on made-up saves, ended the tab at that check when the test computer was busy, also
   in a browser that had just been opened: with 60 small saves in 15 of 20 one-minute runs, with 27 saves of real size
   about once in 115 starts, with 6 small saves about once in 500 to 1,000. With the computer otherwise idle it never
   did (1,433 starts with small saves, 439 with saves of real size). **The real game's page has not shown it at a
   start:** the other session started it 155 times with 27 real saves stored, 59 times on a busy computer, and no tab
   ended. That is too few to call a real start safe (at the test's rate, 59 busy starts show nothing six times in ten)
   and enough to say that it is not common. **The fix is built and reviewed now.** It reads each stored piece by itself
   and puts nothing together; in the same test it never ended (8 runs here, 52 there), while the unfixed code ended in 7
   of the 9 runs made beside it. Its first form, which kept hold of the pieces, did not cover the start's check and is
   withdrawn. Of the week's seven certain crashes one fits by what was read (a save was being opened, and Chrome gave no
   reason). One more ended in that check of the stored saves or right after it, on a computer with about 6.5 GB of
   stored saves. Two more ended seconds after it, where one more read of a save would be needed that their logs do not
   show. The fix is on main and on the preview since the afternoon of 26 December, so it is in before the Career diary
   reaches players. After some days there it should reach the live site: by itself, unless the whole preview goes live
   soon anyway. Nothing measured asks for haste: at the start's check a tab that ends costs the player a reload and no
   play, and the real page of the live site's code has ended in no run so far.
4. The start of a visit was measured again, without the test tool's fault: it is small. A first visit takes about 260
   MB. Heavy are only Chrome and its relatives without JSPI, on older computers and Chromebooks: 780 MB at the start and
   1,580 MB with a save of 149 MB open. On the live site that includes the smallest of them: the change made for devices
   of 2 GB on 25 December is not live. A server setting that exists takes the game's files, and these browsers' stored
   saves with them, out of the tab. In the lab's pair of runs the tab's highest fell from about 1,840 MB to 810 MB
   through a week of play, and the game was no slower; with the processor slowed five times a save took 6 to 16 seconds
   longer to load and nothing else was slower. A slow disk was not tried. The setting should follow the fix of line 3
   onto the live site, since with it these browsers read their saves in the way that the fix makes safe.
5. On Android the memory number in our reports is rounded by Chrome and up to 20 minutes old. In a short visit it
   says nothing about the game; in a long one it is a rough reading of a part of the tab (133 to 326 MB in 18 of 19
   such reports). The lab shows 150 to 290 MB for the same part with a game in play: nothing unusual in what we can
   see. What a phone's whole tab takes is in no report. Two numbers that the page counts itself would show its own
   part exactly, on iPhones too.
6. Experiments 1 and 3: leave them. What runs in the background is two short looks at a save (the fix of line 3 is
   what makes them safe). Nearly every stop ran the same engine, the other one is slower, and line 3's fault is the
   same with both.
7. Experiment 2, measured with the real game: 40 MB stay in memory after a load. Keeping fewer pieces does not lower
   the peak of a load and makes it read more; emptying the cache after a load gives the 40 MB on every device. Too
   small to show in the stops.
8. Experiment 4 is smaller than it looks: the working files are 45 to 150 MB (saves of 38 to 218 MB). Moving them to
   disk is one to two weeks of risky work for that: not now. In the one week measured the game touched about half of
   them, and a save reads them all back. A small step takes 35 to 100 MB off the peak of a load.
9. Experiment 5: found and proved. A new game with changing rules reads the game's whole database into memory a second
   time and builds changed copies beside it, in the measured start to add 29 clubs: 115 MB that the visit never gives
   back. It can be cut.
10. Experiment 6: most of it exists (the game's Auto Save, and its own file). Missing: telling the player after a stop
    what was kept, and Auto Save on for new careers. No saves by the clock: a save is a heavy moment itself. And no
    experiment with groups of players can prove anything in under two months at our size (about one certain crash a
    day); what we can measure within days is memory itself. And what the page was doing when a tab crashed, Chrome
    can tell us itself: its crash report can carry a word from the page (tried today; it works).

## 1. The premise, tested

**What "in the game" means [R].** A visit's mark carries a step. `web/loader.js:2772` sets it to "in the game" when
the engine has started and its main is about to be called, so before the game's own start screen. While the game runs
one of its long jobs the step is that job's name ("Loading game data", a new game's stages, a save):
`web/loader.js:258`, from the engine's line `recomp: progress: <name>`, which the engine prints once a stage has run
2 seconds (`src/recomp_rt/win/display.c:353`, `:391`). When the job ends the step is "in the game" again. So the step
says: the engine was up, and the game was not inside a long job that it names.

**Where the premise holds [M, yesterday's numbers].** In 138 of the 167 the report carries the size of a save loaded in
that visit (the 23, 89 and 26 stops of the three save sizes), so a game was in play. In 160 the step was "in the game".
The phase was "saving" in 8. So if these stops were crashes, most would be crashes in ordinary play, not during a load
or a save.

**Where it does not.**

- A sudden stop is a visit that ended without its close handler, not a crash. 75 came back minutes or hours later
  (the live page counts every tab that the phone ends in the background), 73 came back within 16 seconds, 54 of those
  from two players whose pattern is leaving and opening again. Yesterday's estimate: 15 to 35 real crashes among the
  167, at least 12, at most 96.
- Of the 7 crashes that Chrome itself confirmed, 5 were in the first minute: the engine starting, the start screen, a
  save being opened. One was at a new season's setup after 110 minutes (4 GB, Windows). One was in play: a 2 GB
  Chromebook with a save of 270 MB. So "ordinary gameplay" fits 1 of the 7.
- Four of the 7 were reported by Chrome without a reason, all in minute 0 or 1, three of them on Windows computers
  with 16 and 32 GB (yesterday's table of the seven). The three with a reason say "out of memory". Since 26 December
  one way is known in which a tab ends with memory to spare and is reported so: "The join" in section 3. It needs a
  stored save whose parts are joined in the instant after a collection. One of the four says that a save was being
  opened. Of the other three, whose logs yesterday's session read again for this question, one ended in the vault's
  check of the stored saves or right after it, and two within 5 s of the engine's start, which comes after that
  check: they fit by place, and nothing proves them.
- The live site counted the old way through the week and until the morning of 26 December: its `lastvisit.js` had no
  `createLastNote` (fetched from the live site at 01:31 and again at 01:47 UTC on 26 December, after a deploy, release
  33efb67039fc; main had it) **[M]**. So the week's counts hold closes. **The fixed count is live since then [R] [M]:**
  `deploy/main` is f8cb11ff, which holds 3d9540e8 ("a close of the whole browser is no sudden stop"; the note that a
  deploy writes first, on `deploy/back`, is of 10:54 UTC), and the live site's `lastvisit.js`, fetched at 14:50 UTC, is
  that commit's byte for byte.

**What follows for the six.** Five of them aim at memory while a game is played. The evidence that memory ends a game
in play exists for small computers (2 and 4 GB), not for the 8 GB phones that make most of the count. That evidence
is weaker than it looked, in both directions: see the next section. And the crashes at the start of a visit, where
most of the certain ones are, are not explained: three of the four without a reason came on computers with 16 and
32 GB, where memory explains nothing. The one other way that is known fits one of them by what was read and the
others by their place only (section 3).

## 2. What the reports cannot show (new)

**The "JavaScript heap" of an Android report is not a measurement [M] [R].** The memory breadcrumb takes
`performance.memory.usedJSHeapSize` (`web/breadcrumb.js:36`). Chromium rounds that number to one of 100 fixed steps and
keeps the value for 20 minutes, unless the page is locked to its site:
`third_party/blink/renderer/core/timing/memory_info.cc` (`kNumberOfBuckets = 100`, the first step 10,000,000 bytes,
`kTwentyMinutes`), chosen in `window_performance.cc` by `IsLockedToSite()`. Chrome on a computer locks every site.
Chrome on Android locks only some: sites where this user typed a password or signed in through another provider, sites
that users tend to sign in to, and sites that send a `Cross-Origin-Opener-Policy` header (Chromium,
`docs/process_model_and_site_isolation.md`, "Partial Site Isolation") **[R]**. This site sends no such header (the
live page's headers, and none in `web/server.mjs`) **[M]**. So an Android player who never signed in on the site in
that browser gets the rounded number, and one who did may get the exact one. The count below agrees.

- `jsheap_steps.mjs` computes the steps. The Android values of yesterday's document, 10, 159, 179, 273 and 527 MB, are
  all steps. The Windows values, 1561, 180 and 116 MB, are not: they are exact. **[M]**
- The same script shows the behaviour: a page locked to its site reports 315.5 MB after 300 MB were made; the same
  page not locked reports 10.0 MB at the start, after the 300 MB, 10 seconds later and after a reload. **[M]**

**Counted since from the reports, by yesterday's session [M, by that session]** (it had them; I did not read them:
`docs/research/2026-12-25-sudden-stops-causes.md`, section 3, "The JavaScript heap of a phone, counted", added on
26 December):

- 123 of the 127 Android reports carry a step, and 95 of those the lowest, 10 MB. Four reports of two other reporters
  carry an exact number, 55 to 110 MB.
- Visits under 20 minutes say 10 MB in 94 of 104. Visits of 20 minutes or more say 133 to 326 MB in 18 of 19.
- By player: A 10 MB in 47 reports and 141 to 273 MB in 9; B 10 MB in all 19; C 10 MB in 1 and 117 to 527 MB in 16;
  D 10 MB in all 15.
- The four exact numbers are those of the two reporters whose reports carry an account's id; the 18 reporters whose
  reports carry a browser's id have the 123 rounded ones (counted again by that session on 26 December). So on
  Android signing in on this site goes with the exact number, as Chromium's rule says; two reporters only. (An
  earlier version of this list said the opposite, from the sentence "player C is signed in with cloud saves". Its
  author withdrew that sentence on 26 December: all 17 of C's reports carry a browser's id, and the sentence rested
  on a log line that every visit writes at its load.)

So a short visit's number is the value of the page's start, still kept: it says nothing about the game, and it is all
there is for B and D. A long visit's number is a real reading, rounded up by 6% at most and up to 20 minutes old. It is
the JavaScript heap with its typed arrays, so the working files of section 6 and the read cache are inside it. The
engine's block of 896 MB is not, by the numbers themselves: computers say 116 and 180 MB exactly with that block in
place. For A and C such readings exist: 141 to 273 MB and 117 to 527 MB. The 527 MB at "0 minutes" on player C's phone
means "between 497 and 527 MB at some moment of the last 20 minutes in that tab", perhaps of the visit before. So that
heap was really reached. What reached it is not known. In the lab the heap came to 414 MB in the load of a save of
218 MB and to 370 MB with four cloud saves of 142 MB coming in at a start, and 490 MB is the highest of any run
**[M, there]**; player C has Cloud Saves, so both kinds can have been in that tab. "The JavaScript heap is at most 37%
of its limit" holds for computers only. iPhones and iPads give no such number at all.

**The same sum in the lab [M, there]** (run A: my probe in the real page, a Linux computer). With a game in play the
JavaScript heap was 149, 180 and 286 MB for saves of 38, 118 and 218 MB, and at its highest in the run 170, 244 and
414 MB. What the page counts of it: the working and language files 70, 99 and 191 MB, and the read cache 40 MB; the
rest is the page itself and garbage that waits for a collection. The phones' long visits say 133 to 326 MB with saves
of 30 to 167 MB. That is within what the lab shows for such games, a load's high point included. So the part of a
phone's tab that the reports show is what the lab shows for the same game: no sign there of memory that grows without
end.

**What this changes.** Yesterday's point 5, "memory is not what ends the game on the four 8 GB phones", stood on three
legs: the engine's memory never grew, the saves are 30 to 167 MB, and the JavaScript heap was small. The third leg is
gone: for B and D there is no reading at all, and for A and C it is 141 to 527 MB, not 10 MB. What the page holds
outside the engine's memory (the working files of section 6, the read cache, a save being written, a cloud save being
packed) shows on a phone only as that one rounded sum, in a long visit; the parts of it, and the tab as a whole, are in
no report. Where a phone does report the sum, it is the lab's (above). I still think the first reading of the fast group
more likely (the game is left and opened again), for the reason given there: Chrome sent no crash report for any of the
54. But memory on phones is now "not seen", not "seen to be small".

**The remedy is small.** The page can count what it holds itself, exactly, in every browser: the bytes of the files in
the engine's file system that are in memory (the working files), and the bytes in the vault's read cache. `probe.js`
does this for the lab. Two numbers in the breadcrumb, beside the engine's own, would show on a phone what
`performance.memory` cannot: the parts, at the moment of the report, in a short visit too, and on an iPhone. It is
new data: the owner's yes and the privacy words of "Needs the owner".

Not proposed: the header that would make Chrome on Android lock the site for everyone
(`Cross-Origin-Opener-Policy`) **[S]**. It changes how windows that open each other are tied, so the sign-in and the
payment would have to be read first, and it does nothing for iPhones. Until the two numbers exist, the admin page
could at least mark a heap number that is one of the 100 steps as "rounded".

## 3. Experiment 1: background analysis off while the game is played

**a) What runs today [R].** While a game is played the page does this by itself:

| What | For whom | When | Where |
|---|---|---|---|
| The saves watcher | everyone | every 2 s; cheap, a look at the folder | `web/loader.js:2809` |
| The year ledger reads the saves | everyone | 20 s after the engine starts, and 30 s after each save: every save in the folder whose size and time it has not seen, one after the other. After a sign-in, or in a browser whose record is new, that is every save | `web/loader.js:2828`, `web/yearbook.js:21`, `:108-136` |
| The Career diary's look | players who have the feature `career-diary`; by `docs/live-readiness.md:152` not released yet, proposed for Club Legends on 2 January and everyone on 16 January | 45 s after the start and after a save; ends at once when the game saves; on an iPhone or iPad it reads no results | `web/diarybook.js:25-26`, `web/loader.js:2837` |
| The cloud upload of a save | Cloud Saves members | after each save: a fingerprint and a gzip of the whole save, then the upload. A save over 100 MB waits 10 minutes on a computer; on an iPhone, iPad or Android phone it goes at once | `web/account.js:123-124`, `:419-450`, `web/loader.js:1045-1047` |
| Saves coming in from the cloud | Cloud Saves members with a newer save on another device | at the sync of the start of a visit (`cloud.run`, `web/loader.js:1057`), before the game is up; unpacked as they come and stored in parts | `web/account.js:520-545` |
| The folder's small files to the browser's storage | everyone | every 15 s; the working files are left out | `web/loader.js:2779`, `web/saves.js:306` |
| The visit's mark, the memory breadcrumb, the minute's statistics | everyone (statistics: who allowed them) | seconds to a minute; a few numbers | `web/breadcrumb.js` |

The ledger and the diary read through one queue and one worker, in pieces of 1 MB, from the save as the vault stored it
(`web/lookqueue.js`, `web/diaryworker.js`, `web/savepieces.js:15`). Progress between saves, the Scout, the Planner and
Squad Hub's editor read a save only on a click; the Season review reads each save it does not know yet when Saved games
is opened, and a save's own review on a click. The engine has one thread and does nothing in the background. The live
states of the features are in the server's store and were not read.

**b) Measured [M]** (`background_look.mjs`; a stand-in save of 270 MB, Chromium 159, a Linux computer; a phone is
slower, how much was not measured):

| What | Time | The tab's peak over before | The page's thread stood still at most |
|---|---|---|---|
| The year ledger's read | 0.30 to 0.32 s | +53 to +60 MB | 4 ms |
| The diary's look without results (iPhone, iPad) | 0.29 to 0.32 s | +48 MB | 4 ms |
| The diary's look with results | 0.61 to 0.64 s | +67 to +69 MB | 8 ms |
| The cloud upload's fingerprint and gzip, the page idle | 9.3 s | +122 to +124 MB | 84 ms |
| the same while the page is busy 12 ms of every 16 | 18.2 s | the same | 84 ms |

The stand-in's bytes are random, so the gzip is slower and larger than a real save's: its time is an upper bound for
this computer. The peaks are the worker and its buffers; they are gone when the read ends.

**Saves coming in from the cloud [M, there].** Four saves of 142 MB that came in at the start of a later visit took
the tab to 627 and 630 MB, 370 MB of it JavaScript heap; one save on a first visit, 532 MB. (Its first numbers, a heap
of 578 MB, were the test tool's; these are measured again without it.) It is the largest heap the lab has seen outside
a load. It comes at the start of a visit, not during play, and it is no analysis.

**The join: a reader of a stored save can make Chromium end the tab (new on 26 December) [M, there] [M] [R].**

*What the other session saw* (`docs/research/2026-12-26-first-minute-memory.md`, section 1). In 41 loads of a save of
38 MB in a plain Chromium 159 on Linux, with no limit on memory, the tab died twice: 46.65 and 46.75 s after the start,
about 7 s after the save was open, at 440 to 480 MB. The browser's own word in the second: "Terminating render process
for bad Mojo message: Received bad user message: Bad blob references in BlobRegistry::Register". The first kept no
output; that it is the same is supposed from the same moment. What the page does at that moment, from a run in which
every use of a Blob was logged: it writes the settings and language files into the storage, and the Career diary
reads the save, its look beginning 45 s after the start (`web/diarybook.js:25`, `:140`). The vault stores a save in
parts of 4 MB, and whoever reads the save as a whole joins them into one Blob (`new Blob(parts)`, `web/vault.js:253`).

*What the fault needs [R] [M] [S]* (Chromium 159.0.8154.112. Written anew twice on 26 December: after the runs with
nothing forced, and after the runs in the older storage form and with the site's own vault code. The first version, from
the other session's reading and mine, said that the same stored record must have been read shortly before, so that its
id came onto the browser's list of Blobs a second time while the first entry was still there. The runs since contradict
that as the only cause: the tab ends at the first read of a part in a newly launched browser, with every handle kept.)

*Two storage forms [R] [M].* Chromium 159 keeps a site's IndexedDB on the disk in one of two forms: the older one
(LevelDB, with each stored Blob as a file of its own) and a newer one (SQLite), to which it is moving. By the code's own
default a store is kept in the older form, a new one too
(`content/browser/indexed_db/instance/bucket_context.cc:97-102`, `:231-244`, `:269-279`). Google can switch that for a
browser from its servers, so which form a player has is not known. The Chromium that Playwright brings has Chromium's
test settings switched on and gives a new profile the newer form; with only those settings switched off
(`--disable-field-trial-config`) it gives the older one (tried). **Every run of `start_reload.mjs` up to this document's
head 21363af2 was in the newer form, and the code cited for them was the older form's** (found on 26 December, when the
other session's document named two stores). The newer form's code is built the same way (below), the main rows were run
again in the older form, and the fault is in both (section 12).

What the code says **[R]**:

- The browser keeps one reader for each stored Blob, a part of a save or a file stored whole, with one id (older form:
  `content/browser/indexed_db/instance/blob_reader.cc:156-172`, `bucket_context.cc:1030-1054`; newer form:
  `instance/sqlite/active_blob_streamer.cc:293-317`, whose header says that it "borrows heavily" from the older one,
  `active_blob_streamer.h:36`). When the first handle to the Blob is made for the page, the reader sends a message that
  puts the id on the browser's list of Blobs (`BindRegistryBlob`: `blob_reader.cc:176-187`,
  `active_blob_streamer.cc:329-340`): one message for each Blob of a request (`bucket_context.cc:579-609`;
  `sqlite/database_connection.cc:2531-2569`), all through one pipe (`bucket_context.cc:329-347`). While a handle to the
  Blob lives, a further handle sends no new message (`AddReceiver`: `blob_reader.cc:189-197`,
  `active_blob_streamer.cc:342-350`). A message that comes from inside the browser waits in the receiving thread's queue
  (`mojo/public/cpp/system/simple_watcher.cc:86-107`). Of several such messages on one pipe, the thread handles one a
  turn, and the others get their turns only when the first has had its own
  (`mojo/public/cpp/bindings/lib/connector.cc:520-579`).
- A read through the handle is served by the reader itself, from the file (`ReadRange`, `ReadFile`,
  `blob_reader.cc:39-66` and `:127-148`; newer form: `active_blob_streamer.cc:175-202`). The list is not asked.
- A Blob made from the handle, by a join (`new Blob(parts)`) or by a slice, is another matter. The page's message names
  the part. The browser asks the part's reader for its id (`storage/browser/blob/blob_registry_impl.cc:243`; the
  reader's answer, `blob_reader.cc:97-99`, `active_blob_streamer.cc:230-232`) and then looks up every id on the list. If
  one is not there, it takes the message for a forged one and ends the tab (`blob_registry_impl.cc:334-341`, "Bad blob
  references in BlobRegistry::Register").
- A message from the page, which is another process, is handled the moment that thread reads it, ahead of what waits in
  its queue (`simple_watcher.cc:91-97`).

So the join can be asked about before the parts' ids are on the list **[S]**: the ids of one request wait their turns
one behind the other on one pipe, while each reader's answer comes back on a pipe of its own. That takes a moment in
which the thread that keeps the list is behind. A collection in the page makes one (hundreds of handles go at once, and
each gives that thread work), and so does a processor that has other work. That this is the order of events in the kills
is supposed: no run shows the browser's inside, and Chromium's own log has no line before the kill (four logs kept). It
fits every row of section 12. It says why reading each part by itself is safe (nothing asks the list), and why a save
that is read again while the handles of its first read are held is safe (no new message is sent, and the first ones are
long handled).

The other session's account, on which its first fix was built, is a second way **[S]**: a reader whose handles have all
gone can live on while a joined Blob still shares its bytes (the code's own comment: `blob_reader.cc:204-209`,
`active_blob_streamer.h:159-162`), and a new read of the same Blob then puts its id on the list again while the removal
of the old entry is still on its way. The two do not exclude each other. Only the first can explain a kill at the first
read of a part in a browser's life with every handle kept.

What is measured (section 12):

1. **a join, or a slice, of stored Blobs that came several in one request:** a save's parts, or files fetched together.
   Parts read through their own handles and never joined or sliced ended no tab in any run: none of 41 runs of the small
   page in both storage forms (about 7,500 loads), and none of 17 runs of the site's own vault code with such a check
   (about 1,250 starts). Files stored whole that were fetched one at a time and sliced did not either (none of 13 runs;
   in ten of them 1,500 files at each start);
2. **a browser that is behind at that moment.** One way is a collection in the page within about 10 ms before the join:
   a forced one (with 2 ms between them 2 runs of 2 ended, with 10 ms 1 of 2, with 100 ms none of 2). The other is a
   processor with other work, and the page's own collections: with nothing forced, the site's own vault code and 60
   stored saves ended no tab when the test ran alone on the machine (none of 8 runs, 1,433 starts), and ended it with
   two tests at once (4 runs of 8), with three (4 of 6) and with five (15 of 20). Alone again, with workers of the page
   that do nothing but count: with one none of 2, with two 1 of 2, with three 2 of 2, with four 3 of 3; with four other
   programs that count, 3 of 3. With four such workers and no garbage made by the page: none of 2;
3. **not needed:** an earlier read of the same record, a page before in the same tab, an older joined Blob, or a handle
   that was let go. With every handle kept from the first moment, in newly launched browsers, 5 runs of 10 ended in the
   older form and 1 of 10 in the newer. Garbage made by the page makes it frequent and is not strictly needed (older
   form, none made, five tests at once: 1 run of 5).

*Checked here [M].* Its small page (`blob_join.mjs` on that branch: ten stored parts read again and again, a collection
forced close to each read, nothing of the game) on this machine, Chromium 159.0.8154.112, 45 s a run, in the newer
storage form (its script starts Chromium without the switch for the older one). Joined as the vault does: 2 runs of 2
ended with the same message, after 1,380 and 1,210 reads. Joined while the page keeps a handle to every part: 9,640
reads, not ended. Read one by one and never joined: 7,420 reads, not ended. (Its own count: 8 of 10, 0 of 5, 0 of 4.)
The forced collection is what makes it frequent: without one, it says, thousands of reads did not end a tab.

*The vault's own order of reads, tried here [M]* (`start_reload.mjs`, section 12: a small page that does at each load
what the live site's vault does at a start, on made-up bytes; Chrome's crash report names the step at which the tab
ended). These runs and those of the next paragraph were in the newer storage form; the older one follows. First with a
collection forced at one place. Two orders ended the tab, each time with the browser's line "Bad blob references in
BlobRegistry::Register":

- **the vault's check of each save, a collection, then the game's open of a save:** 4 runs of 5; and 3 of 5 when nothing
  had read that save before (the check left it out, and the walk asked for keys only);
- **the start alone:** the walk over the records, a collection, then the check of a save, with no game's open and no
  other reader: 2 runs of 5. The collection needs handles to take: with the handles of the start's own walk only, 4 runs
  of 10; with the page before's only, 3 of 5; with neither, none of 5.

Slices of files stored whole that had been fetched together ended the tab too (4 runs of 7); the same files read through
their own streams did not (none of 6). Keeping the handles of every read of a save for the page's life did not protect
the start (2 runs of 4 ended). Never joining and never slicing held in every run (none in 2,680 loads).

**No collection has to be forced, and no page before is needed.** In the runs above the page made no garbage, and no tab
ended without a forced collection (0 of 7 runs, about 2,300 loads). Such a page is collected only two to four times in a
minute. A page that is loading makes garbage all the time. So the later runs let a timer make garbage, with nothing
forced and 60 saves stored (1,500 parts; section 12, 145 runs, five tests at once, the newer form):

- each load following another in the same tab: **5 runs of 10 ended at the check, within 7 to 17 s**, about one load in
  85;
- with a load that reads nothing for 1.5 s between two that read: 4 runs of 30, about one start in 170;
- **a newly launched browser for each start,** so that nothing of an earlier page or process is left: 6 runs of 10, and
  6 of 10 with the walk asking for keys only, so that the check's read of a part is the first in that browser's life.
  Together 12 kills in 881 starts, one in 73. The crash report named the save that was being checked: numbers 8 to 56 of
  the 60, never the first;
- the same with nothing joined: none of 20 runs (about 1,050 loads); with no garbage made: none of 5;
- with every handle kept for the page's life, in newly launched browsers: 1 run of 10, one start in about 600. Rarer,
  not gone;
- with 6 saves in place of 60: 1 of 5, about one load in 1,900.

(An earlier version of this paragraph said that a forced collection is not needed "when the page was loaded again", and
that a start with no page before ended only with a forced one: none of 10. That control was too small. Twenty more runs
of it gave four kills, and the newly launched browsers settle it.)

So in this small page the live site's own reads meet the fault with nothing forced, at a first start as at a later one,
and the more stored parts, the more often. These runs had five tests at once on the machine, and that matters (below).

**In the older storage form [M]** (`start_reload.mjs` with `STORE=old`; section 12, third table; five tests at once).
With nothing forced, 60 saves and garbage made: each load following another 4 runs of 5; a newly launched browser for
each start 8 of 10, four of them with the walk asking for keys only; never joined, none of 10. With every handle kept
from the first moment: 5 of 10 in newly launched browsers, 4 of 5 with each load following another. With no garbage
made, in newly launched browsers: 1 of 5 (the newer form: none of 5). A vault of 6 saves and 40 files: 4 runs of 10 in
newly launched browsers (4 kills in 855 starts, each at a save's check), none of 5 with each load following another
(2,280 loads). With a collection forced in the live site's order: 5 of 5, and 5 of 5 when nothing had read that save
before; never joined, none of 5; with the handles of the check's read held, none of 5 (2,460 loads). Files stored whole
that were fetched together: as slices 5 of 5, through their own streams none of 5. And 1,500 files stored whole, each
fetched alone and sliced, in newly launched browsers: none of 10 in both forms. So the older form, the one that the code
gives by default, has the fault at least as often.

**The site's own vault code [M]** (`vault_start.mjs`; section 12, fourth table). Not a copy of the vault's calls this
time: the page imports the site's `vault.js` as it is, makes the vault and runs its start (`open` and `mount`: the walk
and the check of each stored save) on 60 made-up saves of 25 parts. Then the next start comes, in a newly launched
browser or by the page loading itself again. Nothing is forced; a timer makes garbage. In the older form, five tests at
once, one minute each: the live site's code (2ded988b) ended in 7 runs of 10 and main's (2ff2b223) in 8 of 10, together
15 of 20, about one start in 50. In the newer form, the live code in newly launched browsers: 2 of 5.

**The first fix, the handles held, did not cover the start [M].** `claude/save-parts-held` at c68fc659 and
`claude/save-parts-held-live` at b117fec5 kept a handle to each part of a save from its first read on. In the same test
they ended in 8 runs of 10 and 9 of 10, together 17 of 20 (the newer form: 2 of 5): as often as without. The reason is
the order. The check's read of a save is the first read of its parts in that page, and it fetches the parts and joins
them in one breath, so the join is asked about while their ids may still wait. What the holding did cover is a save that
is read again later in the same page. There the other session measured 9 of 102 loads of the real page without it and
none of 102 with it; and here, in the small page with a collection forced right before the game's open, 5 runs of 5
ended without holding and none of 5 with it (the older form, 2,460 loads). The other session withdrew this fix on 26
December and built the other way (the paragraph after the next).

**A check that joins nothing [M].** A scratch copy of the live `vault.js` in which only `probe` is changed (it is on no
branch): the parts are fetched and counted as now, and then the first bytes are read through the first part's own
stream; a file stored whole the same way. No join and no slice. In the same test: none of 15 runs (1,095 starts: both
forms, newly launched browsers and the page loading itself again), and none of 2 with four workers counting (159
starts). It is no slower: with 10 saves of 100 MB in parts of 4 MB the vault's start took 30 ms, against 35 ms with
today's check (about 180 starts each, in newly launched browsers, one test alone).

**The fix as built now [R] [M] [M, there].** `claude/save-parts-held` at ccab2b2e and, for the live site's code,
`claude/save-parts-held-live` at c55e8220 (26 December). In a browser made from Chromium the start, the game and every
other reader of the page get a stored file as its parts, with no Blob made from a stored one (`fileOf`,
`web/vault.js:267` at ccab2b2e; `PartsFile`, `web/partsfile.js`). A part is read whole through its own handle and cut in
memory. The check reads the first bytes of a part through the part's own stream (`there`, `web/partsfile.js:25-30`;
`check`, `web/vault.js:204`): the first part of every save, and the others until a second is over (`CHECK_MS`, `:91`,
`:519`). The walk leaves the parts out (`records`, `:480-492`). Safari and Firefox read as before. In this test, with
the unfixed code in the same load (five tests at once, the older form, newly launched browsers): **none of 6 runs
ended** (449 starts, three runs of each head), while the live code and main's beside them ended in 4 runs of 4, after 0,
2, 17 and 30 starts. The other session: none of 52 runs, about 4,000 starts **[M, there]**. The review: ready, both
heads (`docs/codereview/2026-12-26-save-parts-held.md` on `claude/code-review`, at 42fe2508). Main has ccab2b2e since
1d4b30b3, and by the branch `deploy/preview` the preview runs that commit, since the afternoon of 26 December **[R]**.

**What decides is how busy the machine is [M]** (the live code, the older form, 60 saves, a newly launched browser for
each start unless said; four processors). One test alone: none of 8 runs, 1,433 starts, the first fix and the page
loading itself again among them. Two tests at once: 4 of 8. Three: 4 of 6. Alone again, with workers of the page that
only count: one worker none of 2 (244 starts), two 1 of 2, three 2 of 2, four 3 of 3 (and 1 of 2 with the page loading
itself again; in the newer form 1 of 2). With four other programs that only count: 3 of 3. With four workers and no
garbage made: none of 2 (174 starts). So with nothing forced the start ended a tab only when half of the processors or
more had other work at that moment. Garbage made by the page makes it far more frequent (without it: none of 2 here, and
1 run of 5 in the small page). A collection forced right before the join does it on an idle machine too (the small page,
the older form: 3 runs of 3 within 20 s).

**Fewer saves [M]** (five tests at once, the live code, the older form). 6 saves of 25 parts: 1 run of 5 in newly
launched browsers (one kill in 504 starts) and 3 of 5 with the page loading itself again (3 in 2,942). 3 saves of 40
parts: 1 of 5 (one in 524 starts) and none of 5 (3,553 loads). So a vault of a few saves meets it too, ten times less
often than one of 60, or less.

What this says for players, and what it does not. The fault comes to a device whose processors are busy while the page
reads its stored saves. At a start that is likely: a browser that was just opened brings its other tabs back, a phone
has just woken Chrome, and the page itself may give the processors work, since Chrome compiles the engine's code in the
background **[S]**. How often it is busy enough is not measured and cannot be here: these are made-up saves on a Linux
computer with four processors, a timer's garbage in place of the page's, and no engine. The other session's 51 loads of
the real live page, three at a time, ended no tab; they had one save of 38 MB to check, so one join of ten parts at a
start. Both gaps, the small saves and the one stored save, are closed in the next paragraphs.

**Saves of real size, and the real page with many of them [M] [M, there]** (26 December, afternoon). Two things were
open after the runs above: the made-up saves were small (parts of 4,000 bytes, where a stored part is 4 MB), and the
real page had been started with one stored save only.

The other session started the real page of the live site's code with 27 real saves stored in parts of 4 MB (one of 38
MB, 20 of 118 and 6 of 218: 3.7 GB, by their sizes about 900 parts), in both storage forms, and read Chromium's log each
time **[M, there]**. **No start ended the tab:** none of 96 on a quiet machine (90 by loading the page again in the same
tab, 6 in a newly launched browser), and none of 59 with every processor busy (25 in a newly launched browser, 34 by
loading again).

Here **[M]**, the site's own vault code (2ded988b) on 27 made-up saves of about that size, 34 parts of 4 MB each (3.85
GB, 918 parts), a newly launched browser for each start, garbage made by a timer, one run at a time. With four workers
of the page counting, the older form: **3 runs of 3 ended, after 72, 106 and 169 starts**, about one busy start in 115.
The same in the newer form: none of 2 runs ended, in 43 starts only: there a start of the vault took 4.3 to 4.5 s, so
those runs are too short to tell. The same with nothing else on the machine: none in 439 starts. One run each with 60
saves of 25 parts of 1 MB and with 25 saves of 25 parts of 4 MB, four workers counting: both ended, after 25 and 185
starts. With the fix as built now (c55e8220), 27 saves, four workers: none in 86 starts in the older form and none in 31
in the newer. So parts of real size do not protect, and an idle machine does, as with the small saves.

What the two say together. At one in 115 (the older form's rate; the real page was run in both forms), a run of 59 busy
starts shows nothing six times in ten, so the real page's run cannot tell the test's rate from none; about 350 busy
starts with none would. What it does say: in the real page the fault is not common, under one busy start in 20 at the
usual limit. And the test is still not the page: it does nothing but the vault's start, and its garbage is a timer's. So
the start's code can end the tab with saves of real size and number. That it does so for players is not shown, by the
lab or by a report.

*Who joins [R].* Every read of a stored save as one Blob goes through `blobOf` (`web/vault.js:245-253`): one read of
all the parts' records, and one join. Its callers:

- the vault itself at every start: `mount` reads the first byte of every stored save, to see that it can be read
  (`probe`, `web/vault.js:197`, `:509`). One join for each save in the folder, before the engine runs;
- the game, the first time it opens a save for reading (`web/vault.js:347`); that joined Blob stays with the file for
  the visit;
- the year ledger: 20 s after the engine starts and 30 s after each save, every save it has not seen
  (`web/yearbook.js:119`);
- the Career diary: 45 s after the start and after a save (`web/diarybook.js:140`, through `storedBlob`,
  `web/saves.js:582`);
- the Season review: when Saved games is drawn, each save it does not know yet (`web/saves.js:880`,
  `web/review.js:216`), and when a review is opened (`web/review.js:187`);
- Cloud Saves when it sends a save (`readBlobNow`, `web/saves.js:589`, from `web/account.js:371` and `:423`); and on a
  click a report with a save, the editor, Progress between saves, a zip of the saves.

Two more things belong here since the runs above. Every record's Blob is also fetched, without a join, by the vault's
walk over its store (`records`, a cursor with values over every record, the parts too: `web/vault.js:468-482` on the
live site): at every start, before the check (`mount`, `:502-506`), and after a save was stored or a file removed
(`sweep`, `:301`, `:812`, `:844`). Each step of that cursor leaves a handle that only a collection takes away
(`third_party/blink/renderer/modules/indexeddb/idb_cursor.cc:412`, `idb_cursor.h:204`, `idb_any.h:58`), so the walk
gives the next collection one handle to let go for every stored part. And a file that came whole from outside, an upload
for one, is stored as one Blob (`adopt`, `:522-528`) and read by slices of it (`:387`), which is the same kind of
reference as a join. The vault fetches such a file by itself, and files fetched so and sliced ended no tab here (above).

So stored saves are joined at three moments: inside the start itself (the check, once for each save, right after the
walk); at the start of a visit with a load (the game's open, the ledger at second 20, the diary at second 45); and in
the minute after each save (the ledger, the diary, the upload, after the walk of `sweep`).

*On the live site [R] [M].* When this was read the live site ran `deploy/main`, 2ded988b (its `vault.js`, fetched at
05:56 UTC on 26 December, is that commit's byte for byte; `yearbook.js` is served, `diarybook.js` is not). Since the
morning of 26 December it runs f8cb11ff, four commits more, the fixed count among them. None touches `vault.js`,
`yearbook.js`, `saves.js` or `review.js`, and `vault.js`, fetched again at 14:50 UTC, is the same file: what follows
holds for the site as it runs now. The lines of `web/loader.js` named in this paragraph are 2ded988b's; at f8cb11ff each
stands 1 to 8 lines further down (`:1717` at `:1722`, `:3127` at `:3135`). It has the same join (`web/vault.js:246-255`
there), and every save the game writes is stored in parts (`putParts`, `:271`, `:825`; its comment dates that to 21
November; a save stored before as one Blob and not written since is read without a join, `:247`). It has no Career
diary. It has the probe at every start (`:198`, `:502-510`), the game's open (`:348`), the year ledger with the same two
moments (`web/yearbook.js:18`, `:90`, `:174`; `web/loader.js:2301-2302`), the Season review (`web/saves.js:668`;
`web/review.js:371`, `:404`) and the upload (`web/saves.js:458`). The order at a start there: the probe reads each save
once while the step is still "starting the engine" (`web/loader.js:3127`, `:1717`); before the game runs only two others
can read a save, the sync of a Cloud Saves member (`web/account.js:374`, `:426`) and the year story when the player
opens it in front of the game (`web/loader.js:1114-1119`); then the game's own open, and the ledger from second 20
(`web/loader.js:2301-2302`). So at every start there the vault joins every stored save, right after a walk that has
fetched a handle to every part, and the first minute of a visit adds the game's open and the ledger. (An earlier version
looked here for a second read of the same save, and so for a page that is loaded again in the same tab: Restart Game
(`web/loader.js:2109-2119`), Play with a game in play (`web/play.js:68-84`: it restarts the game, and the game opens the
save right after its start, `:88-94`, `web/loader.js:2455`), Start again, a new version's button, a reload by hand. The
runs since show that no second read is needed.) **That players meet the fault there is not shown.** With made-up saves
the live site's own vault code ends the tab at its start when the machine is busy, in a newly launched browser too
(above). With the real page it has not been seen at a start **[M, there]**: the other session's 51 loads of the live
site's page and engine, three at a time, ended no tab, which still allows up to about 6 in 100; and in its first 41
loads of main's page the check and the game's open ran every time, and the ledger where the save was new to it, and no
tab died at their moments. Each of those loads had one save of 38 MB to check. With 27 real saves stored, the real page
ended in none of 155 starts, 59 of them on a busy machine (above: too few to show a start safe, enough to show that it
is not common).

*What Chrome reports of it [R]* (Chromium 159.0.8154.112,
`content/browser/renderer_host/render_frame_host_impl.cc`, `MaybeGenerateCrashReport`, line 17833; the same branches in
158.0.8127.88). A tab's process that the browser kills for a bad message (`RESULT_CODE_KILLED_BAD_MESSAGE`) gets a
crash report without a reason: the comment says "Report these as generic crashes with no reason". On Android a kill by
the browser is otherwise not reported, and this one is excepted there by name; on ChromeOS too. Only a document that is
active is reported. So this kill would arrive here as a certain crash with reason "none", from a computer and from a
phone. **Tried here [M]** (`crash_report_note.mjs`, section 12): Chromium 159 on Linux sent the report of a tab that
it had ended this way, with no reason in it, 0.1 to 8.7 s after the kill (three kills). Not tried: that a phone really
sends it.

*What fits, and what does not* (corrected twice. After the review, C571: the first version said that the fault fits
four of the seven certain crashes, without asking of each whether a save was read a second time. And on 26 December
with the logs of the four, which yesterday's session read for this question; I did not read them.)

Four of the week's seven crash reports have no reason, and all four are in minute 0 or 1 (yesterday's table of the
seven) **[M, yesterday's]**. Three are Windows computers with 16 and 32 GB, where a shortage of memory explains
nothing. The three reports with a reason say "out of memory" and are not this. A report's log is whole from the
page's load to its last note (it gets the log's last 30 lines at each note of the start, with each line of a long
job, and with the heartbeat every 5 s), and "minute 0" is under 30 s. What each shows **[M, by that session]**:

| Report | Where the tab ended | The reads of stored saves by then |
|---|---|---|
| AI, Windows, 32 GB | 31 to 36 s after the engine's start (the last heartbeat, and the next one due). The last line is a Play at the game's Restore Saved Game; the player's last input at about second 22, the engine's last noted work at second 24 | The vault's check at the start; the year ledger's timer of second 20 had just run (no line of it: it writes one only when it records a season); then **the game's open of the save**. This one fits by what was read |
| Q, Windows, 16 GB | At most 4 s after the engine's start, which is its last note | The check had read every stored file once, under 30 s before: 2 saves of 99 and 237 MB, 6 older copies, 4 data sets. Not signed in, so no sync; the ledger's timer had not run; no save had been written. A further read is not to be seen |
| C, Android, 8 GB | At most 5 s after the engine's start; the player's last touch 1 s before it | As Q: 1 save of 166 MB and 2 data sets, each read once by the check. Not signed in (section 2). A further read is not to be seen |
| AF, Windows, 16 GB | At most 3 s after the note that the user folder was read; the engine's start never came. By the page's order the vault's walk and check come next: the tab ended in them or right after. The line that the page writes when the check is done is not in the log; Q's and C's logs have it | **The vault's own reads, and no other reader is possible:** a member's sync, if AF has one, had not begun, and the engine was not running. The browser's storage held 7,096 MB there (Q 2,094, C 848), about 6,550 MB of it the vault's. The JavaScript heap was 1,561 MB, read within a second of that note |

- **AI fits by what was read**, as before.
- **AF fits by its place, and its memory number is not the visit's own** (corrected twice. After the review, C574: an
  earlier version said "inside the check" and took the number for a page before's without asking what else could make
  it. And with the log's answer, read by yesterday's session for this question on 26 December **[M, by that session]**.)
  The place: the tab ended where the vault walks its records and then checks each stored save, or right after that, at
  most 3 s after the note before it. The line that the page writes when the check is done (`web/loader.js:1720` on the
  live site) is not in the log, and what follows the check before the engine's start reads no stored save: the settings
  file, the account's answer, the tidying of older copies. That order ended a tab here with no other reader (above), and
  AF's vault is the largest of the three: about 6,550 MB, some 1,640 parts if all of it is saves in parts. The number:
  1,561 MB, exact and of that second (a Windows computer), read at the latest about a second into the vault's check, so
  nothing that the vault did in this visit made it. The page's own ways to hold much memory by then are ruled out by the
  log, which is whole from its first line: no file was moved to the vault (`migrateFrom`, `web/vault.js:446-466`, leaves
  a line, `web/loader.js:1675-1676`), the engine's reads were hooked (`:2140-2145`), and the user folder's read was 18
  files of 19.7 MB. No other computer's report of the week says more than 480 MB, but for one Chromebook with the other
  engine. So about 1.4 GB were in the tab's process that this start did not make: left by a page of the site that had
  run there before and was not yet collected, or held by another tab of the site in the same process **[S]**. No line of
  the log says which. If it was a page before, the collection that takes it also lets go of every handle that page held,
  its own walk's among them, and by the account above that is the moment in which a join is at risk **[S]**. It is a fit
  by place, not a proof.
- **Q and C fit only if something read a save in those 4 and 5 seconds**, and the logs do not show it. By the page's
  code three things could. A Play that waited over a restart of the game, which the page sends right after the engine's
  start: the log cannot tell such a start from any other; Q used Play in 1 of its 3 reports, 7 of C's 17 logs show the
  Play button, and in another visit of C's that stopped in its first half minute a Play had a save of 149 MB loading 13
  s after the engine's start. Saved games opened in that moment, whose Season review reads each save it does not know:
  its button is hidden until the page mounts Saved games, which comes after the note of the engine's start
  (`web/index.html:1218`, `web/saves.js:954`, `web/loader.js:2254`, `:2354`), so it would need a click inside those
  seconds; by the logs Q had not clicked or pressed a key in the whole visit until then, and C had touched once, a
  second before the engine's start **[M, by that session]**. And the game's own reading of a data set at its start, if
  it does that (not checked: it needs the real engine).
- **One thing more speaks for the first of these in C's case [S].** The memory number of C's report in that visit is 527
  MB (yesterday's table of the seven): a rounded number, which Chrome keeps for 20 minutes within a process (section 2).
  The visit was under 30 s old, and no page of the game reaches such a number in its first seconds (the highest of any
  run of the lab is 490 MB, section 2). Yesterday's session measured the keeping with a small page and read it in
  Chromium (`third_party/blink/renderer/core/timing/memory_info.cc:71-94`) **[M, by that session]**: the process was not
  new. A page had read the number in it 20 minutes or more before, or it held about half a GB of another page; that this
  was a page of the site, and how the page came, the log does not say. C's other reports speak for a Play: nine of C's
  ten visits under 20 minutes show such a number, all seven of C's logs with a Play are among them, and in one the Play
  had waited over a restart for certain. That is what a Play with a game in play leaves behind: the page is loaded
  again, and the game opens the save right after its start. The same reports speak against the join as what stops C
  most: those seven visits stopped too, within 0 to 14 minutes, and none has a crash report, which this kill sends (if a
  phone's Chrome sends it: not tried). Q's number, 180 MB and exact, is what a fresh page can have at the engine's start
  and says nothing either way.
- None is proved: a tab that crashes by itself is reported without a reason too. What would narrow it is the page's
  word in Chrome's own crash report (order 4): it says what the page was doing when the tab ended (it named the
  step in every kill of the lab), though not what ended it.
- The fast group of players A and B, 54 stops with no crash report, is not explained by it: this kill sends a report
  (unless their browser sends none at all, which was open before).
- The kills of the real page in the lab had the Career diary as the later reader. Those in the live site's own order had
  made-up bytes. No kill of the real page with the live site's readers has been seen.
- The stores of the three: Q 140 files and 1,571 MB, C 87 files and 301 MB, AF about 6,550 MB (7,096 MB in the browser's
  storage, less what Q's and C's hold outside the vault). In parts of 4 MB that is roughly 450, 120 and 1,640 stored
  parts **[S]**; the small page's two sizes are 1,500 parts and 190 records.

**c) Could it be the cause?** By its memory: no. The ledger's first look falls at second 20, so it adds a peak of about
50 MB to the first minute of a visit for each save that is new to it, one after the other and never two at once (the
newest usually is new: a save made just before the tab was closed; after a sign-in all are). That is a tenth, or less,
of what the tab holds with a save open (440 to 860 MB, section 12). Of the four heavy Android players: no. Their stops
come minutes after a load with no save before, and nothing above runs then. By the join: one of the seven certain
crashes fits by what was read, and one more by its place (it ended in the vault's own check or right after it); for the
other two without a reason a further read would be needed that the logs do not show (above). The readers of the
adviser's "background analysis" are two of the six kinds that join. The vault's own start, which no experiment of the
adviser touches, is a seventh.

**d) What a player would lose.** With the looks switched off: nothing at once, but the ledger and the diary would
learn of a save at the next start, in the first minute, where most joins already are: worse than today. No risk to
saves: they only read. The kill itself loses no save either: a join reads, and a save is whole in the storage before
any reader joins it (the vault keeps the version before until the new one is stored: `web/README.md`, "Auto Save"). The
player loses the play since the last save: seconds after a load, up to a minute after a save.

**e) The smallest honest experiment.** None with players. Reads of a third to two thirds of a second cannot move a count
of stops, and at four reports without a reason in a week a test group with the looks off would show nothing (section 9);
the game's own open and the vault's probe would join all the same. For the join the lab has the failing cases already:
the two small pages (`blob_join.mjs`, and `start_reload.mjs` for the vault's own order), the site's own vault code
through a start (`vault_start.mjs`, which takes any version of `vault.js`: 15 runs of 20 ended, 17 of 20 with the first
fix, and none of 8 with the fix as built now), and the real page at 9 in 102. After a fix, the same runs, on a busy
machine: alone on an idle one the start's test shows nothing. The field cannot judge it at our size as the reports are:
only a report without a reason that ended while a stored save was read counts, and of the week's four that is one by its
last line and one by its place (section 9). What the field can be given is a word in each crash report about what the
page was doing: yesterday's solution 5, tried here now, and it works (section 12; order 4). Then the next report without
a reason says itself whether a stored save was being read, and at which step. For the cloud upload: once the numbers for
every visit exist (yesterday's solution 2), compare the stops per 100 visits of Android players with and without Cloud
Saves at the same save size. No new data is needed for that.

**f) Verdict: leave the experiment, and fix the join. The fix is built.** The fix belongs where the join is, in the
vault: then every reader is safe, the game's own included. Three ways to read a stored save are measured (section 12,
and the other session's document):

- **the parts fetched and joined in one breath,** as the check does for every stored save at every start, and as the
  first read of a save in a page does: this is what ends the tab;
- **joined while handles of an earlier read of the same parts are held,** which was the first fix
  (`claude/save-parts-held` at c68fc659): no tab ended where an earlier read held the handles (none of 5 here with a
  collection forced, where 5 of 5 ended without; the other session's real page, none of 102 loads against 9 of 102). It
  holds by time: the parts' ids came onto the browser's list with the earlier read and are long there. It did not cover
  the start (17 runs of 20 ended), because the check is itself a first read;
- **no Blob made from a stored one at all,** each part read through its own handle, which is the fix as built now
  (ccab2b2e, c55e8220): no tab ended in any run of either page, in either storage form, with collections forced or on a
  busy machine, with small parts or parts of 4 MB (none of 66 runs here). It holds by the code: such a read never asks
  the list.

After the first fix this section asked for four things, as measured. Three are in the fix as built now, and one is no
longer needed:

1. **The check joins nothing.** Built: the check reads the first bytes of a part through the part's own stream (above).
   Here a scratch copy of the live code with such a check ended in none of 17 runs, and was no slower.
2. **Before anything joins a save's parts in a page, an earlier read has fetched them and holds them.** No longer needed
   for the page's readers, since they join nothing. The reviewer had tried it as a walk that holds what it fetched (a
   trial copy of c68fc659): none of 10 runs of this test ended (666 starts), and none of 22 with a collection forced
   (`docs/codereview/2026-12-26-save-parts-held.md` on `claude/code-review`, C575) **[M, by the reviewer]**. That way
   rests on time, and the built one does not.
3. **The walk does not fetch the parts' records.** Built (`records`, `web/vault.js:480-492` at ccab2b2e: the cursor ends
   before the parts' keys). Until then every start made one handle for each stored part and let it go
   (`web/vault.js:468-482` at 2ded988b). That alone had not made the start safe: with keys only the tab ended as often,
   and in the reviewer's trial of it 4 runs of 5 ended.
4. **A reader joins nothing.** Built, for every reader of the page and not only where it is cheap: a stored file is
   handed out as its parts, a part is read whole and cut in memory, and the game's piece i is part i's own bytes
   (`PIECE`, `web/vault.js:48` at 2ded988b). A file that an older page stored whole is read whole up to 8 MB and cut
   above that (`WHOLE`, `web/partsfile.js:12`, `:56`), so that "no slice" does not become "an upload of 237 MB in
   memory".

What the fix leaves **[R]**, and its own document says so too. A download and "Download all" still fetch a save's parts
and join them in one breath (`blob`, `web/vault.js:910-916` at ccab2b2e; `readBlob`, `web/saves.js:542`), at a moment
the player asks for. And a file larger than 8 MB that an older page stored whole is still cut when it is read (in the
small page here, slices of stored files that had been fetched together ended 9 runs of 12, and a file's own stream none
of 11). Both are the first way, and both are rare.

What it costs at a start **[M]**. With 27 made-up saves of 34 parts of 4 MB and the machine busy, the vault's step took
1.06 s with the fix against 0.33 s with the live code in the older storage form (one run against three), and 3.0 s
against 4.3 to 4.5 s in the newer one (one run against two). In the older form the fix is the slower: its check looks at
further parts of each save until its second is over. The other session measured the whole start of the real page shorter
with the fix, 7.2 s against 10.4 s with 27 real saves on a busy machine, since the walk no longer fetches the parts;
that was before the check got its second **[M, there]**. The memory of a load is the same within the runs' spread: the
tab's peak was 562 MB with the fix and 548 MB with main's page, the median of 60 loads each, and the JavaScript heap 261
MB in both **[M, there]**.

The review has called both heads ready, and the live form right to go live by itself: the storage's format does not
change, so the present live code and the new one read each other's saves
(`docs/codereview/2026-12-26-save-parts-held.md`, at 42fe2508). It is the vault, so the preview came first: main has the
fix since 1d4b30b3, and the preview runs that commit (above). So it is in before the Career diary reaches players
(`docs/live-readiness.md:152` proposes 2 January for Club Legends): the diary's look is what read the save at the moment
of the kills measured with the real page. Still open beside it: an eye on the upload of large saves on phones, and the
saves coming in from the cloud at a start (section 10).

## 4. Experiment 2: the read cache from 48 MB to 12 MB on mobile

**a) What the code does [R].** The vault reads a stored save in pieces of 4 MB (`web/vault.js:49`) and keeps the 12
last used (`KEEP_PIECES`, `web/vault.js:57`): 48 MB. One cache serves every file that the engine reads through the
vault's hooks: the saves, and the large game files where the engine reads them from the browser's cache
(`web/engine.js` `readsFromCache`). A piece leaves only when a read needs room (`web/vault.js:406-408`). Nothing
empties the cache when a load has ended, and a file that is opened again finds its pieces (`settle`,
`web/vault.js:433-437`). So after a load the last 12 pieces of the save stay in memory until 12 other pieces push
them out; with the game's pictures off that can be the whole visit. The cache is the same on every device where the
vault is on: there is no "mobile" value today.

**b) Measured [M]** (`vault_pieces.mjs`; the real `vault.js` with one constant changed on the way, a real IndexedDB,
a stand-in save):

| Pieces kept | Held after reading 270 MB | The tab | Reads of the storage: the file in order | a model of a load |
|---|---|---|---|---|
| 12 (today) | 46 MB | +46 MB | 69 | 67 |
| 3 | 10 MB | +10 MB | 69 | 70 |
| 1 | 2 MB | +2 MB | 69 | 340 |

With a save of 120 MB: 48, 12 and 4 MB held, and the tab grew by 48, 12 and 3 MB. The cache costs the tab exactly what
it holds. A read of the storage took 2.5 ms here and 8 ms with the page's thread slowed four times. The model of a load
(the file's first 64 KB before each of 138 members) is mine; the game's real order of reads is not known here. In the
model 3 pieces cost 3 reads more in 67, and only 1 piece makes the vault read the same pieces again and again.

**With the real engine [M, there]** (run B: the save of 218 MB loaded with 12, 3 and 1 pieces kept, one run each):

| Pieces kept | Held 30 s after the load | Read from the storage in the load | From the click to the game in play | The tab at its highest |
|---|---|---|---|---|
| 12 (today) | 40.4 MB | 256 MB in 83 reads | about 5.5 s | 860 MB |
| 3 | 8.1 MB | 344 MB in 105 reads | about 5 s | 866 MB |
| 1 | 0.1 MB | 2,348 MB in 611 reads | about 7.5 s | 975 MB |

The seconds are good to about one. So fewer pieces do not lower the peak of a load: the cache is small beside what a
load moves. With 12 pieces the game reads 1.2 times the save's size; with 3, 1.7 times; with 1, eleven times, and the
load is 2 s longer. My model was too kind to 3 pieces (3 reads more in 67; really 22 more in 83) and right about 1.
And the 12 pieces stay: 30 s after the load the cache held 40.1, 41.3 and 40.4 MB with the three saves of run A, and in
run D it still held the same 41.3 MB four minutes into the game.

**c) Could it be the cause?** No. 40 MB is 5 to 9% of a tab that holds 440 to 860 MB with a save open (section 12).

**d) What a player would notice.** Nothing, as long as a load is not slower. Saves are only read here, never written.

**e) The smallest honest experiment.** In the lab only, and done: run B above. With players it cannot answer: a
change of 5% in memory would need thousands of stops to show (section 9).

**f) Verdict: do it later, in a better form.** Empty the cache a short while after the last read of a file (some
seconds without a read). That gives back the 40 MB on every device, phone or not, and a load reads no more and is no
slower, because while the game reads the pieces are there. 12 MB "on mobile" is the weaker form of the same thing:
32 MB, paid with a third more reading in every load. Either is a few lines in the vault with its own test and the
strong review. It is not worth a release of its own: it belongs with the small step of experiment 4.

## 5. Experiment 3: Asyncify against JSPI on the affected Android devices

**a) What the code does [R].** `pickEngine` (`web/engine.js:32`) gives the JSPI engine to every browser that has
JSPI, so to every Chrome on Android, and the Asyncify engine to Safari without JSPI and to Firefox. A test switch for
the owner exists: `?engine=asyncify` in the address, or `cm0102-engine` in the browser's storage (`web/engine.js:8-20`).
There is no way today to give an engine to a group of players.

**b) What is known of the cost.** The Asyncify engine is the slower one, and it is no lighter. In Firefox a new game
took 16% longer and 14 days of holiday 33% longer (`web/README.md`, "Other browsers") **[M]**. With the real engine in
Chromium the two are within about 30 MB wherever both were measured the same way **[M, there]**: a first visit 258 and
262 MB against 261; a later visit's start 252 against 257; a save of 149 MB opened 773 to 817 against 787; one of
218 MB 819 and 820 against 842 and 849. (An older pair, 667 against 681 MB a minute into a game,
`docs/research/idle-memory-growth.md:68-74`, was measured in first visits under the test tool: both too high by the
same, section 12.) That is the Asyncify engine with the large game files read from the browser's cache, as Safari
and Firefox get it (and devices of 2 GB or less on main, not yet on the live site: section 6 c). Where it holds every
game file in memory, the tab takes 778 MB at the start of a later visit and 1,577 MB with the save of 149 MB open.

**c) Could JSPI be the cause?** 164 of the 167 stops ran JSPI, because nearly every visit does: without the count of
all visits that says nothing. The one known fault of an engine's kind is Firefox's JSPI, and it showed as an error of
the page, not as a tab that died (`web/engine.js:21-24`). What speaks against it for the fast group of players A and
B: a tab that the engine kills would send Chrome's crash report, and none came. What cannot be ruled out: nothing here
measured an Android phone. The fault of section 3 (the join) is not an engine's: it is in the page's vault and the
browser's storage code, and both engines read a save through the same `blobOf`. The other engine would not avoid it.

**d) What a player would notice.** A slower game on the other engine. Saves are the same on both (the two saves were
byte for byte the same in the Firefox comparison), so a player can go back at any time.

**e) The smallest honest experiment.** By groups it cannot answer: Android has 2 certain crashes a week, and a halving
needs 58 (section 9). The only form that could: one player with many stops plays alternate days with the test address,
for two weeks; the number is stops per hour of play on each engine. It needs a player to be asked, which is the owner's
decision, and it is worth asking only after the fixed count has run for some days (it is live since 26 December): if
that player's reports stop then, the game was left and there is nothing to test.

**f) Verdict: leave it.** Keep the test address for one willing player if the fast group is still there after the
fixed count.

## 6. Experiment 4: the temporary working files to disk

**a) What the code does [R].** A save holds the game's parts packed. The load of a game, `load_game_data` 0x82a9c0,
first counts the sizes of the save's temporary files (0x933860, called at 0x82ac50: its check of the disk) and then
writes them back into the temp folder (0x933320 with "*.tmp", called at 0x82acbc) (`src/recomp_rt/win/season.c:24`,
`src/recomp_rt/win/save_parts.c:19-21`). This fork wraps 0x933320 (`save_parts.c:475`): the files of a merged part are
written by its own `extract`, which reads each file's size before its bytes. The database load 0x528540 does the
same for the ten language files ("*.lng", called at 0x5285f7; `docs/research/2026-12-07-save-size.md:159`).
`save_game_data` 0x82e430 packs the temporary files back with 0x933610 and "*.tmp" (called at 0x82f538 and 0x82f56d;
`save_parts.c:4-5`). **An earlier version of this section gave the call at 0x5285f7 for the working files; that one
is the language files' (review C569).** Most other parts are read into the game's own memory. The temporary files
(`*.tmp`) and the ten language files stay as files in the user folder, and the game works in them. In the browser
that folder is Emscripten's memory file system: each such file is one array in the tab's memory for as long as the
game runs. The page never writes them to the browser's storage (`isWorkFile`, `web/saves.js:302-336`: "the parts of
the game in play … live only while the game runs"). This is so on every device and both engines.

**b) What it costs.**

**Size, with the real engine [M, there]** (run A: my probe's counts in the real page, one run each; the save of
149 MB is from the other session's first measurement; on the units, section 12):

| Save | Working files | Language files | The game's own heap | JavaScript heap, the game in play | The tab: before the load, at its highest, a minute after |
|---|---|---|---|---|---|
| 38 MB (France, 2025) | 45 MB in 54 files | 18 MB | 56 MB | 149 MB | 255, 446, 417 MB |
| 118 MB (every league, every player, 2003) | 68 MB in 201 files | 19 MB | 186 MB | 180 MB | 258, 631, 603 MB |
| 149 MB (every league, every player, 2025) | about 113 MB (118 million bytes) | 18 MB | not in these runs | not in these runs | 773 to 817 MB at its highest |
| 218 MB (the 149 MB game played on to August 2026) | 151 MB in 239 files | 18 MB | 217 MB, and 313 MB as the game plays on | 286 MB | 262, 860, 845 MB |

Two files make most of the working files: the table of the matches' statistics, 32.9 MB in every save from the first day
(`docs/research/2026-12-07-save-size.md:162-164`), and the history of the players' statistics, 11, 29 and 93 MB in the
three saves of run A. That one follows the players loaded and grows as the game is played: about 70 MB in the save of
149 MB, 93 MB in the same game a year on. So a small save has more working files than its own size, and for a large one
the share follows the players and the years, not the size alone: 60 to 123% of the save here. By these, a save of 270 MB
has about 190 to 220 MB of working files **[S]**, and the saves of the four phones (30 to 167 MB) about 45 to 130 MB
**[S]**. **I first took "1.8 to 1.9 times the save" for the working files from the note of 7 December ("the load unpacks
every part into temporary files there"); that was the size of all unpacked parts, measured natively, and the real runs
correct it.**

All of it is in the JavaScript heap, with the language files and the read cache: 70, 99 and 191 MB of files in memory
in the three runs. The engine's memory block grew beside it: 896 MB with the small save, 1,056 MB with the middle one,
and 1,227 MB with the largest as the game played on (on Linux a tab pays only for the part of that block that was
written).

**The copies while a save loads [M, there].** The memory file system grows a file by an eighth each time it is full
and copies the whole file (Emscripten, `expandFileStorage`). The page gives room at once only to the save that is
being written (`web/room.js:10`), not to the files of a load. Counted in the three real loads: room grown 80, 209 and
297 times, and 352, 527 and 1,225 MB copied. At the largest step the old and the new room of one file are in memory
together: 68 MB for the file of 33 MB with the small and the middle save, 197 MB for the file of 93 MB with the
largest. The JavaScript heap's highest point in the load was 65 and 128 MB over what stayed, with the middle and the
largest save. And the room stays larger than the files for the whole visit, by 4, 8 and 19 MB. With the room given at
once none of this happens. The stand-in had said so (`growth_copies.mjs` with the sizes of the 149 MB save: 995 MB
copied, the tab's peak +303 MB against +145 MB with the room given at once; a worst case, since nothing is collected
in 0.4 s).

**What a week of the game touches [M, there]** (run D, one run: the save of 118 MB, a holiday of 7 days that began at
second 47.5, and a save that was done at second 242.8). My probe counts the pages of 64 KB of the working files that
were read or written since its row before, so two rows may count the same page. Three rows cover the holiday. To second
72, with the five seconds before the holiday and its first 25: 5.4 MB in 8 of the 202 files. From there to second 193:
25.7 MB in 9 files (24.3 MB read, 25.3 MB written), and 0.4 MB copied as files grew. The last 48 seconds before the
save: 11.4 MB in 9 files, of them 9.2 MB of the 29.5 MB of the history of the players' statistics, 0.9 of the 1.6 MB of
the injuries' history, and 0.4 MB of the matches' table of 32.9 MB. So the week touched between 25.7 MB (if the rows met
the same pages) and 42.5 MB (if none twice) of the working files' 69 MB, in 9 files or a few more. In run A2 the half
minute after the load touched 8.4 MB in 8 files. The save itself read every one of the 202 files, the two large ones
whole, and wrote 12.9 MB of pages (the probe's 114.5 MB "read" there is too high: it counts what a read asks for,
section 12). In the two minutes after the save, with the game waiting on its screen, nothing was touched. So through
such a week 26 to 43 MB of this save's working files could have stayed out of memory, and files that had been moved out
would all be read back at each save.

**c) Could it be the cause?** Less likely than it looked. The one certain crash in play is the 2 GB Chromebook with a
save of 270 MB: about 190 to 220 MB of working files in a tab that also held the game's 1,056 MB block. It ran Chrome
103, which has no JSPI. Such a browser gets every game file in the page's memory, all 467 MB of them **[R]**
(`web/engine.js:47-60`; `web/deploy/README.md`, "The Asyncify engine's game files"), and every stored save with them,
since the same answer decides whether the engine's reads go through the vault (section 12, "The speed without JSPI").
Main excepts a device that says 2 GB or less since 25 December (7f4e2788; `web/engine.js:59`, `web/breadcrumb.js:238`).
**That exception is not on the live site [R] [M]:** the same line at `deploy/main`, 2ded988b, has no such case (nor at
f8cb11ff, which the site runs since the morning of 26 December: `web/engine.js` is the same file), and the live site's
`files.json` said `asyncifyReads: webkit` on 26 December. So that Chromebook's tab held every game file when it crashed,
and would today. It is a far larger block than the working files, and a server setting that exists moves it, in the live
site's code too (`CM_ASYNCIFY_READS=all`; `web/server.mjs:638` and `web/engine.js:59` there). Measured **[M, there]**:
such a tab takes 778 MB at the start of a later visit and 1,577 MB with a save of 149 MB open, against 257 and 787 MB
with the files read from the cache; under a limit of 2,000 MB on the whole browser it ended with the save of 218 MB,
where the other kinds played on. Through a week of play with the save of 118 MB and a save, its tab was 1,835 to 1,847
MB at the highest, against 807 to 811 MB with the setting, and the game was no slower on that computer (section 12). The
4 GB Chromebook on Chrome 103 with six stops is in that class. For the four phones the working files are about 45 to 130
MB **[S]**. No report shows them alone; a long visit's rounded heap number has them inside its sum (section 2). Their
phones have 8 GB or more and none of their stops came with a crash report.

**d) What a player would notice, and the risk.** Nothing, if it works. The risk is the highest of the six for the
large step: every read and write of the game's own files would pass through new code, and a fault there is a broken
career. The engine's heap stays where it is (Q152) and the game is the same, since only the place of the bytes
changes; the proof is the same-save check and saves that are byte for byte the same.

**e) Two steps, and their experiments.**

1. **Room at once for each working file of a load** (small). The sizes are known before a byte is written: the original
   counts them itself (0x933860 at 0x82ac50), this fork's `extract` reads a merged file's size before its bytes
   (`src/recomp_rt/win/save_parts.c`, the wrap of 0x933320), and the page's own reader of saves has the list of members
   (`web/savepieces.js:35`). So the place to start is the unpacking of "*.tmp" at 0x82acbc, not the database load. No
   file moves, nothing a player can see. The same for the first save of a career, which has no save in the folder to
   take its room from and is written "as before" (`web/README.md`, "Room for a save while the game writes it"): the
   working files' sizes give an upper limit. The experiment is in the lab: the tab's peak during the load of the largest
   save, and during a career's first save, before and after. Run A is the before: 68 and 197 MB held at the largest
   step, where 33 and 93 MB are needed.
2. **The working files in pages, with the pages not in use on disk** (1 to 2 weeks; "fix 2" of
   `docs/research/2026-12-07-save-size.md`). The engine runs on the page's own thread and the site is not cross-origin
   isolated, so the browser's fast file access for workers is out of reach; the design that fits is the one the vault
   already uses for saves: pieces in memory, the rest in the browser's storage, written behind the game. It would move
   the working files and nothing else: 45 to 151 MB of the 446 to 860 MB that the tab holds with the saves of run A, and
   every save would read them all back from the disk (run D: the save read all 202 files; the week of holiday before it
   had touched 26 to 43 MB of the 69 MB, so no more than 43 MB could have stayed on the disk between two saves). The
   other session's order has only the small step, and after its numbers I agree.

**f) Verdict: the small step later; the large step not now.** The large step comes back only if the two new numbers of
section 2 show that visits which stop hold much more in working files than visits which close. Run D's week makes the
large step smaller still: of 69 MB no more than 43 MB would have been out of memory in play, and none at the save.

## 7. Experiment 5: the additional 115 MB of Changing Rules

**a) Where the number comes from [R].** `web/README.md` ("The engine's memory"): the engine's own data and heap hold
176 MB in a game with changing rules and 61 MB without. 176 less 61 is the adviser's 115.
`docs/web-port/memory-reserve.md:504-509` measured it and says "which code holds it is not found".

**b) The code that holds it [R], proved by run C (below).** The club records merge,
`src/recomp_rt/win/season_records.c`. It runs inside the wrap of the game's load of the database files 0x524d50
(`src/recomp_rt/win/season_dates.c:725-734`; its comment names the callers: Start New Game 0x81ce00 and two other new
game paths, 0x827110 and 0x828110, while a saved game loads through 0x524d10 and is not touched). With changing rules
on, or a start after 2001 (`season_records.c:1013`), it

- reads `index.dat` and every file it names into the engine's own heap, whole (`db_read`, `:245-275`; `read_all`,
  `:213-235`): the whole database;
- makes the new clubs and their players, in rows added to those tables (`add_row`, `:303-318`);
- for a new club whose record names a squad from another database, reads that database too, whole, if the game has
  it (`:913-929`, up to 16 of them; found by `find_source`, `:976-1000`), and frees it before the second copies are
  built (`:934`);
- writes each changed file again, whole, with the added rows in place (`rebuild`, `:680-726`): a second copy;
- hands those copies to the game's loader as files in memory (`win_memory_file`, `:1033`);
- frees all of it after the load (`season_records_after_load`, `:1046-1053`).

Sizes **[M]**, from `tools/clean_files/manifest.tsv`: the 20 files of the database are 61.6 MB. The eight files that the
merge always changes (staff 36.7 MB, club 7.3, staff history 6.3 and five small ones) are 51.8 MB; with the three name
files, which change when a new player brings a new name, 61.1 MB. So the database once and the second copies are 113 to
123 MB, against 115 MB measured. Run C says which end: no player and no name came with the new clubs of 2001, so the
name files were not built again, and the sum for that case is 113.4 MB against 115.7 MB measured. The second number in
the memory note fits too: with the Winter 2025 data set the heap reached 134 MB, 73 MB over the 61, which is that data
set read once with no second copies, as it must be when the data set holds the clubs already (`:941`) **[S]**.

**Not every start is the same [R].** A start takes the club records of its own season (`:737-746`). None of 2001's
names a squad database; those of 2002, 2003, 2005 to 2011, 2013, 2014, 2016, 2020, 2022, 2023 and 2025 do (the
table's sources, `docs/research/club-records-0.6.0/sources.tsv`). In such a start the heap's highest point may be the
two databases together, before any second copy exists, so the numbers above are for a start in 2001, the game's own
first year (the review's small points found this).

**Why it stays.** The engine's own heap never shrinks: `rt_web_host_top` is its highest point
(`src/recomp_rt/host/web.c:174`). After the load the 115 MB are free inside the heap and the game's later needs are
served from them, but the tab has written those pages and the browser keeps them for the rest of the visit.

**With the real engine [M, there]** (run C: a new game, England, 2001, changing rules on, as players have it, and the
same with the merge switched off by `RECOMP_CLUB_RECORDS=off`; one run each, read 50 s into the game):

| | The engine's own heap | The game's heap | The tab at its highest | The tab at the end |
|---|---|---|---|---|
| as players have it | 177.1 MB | 107.8 MB | 721 MB | 694 MB |
| the merge switched off | 61.4 MB | 107.7 MB | 608 MB | 577 MB |

115.7 MB of the engine's own heap, and 113 to 117 MB of the tab. The game's heap is the same in both, so nothing else
moved. The engine's log of the merge in that start: "club records of 2001: 29 clubs, 0 players (0 held by this
database already), 0 new names, 16 new cities, 0 career rows; 3 rows whose club this database holds". So the second
reading of the whole database and the second copies of its largest files served to add 29 clubs and 16 cities. Both
runs had the test tool, which makes a new game's tab about 100 MB larger for a reason not found (without it: 592 to
659 MB at its highest); the difference between the two runs does not rest on that. After a large save a new game is
the heaviest thing a later visit does. (In the other session's table of limits a new game ended under 1,000 MB on the
whole browser; that run had the tool's 100 MB, so it says little.)

**For whom.** Changing rules is on by default (`src/recomp_rt/win/options.c:59`), so every visit that makes a new
game, on every device. Not a visit that loads a save: there the heap holds 60 to 61 MB, which is the median of the
stop reports.

**c) Could it be the cause?** Not of the 5 crashes in the first minute (no new game was made there) and not of the
stops of the four phones (the median stop held 61 MB). It adds 115 MB to the heaviest thing a new player does first,
the new game, and that is where iPhones are known to stop: the page has a line for a second stop in a row while a new
game is made on an iPhone (`web/loader.js:3593-3598`).

**d) What a player would notice, and the risk.** Nothing. The game must get the same merged files, byte for byte:
`RECOMP_RECORDS_DUMP` writes them to a folder, so the files before and after a change can be compared, and the
same-save check proves the game.

**e) The smallest honest experiment.** In the lab, and done: run C, a new game with the test switch
`RECOMP_CLUB_RECORDS=off` against on (`:1010`; the switch plays another game, so it is for this number only). Then the
change itself, with the same two numbers after it. The breadcrumb already carries the engine's own heap, so the field
shows it without anything new: the reports with more than 150 MB there should end.

**f) Verdict: it is the 115 MB (run C). Do it, later and small.** Two ways, cheapest first: free each file's first copy
as soon as its second is built (little gain: the largest pair, 73 MB of staff, still stands together once); or hand the
loader each changed file as a list of parts, its own rows and the added rows in turn, so that no second copy is built
(52 to 61 MB less in a start of 2001; less in a start that reads a squad database, where that database sets the highest
point and would have to be read a table at a time for the same gain). Reading the database only once in all needs the
game's own loader to share its copy and is not small. Which way: decided with the code open, in its own change.

## 8. Experiment 6: recovery checkpoints

"Checkpoint save" in `GLOSSARY.md` is a test's save at a set year. What the adviser means is called a recovery save
here.

**a) What exists today [R].**

| What | What it does | Who has it |
|---|---|---|
| The game's own Auto Save | Saves the career by itself every week to every year of game time; off until the player chooses how often (Game Options, Game Settings). It saves over the save in play. The original's: the menu bar's handler 0x7615d0 compares the days since the last save (0xdd70a0 by 0x54cdb0, called at 0x76179b) with the days chosen (read at 0x7617a3) and calls `save_game_data` 0x82e430 (at 0x7617d8), as `src/recomp_rt/win/auto_save.c:1-40` read it on 23 December | everyone |
| The Auto Save file (option `auto_save_own_file`) | Auto Save writes `<name> (auto).sav`, one file a career, and leaves the player's own save as it is. It stays in this browser (not to the cloud). Saved games says whether it is newer than the player's own save | by `docs/live-readiness.md:155` not released yet; proposed for Club Legends on 23 January, everyone on 6 February (the live state was not read) |
| The vault | Keeps the version before until the new one is stored, and the engine replaces a save in one step: a stop during a save leaves the last save whole (`web/README.md`, "Auto Save") | everyone |
| Save backups | Off in the browser since they took gigabytes (`backupsOffOnce`) | who turns them on |
| A save that the page asks for | For the host of an online game only (`src/recomp_rt/host/net_web.c:83-107`, `src/recomp_rt/win/leave_save.c:3-6`) | online hosts |
| After a stop | The player is told nothing (the owner, 5 December). Three exceptions: an Android visit that ended in the background, a second new-game stop on an iPhone, a cloud save left in the cloud (`web/loader.js:3572-3612`) | everyone |

**b) What a save costs.** A save is the heaviest thing that ordinary play does by itself. The game writes the whole
save into the tab's memory first, and the vault then stores it.

Measured with the real engine **[M, there]** (run D: the save of 118 MB after 7 days of holiday, the new save 116 MB;
one run, on a computer where two other games ran at the time, so the seconds are an upper value). The game stood still
for 1.7 s. While the save was written the files in the page's memory went from 98 to 217 MB, the JavaScript heap from
153 to 280 MB, and the tab from 644 to 777 MB. Three seconds after the save the vault had it and the file had left the
memory, but the heap was still at 278 MB: the save's bytes wait for a collection. A minute later the tab was back at
643 MB. So a save costs the tab about its own size, for some seconds to a minute.

An older measurement fits (`web/README.md`, "Room for a save while the game writes it") **[M, in that note]**: with a
save of 690 MB the tab's peak is 2.2 GB while it is written and 2.3 GB while it is stored, from 0.9 GB: up to twice the
save. Taken to the saves of phones, a save of 30 to 270 MB costs a peak of 35 to 540 MB **[S]** and a pause of the game,
and on disk its own size again (the Auto Save file): three times a career's size at the moment of a save. A career's
first save has no room given at once and costs more (section 6). On phones Cloud Saves then packs and sends the whole
save, and in the minute after a save the readers of section 3 join its parts. The time and the peak of a save were never
measured on a phone. In the reports the phase was "saving" in 8 stops.

**c) Could missing recovery be the cause of a stop?** No: it does not prevent one. It is the only one of the six that
helps whatever the cause is, and it helps the largest group we have, the tabs that phones end in the background.

**d) The design, in half a page.**

1. **No new way to save, and no saves by the clock.** The recovery save is the game's own Auto Save writing the Auto
   Save file. It is the original's save, at the moment the original chose (when the game waits for the player), so
   the game stays the same. A save by the clock would add a heavy moment of play again and again, on the devices that
   can least afford it.
2. **It never replaces a player's save.** The Auto Save file is its own file. The player's save changes only when the
   player saves. Loaded, the Auto Save file is the career again and Save Game offers the career's own name.
3. **On for new careers** (the owner's and Max's decision: it changes a default of the original). A career that is
   made in the browser starts with Auto Save about once a month of game time (the nearest of the game's own choices)
   and the Auto Save file on. The player can change both as today. Monthly, not weekly: on a phone each save is a
   pause and a peak. Careers that exist keep what they have.
4. **After a stop that ended on screen** (it reverses the silence of 5 December for one line): the start box says
   which is the newest save of the career and from when, and offers it as the first button. If the Auto Save file is
   the newer one it says so: "The game saved by itself at 21:40: <name> (auto)". Nothing is loaded without a click.
5. **Where Auto Save is off:** no forced save. The page knows when the career was last saved; after a long time
   without a save it says so in its bar ("Not saved for 45 minutes"), once. A reminder costs nothing; a forced save
   costs what b) says.
6. **What stays as it is:** the Auto Save file does not go to the cloud by itself, so it adds no upload; the page's
   warning for a nearly full disk counts it; deleting a career offers its Auto Save file with it.
7. **First step before any of it:** the same start and the same clicks, once with one more save in the middle and
   once without, must give the same game (`docs/features/ideas/autosave-by-date/README.md:54`). If a save changes
   the game, point 3 changes what players get and needs another thought.

**e) The smallest honest experiment.** The feature itself, Club Legends first on the preview. The number is not the
count of stops but the minutes of play since the last save at each stop (number 2 of yesterday's section 10). That is
a number per stop, so 50 to 100 stops, a few days, give a median that means something. Switched off by the feature's
key in `web/features.js`.

**f) Verdict: do it.** Points 4 and 5 are the page only (ten languages). Point 3 is one default in the engine and the
check of point 7. The Auto Save file could come earlier than 23 January: it is the part that recovery needs.

## 9. What an experiment with players can answer at our size

**How many events before a difference means something [M, computed]** (`events_needed.mjs`, an exact count). Two
equal groups, the usual limits (a chance result one time in twenty, a real effect found four times in five). The
stops in both groups together must number:

| If the change takes away | Events needed, asking only "did it help?" | Asking in both directions, as a careful test does |
|---|---|---|
| nine stops in ten | 8 | 9 |
| three in four | 18 | 20 |
| half | 58 | 72 |
| three in ten | 203 | 250 |
| one in five | 502 | 641 |

The first column is the kindest case for an experiment; the review computed the second (C566 to C569, small points).

**What we have [M, yesterday].** About 24 stops a day, 9 to 17 without players A and B. 7 certain crashes in 7 days,
2 of them on Android. Yesterday's estimate of real crashes: 15 to 35 a week.

- Counted in certain crashes, a change that halves them needs more than 8 weeks with every player in the experiment
  (10 weeks asked in both directions); on Android alone, 29 to 36 weeks. Counted in estimated real crashes, 2 to 5
  weeks, but nobody can say which stop is one.
- **The stops sit in few devices.** Four players made 107 of the 167, and 38 players reported in the week. A split by
  player is decided by the group that players A and B fall into. The unit is the device, and 38 is too few for any
  effect short of "nearly all gone".
- **There is no rate yet.** Stops per 100 visits need the count of all visits and how each ended, which is
  yesterday's solution 2.
- **The number to judge by** is not the count of sudden stops but the group "Crashes" of Admin's three groups, which
  main has since today (`web/stopgroups.mjs`, 5155f02a): the game's own error box, and stops with a browser's crash
  report near their time.

**So:** an experiment by groups can answer only when a change takes away nearly all stops of a group that has many.
None of experiments 1 to 5 can promise that. What our size can measure well is **memory itself**: the lab gives it in
a minute for a named save, and from the field every visit gives a number, many times more visits than stops, so a
difference of tens of MB shows within days. The honest design for the memory items is therefore:

1. the lab: how many MB a change saves at named moments (the load, a minute later, during a save);
2. the field, without groups: with the two new numbers of section 2 in the breadcrumb, compare what visits held when
   they stopped on screen with what visits held that closed normally, at the same save size. If the stopped ones did
   not hold more, memory outside the engine is not what ends them and experiments 2 and 4 can rest. If they did, the
   size of the difference says which to build.

**A fault that is all or nothing is no exception at our size** (corrected after the review, C571; the first version
counted on "four reports a week to none" in two to three weeks). The fix of the join (section 3) takes away every kill
of its kind, so it would need the fewest events of all: 8 or 9, by the first row of the table. But the reports to count
are not all those without a reason. Counted so, a fix that works would look like a failure whenever the others were
something else. They are the ones that ended while a stored save was being read: of the week's four, one by its last
line, one more by its place, and two for which it cannot be seen (section 3). At one a week, three weeks without one
come by chance one time in twenty even when nothing has changed, and that rate rests on a single report. So the field
cannot judge this fix as the reports are. With the page's word in Chrome's crash report (order 4) each report says which
kind it is, and then a few weeks can. The lab can today: the first small page ends the tab in 12 of 14 runs, on three
machines, and with the handles kept in none of 7; the second, in the vault's own order with a collection forced right
before a save is read again, in 10 of 20 runs (section 12: the rows "the check, a collection, then the game's open",
"the start alone, saves checked first" and the one under it), and with nothing joined or sliced in none of 6; with no
collection forced, in the rows of section 12's second table (12 of 20 runs with a newly launched browser for each start,
none of 20 with nothing joined); and the real page died in 2 of 41 loads at the diary's moment, against which about 140
loads without a kill would show the difference at the usual limit. Since then the other session ran the real page 102
times each way (9 kills without the handles held, none with them), and the site's own vault code through a start gave
the row that the first fix did not pass (`vault_start.mjs`: 17 runs of 20 ended, none of 17 with a check that joins
nothing; section 12). The fix as built now passes it (none of 8 runs here; none of 52 there). Those rows are what a fix
is tried against, on a busy machine: alone on an idle one the start's row shows nothing.

## 10. One order: the six with yesterday's three

"Yesterday's three" are read as solutions 1 to 3 of its section 9: the fixed count live, the numbers for every visit,
and the line after a stop.

| Order | What | Why here | Effort |
|---|---|---|---|
| 1 | **Yesterday's 1: the fixed count on the live site. Done on 26 December** | Until then every number held closes. Not live at 01:47 UTC on 26 December; live since later that morning (3d9540e8 in `deploy/main` f8cb11ff, deployed from 10:54 UTC; the live site's `lastvisit.js`, fetched at 14:50 UTC, is that commit's) **[R] [M]**. The counts of the days before stay the old count | done, as a change of its own: a branch from what the live site ran, reviewed (`docs/codereview/2026-12-26-two-live-fixes.md`) and deployed without a promote (below) |
| 2 | **New: the join of a save's parts** (section 3; the other session's first change). **Built, reviewed, and on main and the preview since 26 December, before the Career diary. Next: the live site, as a change of its own, after its days on the preview** | The one way known in which a tab ends with memory to spare. Measured with the real page at the moment the Career diary reads a save (9 of 102 loads), and with small pages on three machines. The diary is proposed for Club Legends on 2 January and must not reach players before the fix. For the live site, which has no diary: the same reads are in its code at every start, and its own vault code, run on made-up saves, ended the tab at the start's check on a busy machine, in a newly launched browser too: with 60 small saves in 15 one-minute runs of 20, with 27 saves of real size about once in 115 starts (3 runs of 3), with 6 small saves about once in 500 to 1,000; alone on an idle machine never (1,433 starts, and 439 with saves of real size). The real page has not shown it at a start: none in 51 loads with one stored save, and none in 155 starts with 27 real saves, 59 of them on a busy machine. That is too few to show a start safe (at one in 115, 59 starts show nothing six times in ten) and enough to show that it is not common. With the fix as built now the test never ended (none of 8 runs here, none of 52 there). Of the week's seven crash reports one fits by what was read and one more ended in the vault's own check or right after it | built and reviewed: ready, both heads. `claude/save-parts-held` ccab2b2e is in main (1d4b30b3) and on the preview (`deploy/preview`, the same commit); the head for the live code, `claude/save-parts-held-live` c55e8220, is not deployed. Left: its days on the preview. Then the live site, as a change of its own (a branch from what the live site runs, as step 1; the review: right to go live by itself, the storage's format does not change), unless a promote is near. No haste: at a start the fault costs a reload and no play, and the real page of the live code has ended in no run. The owner's call: "Needs the owner", 9 |
| 3 | **What is left of the start of a visit** (yesterday's 4): browsers without JSPI read the game files from the browser's cache (`CM_ASYNCIFY_READS=all`) | Measured again, a first visit is small, about 260 MB, and storing the large files without the second reading changes nothing: its author proposes it no longer. Heavy is one class only, a Chrome without JSPI (old computers and Chromebooks): 778 MB at the start and 1,577 MB with a save of 149 MB open, against 257 and 787 MB with the files read from the cache. On the live site that is every such device: main's exception for 2 GB or less, of 25 December, is not live (section 6 c). The 2 GB Chromebook that crashed with a save of 270 MB and the 4 GB one with six stops are both in it. Through a week of play with a save of 118 MB and a save the tab was 1,835 to 1,847 MB at the highest against 807 to 811 MB, since the setting takes these browsers' stored saves out of the tab as well, and the game was no slower on a computer **[M, there]** (section 12) | a server setting, no code; the live site's code knows it, and it goes back in one step. The lab's look at the speed is in (section 12): no slower on a computer; with the processor slowed five times a save loads 6 to 16 s longer and nothing else is slower; a slow disk was not tried. **After step 2 is live:** the setting puts these browsers' saves in the browser's storage, where the unfixed code joins them. A look on one old device is still worth having ("Needs the owner", 6) |
| 4 | **Yesterday's 2: the numbers for every visit, with two more** (the working files in memory, the read cache) and the Android heap number marked as rounded. **With it, and small enough to go first: yesterday's 5, what the page was doing, in Chrome's own crash report** | Gives the rate, and shows what the page holds on a phone exactly and by its parts, in a short visit too (today: one rounded sum, in long visits only). The crash report's word says what the page was doing when a certain crash came (not what ended the tab): of the week's seven, four have no reason and three of those no explanation. Tried here in Chromium 159: the report of a tab that Chromium ended came with the page's words in it (section 12) | small: page, server, the privacy sentence, a table for admins. The crash report's word alone: a few lines in the page, one field on the server, one clause in the privacy page |
| 5 | **Experiment 6 with yesterday's 3:** the line and the button after a stop; then Auto Save on for new careers | The only one that helps whatever the cause is | small to medium: page and ten languages; one engine default and its check |
| 6 | **Experiment 5:** the 115 MB of a new game | Proved (run C). The largest saving of memory among the six: 50 to 115 MB off every visit that makes a new game. Engine code, so its own change with the same-save check | small to medium |
| 7 | **Experiment 2 in its better form, with the small step of experiment 4:** the read cache emptied after a load; room at once for the working files of a load | 40 MB after a load; 35 to 100 MB off the peak of a load; 4 to 19 MB for the rest of the visit. One change of the vault's side, one review | small |
| – | **Saves coming in from the cloud at a start** (not one of the six; the other session's fifth change) | Four saves of 142 MB took the tab to 630 MB at a start, 370 MB of it JavaScript heap; up to about 300 MB of that could go **[S, there]**. For members with several large saves; it changes how saves come in, so a full review | later |
| – | **Experiment 4, the large step:** the working files in pages on disk | Not now: 45 to 151 MB, for 1 to 2 weeks of the riskiest work, and every save would read them back. Again only if step 4 shows that stopped visits hold much more | – |
| – | **Experiment 1** | Leave the experiment. What it led to is step 2 | – |
| – | **Experiment 3** | Leave it; at most one willing player, after 1 | – |

Steps 2, 6 and 7 touch saves and the engine: the project's rule sends such changes to the preview first, and the
orchestrator decides. Step 2 is on the preview since 26 December, for the diary's sake. The first version of this table
also wanted it on the live site as a change of its own, on the ground that it fits four crash reports; that was too
strong (review C571). Since then the live site's own vault code has ended a tab here at its start, on made-up saves with
nothing forced, whenever the test machine was busy, and never when it was idle (section 12). So the ground for the live
site is no longer that the fault fits crash reports. It is that the site's own start ends the tab on a busy machine, in
a browser that was just opened too, and that the fix's way of reading does not. The real page has not shown it at a
start: none in 51 loads with one stored save, and none in 155 starts with 27 real saves, 59 of them on a busy machine
(the run that the last version of this paragraph waited for; section 3). That version said that this row goes back if
the run shows a real start safe. It does not show that: with made-up saves of about the same size and number the site's
own code still ended the tab, about once in 115 busy starts, and at that rate 59 busy starts show nothing six times in
ten. It does show that the fault is not common in the real page. So the row stays, at a lower weight: the ground for the
live site is that the lab can make the site's own start end the tab and that a fix which is ready ends that, not that
players are known to meet it. And at a start it costs a reload and no play (the check runs before the game does:
`web/loader.js:1713-1726`, `:2124-2245` at 2ded988b; 5 lines further down at f8cb11ff), so nothing here asks for haste.
A later read of a save would cost the play since the last save (the year ledger's look after a load, the Season review,
a Cloud Saves upload: section 3, "On the live site"); the real page of the live code ended in none of its 51 loads.

**Why step 2 comes before the numbers.** It is the only item on this list that is a known fault with a known remedy, the
remedy is built and reviewed, and a feature with a date waits for it. The others are knowledge (1 and 4) or memory that
no report has yet tied to a stop. How many of the week's crashes it explains is not known: of the seven, one fits by
what was read and one by its place. The fix closes a way for the tab to die that the lab can show at will, and that is
reason enough for the preview. Step 3 waits for it too: its setting moves the saves of a Chrome without JSPI into the
browser's storage, where the unfixed code joins them (section 12).

**The smallest part of step 4 can go first.** `window.crashReport` lets a page leave a few words that Chrome puts into
its crash report when the tab dies. The page would set one word at the moments it already notes for a visit (the engine
starting, a save being opened, saves being sent), and a new one while a stored save is read, with no id; where a step's
text holds a save's name today (`web/loader.js:2202` on the live site), the word leaves it out. One more fixed word says
how the page came: opened, or loaded again in the same tab (the browser tells the page so, section 12, and the page
already reads it and counts its loads in the tab, but writes both only when the engine's memory was refused: main's
`web/loader.js:133`, `:2596`; a memory number at the start of such a page may be the page before's). The server keeps of
a crash report today its reason, the page, the browser, the site's release, the time and whether the tab was on screen
(`web/stats.mjs:628-655`); it would keep this word too, when it is one of the page's own fixed words and nothing else.
For whoever builds it (the review's fourth look): two reads of a save can overlap, so the first to end must not clear
the word of the second. That answers for every certain crash what the page was doing, also for players who said no to
the statistics, since the report is Chrome's own (`web/privacy.html:77-80`). It needs one clause in the privacy page:
"Needs the owner", 8. Yesterday's solution 5 proposed the visit's id in the same place; that ties a report to a visit
and is for the players who allowed the statistics. The word alone asks less and already answers the open question of
this document. It can ride with step 1: the same kind of small change of its own for the live site, and the live site is
where the crashes are that it should explain.

**What became of "the start of a visit".** Yesterday's fourth solution, and an earlier version of this table, aimed at
the memory of a first visit. Measured again without the test tool **[M, there]**, that memory is small: 258 and 262 MB
at 12 MB a second. Only a connection that brings the whole game in about four seconds gives a short peak of 840 to
1,120 MB, which falls back to 250 to 290 MB. Storing the large files without the second reading makes no difference at
normal speeds (258 and 262 MB against 263 and 263), so its author proposes it no longer and it is out of this order.
What is left of the start is step 3, and the crashes at the start themselves, of which step 2 fits one by what was
read and one by its place; the others are open.

**Step 1 is not a promote (review C566; an earlier version of this table said "none: a promote").** A promote puts the
preview's whole image on the live site (`web/deploy/README.md`, Preview, step 3), and the preview holds everything on
main that players do not have yet: on the morning of 26 December GitHub counted 1,340 commits between what the live site
ran (`deploy/main`, 2ded988b) and the preview (`deploy/preview`, 5155f02a); the review counted 688 of them in `web/` and
`src/`. The owner would say yes to a count and get all of it. (That morning the promote's own guard would have refused
it too: the live site had five commits that the preview lacked, `web/deploy/promote-guard.sh:13`.) The way for one fix
while a preview runs is in the same notes: a branch from `deploy/main`, reviewed as usual, deployed with
`cloud-deploy.sh --from`. For the count that is 80f2b831 and the four changes of `web/lastvisit.js` after it (b388fd6d,
82a5dd06, 9179c465, c63df3d0). It is small but not mechanical **[M]**: tried on a throwaway copy of `deploy/main`, the
first of the five stops at a conflict in `web/lastvisit.js` (one block of 45 lines; an earlier change of that file,
e451cbab, is not live either) and in two files of the checks. No live branch held it then. Yesterday's session took the
trial one step further (its section 9, added 26 December): with that one place solved by hand the other four apply, and
`web/test/lastvisit.test.js` (25 of 25) and `web/test/lastclose-check.mjs` pass; the page's other checks were not run
there. **It was then done that way, on 26 December:** 3d9540e8 ("For the live site: a close of the whole browser is no
sudden stop") puts 80f2b831, 82a5dd06, 9179c465 and c63df3d0 on the live code, without main's other change of that file.
It was reviewed (`docs/codereview/2026-12-26-two-live-fixes.md`) and went live with three more small commits, as
f8cb11ff. Since the afternoon the preview's commit (1d4b30b3) holds the live site's again, so the guard would let a
promote through; it would still bring all of main.

**What a player can no longer see or do after these:** nothing. Step 5 adds a line where the owner chose silence and
changes a default of the original for new careers: both are under "Needs the owner". Step 3 changes nothing that a
player sees unless the game gets slower on an old device. The lab's pair saw no slowing on a computer and, with the
processor slowed five times, a save that loads 6 to 16 s longer (section 12); a slow disk was not tried, and the setting
goes back in one step (`web/deploy/README.md`, "The Asyncify engine's game files").

## 11. What I would not do at all, and what is better

**Not at all.**

- **A test group with background analysis off.** Nothing in it lasts long enough to count, and what it led to is
  mended in the vault for everyone (step 2).
- **A split of Android players between the two engines.** It cannot answer at our size, and half would get a slower
  game.
- **Saves by the clock.** They add a heavy moment of play to every device, most of all to those with large careers
  on small phones.
- **The working files on disk, now.** One to two weeks of the riskiest work for 45 to 151 MB, when the 115 MB of a
  new game and the read cache are cheaper to have.
- **A separate "mobile" value for the read cache.** Emptying it after a load is better on every device, needs no
  split, and costs no extra reading.
- **Storing the large game files without the second reading** (an idea for the start of a visit). Measured again, it
  changes nothing at normal speeds.
- **Any experiment that is judged by a count of sudden stops from before the fixed count.** It is live since 26
  December; the counts of the days before hold closes.
- As yesterday: cross-origin isolation, and a smaller engine memory (Q152).

**Better things found on the way.**

1. The join (section 3): found by the other session. What this document adds: by the code the same reads are on the live
   site, and Chrome reports such a kill as a crash without a reason. The site's own vault code, run on made-up saves,
   ends the tab at the check of every start when the machine is busy, in a newly opened browser too, and in both of
   Chromium's storage forms. The first fix (the handles held) covered a save that is read again and not that check; the
   fix as built since joins nothing and covers both (none of 8 runs here). With 27 real saves stored the real page has
   not shown the fault at a start (155 starts, the other session's), so how often players meet it there stays open. One
   of the week's seven reports fits by what was read and one by its place; two more share only the kind and the moment.
2. The Android heap number is rounded and old (section 2). Two numbers that the page counts itself replace it.
3. The working files of a load are copied again and again as they grow (section 6): 35 to 100 MB of a load's peak and
   4 to 19 MB for the whole visit, for nothing.
4. The read cache is never emptied (section 4): 40 MB for the whole visit.
5. On phones, Cloud Saves packs and sends the whole save after every save: 9 to 18 s and about 120 MB for a stand-in
   of 270 MB. Not a finding against it (a phone may end the page at any time, so waiting risks the upload), but it is
   the heaviest thing the page does by itself during play, and the numbers of step 4 will show whether members stop
   more.
6. A save itself costs the tab its own size for up to a minute (section 8). Any plan that adds saves should be judged
   against that first.
7. Main's change of 25 December for devices of 2 GB or less (the game files out of the tab's memory there, after the 2
   GB Chromebook's crash) is not on the live site (section 6 c). The setting of step 3 gives the live site that and the
   larger devices in one step, without new code. The lab's look at the speed is in (section 12), and the fix of step 2
   goes first, since the setting moves these browsers' saves into the browser's storage.
8. Chrome's crash report can say what the page was doing (section 12, tried in Chromium 159). Three of the week's
   seven certain crashes have neither a reason nor an explanation; with one word from the page in each report, the
   next ones say at least what the page was doing, which is not yet what ended the tab. In the runs of the vault's
   own order it named the step of every kill. It is the cheapest piece of knowledge on this list.

## 12. Runs of the real engine

No game files are here. Everything measured with the real game is the other session's (`claude/first-minute-memory`,
7d7117fa: the real page and both engines built from main ddb499bd, Chromium 159 on a Linux computer without a window;
read, not run again here; its numbers of the afternoon of 26 December are in its document at ce3502c0, and the speed
without JSPI at 3c9f7169).

**Its document, corrected on 26 December** (`docs/research/2026-12-26-first-minute-memory.md`). Its first version
(20977d9d) said that a first visit takes 680 to 1,060 MB because the page reads each large file twice. That was the
test tool: Playwright switches on Chromium's network inspector, which keeps copies of what a page downloads, inside
the tab. Its author withdrew every number of a run that downloads (02:11 UTC) and measured them again in a plain
Chromium. An earlier version of this document had passed the first numbers on, and had explained one phone's heap of
527 MB with them; both were taken back the same night. The corrected numbers, as used here (the tab at its highest):

| What | JSPI | Asyncify, the files read from the cache | A browser without JSPI, every file in memory |
|---|---|---|---|
| A first visit at 12 MB a second | 258, 262 MB | 261 MB | 710 MB |
| A first visit as fast as the machine can (about 4 s) | 837, 965, 1,119 MB, then back to 250 to 290 MB | | 1,535 MB |
| A later visit, to the start screen | 252 MB | 257 MB | 778 MB |
| A new game (England, 2001) | 592 to 659 MB | 743 to 754 MB, with the test tool, which adds about 100 MB here | |
| A save of 38 MB opened | 438 to 555 MB (40 runs) | 468 to 474 MB | |
| A save of 149 MB opened | 773 to 817 MB | 787 MB | 1,577 MB |
| A save of 218 MB opened | 819, 820 MB | 842, 849 MB | |
| Four cloud saves of 142 MB coming in at a start | 627, 630 MB, 370 MB of it JavaScript heap | | |

Under a limit on the whole browser (one run each; its section 4): 2,000 MB ended no run but the browser without JSPI
with the save of 218 MB. At 1,000 MB the save of 218 MB ended; the save of 149 MB played on there and ended at 800 MB;
the save of 38 MB played on at 700 MB and ended at 600 MB. Equal runs differ by up to 100 MB, since a part of the
JavaScript heap is garbage that waits for a collection. Not measured there: Windows, a phone, an iPhone, a Chromebook.
Its finding of the tab that Chromium ends after a load is in section 3.

**The fault, checked here with a stand-in [M]** (`inspector_copies.mjs`: made-up bytes, the same Chromium started by
Playwright and bare; the browser's tab processes read from `/proc` after a collection, all of them together, since a
bare browser keeps five and which is the page's cannot be told from outside):

| What the page does | Started by Playwright | Bare |
|---|---|---|
| fetches 200 MB in files of 5 MB and drops them | +189 to +192 MB stay in the tab (6 runs) | +1 MB (3 runs) |
| the same with 400 MB | +190 MB | +1 MB |
| stores those 200 MB in the browser's cache while it reads them for the progress bar, as the game's page does (`web/loader.js` `oneFile`) | +191 to +192 MB | +1 to +2 MB |
| a later visit: the browser started again on the same profile reads the 200 MB from the browser's cache, nothing downloaded | +1 MB | +0 MB |
| fetches 200 MB in files of 25 MB | +1 MB | +1 MB |

So under Playwright what a page downloads stays in the tab: here up to about 190 MB in all, and only files under a
size that lies between 12 and 25 MB (files of 9 and of 12 MB: +183 and +179 MB). What is read from the browser's
cache does not stay, and in a bare browser nothing stays. That fits the withdrawal: a first visit downloads every
game file, and a later visit takes them from the cache (`cache.match`, `web/loader.js:1554`). It is a stand-in page
without the game, its service worker or its workers, so it shows the fault and not the size of it in the other
session's runs (its first "380 MB stays" was twice what stayed here). Its own runs in a plain Chromium are the ones
that count: the table above.

One thing beside the question. On the way, before the collection, the bare tab rose by 290 to 340 MB while it stored
the 200 MB with the second reading (460 MB with 400 MB), and by 60 to 190 MB while it only fetched them, at the speed
of a local disk. All of it went at the collection: used-up memory that the browser had not taken back yet. The other
session's plain runs show the same in the real page: only a first visit as fast as the machine can go has a high point
(837 to 1,119 MB), and it falls back to 250 to 290 MB.

**An older number has the same fault (the review's point).** The 667 MB "a minute into a game" of
`docs/research/idle-memory-growth.md` (12 December), which section 5 names, comes from
`tools/research/idle-memory/idle_probe.mjs`: a browser started by Playwright with no profile kept, so a first visit
that downloads every game file (the note says so itself: "the browser process … holds the game files of the first
visit"). It may be up to about 190 MB too high. What that note found does not rest on it: the growth per minute, the
kind of memory that grows, and the difference between the engines. The 115 MB of section 7 is not touched either: it
is the engine's own count of its heap, not the tab's size.

**My own scripts and this fault.** None of the numbers measured here comes from a download inside the measured time.
`background_look.mjs` fetches its stand-in save before it takes the tab's size and reports only what each look adds
to that (and a file of 270 MB is over the size the tool keeps); `vault_pieces.mjs`, `growth_copies.mjs` and
`jsheap_steps.mjs` make their bytes in the page. `probe.js` counts what the page holds itself, which the tool does
not change; the tab's size beside it, in a run that downloads, would be too high.

**The runs asked for**, in one message, with `probe.js` (a page script that logs what the tab holds outside the
engine's memory; `docs/research/2026-12-26-stop-experiments/README.md`), and what came back **[M, there]**:

| Run | What | Result | Used in |
|---|---|---|---|
| A1 to A3 | The saves of 38, 118 and 218 MB loaded, then a minute alone | Working files 45, 68 and 151 MB; JavaScript heap 149, 180 and 286 MB with the game in play; room grown 80, 209 and 297 times; the tab 446, 631 and 860 MB at its highest; the read cache 40 MB after each | sections 2, 4, 6 |
| B1, B2 | The save of 218 MB loaded with 3 and with 1 piece kept | Held 8.1 and 0.1 MB (12 pieces: 40.4); read from the storage 344 and 2,348 MB (256); the tab 866 and 975 MB (860) | section 4 |
| C1, C2 | A new game with changing rules, as usual and with `RECOMP_CLUB_RECORDS=off` | The engine's own heap 177.1 against 61.4 MB; the tab 721 against 608 MB at its highest | section 7 |
| D | The save of 118 MB, 7 game days, a save | The save 1.7 s; the tab 644, 777 and 643 MB; the files in memory 217 MB at their highest. The week touched 26 to 43 MB of the working files' 69 MB, in 9 of the 202 files; the save read all 202 | sections 6, 8 |

All on main ddb499bd with the JSPI engine, one run each, with the test tool on: nothing is downloaded in these runs,
but a new game's tab is about 100 MB larger with the tool, for a reason not found. The probe's lines are in
`docs/research/2026-12-26-first-minute-memory/probe-lines.txt` on that branch, cut at 400 characters.

- **Units.** The probe's MB are of 1,048,576 bytes, like the vault's pieces of 4 MB. The saves' names (38, 118,
  218 MB) are the other session's, in millions of bytes: 36.6, 112.9 and 208.1 of the probe's.
- **The save of 218 MB** had been saved during a holiday, so the game played on after the load and its memory grew
  from 217 to 313 MB: that run's highest point is at the end of its minute, not in the load.
- **The probe counts a read by the length the game asks for**, not by what it gets (`probe.js`, `mark`). So its
  "pages read" are upper values: in the save's row of run D they come to 114.5 MB, more than the working files hold.
- **Run D's rows.** The probe logs a row when a game is in play, 30 s after, every 2 minutes, and at a save; each row
  counts the working files' pages touched since the row before. The first lines I had held the two rows at the save. The
  rows before came on 26 December at 14:20 UTC, in a message (they are not in `probe-lines.txt`). The holiday began at
  second 47.5 and the save was done at 242.8. At second 42 (the load): 201 files, 78.5 MB of pages (a file's last page
  counts whole). At 72: 8 files, 5.4 MB. At 193: 9 files; 24.3 MB read, 25.3 MB written, 25.7 MB either; 0.4 MB copied
  as files grew. At 241 (the save begins): 9 files; 10.6, 10.4 and 11.4 MB. At 246 (3 s after the save): 202 files;
  114.5, 12.9 and 114.5 MB; 6.5 MB copied as files grew, the largest old and new room together 2.7 MB. At 366: nothing
  touched. My note for this run had named the save's row alone as "what a week touches": my mistake, corrected in the
  scripts' README.

**The speed without JSPI [M, there]** (the pair of runs asked for on 26 December after these; the other session's
document at 3c9f7169, section 5, and its message of 19:12 UTC that day). Step 3 of the order waited for it. A Chromium
with JSPI taken away, where the page takes the Asyncify engine by itself (`NOJSPI=1` of `first_minute.mjs` on its
branch), the live site's code, a later visit, the save of 118 MB with run D's week of holiday and the save at its end.
Once as such a browser has it today, with every game file in memory, and once with the server's `CM_ASYNCIFY_READS=all`
(`READS=all`), the large files read from the browser's cache. One run at a time, the two ways in turns: three runs each,
and two each with the page's own thread five times slower (Chromium's brake on the processor; the disk stays as fast as
it is). None of the ten runs ended.

| | In memory, as today | From the cache (`all`) | In memory, slowed | From the cache, slowed |
|---|---|---|---|---|
| Runs | 3 | 3 | 2 | 2 |
| The visit to the start screen, s | 22.5 to 23.8 | 22.0 to 22.4 | 41.0, 41.3 | 44.7, 44.6 |
| Loading the save, s | 2.7 to 3.5 | 2.7 to 3.1 | 17.5, 19.3 | 25.7, 33.4 |
| Seven days with the save, s | 233 to 278 | 234 to 238 | 1,809, 1,640 | 1,539, 1,780 |
| The save alone, s | 2.8 to 2.9 | 2.4 to 2.9 | 24.4, 20.0 | 15.6, 16.2 |
| The tab at its highest, MB | 1,835 to 1,847 | 807 to 811 | 1,900, 1,857 | 863, 863 |
| All of the browser's processes at their highest, MB | 1,945 to 1,956 | 1,035 to 1,037 | 2,005, 1,962 | 1,076, 1,090 |

What it says. On that computer the game is no slower with the files read from the cache, in none of the four times, and
the tab's highest is about 1,030 MB lower (the JavaScript heap at most 277 MB against 1,056 MB: the message). With the
processor slowed five times the start takes about 3.5 s longer and the load of the save 6 to 16 s longer (25.7 and 33.4
s against 17.5 and 19.3 s); the week is the same within the two runs' spread, and the save itself is 4 to 9 s shorter.
What it does not say: the disk was that computer's. An old device's storage is slower, and that is where reads from the
cache and from the browser's storage cost. A first visit was not run.

The switch moves the saves too **[R]** (the live site's code, f8cb11ff). Whether the engine's reads go through the vault
is decided by the same answer (`lazy`, `web/loader.js:2067`; the Asyncify engine is hooked only then, `:2106-2110`), and
an engine that is not hooked gets every stored save into the page's memory at the start (`:1678`, `:2184`;
`web/engine.js:62-69`). So a Chrome without JSPI holds every game file and every stored save in the tab today, and with
`all` both are out of it: that is why the pair's difference is larger than the 467 MB of game files. Three things
follow. The first visit after the switch moves each stored save into the browser's storage once (`migrateFrom`,
`:1680`): not measured. Such a browser then reads its saves as a browser with JSPI does, joined from their stored parts,
which is the read at which Chromium can end the tab (section 3). Whether a Chrome that old has the fault is not known:
the other session saw it in Chromium 137, the first with JSPI, and not in Chromium 120 in about 34,000 reads; its
document names no version between **[M, there]**. The fix reads by parts in every browser made from Chromium
(`isChromium`, `web/partsfile.js:10` at ccab2b2e), so the careful order is the fix on the live site first and the
setting after it. And the switch concerns only such browsers: Safari, every browser of an iPhone or iPad, and Firefox
read from the cache already with the present setting (`web/engine.js:39`, `:59`; the other session's note that Firefox
would take the setting too does not hold for this code).

**The join, run here [M]** (section 3). The other session's `blob_join.mjs`, from its branch, in this container:
`NODE_PATH=$(npm root -g) SZ=4000 T=45000 node blob_join.mjs <mode> 10 1000000`, four runs side by side on four cores.
Mode `usnf` (joined) twice: ended after 1,380 and 1,210 reads, "Bad blob references in BlobRegistry::Register".
`usnfhold` (handles kept): 9,640 reads in 45 s, not ended. `usnfalone` (one by one): 7,420 reads, not ended.

**The crash report with the page's own words, tried here [M]** (`crash_report_note.mjs`; yesterday's solution 5 said
"not tried in 159"). A page of made-up bytes calls `window.crashReport.initialize(1024)` and `set(key, value)`, then
runs the small page's loop until Chromium ends the tab; a local server receives what Chrome sends to the page's
`Reporting-Endpoints`. Chromium 159.0.8154.112, Linux, without a window; four runs of 60 to 75 s, two of them side by
side, and one run of the second kind below.

- `window.crashReport` is there, with `initialize`, `set` and `delete`. Playwright's Chromium switches Chrome's test
  features on by itself; with `--disable-field-trial-config` the API is there all the same (`ARGS=...`, tried here in
  the second kind of run, and by the reviewer in the first).
- The tab was ended in 3 of the 4 runs, after 9,170, 570 and 13,440 reads, each time with "Bad blob references in
  BlobRegistry::Register". One run was not ended in its 75 s.
- Each kill gave one report of type "crash", 4.6, 0.1 and 8.7 s after it. Its body, whole, in the first:
  `{"crash_report_api":{"round":"9170","step":"joining the parts of a stored save","visit":"made-up-visit-id"},`
  `"is_top_level":true,"visibility_state":"visible"}`. No `reason`: as the source says (section 3).
- A second way to die, the same way tried (`crash_report_note.mjs 40 heap`, one run): the tab's own JavaScript heap
  full, the heap kept at 64 MB so that the run is light. The report came at once, with `"reason":"oom"` and the
  page's words: `{"crash_report_api":{"step":"filling the heap","visit":"made-up-visit-id"},"is_top_level":true,`
  `"reason":"oom","visibility_state":"visible"}`. So a report with a reason carries the word too.
- Not tried: Windows, Android, a tab that the system ends because the whole device is short of memory, and a Chrome
  from before this API (its Intent to Ship is of January 2026, yesterday's section 9; such a browser's report has no
  such words, and nothing else changes).

**The vault's own order of reads at a start, tried here [M]** (`start_reload.mjs`; Chromium 159.0.8154.112, bare, as
`crash_report_note.mjs`; made-up bytes: 6 saves of 25 parts of 4,000 bytes and 40 files stored whole, unless a row says
otherwise; about 100 ms a load, 45 to 60 s a run, up to six runs side by side on 4 cores; 91 runs with a collection
forced or none at all, and 145 more below in which the browser collects by itself; all of these in the newer storage
form, section 3; the third table has the older one). At each load the page does what the live site's vault does at a
start, with the same calls (`web/vault.js` at 2ded988b: the walk of `records`, `:468-482`; each file's record and
`probe`, `:198`, `:502-510`; `blobOf`, `:246-255`; the game's open, `:340-360`), notes each step for Chrome's crash
report, and loads itself again. A collection is forced at one place. A run "ended" when Chromium wrote "Received bad
user message: Bad blob references in BlobRegistry::Register"; every such run also sent a crash report without a reason,
with the step. Loads: for a run that ended, the last count the page had sent (it sends one every 20 loads); for the runs
that stayed up, their loads together.

| What the page did | Runs that ended | Loads | The step in the crash report |
|---|---|---|---|
| **No forced collection:** the start alone; with the game's open; with 100 to 900 MB of arrays made between the check and the open; one page that never loads again | 0 of 7 | 2,260, and 620 rounds | – |
| **The check, a collection, then the game's open of a save** | **4 of 5** | ended at 0, 60, 100 and 120; 440 | "the game opens a save" |
| the same with 2 ms between the collection and the open | 2 of 2 | ended at 20 and 300 | the same |
| with 10 ms | 1 of 2 | ended at 40; 320 | the same |
| with 100 ms | 0 of 2 | 360 | – |
| **The same order, and nothing had read that save before:** the walk asks for keys only, the page before left nothing, and the check leaves out the save that the game then opens | **3 of 5** | ended at 0, 40 and 240; 600 | the same |
| **The start alone, saves checked first:** the walk, a collection, the check. Each load follows another in the same tab | **2 of 5** | ended at 0 and 100; 1,180 | "the probe of each file" |
| the same, and the page before left nothing (every second load reads nothing and collects twice): the collection takes the handles of the start's own walk only | **4 of 10** | ended at 0, 20, 20 and 60; 1,680 | the same |
| the same, and the walk asks for keys only: the collection takes the page before's handles only | **3 of 5** | ended at 0, 0 and 60; 1,200 | the same |
| the same with neither: the collection has no handle to take | 0 of 5 | 1,400 | – |
| The start alone, saves checked last (40 files are checked between the collection and the first save): a collection after the walk, before each check, or after all checks | 0 of 5 | 1,500 | – |
| A collection only after the game's open, at the end of each page (the page before's handles are gone before the page loads again) | 0 of 3 | 1,080 | – |
| One page that never loads again: the check, a collection, the game's open, round after round | 0 of 1 | 500 rounds | – |
| the same, and the game's joined Blob is let go before the collection | 1 of 2 | ended at 280; 540 rounds | "the game opens a save" |
| The check's joined Blob is kept across the collection (an older joined Blob that still exists) | 2 of 2 | ended at 60 and 100 | the same |
| The check fetches the parts and does not join them; the game's open joins | 1 of 1 | ended at 260 | the same |
| 150 files stored whole: the check, a collection, then all fetched in one request and a slice made of each | **4 of 7** | ended at 20, 80, 100 and 120; 560 | "the game opens files stored whole" |
| the same, and the first piece of each is read through the Blob's own stream, with no slice | 0 of 6 | 1,340 | – |
| 40 files stored whole, opened one after the other by slices | 0 of 3 | 720 | – |
| One save of 150 parts: the check, a collection, the game's open | 0 of 2 | 700 | – |
| **Every handle kept for the page's life:** the check, a collection, the game's open | 0 of 1 | 440 | – |
| the same after the page was loaded again: the walk, a collection, the check | **2 of 4** | ended at 60 and 240; 800 | "the probe of each file" |
| **Never joined, never sliced** (each part read through its own handle), in both orders | **0 of 6** | 2,680 | – |

What the rows say. In the live site's own order the tab ended when the collection was forced right before a save was
read again: 10 of 20 runs (the rows "the check, a collection, then the game's open of a save", "the start alone, saves
checked first" and the one under it), and with a pause of 2 or 10 ms after it 3 of 4. With the collection at another
place it did not: 100 ms before, 0 of 2; with 40 other files checked in between, 0 of 5; only at the page's end, 0 of 3;
all runs of that order together 13 of 37 (review C573: an earlier version said "13 of 25", which counted the runs whose
walk asks for keys only, not the live site's order, and left out the rows without a kill). The fault does not need an
older joined Blob (the row in which the check does not join), and one that exists does not protect (the row in which it
is kept). An earlier version of this paragraph went on: "It needs an earlier read of the same record whose handles a
collection takes." The rows added since say otherwise: the game's open of a save that nothing had read before ended 3
runs of 5, and the second table has first reads in newly launched browsers. What the rows with a kill share is a
collection that has handles to take and, within about 10 ms of it, a request that brings several stored Blobs which are
then joined or sliced. Handles that the page keeps do not reach the page before's, nor the walk's. A row of one or two
runs says little by itself. "One save of 150 parts" stayed up twice where six saves of 25 parts ended four times in
five. By the account of section 3 a request for many parts takes the browser longer to answer, so that the parts' ids
are on the list before the join asks **[S]**; that was not tried further.

**The same with no collection forced [M]** (the same script, 145 runs of 60 s, five side by side, the newer storage
form; `--expose-gc` is passed only in the one row that says so). `CHURN=2`: a timer makes two arrays of 1 MB at each
tick and lets them go 32 ticks later, as a page that is loading makes garbage, so that the browser collects by itself.
`TRACEGC=1` counts the collections of the whole heap that V8 notes; the count of a run that ended is not complete, nor
that of a browser which the script ends after one start, so it is given for the runs that stayed up. The page does the
start alone, saves checked first: 60 saves of 25 parts and no other file, unless a row says otherwise. Every run that
ended did so at "the probe of each file".

| What the page did | Runs that ended | Loads | Collections in a run that stayed up |
|---|---|---|---|
| **Each load follows another in the same tab** | **5 of 10**, after 7, 7, 11, 11 and 17 s | under 20 in each run that ended; 360 in the five that stayed | 236 to 254 |
| the same, and the walk asks for keys only | 3 of 5, after 2, 2 and 43 s | 240 in the two that stayed | 249 and 255 |
| **A load that reads nothing for 1.5 s between two that read** (garbage is made in it too) | **4 of 30**, after 6, 13, 47 and 53 s | about 670 starts, by the 2.5 s that a round takes | 250 to 259 (counted in the last 20 runs) |
| the same, and the walk asks for keys only | 3 of 20, after 7, 32 and 48 s | about 440 starts | 245 to 260 |
| A short load that forces two collections between two that read (the only row with `--expose-gc`; the loads that read force nothing) | 4 of 10; with keys only 3 of 5; with the walk fetching the files' records and not the parts' 3 of 5 | 360, 240 and 240 in the runs that stayed | 319 to 399, the forced ones among them |
| **A newly launched browser for each start,** on the same stored files | **6 of 10**, after 2, 3, 11, 36, 48 and 51 starts | 390 starts | not complete |
| the same, and the walk asks for keys only: the check's read of a part is the first in that browser's life | **6 of 10**, after 3, 8, 28, 30, 39 and 40 starts | 491 starts | not complete |
| the same with keys only, and every handle to a part kept for the page's life | 1 of 10, after 18 starts | 608 starts | not complete |
| **Never joined and never sliced,** each load following another | **0 of 10** | 600 | 240 to 250 |
| the same with a newly launched browser for each start | **0 of 10** | 457 starts | not complete |
| No garbage made, each load following another | 0 of 5 | 480 | 2 to 4 |
| 6 saves of 25 parts and 40 files stored whole, garbage made, each load following another | 1 of 5, after 55 s and 340 loads | 1,540 in the four that stayed | 249 to 265 |

So no collection has to be forced, and nothing of an earlier page is needed. The browser's own collections are enough
when the page makes garbage and many parts are stored, in these runs, which had five tests at once on the machine: the
fourth table shows that this matters, since one test alone ended no tab. With 60 saves about one load in 85 ended when
each load followed another (5 in about 430), one start in about 170 with an idle load in between (4 in about 670), and
one in 73 with a newly launched browser for each start (12 in 881). In those last runs the crash report named the save
that was being checked: numbers 8 to 56 of the 60, never the first. With nothing joined, none in about 1,050 loads. With
every handle kept, one start in about 600. With 6 saves, about one load in 1,900. The 60 saves of 25 parts are 1,500
stored parts, as many as 6 GB of saves have in parts of 4 MB; the 6 saves and 40 files are 190 records.

Two of these rows correct what stood here before. The row with a load that reads nothing in between had 10 runs and no
kill, and I took it to show that a start with no page before is safe unless a collection is forced; twenty more runs
gave four kills. And the short load that forces two collections was meant to clear the page before's handles; the tab
ended as often with it as without, so it showed nothing, and the newly launched browsers are the control that counts.

**The same in the older storage form [M]** (`start_reload.mjs` with `STORE=old`, which starts Chromium with
`--disable-field-trial-config --disable-features=IdbSqliteOnDiskRollout,IdbSqliteBackingStore`, the other session's
switches; the result line of each run names the form that it found in the profile's folder. 98 runs in the older form
and 13 beside them in the newer, 60 s each and five at once unless a row says otherwise, and six short ones to try the
switch and to keep Chromium's log, `ERRLOG`: that log has the two lines of the kill and nothing before them.)

| What the page did | Runs that ended | Starts or loads of the runs that stayed up |
|---|---|---|
| **Nothing forced, garbage made, 60 saves of 25 parts.** Each load follows another | **4 of 5**, after 3, 6, 10 and 32 s | 140 |
| A newly launched browser for each start | **4 of 5**, after 1, 9, 11 and 11 starts | 115 |
| the same, and the walk asks for keys only | **4 of 5**, after 0, 0, 7 and 23 starts | 149 |
| the same with keys only, and every handle to a part kept for the page's life | **5 of 10**, after 10, 32, 38, 54 and 69 starts | 400 |
| every handle kept, keys only, each load following another | 4 of 5 | 220 |
| **Never joined and never sliced,** a newly launched browser for each start | **0 of 5** | 279 |
| the same, each load following another | **0 of 5** | 540 |
| No garbage made, keys only, a newly launched browser for each start | 1 of 5, after 62 starts; the newer form: 0 of 5 | 264; the newer form 274 |
| 6 saves of 25 parts and 40 files stored whole, garbage made, a newly launched browser for each start | **4 of 10**, after 2, 17, 17 and 78 starts, each at the check of a save | 741 |
| the same, each load following another | 0 of 5 | 2,280 |
| 1,500 files stored whole and no save, each fetched alone and read by a slice, a newly launched browser for each start | 0 of 5; the newer form: 0 of 5 | 138; the newer form 112 |
| **A collection forced** (6 saves and 40 files, no garbage made): the check, a collection, then the game's open of a save | **5 of 5** | – |
| the same with one test alone on the machine, 20 s | 3 of 3, after 3, 9 and 20 s; the newer form: 0 of 3 | – |
| the same, never joined | 0 of 5 | 2,940 |
| the same, the handles of every read kept | **0 of 5** | 2,460 |
| the same, and nothing had read that save before (keys only, the page before left nothing, the check leaves that save out) | 5 of 5 | – |
| the 40 files stored whole fetched in one request, and a slice made of each | 5 of 5 | – |
| the same, read through each Blob's own stream | 0 of 5 | 2,200 |

The older form has every row that the newer one has: the kill with nothing forced, at a first read in a newly launched
browser, with every handle kept; and no kill when nothing is joined or sliced. New in this table: a vault of 6 saves
ends in newly launched browsers too (4 kills in 855 starts) while it did not when each load followed another; the
handles of the check's read, when they are held, protect the game's open after a forced collection (none of 5, against 5
of 5); and with no garbage made at all one run of five still ended.

**The site's own vault code through a start [M]** (`vault_start.mjs`; 149 runs, 60 s each unless a row says otherwise).
The page imports `vault.js` from a folder that holds one version of the site's files (`vault.js` and what it imports:
`notkept.js`, `memcheck.js`, and `midsave.js` where the version has one), gives it a small stand-in for the engine's
file system, and does what a start does with the vault: `createVault`, `open`, `mount`. Before the first start it stores
60 saves of 25 parts of 4,000 bytes in the vault's own form (each part under `~part:<id>:<number>`, the save's record
with `partsId` and `parts`). After a start the next one comes: in a newly launched browser on the same profile, or the
page loads itself again. Nothing is forced; `CHURN=2` as above. A run "ended" when Chromium wrote "Bad blob references
in BlobRegistry::Register". First, five tests at once on the four processors, in the older storage form unless a row
says otherwise; the numbers after "after" are the starts done before the end:

| The vault code | A newly launched browser for each start | The page loads itself again |
|---|---|---|
| the live site's (2ded988b) | **3 of 5**, after 1, 5 and 6 starts | **4 of 5**, after 3, 7, 9 and 45 |
| main's (2ff2b223) | **4 of 5**, after 1, 2, 4 and 5 | **4 of 5**, after 3, 5, 16 and 40 |
| the first fix, the handles held, for the live code (b117fec5) | **4 of 5**, after 2, 13, 20 and 52 | **5 of 5**, after 3, 9, 11, 23 and 80 |
| the first fix, on main (c68fc659) | **4 of 5**, after 0, 28, 36 and 68 | **4 of 5**, after 6, 11, 14 and 22 |
| the live code with a check that joins nothing | **0 of 5**, 291 starts | **0 of 5**, 591 starts |
| the fix as built now, on main (ccab2b2e): three runs, with two of the live code in the same load | **0 of 3**, 224 starts; the live code beside it 2 of 2, after 2 and 17 | – |
| the fix as built now, for the live code (c55e8220): three runs, with two of main's in the same load | **0 of 3**, 225 starts; main's beside it 2 of 2, after 0 and 30 | – |
| the newer form: the live code | 2 of 5, after 3 and 14 | – |
| the newer form: the first fix, for the live code | 2 of 5, after 9 and 24 | – |
| the newer form: the check that joins nothing | 0 of 5, 213 starts | – |

So the site's own code ends the tab at its start in most of these one-minute runs: 15 of 20 for the two versions without
the fix (15 kills in 780 starts, one in about 50), and 17 of 20 for the two heads of the first fix, with the handles
held (17 in 750). The check that joins nothing: none in 15 runs and 1,095 starts. (The reviewer ran the row of c68fc659
again on its machine: 8 runs of 10 ended.) The fix as built now: none in 6 runs and 449 starts, while the unfixed code
in the same load ended in 4 runs of 4. Then the same test with the machine more and less busy (the live code, the older
form, a newly launched browser for each start unless a row says otherwise; `BURN=n` starts n workers of the page that do
nothing but count):

| What else the four processors had to do | Runs that ended | Starts of the runs that stayed up |
|---|---|---|
| nothing: one test alone (one of the four runs 120 s) | **0 of 4** | 655 |
| nothing, and the page loads itself again | 0 of 3 | 493 |
| nothing, the first fix (120 s) | 0 of 1 | 285 |
| a second test | **4 of 8**, after 0, 2, 41 and 80 starts | 469 |
| two more tests | **4 of 6**, after 1, 2, 39 and 43 | 231 |
| four more tests | the table above: 3 of 5 | 200 |
| one worker of the page that only counts | 0 of 2 | 244 |
| two such workers | 1 of 2, after 8 | 115 |
| three | 2 of 2, after 3 and 26 | – |
| four | **3 of 3**, after 0, 4 and 51; the page loading itself again: 1 of 2, after 5; the newer form: 1 of 2, after 14 | 54; 45 |
| four such workers, and the check that joins nothing | **0 of 2** | 159 |
| four such workers, and no garbage made | 0 of 2 | 174 |
| four other programs that only count | **3 of 3**, after 9, 12 and 12 | – |

Alone on the machine the start ended no tab in 1,433 starts. It ended one as soon as half of the processors had other
work: a second test, or two workers of the page itself. With four workers and the check that joins nothing: none. With
four workers and no garbage made: none in 174 starts, so the page's own collections are the other half. Fewer stored
saves, five tests at once, the live code, the older form:

| Stored | A newly launched browser for each start | The page loads itself again |
|---|---|---|
| 6 saves of 25 parts | 1 of 5, after 5 starts; 499 starts in the four that stayed | 3 of 5, after 265, 284 and 369 loads; 2,024 in the two that stayed |
| 3 saves of 40 parts | 1 of 5, after 75 starts; 449 in the four that stayed | 0 of 5; 3,553 loads |

And the cost of the check that joins nothing, with parts of real size (`TIMES=1 SZ=4194304 SAVES=10 PARTS=25`: 10 saves
of 100 MB; one test alone, the older form, a newly launched browser for each start): the vault's start took 35 ms on
average with today's check (185 starts) and 30 ms with the changed one (182 starts). The files had just been written, so
the disk's cache was warm.

**Saves of real size [M]** (26 December, afternoon). The live code (2ded988b) unless a row says otherwise, a newly
launched browser for each start, garbage made by a timer, one run at a time; 130 s a run with the storing, which took 11
to 29 s (the first row 100 s); "four workers" are four workers of the page that only count:

| Stored, made-up bytes | The storage form, and what else the processors did | Runs that ended | The vault's step, on average |
|---|---|---|---|
| 60 saves of 25 parts of 1 MB (1.6 GB) | older, four workers | 1 of 1, after 25 starts | 0.65 s |
| 25 saves of 25 parts of 4 MB (2.6 GB) | older, four workers | 1 of 1, after 185 starts | 0.20 s |
| 27 saves of 34 parts of 4 MB (3.85 GB) | older, four workers | **3 of 3**, after 72, 106 and 169 starts | 0.32 to 0.34 s |
| the same | older, nothing else | **0 of 1**, 439 starts | 0.12 s |
| the same | newer, four workers | 0 of 2, in 43 starts: too few to tell | 4.3 and 4.5 s |
| the same, with the fix as built now (c55e8220) | older, four workers | **0 of 1**, 86 starts | 1.06 s |
| the same, with the fix as built now | newer, four workers | 0 of 1, 31 starts | 3.0 s |

The second row came about by a fault of the script: its limit for a start that does not answer cut the storing of 60
saves off after 15 s, with 25 stored. The script is repaired (that limit no longer runs while the saves are stored). So
with saves of real size the start's check ends the tab on a busy machine, with 27 saves about once in 115 starts (3
kills in 350; by that count anything from once in 40 to once in 570), and on an idle one it does not. The vault's step
of the start is the time that `mount` takes. In the newer storage form it was much longer here, with the live code and
with the fix; why was not looked into (both fetch each save's parts). The fix's 1.06 s in the older form is its check,
which looks at further parts until its second is over (`CHECK_MS`).

**The real page with many stored saves [M, there]** (the other session's document at ce3502c0, section 1, and its
message of 26 December, 14:20 UTC; the run asked for by the last version of this section). The real page of the live
site's code, 27 real saves stored in parts of 4 MB (one of 38 MB, 20 of 118, 6 of 218: 3.7 GB), plain Chromium, both
storage forms, Chromium's log read each time. No start ended: on a quiet machine none of 90 by loading the page again in
the same tab and none of 6 in a newly launched browser; with every processor busy none of 25 in a newly launched browser
and none of 34 by loading again (70 more reloads came before the start was done and do not count). With the fix the same
start was shorter, 7.2 s against 10.4 s on the busy machine and 3.8 against 6.0 on a quieter one, measured before the
check got its second. The same document carries a caution for every count of the real page: 60 more loads of main's page
later that day, in turns with the fix, ended no tab, where the first 102 had ended 9. So a count of the real page on one
day and one machine is not a rate; it fits a fault that depends on how busy the machine is at that moment **[S]**.

What the runs do not say. How often a player's start meets the fault. The test's garbage is a timer's, there is no
engine, and the page does nothing but the vault's start; how busy the machine is was set by hand, with other tests or
with workers that count. The real page's run is the only evidence from the page itself at a start, and it ended no tab
in 59 busy starts. At the test's rate for saves of that size and number, one busy start in 115, a run of 59 shows
nothing six times in ten: so the two do not contradict each other, and neither says how often it happens to players.
About 350 busy starts of the real page with none would put it under the test's rate; 59 put it under one in 20. Nothing
was tried on a phone, and nothing on Windows.

**The memory number after a page is loaded again [M]** (`heap_after_reload.mjs`, one run). A page made 300 MB of
arrays and kept them; `performance.memory` said 301 MB. Loaded again in the same tab, the new page said 301 MB at
once, and 1, 3 and 8 s later with nothing done; after it had made 300 MB of its own, 301 MB again. So the number at
the start of a page that was loaded again holds the page before, until a collection comes. The page can tell that it
was loaded again: its navigation entry reads "reload", after `location.reload()` too.

## 13. Where this may be wrong

1. **The join ends no player's tab.** That Chromium ends a tab this way is measured, in the lab. That it ends players'
   tabs is not. With the real page the lab needed the Career diary as the later reader, which the live site does not
   have. With made-up saves the site's own vault code is enough, with nothing forced and no page before, but only on a
   busy machine: alone on an idle one it never ended (1,433 starts, and 439 with saves of real size). And the test is
   not the real page: its garbage is a timer's, there is no engine, and it does nothing but the vault's start. **The
   real page itself, with 27 real saves stored, ended in none of 155 starts, 59 of them on a busy machine** (the other
   session, 26 December). That run is too short to rule the test's rate out (one busy start in 115 with saves of that
   size), and it is the only evidence from the real page at a start: it speaks against the fault being common there. How
   busy a player's device is at a start, and how often the real page then meets the fault, are the open numbers. Of the
   four reports without a reason one names a save being opened and one ended in the vault's check or right after it; the
   other two fit by their kind and their moment only, and a tab that crashes by itself is reported the same way. I had
   first written "it fits four of the seven" and asked for the fix on the live site on that ground: the review was right
   that this was too strong (C571), and a fit by place is still no proof. The remedy is worth its price for the preview
   all the same, because it is built and reviewed and the diary needs it.
2. **The tabs of the fast group do die, and Chrome on those phones sends no report.** Then memory on phones matters more
   than sections 1 and 2 say, and experiments 4 and 2 move up. The fixed count (order 1, live since 26 December) and the
   two numbers (order 4) tell.
3. **Nothing was measured on a phone.** What was a stand-in's is now mostly measured with the real game (runs A to D),
   but on one Linux computer, one run each. The seconds are a computer's, those of the speed without JSPI too: its
   slowed runs brake the processor and not the disk. And a phone's browser collects garbage at other moments, so the
   peaks that are garbage (a load's copies, a save's bytes) may be lower there, or last longer. One number of mine was
   wrong for want of a real run: I took the working files to be about twice the save, from an older note, until the runs
   showed 60 to 123% (section 6).
4. **The 115 MB is proved for one start:** England, 2001, one run each way. Starts of other seasons read a squad
   database too (section 7) and were not run.
5. **What a week of play touches in the working files is measured in one run only** (run D: 26 to 43 MB of 69 MB; one
   save and one week of holiday; a player who opens many screens may touch more **[S]**). I first read the last row of
   run D as the whole week, and told the orchestrator "11 MB of 69"; it is the last 48 seconds before the save.
   Corrected within the hour; the verdict on the large step of experiment 4 does not rest on it.
6. **Chrome on Android locks this site for some players**, and their heap numbers are exact. Counted since by
   yesterday's session: 123 of the 127 Android reports are steps, and the four exact ones are of the two reporters
   who are signed in (section 2; an earlier version said that a signed-in player got steps all the same, from a
   sentence that its author has withdrawn). A value that is not a step is exact, so each report tells which kind it
   has. Two reporters are few: that signing in is what makes Chrome lock the site for them fits Chromium's rule and
   is not proved by the count.
7. **A save changes the game** (section 8, point 7). Then Auto Save on by default is not "the same game" for players
   and needs Max's judgement before anything else.
8. **The real game's numbers are another session's.** A part of its first numbers fell on the day and was measured
   again (section 12). I read its document and my probe's lines; I did not see the runs. Where its numbers and my
   stand-ins can be compared (the read cache's size, the copies of growing files, the test tool's copies, the join),
   they agree.
9. **Why Chromium ends the tab.** The account of section 3 (the join is asked about before the parts' ids are on the
   browser's list) is put together from places of Chromium's code in both storage forms and fits every row of section
   12, but no run shows the browser's inside. My first account, the same id put on the list twice, also fitted the rows
   of its hour, and fell as the only cause when a newly launched browser ended at a first read; it stands as a second
   way, and it is the one the other session's first fix was built on. The fix as built now rests on neither: it rests on
   the runs in which nothing is joined or sliced, and on the reader's code, which serves such a read without asking the
   list. And every run is Chromium 159 on Linux with four processors. What decides here is how the processors are shared
   between the browser's threads and the page's, and Windows, Android and ChromeOS do that in their own ways: not tried.
10. **My runs before this head were in one storage form and my citations in the other** (section 3, "Two storage
    forms"). The main rows are run again in the older form and the newer form's code is read; the rows that were not run
    again (most of section 12's first two tables) stand for the newer form only.

## Needs the owner

Nothing here takes anything away from a player. These need a yes, each as one sentence:

1. **Done on 26 December; no yes is needed for it any more:** "Put the fixed count of sudden stops on the live site now,
   as a small change of its own; everything else on the preview stays on the preview." (Yesterday's first point. It is
   live since that morning, by a change of its own and not by a promote: section 10, row 1 and under the table.)
2. **"The Career diary waits until the fix for the tab that Chrome ends after a load is in."** (The diary is proposed
   for Club Legends on 2 January; its look at a save runs at the moment at which the tab died in the lab, both times.
   Section 3.) The fix is in main and on the preview since 26 December, so a promote of the preview brings the two
   together; the sentence stays for any other way by which the diary could reach players. For the live site, which has
   no diary, see point 9.
3. **"The page may send two more numbers with what it already sends when you allowed the statistics: how much memory
   the game's working files take in the tab, and how much its read cache, in MB."** With yesterday's numbers for every
   visit, the sentence of `web/privacy.html:47-48` would end: "… and how each visit ended, whether the game ran as a
   tab or as the installed app, of the saved game in play its size, its number of leagues, its season and its data
   set, and how much memory the game took in the tab." No name and no file name.
4. **"After the game stopped while it was on screen, the next start says in one line which save is the newest and
   from when, and offers it first. Club Legends first."** (It reverses "the player is told nothing" of 5 December for
   that line.)
5. **"New careers in the browser start with Auto Save about once a month of game time, into the Auto Save file; a
   player can turn it off in the game."** Max is asked too: it changes a default of the original. And: may the Auto
   Save file come to Club Legends before 23 January?
6. **"Once the fix of point 9 is live, the live site's setting is switched so that an old Chrome without JSPI reads the
   game's files from the browser's cache, and it is switched back if players of such devices find the game slower."**
   (Order 3; reworded on 26 December, after the lab's pair of runs: section 12. There the game was no slower with the
   setting and the tab's highest fell from about 1,840 MB to 810 MB; with the processor slowed five times a save loaded
   6 to 16 s longer. A slow disk was not tried and no agent has such a device, so a look by a person is still worth
   having, best once the fix is live, before the switch or after it: "Someone with an old computer or Chromebook whose
   Chrome has no JSPI plays ten minutes with the test address `?engine=asyncify` and ten minutes without, and says
   whether the game is slower with it." The test address reads the game files from the browser's cache whatever the
   server says, `web/engine.js:52-53` and `:58`, on the live site too, so no setting and no preview is needed for the
   look. It keeps that visit's saves in the browser's storage as well; the next visit without it brings them back into
   memory, `web/loader.js:1680` and `:1736-1747` at f8cb11ff.)
7. Only if wanted, and I advise against it now: **"Ask one player who has many stops to play one week with the test
   address `?engine=asyncify`."**
8. **"Chrome's own crash report may also say what the game's page was doing at that moment, for example starting the
   engine or opening a saved game, and whether the page had been loaded again in the same tab: the page's own fixed
   words, with no id, no name and no save name."** (Order 4, its smallest part. The clause on a page loaded again is
   new since the first version of this point. I would put it on the live site together with point 1, where the
   crashes are.) The sentence of `web/privacy.html:77-80` would read: "… the time, whether the tab was on screen, and
   what the game's page was doing at that moment (for example starting, or opening a saved game, and whether it had
   just been loaded again)." It is Chrome's own report, so it comes whatever the player answered about the
   statistics; that is why it carries no id.
9. **"The fix for the tab that Chrome ends when stored saves are read goes to the live site as a small change of its
   own, after some days on the preview, and does not wait for the rest of the preview."** (New on 26 December, see
   section 3: the fix is built and reviewed, and on the preview since that afternoon; the review calls its form for the
   live site ready and right to go live by itself, since the storage's format does not change. What speaks for it: the
   live site's own storage code, run on made-up saves, ends the tab at the check that every start makes when the device
   is busy, in a browser that was just opened too: with 60 small saves in most one-minute runs, with 27 saves of real
   size about once in 115 starts, with 6 small saves about once in 500 to 1,000; with the fix it never did. The setting
   of point 6, which takes about 1,000 MB off the tab of an old Chrome, waits for it. Four of the week's seven certain
   crashes have no reason and no other explanation, one of them fits by what was read, and one ended in that check or
   right after it. What speaks against: on an idle machine the test never ended; the real game's page with 27 real saves
   stored ended in none of 155 starts, 59 of them on a busy machine, so the fault is not common there; a tab that ends
   at a start costs a reload and no play (at a later read of a save it would cost the play since the last save; the real
   page of the live site's code has ended in no run); and the fix changes how every stored save is read in Chrome, Edge
   and the other browsers built on Chromium, which is why it has the preview first either way. If a promote of the whole
   preview is near, that is the simpler road.)

No yes is needed for the changes of order 2, 6 and 7 themselves (the join, the 115 MB, the read cache and the room for
the working files): a player sees nothing of them. They touch saves and the engine, so they are for the preview first
unless the orchestrator decides otherwise.

## How it was measured

`docs/research/2026-12-26-stop-experiments/` (its README says how to run each): `jsheap_steps.mjs` (section 2),
`background_look.mjs` (section 3), `vault_pieces.mjs` (section 4), `growth_copies.mjs` (section 6), `events_needed.mjs`
(section 9), `inspector_copies.mjs`, `probe.js`, `crash_report_note.mjs`, `start_reload.mjs`, `vault_start.mjs` and
`heap_after_reload.mjs` (section 12). All on Chromium 159.0.8154.112 in a Linux container, with stand-in data. The other
session's `blob_join.mjs` was run here as it is on its branch (sections 3 and 12). The numbers marked **[M, there]** are
that session's, with the real engine, and were read, not run again. Chromium's source was read from its public
repository at the tags 159.0.8154.112 and 158.0.8127.88 (`content/browser/renderer_host/render_frame_host_impl.cc`), and
at the first tag the places of the join (`blob_reader.cc` and `blob_reader.h`, `bucket_context.cc`,
`blob_storage_context.cc`, `blob_registry_impl.cc`; for the newer storage form `sqlite/active_blob_streamer.cc` and `.h`
and `sqlite/database_connection.cc`; the cursor's `idb_cursor.cc`, `idb_cursor.h` and `idb_any.h`; Mojo's
`simple_watcher.cc` and `connector.cc`). The versions of `vault.js` that `vault_start.mjs` ran: `deploy/main` 2ded988b,
main 2ff2b223, `claude/save-parts-held` c68fc659 and ccab2b2e, `claude/save-parts-held-live` b117fec5 and c55e8220 (of
the two later heads every `web/*.js`, since their `vault.js` imports `partsfile.js`), and a scratch copy of the first
with only `probe` changed, which is on no branch. The fix's code was read at ccab2b2e. The live site's code was read at
`deploy/main`, 2ded988b; of the live site itself, two things were fetched on 26 December: `vault.js` (that commit's,
byte for byte) and two keys of `files.json` (`asyncifyReads`, `engines`). At 14:50 UTC that day `deploy/main` was
f8cb11ff, and the live site's `lastvisit.js` and `vault.js` were fetched again: both are that commit's byte for byte,
and `vault.js` is the same file as at 2ded988b. What main and the preview hold was read from the branches `main` and
`deploy/preview` (both 1d4b30b3 at that hour); the preview itself was not opened. The table of section 9 is an exact
binomial count. The logs of the four crash reports without a reason were read by yesterday's session on 26 December, for
this document's question, and stand in section 3 as it gave them. No check of the repository was run: no file of the
product is changed.
