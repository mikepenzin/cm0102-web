# The tab's memory in the first minute, with the real engine

26 December 2026. Measurements and proposals only: nothing here is built. Branch `claude/first-minute-memory`, docs only.
It answers section 7, runs 1 and 2, of `docs/research/2026-12-25-sudden-stops-causes.md` (branch
`claude/sudden-stops-causes`): five of that week's seven certain crashes came in the first minute of a visit.

**[M]** measured here, **[R]** read in the code, **[S]** supposed. Line numbers are of main at `ddb499bd`, which is also the
commit of both engines and of the page.

## In short

1. **The highest point is the first visit's download, not the engine's start and not the save.** On a first visit the
   tab reaches 680 MB at 12 MB a second, and 850 to 1,060 MB on a very fast connection. A later visit's start stays at
   250 MB. **[M]**
2. **What makes it: the page reads each large game file twice at once**, one copy for the browser's cache and one only to
   move the progress bar (`cache.put(url, r.clone())`, `web/loader.js` `oneFile`). About 380 MB of it stays in the tab after
   the download, and neither a forced collection nor the browser's own signal of low memory frees it. **[M]**
3. **Cloud saves that come in at the start are the second cause.** Each save of 142 MB leaves about 200 MB of used-up pieces
   until the browser collects them. Four of them in a row took the JavaScript heap to 578 MB and the tab to 846 MB. Player
   C, who has Cloud Saves, crashed with 527 MB of JavaScript heap. **[M]**, that it is the same cause **[S]**.
4. **Opening a save is moderate**: (still being measured). Most of it is the work files that the
   game unpacks from the save, and the game's own memory. **[M]**
5. **A browser without JSPI is worst**: it plays the Asyncify engine with every game file in memory. 1,350 to 1,430 MB on
   a fast first visit, and as much when it opens a save of 149 MB. **[M]**
6. **A limit of 4 or 2 GB for the whole browser ended no run**, in either engine. The first visit begins to die at
   900 MB, and a browser without JSPI at 1,500 MB. So the memory of the page alone does not explain a crash on a computer of
   16 or 32 GB. **[M]** It can on a device whose memory is full of other things. **[S]**
7. **What would lower the peak most:** store the large files without the second copy. The tab goes from 680 to 250 MB.
   But about 230 MB of that moves into the browser's own process, so the whole browser goes from 800 to 617 MB. **[M]**

## What was run

- `docs/research/2026-12-26-first-minute-memory/first_minute.mjs` (its head lists every switch): the real page and server,
  both engines built from `ddb499bd`, Chromium 159 on Linux without a window, a profile on disk. Every 100 ms the memory of
  each Chromium process that nothing can take back (anonymous and shared memory, `/proc`). "Tab" is the page's process,
  "browser" all of Chromium's processes together.
- The limits: `capped.sh` of the sudden stops' research. The limit holds for the whole browser **and** the test's own
  server and script (about 150 MB **[S]**).
- `memory.mjs` was not used: it measures a stand-in's memory block, and here the real engine runs.
- The saves are my own test games: 38 MB (France and England, 2025), 149 MB (every league, every player loaded, 2025)
  and (still being measured) (the same game, 400 days later).
- Times are from the click on Start (a first visit) or from the page's start.

## 1. The peaks without a limit

| What | JSPI: tab | JSPI: browser | Asyncify: tab | Asyncify: browser |
|---|---|---|---|---|
| First visit, 12 MB a second (3 runs, 1 run) | 679 to 682 | 798 to 803 | 679 | 801 |
| First visit, no limit on the speed (5 runs, 4 runs) | 852 to 1,057 | 939 to 1,141 | 610 to 1,091 | 695 to 1,176 |
| A later visit, to the start screen | 249 | 385 | 257 | 389 |
| A new game (England, 2001) | 722 to 733 | 863 to 874 | 743 | 886 |
| Opens a save of 38 MB (3 runs, 2 runs) | 434 to 447 | 578 to 605 | 468 to 474 | 611 to 615 |
| Opens a save of 149 MB (2 runs) | 649 to 658 | 790 to 799 | 678 to 693 | 820 to 834 |
(still being measured)
| First visit, signed in, one cloud save of 142 MB comes (40 MB a second) | 882 | 1,166 | | |
| Later visit, four cloud saves of 142 MB come | 846 | 1,379 | | |

