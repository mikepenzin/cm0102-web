# The tab's memory in the first minute, with the real engine

26 December 2026. Measurements and proposals; only the first proposal is built (section 1). Branch `claude/first-minute-memory`, docs only.
It answers section 7, runs 1 and 2, of `docs/research/2026-12-25-sudden-stops-causes.md`: five of that week's seven
certain crashes came in the first minute of a visit.

**[M]** measured here, **[R]** read in the code, **[S]** supposed. Line numbers are of main at `ddb499bd`, which is also the
commit of both engines and of the page.

> **Corrected the same day.** The first version (`20977d9d`) said that a first visit takes 680 to 1,060 MB because the page
> reads each file twice. **That was wrong.** The test tool made it: Playwright switches on Chromium's network inspector,
> which keeps copies of what a page downloads. Every run that downloads was done again in a plain Chromium
> (`BARE=1`). Withdrawn: all of the first version's numbers for first visits and for cloud saves, and the limits measured
> with them. This version has none of them.

## In short

1. **Loading a save can end the tab, and it is not memory.** Twice in 41 plain loads of a 38 MB save the tab died about
   7 seconds after the save had opened, at 440 to 480 MB and with no limit. Chromium ended it itself, because of the way the
   page joins the parts of a stored save. Section 1. **[M]**
2. **The first visit is small:** about 260 MB in the tab at 12 MB a second. Only a very fast connection (the whole download in
   about four seconds) gives a short peak of 840 to 1,120 MB. **[M]**
3. **Opening a save is the ordinary peak:** 440 to 560 MB for a save of 38 MB, 770 to 820 for 149 MB, 820 for 218 MB. A
   new game: 590 to 660. **[M]**
4. **A browser without JSPI is worst:** 780 MB at the start of a later visit, 1,580 when it opens a save of 149 MB. **[M]**
5. **Cloud saves that come in at the start:** four of 142 MB took the tab to 630 MB, 370 of it JavaScript heap. **[M]**
6. **A limit of 2 GB for the whole browser ended no run with JSPI or with Asyncify as we serve it.** At 1 GB a save of 218 MB
   and a new game end; a browser without JSPI ends at 2 GB with the 218 MB save. **[M]**
7. **What would lower memory:** the club records' reading at a new game (about 115 MB), the files of browsers without JSPI
   from the cache (about 500 MB). Section 5.
8. **Not reproduced:** the 1,561 MB of JavaScript heap of the Windows computer with 16 GB. The highest here was 490 MB.

## 1. The tab that Chromium ends after a load

**What was seen [M].** 41 loads of the 38 MB save in a plain Chromium 159.0.8154.112 on Linux, no limit. Two tabs died, 46.65
and 46.75 s after the start, both about 7 s after the save was open. The second run kept the browser's own output:

    Terminating render process for bad Mojo message: Received bad user message: Bad blob references in BlobRegistry::Register

The first run kept no output; that it is the same is supposed from the same moment. In another run every use of a Blob
was logged. What the page does then: it writes the settings and language files (about 20 MB) into the storage, and the Career diary
reads the save (`web/diarybook.js:140`). That read joins the save's 4 MB parts: `new Blob(parts)`, `web/vault.js:251`.

**Why [R], from Chromium 159.0.8154.112's source.**

- `storage/browser/blob/blob_registry_impl.cc:334-341`: a join is refused as a forged message, and the tab is ended, when
  one of the parts is not in the browser's list of Blobs at that moment.
- `content/browser/indexed_db/instance/blob_reader.cc`: the browser has one reader for each stored part, with one fixed id.
  When the page's last handle to the part is gone (collected as garbage), the reader takes the id off the list
  (`OnMojoDisconnect`), but lives on while something else, such as an older joined Blob, still uses it. The next read puts the
  same id on the list again (`AddReceiver`, `BindRegistryBlob`).
- `storage/browser/blob/blob_storage_context.cc:652-659`: an id that is still on the list is not put there again.

So a read in the instant after a collection can find the old entry (nothing is added), the old entry then goes, and the join
finds no entry. That this is the order of the messages is my reading of the source: the messages themselves were not seen. **[S]**

**A small page that does only this [M]** (`2026-12-26-first-minute-memory/blob_join.mjs`, nothing of the game in it: 10 stored
parts, read again and again, a collection forced close to each read, 45 s a run):

| How the parts are used | Tabs ended |
|---|---|
| joined, as the vault does now | 8 of 10 runs |
| joined, while the page keeps a handle to every part | 0 of 5 (51,000 reads) |
| read one by one, never joined | 0 of 4 (31,000 reads) |

