# The adviser's six experiments against sudden stops: what the code does, what each would save, and one order

26 December 2026, branch `claude/stop-experiments`. Investigation only: nothing in `web/` or the engine is changed, no
deploy, no player contacted, no report, statistic or save of a player read. The numbers of the 167 stops are those of
`docs/research/2026-12-25-sudden-stops-causes.md` (branch `claude/sudden-stops-causes`, 8d4dd176; "yesterday's
document" below). The measuring scripts are in `docs/research/2026-12-26-stop-experiments/`.

Every statement is marked: **[M]** measured here, **[R]** read in the code (file and line; lines as of main a1663c28),
**[S]** supposed. "Stand-in" means made-up bytes or a made-up save in a save's layout: no game file and no real save
was used here. The original's own code is not in this repository: where an address of the original is given, it is the
one that the named file of this project cites, and it was not read again here. The runs that need the real engine were
sent to the session that has the game files (section 12); their results are added there when they come.

## The six at a glance

| # | The adviser's experiment | Verdict | What it would save | Risk | Effort | How sure |
|---|---|---|---|---|---|---|
| 1 | Background analysis off while the game is played, for a test group | **Leave it.** What runs is small. | Two short peaks of 50 to 70 MB, a third to two thirds of a second for each save that is new; nothing that lasts | none to saves; switched off, the year ledger and the Career diary learn of a save only at the next start | none | What runs: sure **[R]**. The numbers: measured on a stand-in save of 270 MB, on a computer **[M]**; no phone |
| 2 | The save read cache from 48 MB to 12 MB on mobile | **Do it later, in a better form:** empty the cache when a load has ended, on every device. No experiment with players. | 36 MB (12 kept) or up to 48 MB (emptied), one to one in the tab | low; it is the vault, so the strong review | small | The saving after a load: sure **[M]**. Fewer pieces did not lower a load's peak with the real engine **[M, there]**. That a load gets no slower: a model here; the game's real order is run B |
| 3 | Asyncify against JSPI on the affected Android devices | **Leave it.** Nobody to compare with, and the other engine is no lighter and is slower. | nothing: with the real engine the two differ by 10 to 40 MB, and Asyncify is the larger; it was 16 to 33% slower in Firefox | medium: a slower game for the test group | none (the test address exists) | sure that the reports cannot answer it (164 of 167 ran JSPI) **[M]**; the engines' memory measured on Linux by the other session **[M, there]**; no Android phone measured |
| 4 | Temporary working files to disk | **The large step (the files on disk): not now. A small step later:** give each working file its room at once while a save loads. | Less than the note of 7 December suggested: with the real engine the working files are 118 MB for a save of 149 MB. 35 MB of that is the same for every save, so a small save has more working files than its own size. The small step: some tens of MB of peak at a load (35 to 44 MB seen in the real run; 150 MB at worst in the stand-in) | small step: low. Large step: high, every read and write of the game's own files | small; the large step 1 to 2 weeks | The size: measured today with the real engine by the other session, for one save **[M, there]**. Small saves and what a week of play touches: runs A1 and D |
| 5 | The additional 115 MB of Changing Rules | **Very likely found; run C proves it or not. Do it later, small.** The club records merge at a new game. | 50 to 115 MB of the tab in every visit that makes a new game of 2001 (changing rules is on by default); less in a start that also reads a squad database | low to medium: engine code at a new game; the merged files must stay byte for byte | small to medium | The code: sure **[R]**. That it is the 115 MB: very likely, not proved. The files' sizes give 113 to 123 MB against 115 measured **[M]**; the proof is run C, with the switch off |
| 6 | Recovery checkpoints | **Do it, as a decision, not as new machinery:** the Auto Save file is the checkpoint; after a stop, one line and a button. No saves by the clock. | no memory. Progress: the minutes lost at a stop | medium: a save is itself a heavy moment for memory; a default of the original changes | small to medium | The parts that exist: sure **[R]**. A save's time and peak on a phone: not measured |

The numbers marked **[M, there]** are the other session's, measured with the real game. On 26 December it withdrew
those of a first visit and of cloud saves and is checking the rest (section 12); none of the six verdicts rests on
the withdrawn ones.

## In ten lines

1. The adviser starts from "160 of 167 stops happened during ordinary gameplay". Half right: in most of them a game
   was running and was not loading or saving. But most of those stops are not crashes, and of the 7 that certainly are,
   5 came in the first minute of a visit, before any play.
2. So the first two things stay yesterday's: put the fixed count on the live site (it is not there yet, checked today;
   it needs a small change of its own, since a promote would bring the whole preview), and the start of a visit. What
   to change at the start is open again: the other session measured it today, then found that its test tool had
   inflated the numbers of a first visit and of cloud saves, and withdrew them (section 12). One of its proposals is
   left for now: browsers without JSPI can read the game files from the browser's cache by a server setting.
