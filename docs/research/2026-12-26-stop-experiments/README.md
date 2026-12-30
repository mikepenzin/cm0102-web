# The scripts behind `docs/research/2026-12-26-stop-experiments.md`

Throwaway measuring scripts, not product code. None changes anything in `web/` or in a save. Each needs Playwright
(`NODE_PATH=$(npm root -g)`) and ends in under a minute (`crash_report_note.mjs` in 75 s at most, `start_reload.mjs` and
`vault_start.mjs` in the seconds given); `events_needed.mjs` is plain Node. All but `probe.js` need no game files: they
use made-up bytes or a stand-in save (random numbers in a save's layout), so they say what the browser does, not what a
phone or the game does.

| Script | What it answers | Run |
|---|---|---|
| `jsheap_steps.mjs` | Is the "JavaScript heap" of the memory breadcrumb a real number? Chrome's steps, and the same page locked and not locked to its site | `node jsheap_steps.mjs 10 159 179 273 527 1561 180 116` |
| `vault_pieces.mjs` | Experiment 2: what the vault's read cache holds, and what fewer pieces cost in reads of the storage | `node vault_pieces.mjs 270 12,3,1` |
| `background_look.mjs` | Experiment 1: time, memory and stutter of the page's own reads of a save (year ledger, Career diary) and of the cloud upload's packing | `node ../2026-12-22-career-diary-measure/gen.mjs 10 /tmp/w.sav 270`, then `node background_look.mjs /tmp/w.sav` |
| `growth_copies.mjs` | Experiment 4, the smaller step: what it costs that working files grow inside the memory file system. Its files have the sizes that the real engine showed for a save of 149 MB. The order matters (the largest last is the worst case), and the stand-in is faster than the browser's collection, so its peak is the worst case | `node growth_copies.mjs`, and `node growth_copies.mjs 2 2 2 2 2 2 2 2 2 2 10 35 73` |
| `events_needed.mjs` | Section 9: how many certain crashes an experiment with two groups of players needs before a difference means something, asked in one direction and in both (an exact count) | `node events_needed.mjs` |
| `inspector_copies.mjs` | Section 12: does the test tool change what a tab holds? The same stand-in page in a Chromium started by Playwright and bare. Under Playwright what the page downloads stays in the tab (about 190 MB at most here, and only files under a size between 12 and 25 MB); what it reads from the browser's cache does not; bare, nothing stays | `node inspector_copies.mjs 40 5`, then `node inspector_copies.mjs` (8 files of 25 MB) |
| `crash_report_note.mjs` | Section 12: does Chrome's crash report say what the page was doing? A page of made-up bytes leaves words with `window.crashReport`, Chromium ends its tab (the join of stored parts), and a local https server prints the report as Chrome sent it. Needs `openssl` (a certificate for 127.0.0.1, made in a temporary folder and removed). A run may end without a kill: run it again. With `heap` the tab dies by itself instead, its JavaScript heap full (kept at 64 MB) | `node crash_report_note.mjs`, `node crash_report_note.mjs 40 heap` |
| `start_reload.mjs` | Sections 3 and 12: can the vault's own reads at a start end the tab, with no other reader? The page does at each load what the live site's vault does (a walk over every record, each file's record and first byte with a save's parts joined, then the game's open), on made-up bytes, and loads itself again. Chrome's crash report says at which step the tab was ended. Switches: a forced collection at one of four places (`GC=1`, `GCAT` = `probe`, `walk`, `each` or `open`), the time between it and the game's open (`GAP`), the saves checked first (`FIRST=1`); what was read before (`BLANK=1`: the page before leaves nothing; `WALK=keys`: the walk fetches no Blob; `SKIP0=1`: the check leaves out the save that the game then opens; `FRESH=1`: one start in each browser's life, the script launching a new browser on the same stored files for the next); what protects (`HOLD=1` handles kept, `NOJOIN=1` never joined); files stored whole (`OPEN` = `files`, `slices` or `streams`); with no collection forced, `CHURN=2` lets a timer make garbage so that the browser collects by itself, and `TRACEGC=1` counts its collections; the storage format (`STORE=old`: LevelDB, which Chromium's code gives by default; without it Playwright's Chromium 159 makes a new profile's storage in the newer format, SQLite; the last line names the one that ran); and `KEEPJOIN`, `DROP`, `ALLOC`, `SAVES`, `PARTS`, `SMALL`, `ERRLOG`, as the script's head says. Needs `openssl`, as `crash_report_note.mjs` | `GC=1 node start_reload.mjs 45 startopen`; `GC=1 GCAT=walk FIRST=1 BLANK=1 node start_reload.mjs 60 start`; with no collection forced: `TRACEGC=1 CHURN=2 SAVES=60 SMALL=0 FIRST=1 node start_reload.mjs 60 start`, and with a new browser for each start: `CHURN=2 SAVES=60 SMALL=0 FIRST=1 FRESH=1 WALK=keys node start_reload.mjs 60 start` (6 runs of 10 ended; with `STORE=old` 4 of 5); with `NOJOIN=1` all four stay up, in both storage formats |
| `vault_start.mjs` | Sections 3 and 12: the site's own vault code through a start, again and again, on made-up saves (60 saves of 25 parts by default): `createVault`, `open`, `mount`, from the `vault.js` of any version of the page (`WEB=<a web/ folder>`, by default this checkout's; for another commit, that commit's `web/*.js`, which are `vault.js` and what it imports, in a folder of their own: `git archive <commit> web \| tar -x --strip-components=1 -C <folder> --wildcards 'web/*.js'`). `FRESH=1`: each start in a newly launched browser on the same stored files; without it the page loads itself again. `CHURN=2` makes garbage; `STORE=old` as above; `BURN=n` starts n workers of the page that only count; `TIMES=1` says how long each start of the vault took. Saves of real size: `SAVES=27 PARTS=34 SZ=4194304` (3.85 GB of made-up bytes on the disk, 11 to 29 s to store, so give the run 130 s). Nothing is forced. **Run several at once, or with `BURN`:** alone on an idle machine no start ended a tab (1,433 starts); with five at once 15 runs of 20 did, and alone with `BURN=4` 3 of 3, also with 27 saves of real size (after 72, 106 and 169 starts; idle, none in 439). With the fix of `claude/save-parts-held` (ccab2b2e) no run ended | `WEB=<folder> STORE=old CHURN=2 FRESH=1 BURN=4 node vault_start.mjs 60` |
| `heap_after_reload.mjs` | Section 12: what `performance.memory` says at the start of a page that was loaded again in the same tab, after the page before kept 300 MB | `node heap_after_reload.mjs` |
| `probe.js` | For a run of the real engine: what the tab holds outside the engine's memory, at the moments that matter | below |

## Runs of the real engine (they need the game files)

`probe.js` is a page script. Two lines in any Playwright run of the page (after the run's own init scripts):

    await context.addInitScript({ path: '<this folder>/probe.js' });
    page.on('console', (m) => { const t = m.text(); if (t.startsWith('PROBE')) console.log(t); });

It then logs five lines by itself when the engine is up, when a game is in play (made or loaded), 30 s later, every two
minutes, when a save begins and 3 s after it ended:

1. the JavaScript heap now and its peak since the last row, the engine's memory, the guest heap, the engine's own heap,
   the size of the save loaded;
2. the files in memory by kind (working files `/user/*.tmp`, language files, saves, game files), each with its size
   and the room its array holds, and what is not in memory (the vault's placeholders);
3. the largest working files;
4. the vault's read cache (pieces and MB), and the reads of the browser's storage since the last row;
5. the working files since the last row: the 64 KB pages read and written (what a file layer on disk would have to
   keep in memory), and how often a file's room grew and how much was copied for it.

The JavaScript heap is exact only with `--enable-precise-memory-info` or in a tab locked to its site
(`jsheap_steps.mjs`).
The tab's process (RssAnon, its peak) comes from the run itself, at the same moments.

The runs asked for on 26 December 2026, each with the probe:

| # | Run | Note |
|---|---|---|
| A1 to A3 | Load a small save (30 to 40 MB), a middle one (about 100 MB) and the largest (270 MB or more), then leave the game alone for a minute | the PROBE rows "a game is in play" and "30 s after"; the tab's process before the load, its peak during the load, and a minute after |
| B1, B2 | The largest save again with the vault keeping 3 pieces, then 1: in `web/vault.js` of the folder the run serves, `const KEEP_PIECES = 12;` becomes 3 (then 1), and back after the run | line 4 of "a game is in play" (reads of the storage), the seconds from the click on Ok to the game on screen, against A3 |
| C1, C2 | A new game of England with changing rules on, as usual, and with `RECOMP_CLUB_RECORDS=off` in the engine's `ENV` (the test switch of `src/recomp_rt/win/season_records.c:1010`; it plays another game, so only for this number) | "own heap" in line 1 of "a game is in play" (176 MB against about 61 MB expected), the tab's process at that moment, and the log line `recomp: club records of 2001: …` |
| D | The middle save loaded, then a holiday of 7 game days that ends in a save (`RECOMP_SAVE_AFTER_DAYS=7`, the holiday's clicks of `web/test/memory-check.mjs`) | the rows "a save begins" and "3 s after the save": the save's seconds, the tab's peak during the save. What the week touches is line 5 of **every** row between the load and the save ("30 s after", each "2 minutes on", "a save begins"): each row counts only since the row before. (The first version of this note named the save's row alone; that row holds the last minute, not the week.) |

The results are in section 12 of the document; the probe's lines are in
`docs/research/2026-12-26-first-minute-memory/probe-lines.txt` on `claude/first-minute-memory`. Two things to know when
reading them: the probe's MB are of 1,048,576 bytes, and line 5 counts a read by the length the game asks for, so its
"pages read" are upper values.

## The join (section 3)

Not a script of this folder: `blob_join.mjs` of `claude/first-minute-memory`
(`docs/research/2026-12-26-first-minute-memory/`), run here as it is, 45 s a run:

    NODE_PATH=$(npm root -g) SZ=4000 T=45000 node blob_join.mjs usnf 10 1000000

`usnf` joins stored parts as the vault does (Chromium ended the tab in 2 of 2 runs here), `usnfhold` keeps a handle to
every part and `usnfalone` reads the parts one by one (neither ended).