Without the forced collection it did not happen in thousands of reads, and 22,000 repeated reads in one running game did not do it
either: it is a matter of the moment. How many of the players' crashes are this one is not known. **The Career diary is
not on the live site**: what that means is below.

### Later the same day: how often, where, and the fix

**The fix that is built** (`claude/save-parts-held`; the same for the live site's code on `claude/save-parts-held-live`): in browsers
made from Chromium no Blob is made from a stored one, but for a download and a zip. `web/partsfile.js` gives the game, the start
and every reader of the page a file that reads each part whole through its own handle, or its first bytes through its own stream, and
cuts in memory. The walk at the start leaves the parts out. Safari and Firefox read as before. The first fix, **holding the handles of
the parts, is withdrawn**: it covered the reads in a running page, not the start (below), and kept a deleted save's room while
another tab had read it.

**The real page [M]**, plain Chromium 159, the 38 MB save, one load a visit, 11 s watched after it. Three visits ran at a time on
four processors, beside other tests, so the machine was busier than for the 41 loads above; the two versions took turns.

| Code | Loads | Ended by Chromium |
|---|---|---|
| main's page (`ddb499bd`, with the Career diary) | 102 | **9**, each 7 to 8 s after the load |
| the same with the handles held (withdrawn) | 102 | **0** |
| main's page again, later that day | 60 | 0 |
| the same with the fix as built, in turns with it | 60 | 0 |
| the live site's page and engine (`2ded988b`) | 51 | 0 |
| the same with the handles held (withdrawn) | 51 | 0 |

So on the live site's code no ordinary load ended; with 51 loads a rate of up to about 6 in 100 could still hide.

The last two rows took turns with each other. Main's page did not end either that time, so they say nothing about the crash; they are
for the memory. The tab's peak, median: 548 MB on main's page (441 to 614), 562 with the fix as built (445 to 628); the JavaScript heap 261 in both.

**The start with many stored saves [M].** The start's check joined each stored save once, and that alone can end the tab when the
machine is busy. The stop experiments' `vault_start.mjs` (the site's own `vault.js`, 60 made-up saves of 25 small parts, up to five runs
at once or four busy workers in the page), and `web/test/keptread-check.mjs` and the review's script, which force a collection:

| Code | `vault_start.mjs`, nothing forced | Forced collection |
|---|---|---|
| main and live | 15 of 20 runs (their session); live 2 of 2 here | ended, all four cases of the check |
| the handles held (withdrawn) | 17 of 20 (their session), 8 of 10 (the review); 0 of 12 here | ended after 0 and 6 starts |
| the fix as built, both branches | **0 of 52 runs**, about 4,000 starts (the last 4 on the final heads, in turns with main and live, which ended in 3 of 4) | 0 of 12 runs of the review's script (about 4,500 starts); the check all ok |

The fault depends on the moment: in our runs of five at once the withdrawn code did not end either (0 of 10), so those zeros say
little by themselves. The forced runs separate the two every time.

**The real page of the live site with many stored saves [M]:** 27 real test saves in 4 MB parts (one of 38 MB, 20 of 118, 6 of 218; 3.7 GB),
plain Chromium, both storage forms, Chromium's log read each time. **No start of the live code ended:** 0 of 90 starts by reload in the same
tab and 0 of 6 in a new browser; on a machine with every processor busy 0 of 25 in a new browser and 0 of 34 by reload (and 70 more reloads
that came before the start was done). So the crash of the players AF, Q and C at a start was **not** seen in the real page; the small page
shows that the start's code can do it, not that it did. The start itself is shorter with the fix, as its walk no longer fetches
the parts: with these 27 saves 7.2 s against 10.4 s on the busy machine (median of 10 and 25), 3.8 against 6.0 on a quieter one (6 each). That was before the start looked at every part (next).

**A save that the browser lost [M].** A part's own stream says only "network error" for a file that is gone, and ends early for one cut
short; so the first form of the fix took a lost save for a good one (review C594). Now the start names a save as lost whichever part's file is
gone; main does it for the first part alone. The start looks at the first part of every save and at the others for a second at most; the game's
open looks at all of a save's. A part cut short is told when it is read, never as fewer bytes. What it costs, the vault's step of the start:
60 saves of 25 small parts 0.69 s against 0.30 on main; 24 saves of 100 MB 0.29 against 0.12.
**Not to be used:** a request for a range (`Range`) of the URL of a stored Blob whose file is gone closed the whole browser, both storage
forms (`RANGE=1 miss.mjs`; Chromium 159). Reading a joined Blob with a part cut to 1 MB or less never came back.