3. New: on Android the memory number in our reports is rounded by Chrome and up to 20 minutes old. In a short visit
   it says nothing about the game; in a long one it is a rough reading of a part of the tab (133 to 326 MB in 18 of
   19 such reports, counted by yesterday's session). What a phone's whole tab takes is in no report. Two numbers that
   the page counts itself would show its own part exactly, on iPhones too.
4. Experiment 1: leave it. What runs in the background is two short looks at a save, a third to two thirds of a
   second for each save that is new.
5. Experiment 2: worth 36 MB and safe, but far too small to show in the stops. Emptying the cache after a load gives
   up to 48 MB on every device.
6. Experiment 3: leave it. Nearly every stop ran the same engine, and the other one is slower.
7. Experiment 4 is smaller than it looks: measured today with the real game, the working files are 118 MB for a save
   of 149 MB. Moving them to disk is one to two weeks of risky work for that: not now. A small step saves some tens of
   MB while a save loads.
8. Experiment 5: very likely found (one run with the real game still has to prove it). A new game with changing rules
   reads the game's whole database into memory a second time and builds changed copies beside it; that memory is not
   given back in that visit. It can be cut.
9. Experiment 6: most of it exists (the game's Auto Save, and its own file). Missing: telling the player after a stop
   what was kept, and Auto Save on for new careers. No saves by the clock: a save is itself a heavy moment for memory.
10. No experiment with groups of players can prove anything in under two months at our size: we see about one certain
    crash a day. What we can measure within days is memory itself.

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
- The live site still counts the old way: its `lastvisit.js` has no `createLastNote` (fetched from the live site at
  01:31 and again at 01:47 UTC on 26 December, after a deploy, release 33efb67039fc; main has it) **[M]**. Until that
  is live, the counts hold closes.

**What follows for the six.** Five of them aim at memory while a game is played. The evidence that memory ends a game
in play exists for small computers (2 and 4 GB), not for the 8 GB phones that make most of the count. That evidence
is weaker than it looked, in both directions: see the next section.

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
that browser gets the rounded number; one who did may get the exact one, and need not (player C, below).

- `jsheap_steps.mjs` computes the steps. The Android values of yesterday's document, 10, 159, 179, 273 and 527 MB, are
  all steps. The Windows values, 1561, 180 and 116 MB, are not: they are exact. **[M]**
- The same script shows the behaviour: a page locked to its site reports 315.5 MB after 300 MB were made; the same
  page not locked reports 10.0 MB at the start, after the 300 MB, 10 seconds later and after a reload. **[M]**

**Counted since from the reports, by yesterday's session [M, there]** (it had them; I did not read them:
`docs/research/2026-12-25-sudden-stops-causes.md`, section 3, "The JavaScript heap of a phone, counted", added on
26 December):

- 123 of the 127 Android reports carry a step, and 95 of those the lowest, 10 MB. Four reports of two other reporters
  carry an exact number, 55 to 110 MB.
- Visits under 20 minutes say 10 MB in 94 of 104. Visits of 20 minutes or more say 133 to 326 MB in 18 of 19.
- By player: A 10 MB in 47 reports and 141 to 273 MB in 9; B 10 MB in all 19; C 10 MB in 1 and 117 to 527 MB in 16;
  D 10 MB in all 15.
- Player C is signed in with cloud saves and gets the rounded number all the same. So signing in on this site does
  not make the number exact; which two reporters get it exact, and why, is not known.

So a short visit's number is the value of the page's start, still kept: it says nothing about the game, and it is all
there is for B and D. A long visit's number is a real reading, rounded up by 6% at most and up to 20 minutes old. It
is the JavaScript heap with its typed arrays, so the working files of section 6 and the read cache are inside it.
The engine's block of 896 MB is not, by the numbers themselves: computers say 116 and 180 MB exactly with that block
in place. For A and C such readings exist: 141 to 273 MB and 117 to 527 MB. The 527 MB at
"0 minutes" on player C's phone means "between 497 and 527 MB at some moment of the last 20 minutes in that tab",
perhaps of the visit before. So that heap was really reached. What reached it is not known: the other session's
measurement that pointed at saves coming in from the cloud was withdrawn by its author (section 12). "The JavaScript
heap is at most 37% of its limit" holds for computers only. iPhones and iPads give no such number at all.

**What this changes.** Yesterday's point 5, "memory is not what ends the game on the four 8 GB phones", stood on three
legs: the engine's memory never grew, the saves are 30 to 167 MB, and the JavaScript heap was small. The third leg is
gone: for B and D there is no reading at all, and for A and C it is 141 to 527 MB, not 10 MB. What the page holds
outside the engine's memory (the working files of section 6, the read cache, a save being written, a cloud save being
packed) shows on a phone only as that one rounded sum, in a long visit; the parts of it, and the tab as a whole, are
in no report. Run A gives the same sum in the lab with a known save, to set beside the phones'. I still think the
first reading of the fast group more likely (the game is left and opened again), for the reason given there: Chrome
sent no crash report for any of the 54. But memory on phones is now "not seen", not "seen to be small".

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