MB. An Android phone's emulation gave the same on a first visit (656 MB, browser 750). The two engines differ by 10 to 40 MB:
which engine plays does not matter, how the files are read does:

| A browser without JSPI (Asyncify, the files in memory) | tab | browser |
|---|---|---|
| First visit, no limit on the speed (3 runs) | 1,346 to 1,427 | 1,428 to 1,510 |
| A later visit, to the start screen | 713 | 841 |
| Opens a save of 149 MB | 1,436 | 1,642 |

`readsFromCache` (`web/engine.js:54`) gives those browsers every file in memory, unless it is a WebKit browser, Firefox or a
device that says 2 GB or less. **[R]**

## 2. What makes each peak

**The engine's compile: little, and only on a fast connection.** A later visit with the browser's compiled code taken away
had the same 249 MB. The trial compile beside the download (`engineCompiles`, `web/loader.js:3237`) changes nothing at
12 MB a second (682 with it, 683 without). Without a limit on the speed the runs without it were lower (578, 671 and 866
against 902, 972 and 1,057), with a wide spread. **[M]**

**The engine's memory of 896 MB: only what is written counts.** 46 MB at the start screen, 102 MB with the 38 MB save,
226 MB with the 149 MB save, 262 MB in a new game. This is Linux; Windows counts the whole block
(`docs/web-port/memory-reserve.md`), so add up to 850 MB there. **[M] [R]**

**The download (first visit).** With the files stored without the second reading (`PATCH=noclone`), all 764 files were in
the cache, each with its full size, and the next visit fetched nothing:

| First visit | tab | browser | tab at the end |
|---|---|---|---|
| As now, 12 MB a second | 679, 681, 682 | 798, 803, 801 | 672 to 682 |
| Without the second reading | 250, 251, 252 | 611, 616, 617 | 245 to 251 |
| As now, no limit on the speed | 852 to 1,057 | 939 to 1,141 | 426 to 437 |
| Without the second reading | 275, 333 | 650, 662 | 267 |
| One connection in place of six, 12 MB a second | 637 | 757 | 636 |

- The browser's own process then holds about 230 MB more (264 in place of 21 to 36), close to the size of the largest
  file, `language.ldb` (204 MB). **[M]**, that it is this file **[S]**.
- After the download Chromium's own count says 377 MB in the tab is in use (`partition_alloc`), also after a forced
  collection and its low-memory signal. So it is not garbage. Which part of Chromium holds it was not looked for. **[M]**
- **When the browser's cache refuses a file** the page keeps it in memory for the visit: seen here by chance, when this
  machine's disk was nearly full. `language.ldb` was then 219 MB of JavaScript heap for the whole visit, and the tab had
  890 MB. **[M]** The browser said it had used 287 of 11,025 MB, so its own numbers do not show the reason.

**The cloud saves.** Each comes unpacked in pieces of 4 MB and goes into the storage (`adoptStream`, `web/vault.js`), as
designed: the save is never whole in the page. But the used-up pieces and the stream's own small buffers wait for the
browser's collection: the JavaScript heap stood at 34, 233 and 430 MB as the first two saves came, was 578 MB at its
highest, and then fell to 21. At 12 MB a second it reached 284 MB. **[M]** This is the only case here that gave a
JavaScript heap like player C's 527 MB. I found **nothing that gives the 1,561 MB** of the Windows computer with 16 GB.