**The real page and engine, one round on each branch [M]** (`realround.mjs`, `rr.sh`): a real save uploaded, opened, a day played, saved by the
game, downloaded, uploaded again, reloaded, Download all: the same bytes each time. One part's file taken away: the next start names the
save, with Remove and an upload as the ways out, and the others stay.


**The live site [M] [R].** It has the same fault: its own `vault.js`, read again and again with a forced collection
(now `web/test/keptread-check.mjs`), was ended in 9 of 9 runs within 7 s. It has no diary, so in a visit it reads a save again
less often: at the start (each save's first byte), 20 s later for the year ledger (only a save that is new or
changed), when the game reads it, a while after each save of the game (the year ledger; with Cloud Saves also the fingerprint and
the upload), and when the player opens Squad Hub, Season review, the year card, a download or a report. Those after a save
and those a player opens were not run in the real page.

**The small page, wider [M]** (`blob_join2.mjs`: who reads, who holds; 45 to 120 s a run). "Old store" is the storage format most
players have (LevelDB with files), "new store" the one Chromium 159 gives a new profile (SQLite). The fault is in both.

| | Nothing held | Held |
|---|---|---|
| Joined in the page | ended, both stores | lived, both |
| A part only cut, never joined | ended, both stores (4 and 11 s) | lived |
| Read in a worker | ended, both stores (5 and 23 s) | lived |
| Two tabs | old store: ended once at 78 s; new store: lived | lived, also when only one of the tabs holds |
| A save of a single part | lived, 31,000 reads: not seen, not proved safe | (held all the same) |

So it is not enough to stop joining: a cut can end the tab too. **A part read whole through its own handle, or its own stream, never did**,
in this session's runs or in the stop experiments' (`docs/research/2026-12-26-stop-experiments.md`). That is what the fix does.

**Versions [M].** Chromium 137 (the first with JSPI): ended without holding (joined 1 of 3 runs, cut 2 of 3, worker 1 of 1),
lived with it. Chromium 120: not seen in about 34,000 reads without holding (three runs that read nothing are left out). 113: the small page did not run there. The
fault is in how the browser reads its storage, not in the engine: an Asyncify engine whose saves are in the vault reads them the same
way. Most Chromium browsers on Asyncify do not (their saves come into memory, `CM_ASYNCIFY_READS`).

**What is left.** A download, "Download all" and its zip still join (the player asks for each; a rare moment). A large save that an older
page stored whole, not in parts, is still cut. "Download all" on the move card (`web/move.js`) too.

**Room on the disk [M].** With the fix as built nothing is held: a replaced or removed save's room is back within a second of the next
write, also with a second tab open that read it for the year story (main: 29 s, and not within 40 s). What follows is of the withdrawn holding. The held handles wait in a message channel that nobody reads. Closing it gives a replaced or
removed save's room back exactly as main does (9 s and 13 s after, 5 of 5 runs each); the same handles in a plain list kept
the deleted files for the whole 80 s watched, 5 of 5. In a page that writes nothing Chromium can keep the files of a removed save
for over 80 s by itself, on main as well. **Cost:** about 30 KB of the browser's own memory and 3 KB of the tab's for each 4 MB
part (71 MB for 2,400 parts, 9.6 GB of saves read in one visit), no measurable time.

## 2. What was run

- `first_minute.mjs` (its head lists every switch): the real page and server, both engines built from `ddb499bd`, Chromium
  159 on Linux without a window, a profile on disk. Every 100 ms the memory of each Chromium process that nothing can
  take back (anonymous and shared memory, `/proc`). "Tab" is the page's process, "browser" all of them together.
- Limits: `capped.sh` of the sudden stops' research, over the whole browser **and** the test's server (about 150 MB **[S]**).
- `memory.mjs` was not used: it measures a stand-in's memory block, and here the real engine runs.
- My own test games: 38 MB (France, 2025), 118 MB (every league, every player loaded, 2003), 149 MB (every league, every player loaded,
  2025), 218 MB (the 149 MB game played on to August 2026).
- Runs marked (P) had Playwright. They download nothing, and plain runs beside them agree within the spread.

## 3. The peaks without a limit

| What | JSPI: tab | Asyncify: tab |
|---|---|---|
| First visit, 12 MB a second | 258, 262 | 261 |
| First visit, 40 MB a second | 327 | |
| First visit, 100 MB a second | 345, 448 | |
| First visit, no limit on the speed (about 4 s) | 837, 965, 1,119 | |
| A later visit, to the start screen | 252 | 257 (P) |
| A new game (England, 2001) | 592, 606, 614, 659 | 743 to 754 (P) |
| Opens 38 MB | 438 to 555 (40 runs) | 468 to 474 (P) |
| Opens 149 MB | 773, 779, 795, 817 | 787 |
| Opens 218 MB | 819, 820 | 842, 849 |
| First visit, signed in, one cloud save of 142 MB | 532 | |
| Later visit, four cloud saves of 142 MB | 627, 630 | |