The ledger and the diary read through one queue and one worker, in pieces of 1 MB, from the save as the vault stored
it (`web/lookqueue.js`, `web/diaryworker.js`, `web/savepieces.js:15`). Progress between saves, the Scout, the Planner,
Season review and Squad Hub's editor read a save only on a click. The engine has one thread and does nothing in the
background. The live states of the features are in the server's store and were not read.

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

**Saves coming in from the cloud: measured by the other session, and withdrawn by it.** Its first numbers (about
200 MB left by each save of 142 MB until a collection, a heap of 578 MB with four of them) came from runs in which the
test tool itself kept a copy of everything downloaded inside the tab (section 12). So how heavy this is, is not known.
It stays in the table above because the code does it, at the start of a visit, not during play.

**c) Could it be the cause?** Of the first-minute crashes: the ledger's first look falls at second 20, so it adds a peak
of about 50 MB to the fullest minute of a visit for each save that is new to it, one after the other and never two at
once (the newest usually is new: a save made just before the tab was closed; after a sign-in all are). That is about a
tenth, or less, of what the tab holds a minute into a game (480 to 670 MB: the 667 MB of
`docs/research/idle-memory-growth.md:68` were measured in a first visit under the test tool and may be up to about
190 MB too high, section 12), not a cause. Of the
four heavy Android players: no. Their stops come minutes after a load with no save before, and nothing above runs then.
Against it in general: the reads are short, in a worker, and end when a save begins.

**d) What a player would lose.** Nothing at once. Switched off during play, the ledger and the diary would learn of a
save at the next start, in the first minute, where memory is tightest: worse than today. No risk to saves: they only
read.

**e) The smallest honest experiment.** None with players. Reads of a third to two thirds of a second cannot move a count
of stops, and section 9 says what size a countable effect needs. The measurement above is the experiment. For the cloud
upload: once the numbers for every visit exist (yesterday's solution 2), compare the stops per 100 visits of Android
players with and without Cloud Saves at the same save size. No new data is needed for that.

**f) Verdict: leave it.** Two small things instead: let the first looks wait until the first minutes of a visit are
over (it belongs to the work on the start), and keep an eye on the upload of large saves on phones. What is heavy in
the background may be the cloud's saves coming in at a start, which is no analysis; how heavy, is open (above).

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

**With the real engine [M, the other session, today].** A save of 149 MB loaded with 3 pieces kept in place of 12: the
tab's peak was not lower but higher, 696 and 697 MB against 649 and 658
(`docs/research/2026-12-26-first-minute-memory.md`, "Opening a save"). So fewer pieces save nothing while a save
loads; what they save is what stays afterwards.

**c) Could it be the cause?** No. 36 MB is 5 to 8% of a tab that holds 480 to 670 MB a minute into a game
(`docs/research/idle-memory-growth.md:68`, with the doubt of section 12 on that number).

**d) What a player would notice.** Nothing, as long as a load is not slower. Saves are only read here, never written.

**e) The smallest honest experiment.** In the lab only, and half done: the peak of a load with 3 pieces is above. Still
open in run B: the reads of the storage and the seconds, and what the tab holds a minute after the load. With players
it cannot answer: a change of 5% in memory would need thousands of stops to show (section 9).

**f) Verdict: do it later, in a better form.** Empty the cache a short while after the last read of a file (some
seconds without a read). That gives back up to 48 MB on every device, phone or not, and a load is no slower and its
peak no higher, because while the game reads the pieces are there. 12 MB "on mobile" is the weaker form of the same
thing. Either is a few lines in the vault with its own test and the strong review. It is not worth a release of its
own: it belongs with the small step of experiment 4.

## 5. Experiment 3: Asyncify against JSPI on the affected Android devices

**a) What the code does [R].** `pickEngine` (`web/engine.js:32`) gives the JSPI engine to every browser that has
JSPI, so to every Chrome on Android, and the Asyncify engine to Safari without JSPI and to Firefox. A test switch for
the owner exists: `?engine=asyncify` in the address, or `cm0102-engine` in the browser's storage (`web/engine.js:8-20`).
There is no way today to give an engine to a group of players.

**b) What is known of the cost.** The Asyncify engine is the larger one and the slower one. A minute into a game the
tab held 681 MB with it and 667 MB with JSPI (`docs/research/idle-memory-growth.md:68-74`, a Linux computer) **[M]**.
Both were first visits under the test tool, so both may be up to about 190 MB too high (section 12); the 14 MB
between them should stand, since both runs downloaded the same game files.
In Firefox a new game took 16% longer and 14 days of holiday 33% longer (`web/README.md`, "Other browsers") **[M]**.
With the real engine on a later visit the two differ by 10 to 40 MB at every step: the start 249 against 257 MB, a
new game 722 to 733 against 743, a save of 149 MB opened 649 to 658 against 678 to 693 **[M, the other session,
today; it is checking these after the fault of section 12 and expects them to stand]**.