**Opening a save.** The save itself is read in pieces of 4 MB, 12 of which are kept (48 MB). The game unpacks it into work
files, which the engine's file system holds in the page's memory: 118 MB for the 149 MB save (the players' statistics
73, the matches' 35), and 19 MB of language files. With the game's own memory (180 MB more) that is the step from 250 to
650 MB. A forced collection gave back 44 MB, so the rest is in use. Keeping 3 pieces in place of 12 did not lower the peak
(696 and 697 against 649 and 658). **[M]**

**The vault's copy** of a save the game writes was not measured: none is written in the first minute.

## 3. With a limit on the whole browser

"Ends" means the system killed the tab. Every "plays on" is one run, except where a number of runs is given.

| Limit | First visit | First visit, one cloud save | First visit, no JSPI | Opens 38 MB | Opens 149 MB | New game |
|---|---|---|---|---|---|---|
| 4,000 MB | plays on | plays on | plays on | | plays on | |
| 2,000 MB | plays on | plays on | plays on | | plays on | |
| 1,000 MB | plays on (4 of 4) | **ends** | **ends** | | plays on | |
| 900 MB | plays on 2 of 3 | **ends** | | | | **ends** |
| 800 MB | **ends** | | **ends** | | **ends** | **ends** |
| 700 MB | | | | plays on | | |
| 600 MB | **ends** | | | **ends** | **ends** | |

- The Asyncify engine did the same as JSPI: first visit and the 149 MB save play on at 1,000 MB and end at 800.
- (still being measured)
- A browser without JSPI opens the 149 MB save at 4,000 and 2,000 MB (1,923 held) and **ends at 1,500**, before the start
  screen. That is the class of the Chromebooks with Chrome 103. **[M]**, the match with them **[S]**.
- Without the second reading the first visit played on at 900 MB in 3 of 3 runs, and at 1,000 in 3 of 3; at 800, 700, 600
  and 500 MB it still ended. So under a limit on the whole browser it helps a little, not a lot. **[M]** Where the system
  looks at the tab's own size, as iOS does, it would help much more. **[S]**

These are limits on what the game's browser may hold. A real device of 2 GB also holds its system and other apps, so the
room left for the browser there can well be under 1,000 MB. **[S]**

## 4. What would lower the peak, in order

| | Change | What it gives | Risk |
|---|---|---|---|
| 1 | **Store the large files without the second reading** (`cache.put(url, r)`), with the progress from elsewhere | First visit: tab 680 to 250 MB, browser 800 to 617 MB. **[M]** | The bar moves file by file; `language.ldb` is 40% of the bytes, so it would stand still for long. A player would see that, so it needs the owner's word or another source for the bar. A cut transfer must still be noticed: the size is now counted while reading, and would have to be checked in the cache afterwards. Not tried in WebKit or Firefox. |
| 2 | **Browsers without JSPI read the files from the cache too** (`CM_ASYNCIFY_READS=all`, a server setting that exists) | Their first visit at 40 MB a second from about 1,100 to 660 MB, a later one from 713 to 257 MB, a 149 MB save from 1,436 to 693. **[M]** | No code. Their game then waits for the cache at each first read, on old and slow devices; the speed was not measured. It is why the setting stands at `webkit`. |
| 3 | **Cloud saves unpacked in a worker** that is ended after each save, so its buffers go at once | Up to 600 MB while several saves come. **[S]**, not tried | It touches the way saves come in: a full review, and the checks of the vault and the cloud. |
| 4 | **The game's work files out of the page's memory** | At most 118 MB with a 149 MB save. **[M]** | High: the game writes them all the time, and a mistake there costs a save. Not worth it now. |

Not worth doing for memory: no trial compile (nothing at a normal speed), fewer pieces kept (nothing), one connection
(45 MB less, twice the time). The heap stays where it is, and none of these asks for a change of the engine.

I would do 2 first, on the preview, with a look at the speed; then 1.

## 5. What this does not say

- Linux, no graphics card, no window. Windows counts the engine's whole block; a phone has its own rules for a tab; the
  graphics process is another size there. No Windows, phone, iPhone or Chromebook was measured.
- The five crashes of the first minute are **not reproduced**. Three were on Windows computers of 16 and 32 GB, where
  1 GB in a tab should not matter. For those, memory is not shown to be the cause.
- Runs 3 and 4 of the sudden stops' section 7 (how a visit ends, and 120 idle minutes) were not run.