MB. After a fast first visit the tab falls back to 250 to 290 MB. A new game with Playwright was 722 to 733: about 100 more than
plain, not explained. The cloud saves came from a store on the same machine, as fast as it can.

| A browser without JSPI (Asyncify, the files in memory) | tab |
|---|---|
| First visit, 12 MB a second | 710 |
| First visit, no limit on the speed | 1,535 |
| A later visit, to the start screen | 778 |
| Opens 149 MB | 1,577 |

**What makes the peak of a load.** Of the 218 MB save's (JavaScript heap at most 414 MB): the game's work files, which the engine's
file system keeps in the page's memory, 151 MB (room for 170); language files 18; the pieces of the save kept for reading 40; the game's own memory
217, growing to 313 as the game plays on. **[M]** The rest of the JavaScript heap is garbage that waits for a collection, which is why equal
runs differ by 100 MB.

- The work files grow in steps, each a copy: 297 times and 1,225 MB of copying for that save, 80 times and 352 MB for the 38 MB one.
  The largest single step holds 197 MB at once (old and new). **[M]**
- 12, 3 or 1 kept pieces: 40, 8 or 0 MB held, and **no lower peak** (tab 860, 866, 975). With 1 piece the same bytes are read over and over
  (2,348 MB in place of 256) and the load takes about 2 s longer. **[M]**
- The engine's compile: nothing to see at a normal speed. The 896 MB block costs only what is written, on Linux; Windows counts all
  of it (`docs/web-port/memory-reserve.md`). **[M] [R]**

**What makes a new game's peak.** The club records (`src/recomp_rt/win/season_records.c`) read the whole database and build whole
new copies beside it. It is freed, but the engine's own heap never gets smaller: 177 MB with them, 61 without
(`RECOMP_CLUB_RECORDS=off`). The tab ended at 694 against 577 MB. **[M]**

**Built (`claude/new-game-memory`).** The large files stay on disk and the merged ones are read from parts
(`docs/research/2026-10-19-club-records.md`, "Memory"). Whole new games in Chromium with Changing rules, the engine of main against
the new one, in turns **[M]**:

| | Rounds | Tab at most, before | after | At the end, before | after |
|---|---|---|---|---|---|
| 2001/02, JSPI | 2 | 739 and 741 MB | 674 and 674 | 706 and 708 | 641 and 640 |
| 2001/02, Asyncify, files from the cache | 2 | 780 and 782 | 711 and 711 | 730 and 732 | 670 and 671 |
| 2010/11 (squads), JSPI | 1 | 750 | 708 | 724 | 682 |

40 to 70 MB less for as long as the game runs. With the game files in the page's memory (an engine the page does not know, three more pairs) it was
100 to 120 MB. The difference is in the page: its JavaScript heap is about 40 MB higher after the change where the files come from the
cache. The game now reads the merged `staff.dat` through the page's store of the pieces read last (at most 48 MB, `vault.js`
KEEP_PIECES), which row 4 of the table in section 5 would empty; how much of the 40 MB that store holds was not measured by itself.

**Saving.** The 118 MB save, 7 days of holiday, then a save of 116 MB: 1.7 s. The tab went from 644 to 777 MB and was back at 643
a minute later. The new save is 217 MB of files in the page's memory at its highest, with the work files, until it is stored. **[M]**

## 4. With a limit on the whole browser

| Limit | First visit, 40 MB a second | the same, no JSPI | Opens 149 MB (P) | Opens 218 MB | Opens 218 MB, no JSPI | New game (P) |
|---|---|---|---|---|---|---|
| 4,000 MB | | | plays on | plays on | plays on | plays on |
| 2,000 MB | | | plays on | plays on | **ends** | plays on |
| 1,000 MB | plays on | **ends** | plays on | **ends** | | **ends** (Asyncify: plays on) |
| 800 MB | plays on | **ends** | **ends** | | | **ends** |
| 700 MB | plays on | | | | | |
| 600 MB | **ends** | | | | | |

One run each. Asyncify as we serve it did the same as JSPI, but for the one cell. The 38 MB save (P) plays on at 700 and ends at 600. A first visit with one cloud save
ends at 1,000. A real device of 2 GB also holds its system and other apps, so the room for the browser there can be under 1,000 MB. **[S]**