**c) Could JSPI be the cause?** 164 of the 167 stops ran JSPI, because nearly every visit does: without the count of
all visits that says nothing. The one known fault of an engine's kind is Firefox's JSPI, and it showed as an error of
the page, not as a tab that died (`web/engine.js:21-24`). What speaks against it for the fast group of players A and
B: a tab that the engine kills would send Chrome's crash report, and none came. What cannot be ruled out: nothing here
measured an Android phone.

**d) What a player would notice.** A slower game on the other engine. Saves are the same on both (the two saves were
byte for byte the same in the Firefox comparison), so a player can go back at any time.

**e) The smallest honest experiment.** By groups it cannot answer: Android has 2 certain crashes a week, and a
halving needs 58 (section 9). The only form that could: one player with many stops plays alternate days with the
test address, for two weeks; the number is stops per hour of play on each engine. It needs a player to be asked,
which is the owner's decision, and it is worth asking only after the fixed count is live: if that player's reports
stop then, the game was left and there is nothing to test.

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

- **Size, with the real engine [M, the other session, today].** A save of 149 MB (every league, every player loaded)
  leaves 118 MB of working files in the page's memory (the players' statistics 73 MB, the matches' 35 MB) and 19 MB of
  language files; the game's own memory grows by 180 MB more (`docs/research/2026-12-26-first-minute-memory.md`,
  "Opening a save"). So this loaded game costs the tab about 400 MB over the start screen (the step from 250 to
  650 MB), and 118 MB of that, under a third, is working files, the part that a change of the page could move. **I
  first took "1.8 to 1.9 times the save" for the working files from the note of 7 December ("the load unpacks every
  part into temporary files there"); that was the size of all unpacked parts, measured natively, and the real run
  corrects it.**
- **The share is not the same for every save [R].** The table of the matches' statistics (`match_stats_matches.tmp`)
  is 34.5 MB from the first day of a game and does not grow (`docs/research/2026-12-07-save-size.md:162-164`; the
  35 MB above). So a small save has more working files than its own size: 35 MB and more for a save of 30 MB. What
  grows with the save is the rest (83 of the 118 MB above). By that, a save of 270 MB has about 185 to 215 MB of
  working files **[S]**, and the saves of the four phones (30 to 167 MB) about 50 to 130 MB **[S]**. Run A1 measures
  the small end.
- **The copies while a save loads [M, stand-in].** The memory file system grows a file by an eighth each time it is
  full and copies the whole file (Emscripten, `expandFileStorage`). The page gives room at once only to the save that
  is being written (`web/room.js:10`), not to the files of a load. `growth_copies.mjs` with the real sizes above (73,
  35 and 10 MB and ten files of 2 MB), written in pieces of 200,000 bytes: 995 MB copied for growth, 0.4 s against
  0.1 s, and the tab's peak +303 MB against +145 MB with the room given at once. The stand-in runs too fast for the
  browser to free the old arrays, so that is the worst case. In the real run the tab's peak of the load was 35 to
  44 MB over what the game then holds, and a forced collection gave back 44 MB **[M, the other session]**. So the
  copies cost some tens of MB of peak at a load, at most about 150 MB. The exact number: line 5 of the probe in run A.
- **What a week of the game touches:** not known. Run D.

**c) Could it be the cause?** Less likely than it looked. The one certain crash in play is the 2 GB Chromebook with a
save of 270 MB: about 185 to 215 MB of working files in a tab that also held the game's 1,056 MB block. It ran Chrome
103, which has no JSPI. Such a browser gets every game file in the page's memory, unless the device says 2 GB or less
(`web/engine.js:54-60`, `web/breadcrumb.js:238`); whether that exception was live when it crashed I cannot tell from
here. By the code and the deploy notes such a tab holds the game files themselves, all 467 MB of them **[R]**
(`web/engine.js:47-60`; `web/deploy/README.md`, "The Asyncify engine's game files"): a far larger block than the working
files, and a server setting that exists moves it (`CM_ASYNCIFY_READS=all`). The other session measured 1,436 MB in such
a tab with a save of 149 MB against 693 MB with the files read from the cache: a load on a later visit, of the kind it
expects to stand after the fault of section 12 and is checking. The 4 GB Chromebook on Chrome 103 with six stops is in
that class. For the four phones the working files are about 50 to 130 MB **[S]**. No report shows them alone; a long
visit's rounded heap number has them inside its sum (section 2). Their phones have 8 GB or more and none of their
stops came with a crash report.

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
   save, and during a career's first save, before and after.
2. **The working files in pages, with the pages not in use on disk** (1 to 2 weeks; "fix 2" of
   `docs/research/2026-12-07-save-size.md`). The engine runs on the page's own thread and the site is not
   cross-origin isolated, so the browser's fast file access for workers is out of reach; the design that fits is the
   one the vault already uses for saves: pieces in memory, the rest in the browser's storage, written behind the game.
   It would move the working files and nothing else: 118 MB of the 650 MB that the tab holds with a save of 149 MB.
   The other session's verdict on it is "not worth it now", and after its numbers I agree.

**f) Verdict: the small step later; the large step not now.** The large step comes back only if the two new numbers
of section 2 show that visits which stop hold much more in working files than visits which close.