## 5. What to do, in order

| | Change | What it gives | Risk |
|---|---|---|---|
| 1 | **Make no Blob from a stored one** (section 1): built, `claude/save-parts-held` | The crash after a load and at a start. Not memory. A shorter start with many saves. | It touches how saves are read. |
| 2 | **The club records without two whole copies**: built, `claude/new-game-memory` | 40 to 70 MB of every new game, for as long as it runs | Engine code. The merged files must stay byte for byte the same. |
| 3 | **Browsers without JSPI read the files from the cache too** (`CM_ASYNCIFY_READS=all`, a server setting that exists) | About 500 MB at the start | No code, but each first read then waits for the cache, on old and slow devices. The speed is not measured yet. |
| 4 | **Room at once for the work files; the read store emptied after a load** | 40 MB less after a load, fewer copies. The peak: at most about 35 MB. | Small gain. |
| 5 | **The used-up pieces of cloud saves** | Up to about 300 MB while several saves come. **[S]** | How saves come in: a full review. |

**No longer proposed: storing the large files without the second reading.** At normal speeds it changes nothing (258 and 262 against
263 and 263). At 100 MB a second: 317 and 367 against 345 and 448.

### Row 3 measured: game files from the cache in a browser without JSPI [M]

`speed.sh`, `sp.py`: Chromium with JSPI taken away, live's code, a later visit, a 118 MB save that is on holiday, seven game days and the save at
their end. One run at a time, the two ways in turns. "Slowed": the page's own thread five times slower. None of the ten runs ended.

| | Memory (live) | Cache (`all`) | Memory, slowed | Cache, slowed |
|---|---|---|---|---|
| Runs | 3 | 3 | 2 | 2 |
| Visit to the start screen, s | 22.5 to 23.8 | 22.0 to 22.4 | 41.0, 41.3 | 44.7, 44.6 |
| Loading the save, s | 2.7 to 3.5 | 2.7 to 3.1 | 17.5, 19.3 | 25.7, 33.4 |
| Seven days with the save, s | 233 to 278 | 234 to 238 | 1,809, 1,640 | 1,539, 1,780 |
| The save alone, s | 2.8 to 2.9 | 2.4 to 2.9 | 24.4, 20.0 | 15.6, 16.2 |
| The tab at most, MB | 1,835 to 1,847 | 807 to 811 | 1,900, 1,857 | 863, 863 |
| All processes at most, MB | 1,945 to 1,956 | 1,035 to 1,037 | 2,005, 1,962 | 1,076, 1,090 |

**Which browsers the setting changes** (`web/engine.js` `readsFromCache`, `pickEngine`): Chromium browsers without JSPI (Chrome and Edge before 137) on
a device that does not tell 2 GB of memory or less. Not Safari, iPhones, iPads or Firefox: they read from the cache with `webkit`, today's setting, already.
Firefox does although version 162 has JSPI: it gets the Asyncify build, marked `firefox`, on purpose.

**Real browsers [M]** (`ff.sh`; main's page and engine of 26 December 2026; one round each). A round: a first visit, a later one, a 118 MB save put in,
loaded, seven game days and a save, then a new start that loads the new save. Every stored save read whole, with the same print as before; none lost.

| The tab at most, MB | Firefox 162, `webkit` | Firefox 162, `all` | Chrome 136, `webkit` | Chrome 136, `all` |
|---|---|---|---|---|
| First visit | 522 | 510 | 1,256 | 851 |
| Later visit, start | 399 | 402 | 968 | 384 |
| The save loaded, a week, a save | 1,038 | 1,061 | 1,930 | 986 |
| Load click to game, s | 3.4 | 3.5 | 2.6 | 2.8 |

With `all` the saves stay in the browser's storage as with JSPI, so an older Chrome then reads them the way that could end the tab (section 1): the
fix for that goes first (in main since 1d4b30b3). Not measured: a slow disk.

**Little free disk space [M]** (`put.mjs`, Chrome 136 and 159, one run a step on 159): with 6 GB free or more the cache kept a file of 195 MB, with 4 GB none of
100 MB or more. The page then says "the browser's cache did not keep it", holds that file in memory and downloads it at every visit (195 MB, `language.ldb`).
So it is for any Chromium browser, with JSPI too. How many players this meets is not known.

## 6. What this does not say

- Linux, no graphics card, no window. No Windows, phone, iPhone or Chromebook was measured.
- Runs 3 and 4 of the sudden stops' section 7 (how a visit ends, 120 idle minutes) were not run.
- Changing rules on and off after a season and while saving: being measured, to be added here.