## 7. Experiment 5: the additional 115 MB of Changing Rules

**a) Where the number comes from [R].** `web/README.md` ("The engine's memory"): the engine's own data and heap hold
176 MB in a game with changing rules and 61 MB without. 176 less 61 is the adviser's 115.
`docs/web-port/memory-reserve.md:504-509` measured it and says "which code holds it is not found".

**b) The code that very likely holds it [R].** The club records merge, `src/recomp_rt/win/season_records.c`. That
it is the 115 MB is not proved until run C; what follows is what the code does. It runs inside the
wrap of the game's load of the database files 0x524d50 (`src/recomp_rt/win/season_dates.c:725-734`; its comment names
the callers: Start New Game 0x81ce00 and two other new game paths, 0x827110 and 0x828110, while a saved game loads
through 0x524d10 and is not touched). With changing rules on, or a start after 2001 (`season_records.c:1013`), it

- reads `index.dat` and every file it names into the engine's own heap, whole (`db_read`, `:245-275`; `read_all`,
  `:213-235`): the whole database;
- makes the new clubs and their players, in rows added to those tables (`add_row`, `:303-318`);
- for a new club whose record names a squad from another database, reads that database too, whole, if the game has
  it (`:913-929`, up to 16 of them; found by `find_source`, `:976-1000`), and frees it before the second copies are
  built (`:934`);
- writes each changed file again, whole, with the added rows in place (`rebuild`, `:680-726`): a second copy;
- hands those copies to the game's loader as files in memory (`win_memory_file`, `:1033`);
- frees all of it after the load (`season_records_after_load`, `:1046-1053`).

Sizes **[M]**, from `tools/clean_files/manifest.tsv`: the 20 files of the database are 61.6 MB. The eight files that
the merge always changes (staff 36.7 MB, club 7.3, staff history 6.3 and five small ones) are 51.8 MB; with the three
name files, which change when a new player brings a new name, 61.1 MB. So the database once and the second copies are
113 to 123 MB, against 115 MB measured. The match cannot be closer than that from here: which files change, and how
much of the freed room later needs took, is the real engine's to say (run C). The second number in the memory note
fits too: with the Winter 2025 data set the heap reached 134 MB, 73 MB over the 61, which is that data set read once
with no second copies, as it must be when the data set holds the clubs already (`:941`) **[S]**.

**Not every start is the same [R].** A start takes the club records of its own season (`:737-746`). None of 2001's
names a squad database; those of 2002, 2003, 2005 to 2011, 2013, 2014, 2016, 2020, 2022, 2023 and 2025 do (the
table's sources, `docs/research/club-records-0.6.0/sources.tsv`). In such a start the heap's highest point may be the
two databases together, before any second copy exists, so the numbers above are for a start in 2001, the game's own
first year (the review's small points found this).

**Why it stays.** The engine's own heap never shrinks: `rt_web_host_top` is its highest point
(`src/recomp_rt/host/web.c:174`). After the load the 115 MB are free inside the heap and the game's later needs are
served from them, but the tab has written those pages and the browser keeps them for the rest of the visit.

**With the real engine [M, the other session, today; it is checking these after the fault of section 12 and expects
them to stand].** A new game (England, 2001) takes the tab from 249 MB at the start screen to 722 to 733 MB: the
heaviest thing of a later visit measured there, and it ended under a limit of 900 MB on the whole browser (a save of
149 MB opened at 1,000 MB and ended at 800). The written part of
the engine's memory is 262 MB in a new game against 102 MB with a save of 38 MB loaded. Both fit 115 MB of the merge;
neither proves it.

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

**e) The smallest honest experiment.** In the lab: run C, a new game with the test switch `RECOMP_CLUB_RECORDS=off`
against on (`:1010`; the switch plays another game, so it is for this number only). Then the change itself. The
breadcrumb already carries the engine's own heap, so the field shows it without anything new: the reports with more
than 150 MB there should end.

**f) Verdict: very likely the 115 MB, to be proved by run C; then do it, later and small.** Two ways, cheapest
first: free each file's first copy as soon as its second is
built (little gain: the largest pair, 73 MB of staff, still stands together once); or hand the loader each changed
file as a list of parts, its own rows and the added rows in turn, so that no second copy is built (52 to 61 MB less
in a start of 2001; less in a start that reads a squad database, where that database sets the highest point and
would have to be read a table at a time for the same gain). Reading the database only once in all needs the game's
own loader to share its copy and is not small. Which way: decided with the code open, in its own change.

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

**b) What a save costs.** A save is the heaviest thing that ordinary play does by itself, as far as it was measured.
The game writes the whole save into the tab's memory first, and the vault then stores it: with a save of 690 MB the
tab's peak is 2.2 GB while it is written and 2.3 GB while it is stored, from 0.9 GB (`web/README.md`, "Room for a save
while the game writes it") **[M, there]**. That is the save's own size at least, and up to twice it (how much of that
measurement was the test's own copy of the bytes I cannot tell from the text). Taken down to the saves of phones, a
save of 30 to 270 MB costs a peak of 30 to 540 MB for some seconds **[S]**, a pause of the game for as long, and on
disk its own size again (the Auto Save file), three times a career's size at the moment of a save. A career's first
save has no room given at once and costs more (section 6). On phones Cloud Saves then packs and sends the whole save
(section 3). The time and the peak of a save were never measured on a phone; run D gives them for a middle save in
the lab. In the reports the phase was "saving" in 8 stops.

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

## 10. One order: the six with yesterday's three

"Yesterday's three" are read as solutions 1 to 3 of its section 9: the fixed count live, the numbers for every visit,
and the line after a stop.

| Order | What | Why here | Effort |
|---|---|---|---|
| 1 | **Yesterday's 1: the fixed count on the live site** | Until then every number holds closes. Not live at 01:47 UTC today | small, and a change of its own: a branch from what the live site runs, reviewed and deployed alone. **Not a promote** (below) |
| 2 | **The start of a visit** (yesterday's 4): first the measurement, made again | Where 5 of the 7 certain crashes are. What to change there is open again: the first-minute document's numbers for a first visit and for cloud saves are withdrawn by their author, and with them the gain of its change "store the large files without the second reading". Its other proposal is left for now: browsers without JSPI read the game files from the browser's cache (a server setting that exists); the code says such a tab holds all 467 MB of them, and its numbers for a later visit (713 to 257 MB at the start, 1,436 to 693 MB with a save of 149 MB) are being checked (section 12). With it: the year ledger's first look waits until the start is over | the measurement: the other session's, under way; the setting: none, with a look at the speed on old devices; the look: a line |
| 3 | **Yesterday's 2: the numbers for every visit, with two more** (the working files in memory, the read cache) and the Android heap number marked as rounded | Gives the rate, and shows what the page holds on a phone exactly and by its parts, in a short visit too (today: one rounded sum, in long visits only) | small: page, server, the privacy sentence, a table for admins |
| 4 | **Experiment 6 with yesterday's 3:** the line and the button after a stop; then Auto Save on for new careers | The only one that helps whatever the cause is | small to medium: page and ten languages; one engine default and its check |
| 5 | **Experiment 5:** the 115 MB of a new game | The largest saving of memory among the six: 50 to 115 MB off the heaviest thing a later visit does. Engine code, so its own change with the same-save check | small to medium |
| 6 | **Experiment 2 in its better form, with the small step of experiment 4:** the read cache emptied after a load; room at once for the working files of a load | Up to 48 MB after a load and some tens of MB at its peak. One change of the vault's side, one review | small |
| – | **Experiment 4, the large step:** the working files in pages on disk | Not now: 118 MB with a save of 149 MB, for 1 to 2 weeks of the riskiest work. Again only if step 3 shows that stopped visits hold much more | – |
| – | **Experiment 1** | Leave it | – |
| – | **Experiment 3** | Leave it; at most one willing player, after 1 | – |

Steps 5 and 6 touch the engine and saves: the project's rule sends such changes to the preview first, and the
orchestrator decides.

**Taken out of the order until the new measurement is there** (the orchestrator's word of 26 December, after the
withdrawal): storing the large files without the second reading, and cloud saves unpacked in a worker. Both were
part of step 2 in an earlier version of this table, on numbers that their author has withdrawn. What is known of the
second reading without the test tool is small: the first-minute session's own test page peaks at 127 MB and falls
back to 25 MB, about 100 MB for a short time (as the orchestrator passed it on), and my stand-in gave 100 to 300 MB
more on the way than a plain fetch, at a local disk's speed, all of it gone at a collection (section 12). Step 2
itself stays where it is: 5 of the 7 certain crashes are at the start of a visit, whatever their cause.

**Step 1 is not a promote (review C566; an earlier version of this table said "none: a promote").** A promote puts the
preview's whole image on the live site (`web/deploy/README.md`, Preview, step 3), and the preview holds everything on
main that players do not have yet: GitHub counts 1,340 commits between what the live site runs (`deploy/main`, 2ded988b)
and the preview (`deploy/preview`, 5155f02a); the review counts 688 of them in `web/` and `src/`. The owner would say
yes to a count and get all of it. (Today the promote's own guard would refuse it: the live site has five commits that
the preview lacks, `web/deploy/promote-guard.sh:13`.) The way for one fix while a preview runs is in the same notes: a
branch from `deploy/main`, reviewed as usual, deployed with `cloud-deploy.sh --from`. For the count that is 80f2b831 and
the four changes of `web/lastvisit.js` after it (b388fd6d, 82a5dd06, 9179c465, c63df3d0). It is small but not mechanical
**[M]**: tried on a throwaway copy of `deploy/main`, the first of the five stops at a conflict in `web/lastvisit.js`
(one block of 45 lines; an earlier change of that file, e451cbab, is not live either) and in two files of the checks. No
live branch holds it today. Yesterday's session took the trial one step further (its section 9, added 26 December):
with that one place solved by hand the other four apply, and `web/test/lastvisit.test.js` (25 of 25) and
`web/test/lastclose-check.mjs` pass; the page's other checks were not run there.

**What a player can no longer see or do after these:** nothing. Step 4 adds a line where the owner chose silence and
changes a default of the original for new careers: both are under "Needs the owner".

## 11. What I would not do at all, and what is better

**Not at all.**

- **A test group with background analysis off.** There is nothing in it that lasts long enough to count.
- **A split of Android players between the two engines.** It cannot answer at our size, and half would get a slower
  game.
- **Saves by the clock.** They add a heavy moment of play to every device, most of all to those with large careers
  on small phones.
- **The working files on disk, now.** One to two weeks of the riskiest work for 118 MB with a save of 149 MB, when
  the 115 MB of a new game and the read cache are cheaper to have.
- **A separate "mobile" value for the read cache.** Emptying it after a load is better on every device and needs no
  split.
- **Any experiment that is judged by the count of sudden stops before the fixed count is live.**
- As yesterday: cross-origin isolation, and a smaller engine memory (Q152).

**Better things found on the way.**

1. The Android heap number is rounded and old (section 2). Two numbers that the page counts itself replace it.
2. The year ledger's first look is at second 20 of a visit, inside the minute where 5 of 7 certain crashes are. It can
   wait a few minutes at no cost.
3. The working files of a load are copied again and again as they grow (section 6): some tens of MB of peak, 150 MB
   at worst, for nothing.
4. The read cache is never emptied (section 4).
5. On phones, Cloud Saves packs and sends the whole save after every save: 9 to 18 s and about 120 MB for a stand-in
   of 270 MB. Not a finding against it (a phone may end the page at any time, so waiting risks the upload), but it is
   the heaviest thing the page does by itself during play, and the numbers of step 3 will show whether members stop
   more.
6. A save itself costs a peak of its own size or more (section 8). Any plan that adds saves should be judged against
   that first.

## 12. Runs of the real engine

No game files are here. Two sources:

**The first-minute measurement** (`docs/research/2026-12-26-first-minute-memory.md` on `claude/first-minute-memory`,
20977d9d; the real page and both engines, Chromium 159 on Linux; read, not run again here). **Its author withdrew a
part of it on 26 December, 02:11 UTC**: Playwright, the tool that drives the browser in these runs, keeps a copy of
every downloaded body inside the tab, so every number of a run that downloads was too high; in a browser without it
the same storing of the game files holds about 25 MB, it says.

- **Withdrawn, not to be used:** a first visit's numbers (680 MB; 850 to 1,060 MB on a fast connection; "250 MB
  without the second reading"; "about 380 MB stays in the tab"), the limits for a first visit, and the cloud saves'
  numbers (a heap of 578 MB with four saves of 142 MB). With them falls the gain of its change "store the large files
  without the second reading", and my use of the cloud saves as the reason for a heap of 527 MB (sections 2 and 3).
- **Should stand, and its author is checking them** (later visits, nothing downloaded): a later visit's start 250 MB,
  a new game 722 to 733 MB, a save of 38 MB opened 434 to 447 MB, a save of 149 MB opened 649 to 658 MB. Of that
  save: 118 MB of working files, 19 MB of language files, 180 MB more of the game's own memory, the 48 MB of the read
  cache; a forced collection gave back 44 MB (sections 4 and 6). 3 pieces kept in place of 12: the load's peak not
  lower (section 4). The two engines 10 to 40 MB apart (section 5). Under a limit on the whole browser a new game
  ended at 900 MB and a save of 149 MB at 800 MB.
- **A browser without JSPI** (every game file in memory) has numbers of both kinds. Its first visit (1,346 to
  1,427 MB) is withdrawn with the other first visits. A later visit's start (713 MB, against 257 MB with the files
  read from the cache) and the save of 149 MB opened (1,436 MB against 693 MB) are later visits with nothing
  downloaded: of the kind its author expects to stand, though its message does not name them one by one. That such a
  tab holds all 467 MB of the game files is what the code and the deploy notes say (`readsFromCache`,
  `web/engine.js:54`; `web/deploy/README.md`, "The Asyncify engine's game files").
- On the game's working files out of memory its verdict was "Not worth it now"; that rests on numbers of the second
  group. The sizes of the working files are counted from the engine's file system, not from the tab's memory.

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
session's runs: its "380 MB stays" is twice what stayed here, which I cannot explain from here. Its own check in a
bare browser is the one that counts.

One thing beside the question, as a hint only. On the way, before the collection, the bare tab rose by 290 to 340 MB
while it stored the 200 MB with the second reading (460 MB with 400 MB), and by 60 to 190 MB while it only fetched
them, at the speed of a local disk. All of it went at the collection, so it is used-up memory that the browser had
not taken back yet, and a browser short of memory takes it back sooner. A first visit on a very fast connection may
so still have a high point of its own without the tool; the other session's new runs will say. Its own first word,
as the orchestrator passed it on: without the tool a small test page peaks at 127 MB and falls back to 25 MB.

**An older number has the same fault (the review's point).** The 667 MB "a minute into a game" of
`docs/research/idle-memory-growth.md` (12 December), which sections 3 to 5 use, comes from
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
engine's memory; `docs/research/2026-12-26-stop-experiments/README.md`). They were written before that document was
pushed; what it answers is marked.

| Run | What | Answers | State |
|---|---|---|---|
| A1 to A3 | A small, a middle and the largest save loaded, then a minute alone | The working files by save size, the load's copies (section 6); what the tab holds a minute after a load (section 4) | under way (later visits, nothing downloaded); the sizes for 149 MB are above |
| B1, B2 | The largest save loaded with 3 and with 1 piece kept | Whether a smaller cache makes the game read more (section 4) | the peak with 3 is above; the reads open |
| C1, C2 | A new game with changing rules, as usual and with `RECOMP_CLUB_RECORDS=off` | The 115 MB (section 7) | under way |
| D | The middle save, 7 game days, a save | What a week touches of the working files (section 6); a save's seconds and peak (section 8) | under way |

**Results of the open runs:** not back when this was written. They are added here when they come, with its author's
word on whether a browser without the tool gives the same.

## 13. Where this may be wrong

1. **The tabs of the fast group do die, and Chrome on those phones sends no report.** Then memory on phones matters
   more than sections 1 and 2 say, and experiments 4 and 2 move up. The fixed count (order 1) and the two numbers
   (order 3) tell.
2. **The stand-in numbers do not carry to a phone or to the real game.** The read cache and the growth of files were
   measured with the real code and made-up bytes on a computer; the looks on a made-up save. The times are a
   computer's. One number of mine was wrong in just this way: I took the working files to be about twice the save,
   from an older note, until the real run showed 118 MB for a save of 149 MB (section 6). The open runs give the real
   game's.
3. **The 115 MB is held by something else.** The sizes fit and the merge is the only code of this project that reads
   the database at a new game beside the game's own load, but it is proved only by run C.
4. **Chrome on Android locks this site for some players**, and their heap numbers are exact. Counted since by
   yesterday's session: 123 of the 127 Android reports are steps, four of two reporters are exact, and a player who is
   signed in got steps all the same (section 2). A value that is not a step is exact, so each report tells which
   kind it has; what makes Chrome lock the site for those two is not known.
5. **A save changes the game** (section 8, point 7). Then Auto Save on by default is not "the same game" for players
   and needs Max's judgement before anything else.
6. **The real game's numbers are another session's, and a part of them fell on the day** (section 12). I had passed
   the fallen ones on, and had explained one phone's heap of 527 MB with them; both are taken back. The ones the six
   verdicts use are later visits with nothing downloaded, which their author expects to stand and is checking. If
   they fall too, verdicts 2, 4 and 5 keep their direction from the code and the stand-ins and lose their sizes.

## Needs the owner

Nothing here takes anything away from a player. These need a yes, each as one sentence:

1. **"Put the fixed count of sudden stops on the live site now, as a small change of its own; everything else on the
   preview stays on the preview."** (Yesterday's first point; the live page still has the old count. It is not a
   promote: section 10, under the table.)
2. **"The page may send two more numbers with what it already sends when you allowed the statistics: how much memory
   the game's working files take in the tab, and how much its read cache, in MB."** With yesterday's numbers for every
   visit, the sentence of `web/privacy.html:47-48` would end: "… and how each visit ended, whether the game ran as a
   tab or as the installed app, of the saved game in play its size, its number of leagues, its season and its data
   set, and how much memory the game took in the tab." No name and no file name.
3. **"After the game stopped while it was on screen, the next start says in one line which save is the newest and
   from when, and offers it first. Club Legends first."** (It reverses "the player is told nothing" of 5 December for
   that line.)
4. **"New careers in the browser start with Auto Save about once a month of game time, into the Auto Save file; a
   player can turn it off in the game."** Max is asked too: it changes a default of the original. And: may the Auto
   Save file come to Club Legends before 23 January?
5. Only if wanted, and I advise against it now: **"Ask one player who has many stops to play one week with the test
   address `?engine=asyncify`."**

No yes is needed for order 5 and 6 (the 115 MB, the read cache, room for the working files): a player sees nothing of
them. They touch the engine and saves, so they are for the preview first unless the orchestrator decides otherwise.

Order 2 asks nothing of the owner yet: the measurement it would rest on is being made again (section 12).

## How it was measured

`docs/research/2026-12-26-stop-experiments/` (its README says how to run each): `jsheap_steps.mjs` (section 2),
`background_look.mjs` (section 3), `vault_pieces.mjs` (section 4), `growth_copies.mjs` (section 6), `events_needed.mjs`
(section 9), `inspector_copies.mjs` and `probe.js` (section 12). All on Chromium 159.0.8154.112 in a Linux container,
with stand-in data. The numbers marked "the other session" are that session's, with the real engine, and were read, not
run again. The table of section 9 is an exact binomial count. No check of the repository was run: no file of the product
is changed.
