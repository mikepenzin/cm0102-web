# CM 01/02 in the browser

The real recompiled game, built as WebAssembly, running in a browser tab. A small Node app hands the browser the
engine and the game files; the browser does all the work. There is no mock: it is the same translated code as the
desktop downloads, with a browser host under it. To put it on the internet, see `web/deploy/README.md`.

```
Chrome tab: web/loader.js ─ downloads ─▶ the game files into the engine's file system (/game)
            the engine (cm0102_recomp.wasm) runs main(--game /game) and draws on the canvas
            saves and settings.txt stay in the browser (/user, IndexedDB)
web/server.mjs: serves the page, the engine and the clean files, nothing else
```

Code map: run `node web/codemap.mjs` (0.1 s), then read `docs/CODEMAP-web.md` (this folder: file, comment, declarations
with line numbers; read it first) and `docs/CODEMAP-engine.md` (the C). They are generated per session and git-ignored,
not committed: any edit of a file moves its line numbers, so regenerate before reading. `test/codemap.test.js` covers
the scanner.

## Run it on a Mac, step by step

You need the CM 01/02 Bosman Edition app in Applications (its game folder holds the clean files), Homebrew, and
Chrome 137 or later.

**1. The tools (once).**

```bash
xcode-select --install
brew install cmake ninja node python
python3 -m venv ~/.venvs/cm0102 && ~/.venvs/cm0102/bin/pip install capstone
git clone https://github.com/emscripten-core/emsdk.git ~/emsdk
cd ~/emsdk && ./emsdk install latest && ./emsdk activate latest
```

The build finds the Python of `~/.venvs/cm0102` by itself, so `capstone` is there for it.

**2. The code (once; later `git pull` in the folder).**

```bash
git clone https://github.com/mikepenzin/cm0102-web.git ~/Projects/cm0102-web
cd ~/Projects/cm0102-web
git checkout claude/engine-worker
```

**3. The game files (once).** Copy the game folder out of the app:

```bash
rm -rf ~/cm0102-game
cp -R "/Applications/CM 01-02 Bosman Edition.app/Contents/Resources/game" ~/cm0102-game
ls ~/cm0102-game          # cm0102.exe, Data, Pictures, Sounds, History, ...
```

The `rm -rf` matters: if `~/cm0102-game` is already there, `cp -R` puts the folder inside it, one level too deep.

**4. Build the engine (once, and again when the engine's code changes).**

```bash
cd ~/Projects/cm0102-web
source ~/emsdk/emsdk_env.sh
emcmake cmake -S . -B build-web -G Ninja -DCM0102_EXE=$HOME/cm0102-game/cm0102.exe
cmake --build build-web --target cm0102_recomp seasons_rules
ls build-web/cm0102_recomp.wasm
```

If the first command prints `cm0102_recomp: … not found, so the recompiled game is not built`, the path to
`cm0102.exe` is wrong: check step 3. The first build translates the 11,706 functions of `cm0102.exe` to C and
compiles them, so it takes a while.

A later build, after `git pull` changed the engine's code, is one command; the build folder remembers the compiler:

```bash
cd ~/Projects/cm0102-web
cmake --build build-web --target cm0102_recomp seasons_rules
```

If `source ~/emsdk/emsdk_env.sh` says the file is not found, emsdk is in another folder. The build folder knows
which: `grep CMAKE_TOOLCHAIN_FILE build-web/CMakeCache.txt` prints a path like
`<folder>/emsdk/upstream/emscripten/cmake/...`; the file is `<folder>/emsdk/emsdk_env.sh`. A path with `homebrew` in
it means Emscripten came from Homebrew, which needs no `source` line.

**5. Run it.** In a new terminal tab (so that your own Node runs it, not Emscripten's):

```bash
cd ~/Projects/cm0102-web
CM_GAME_DIR=$HOME/cm0102-game node web/server.mjs
```

It prints `game files: 749 (457 MB)`, `every SHA-256 matches the clean files`, the engine, and `open
http://127.0.0.1:8080 in Chrome`. Open that address in Chrome and press Start the game. The first start loads about
460 MB of game files into the browser (seconds from your own computer; later starts read them from the browser), the
browser compiles the engine, and the game starts as on the desktop: the settings screen of a first start, then Setup
Game. One default differs from the desktop: Database is Normal, not Minimum (Settings, "The
Database size of a first start").

## Other systems

The same five steps, with these differences:

- Linux, or Windows through WSL (Ubuntu): in step 1, `sudo apt install -y git cmake ninja-build python3 python3-venv
  curl`, then Node 22 (for example with nvm), then the venv and emsdk lines. On Windows, run `wsl --install` first and
  do everything in the Ubuntu app; Chrome on Windows opens `http://127.0.0.1:8080` of WSL.
- The game files: the folder `game` of an installed Bosman Edition on Windows (in WSL under `/mnt/c/...`), or from the
  Linux AppImage (`--appimage-extract`, then the folder that holds `cm0102.exe`). Or make them from the free release
  and the official patch: `python3 tools/clean_files/make_clean_files.py CM0102.iso cm0102_3968.exe ~/cm0102-game`
  (needs `bsdtar` and `unshield`).

## Settings of the server

| Variable | Default | |
|---|---|---|
| `CM_GAME_DIR` | none | the folder with `cm0102.exe` and `Data` (step 3) |
| `CM_WEB_BUILD` | `build-web` | the build folder (step 4) |
| `PORT`, `HOST` | 8080, 127.0.0.1 | `HOST=0.0.0.0` lets other devices of your network open it |
| `CM_WEB_SKIP_VERIFY` | unset | `1` skips the SHA-256 check at the start (the size check stays) |

The server checks every game file against `tools/clean_files/manifest.tsv`, size and SHA-256, when it starts, and
stops if one differs.

## If it does not start

| What you see | What to do |
|---|---|
| `CM_GAME_DIR: … does not exist` or `… has no cm0102.exe` | Step 3: the folder is missing, or the files are one level deeper (the message names that folder) |
| `cm0102_recomp: … not found` while configuring | Step 4: `-DCM0102_EXE` must name `cm0102.exe` in your game folder |
| `engine: not built` | Step 4 did not finish: run the build again and send its last 30 lines |
| `source: no such file or directory: …/emsdk_env.sh` | emsdk is in another folder: see the end of step 4 |
| A box "This browser cannot run the game" | It names the reason; use Chrome 137 or later, or Safari 27 (iPadOS 27 on an iPad, in any browser) |
| The game stops in the tab | Open "Engine log" under the game and send its last lines |

"Engine log" holds every line the runtime prints (`recomp: ...`) and the page's own lines (`page: ...`).
A stage of a long job that takes 2 seconds or more writes its time, for example `recomp: progress: Player histories
took 5.0 s` (`display.c`, progress_note): a new game on a computer with the October 2026 data and six leagues took
8, 5, 2.5, 10 and 14 seconds for Player Initialisation, Player histories, Initialising game data, Initialising
Leagues and Creating Shortlists. A player who says the game stopped at a stage can send these lines.

First run: 9 November 2026, on a MacBook Air in Chrome: the database load, a new game, and days to 12.8.01 with the
cup and Champions League rounds. What to expect:

- The runtime prints `recomp: web memory ... MB, host data at 0x21..., host heap at 0x2...` at the start.
- The tab freezes while the game works for a long time without asking for input (the database load of a big new
  game). The page draws and takes input whenever the game polls for input.
- Sound starts after the first click in the game.

## Saved games

The game saves into the user folder as on the desktop (Game Options, Save Game). The Saved games button above the
game lists those saves: Download writes one to your computer, as a normal `.sav` file; Upload a save puts a `.sav`
file into the folder, and the game's Restore Saved Game screen then lists it. An upload is judged by what it holds,
not its name (`upload.js`): a saved game is taken whatever its name ("Matt", "Matt.sav.txt"); a `.zip` (a save zipped by
another site, as a player's was, or a part of Download all) gives the `.sav` files in it, wherever in its folders,
except its older copies, each read from the zip as it is stored (`zip.js`, zipBlobEntries), so neither is in memory
whole, and its tactics go to Tactics; a `.gz` is unpacked first; a tactic goes to Tactics. Anything else gets its
reason and what to do: a RAR or 7-Zip archive (unpack it first), a web page (the site's link gave its page, not the
file), a data set or one of its files (Data sets below), a picture, a text, an empty file. An upload is checked first (it must be a
save container of CM 01/02), and a name that is taken gets a number. The saves use the format of the desktop game, so a
save should move between this page and the Bosman Edition both ways.

**Download for the PC game (without the Bosman Edition)** (a save's ⋯ menu; `pcsave.js`; features.js
`plain-pc-download`, Club Legends first). Since 0.6.2 a save keeps the temporary files of one type in one merged part
(`fixtures_#.tmp.parts`, `src/recomp_rt/win/save_parts.c`), which CM 01/02 3.9.68 without the Bosman Edition leaves
alone: its fixtures, results and Last Match are empty there ("No recent matches have been played"). This item
downloads a copy, `<save> PC.sav`, with each merged part split back into the parts the original writes (one a file,
as `RECOMP_SAVE_PARTS=keep`), in the merged part's place; every other part, the Bosman Edition's own among them
(`bosman_season.dat`, ...), stays byte for byte, since the original never reads them. Made in the page at download
time from the save's bytes (the parts that do not change go as slices of the stored file); the save here and Download
stay as they are. A damaged merged part, or a copy of more than 999 parts (the original's limit), is refused with
its reason. The reads behind it: docs/research/2026-12-14-plain-pc-download.md. Tests: `test/pcsave.test.js` (with
`CM_SAVE_MERGED` and `CM_SAVE_KEEP`, two real saves of the same game, the per-year fixtures files byte for byte),
review-check.mjs ("open: the copy has a fixtures part a year and no merged part").

The game's own **Open folder** button (Load Game, and the Save folder row of the options box) cannot open a folder in a
browser: the engine logs `recomp: open folder …: failed`, and the page opens Saved games on its Saves tab in its place
(`loader.js` OPEN_FOLDER; `test/openfolder.test.js` keeps the line and the pattern in step;
docs/research/2026-12-10-open-folder-button.md).

**Play (`play.js`, the runtime's `play.c`).** Each save has a Play button: the game loads that save as a player would
from its start screen. The page calls `rt_web_play` with the file name; the runtime waits for the start screen, clicks
Restore Saved Game, types the name into the dialog's File entry (deleting with Backspace what the entry opened with,
the save loaded last), reads the entry back, and clicks Ok; while the entry still takes keys the first Ok only ends the
typing (a run of 16 November 2026 needed the second), so it clicks Ok again once that click has ended and two input
polls ran, and never while the runtime waits on a held button. The play ends when the dialog is gone. It finds each
button by its action id in the game's own widget list, so it works at every picture size and in every language of the
game. It types the name's UTF-8 bytes as they are, as a click on the save's row of the game's list would put them, so a
name in any script opens (the game's list shows such a name as its bytes, for example "KÃ¶ln" for "Köln"). A name with
a character the entry does not take (`" * / < > | { } [ ] ~ : \ ?`) is refused at once with that reason, and one too
wide for the box after a few tries; the page names Restore Saved Game, or a new name by Download and Upload, as the
way. A network game's save ("… (online).sav", or a career of My games) opens for one player, unhosted: for a player who may
host, the page says so first, says where Host again is, and asks (`onlineui.js` networkNote).
With a game in play the page asks first ("The game in play closes"), keeps the name in sessionStorage for five
minutes, restarts as Restart Game does, and asks the engine again once it has started. When a step does not come (no
start screen in five minutes, no step forward for 30 seconds) the engine says so through `Module.rtPlay`. An engine
built before Play has no `rt_web_play`, and the page shows no Play button. Tests: `tests/smoke/play_run.py` (native:
a Köln and a Greek name, a second start with the entry filled, a refused name, widescreen),
`tests/smoke/play_keys_run.py` (native: a key pressed before or during Play, F180) and the page check (the stand-in engine).

The saves stay in IndexedDB, not localStorage: localStorage holds a few MB of text per site, and a save holds the
whole game world. A new or changed save goes to IndexedDB about 2 seconds after the game finished writing it. Use
the same address every time: `127.0.0.1:8080` and `localhost:8080` are two sites to the browser, each with its own
saves.

**Big files and the browser's memory (`disk.js`).** A cloud save is unpacked, and a save is packed for the cloud or a
report, through a file of the origin's private file system (OPFS) as it streams, not as one Blob in the page's memory:
an iPhone kept a 446 MB cloud save in the tab's memory at the start, beside the game files, and iOS closed the tab at
every start ("A problem repeatedly occurred", 18 November 2026; iOS gives a tab about 2 GB). The vault must keep the
bytes, not a reference: Chromium's IndexedDB keeps only a reference to a Blob that comes from a file (an OPFS file, or
one the player picked for Upload), which broke when the file went (a save uploaded from Downloads and deleted there).
**Not in WebKit** (Safari, and every browser of an iPhone or iPad), since 28 December 2026: there `createWritable` writes into a file of WebKit's own
temporary folder, copies it to its place at the end and leaves the first one for good, where no page can delete it (WebKitGTK 2.52.6: 10 tries
to upload a save of 210 MB left 914 MB, also after a restart). It also counts each piece written with the file's whole length so far, so
`navigator.storage.estimate()` told of 534 MB used after one such try, and "this browser allows about … more" in Saved games fell. So WebKit gets the
packed file in parts of 4 MB in an IndexedDB of its own (`cm0102-tmp`), as the vault keeps saves; WebKit does not count those at all. The parts of a tab that was closed in
the middle go at the next start (each tab holds a lock of the browser while it is open; without locks, after an hour).
`estimate()` is a running count in WebKit: what is deleted comes off only when it measures again. The log has its two numbers when
the game starts, and after a save when the room changed by 250 MB or more.
The page finds out once per browser version which its storage does (a 16-byte file), and gives the vault a copy that
the browser makes where it keeps references (`ownable`, `toStoredBlob`); the log says which. A cloud save whose download
closed the tab is left in the cloud on that device at the next start (the sudden-stop mark names it), and Account
brings it with "Get it here". A cloud save does not come as one Blob at all where the vault is on: it is unpacked as it comes and
stored in part records of 4 MB, each written on its own (`vault.adoptStream`; keys `~part:<id>:<n>`, and a main record
`{ size, mtime, partsId, parts }`), so no more than a part is in memory; even with the cloud route through the server,
an iPhone still closed the tab when the whole save was one Blob. Readers join the parts into one Blob of the storage
(`blobOf`), a rename or an older copy keeps or shares them, and each start removes the parts that no record names.
In browsers made from Chromium only a download and a zip take that joined Blob. The start, the game and
all that only reads a save (`vault.file`, `saves.js` `readSave`) get a `PartsFile` (`partsfile.js`): it reads each part through its own
handle and makes no Blob from a stored one. Chromium could otherwise end the tab, seen 7 to 8 s after a load in 9 of 102
loads, and at a start with many stored saves (`docs/research/2026-12-26-first-minute-memory.md`, section 1). It throws where it is
put into a `new Blob`. A part whose file is gone from the disk: the start names the save as lost, whichever part
it is (the first part of every save, the others for a second at most; the game's open looks at all of a save's), and a part cut short
never reads as fewer bytes (`check`, `stream`). An uploaded save is stored in parts there too; one that an older page stored whole is still cut.

**One copy of the game files on the disk (`onecopy.js`, 27 December 2026).** The page keeps the game files in its own cache, and the browser's
HTTP cache kept each a second time, about 470 MB. A file that the page's cache is going to keep is now downloaded with `cache: 'no-store'`,
after a look for the second copy that a player of before still has (review C603). A player who starts with this version has none: when Chrome deletes the
site's storage on a full disk, all 484 MB come again.
Chrome with less than about 4 GB of free disk refuses a download of 12 MB or more there, and then the second copy is what saves the next visit's
download: so before the first download a made-up piece of 16 MB says whether large files are kept, and where not, `language.ldb` and `staff.dat` come as before. Check:
`test/onecopy-check.cjs` (Linux, root or sudo: a disk of its own); figures: `docs/research/2026-12-27-one-copy-on-disk.md`.

**Game files from a public address (`publicfiles.js`, off by default, 2 January 2027).** The server's setting `CM_PUBLIC_FILES`
(`web/deploy/README.md`, "Game files from a public address") can name an https address for some kinds of game files, for a share of visits, or (`_admins`) for admins on the preview alone. files.json then
has `publicFiles` and the whole `sha256` of those files, which is their name there; without the setting it is as before. A file to be downloaded is
looked for in the page's cache, then in the browser's HTTP cache, then at the address, then on our server. A browser that asks the
server when only its HTTP cache is meant (`only-if-cached`; Playwright's WebKit on Linux does) is found out with one request, and that look is then left out; no answer to either within 1.5 s, and every file of the visit comes from our server. It is kept under the same key as always,
`/game/<path>?v=`, and only once its size and sha256 are right, so a start with no connection, and the setting turned off, need nothing. Any failure asks
our server, and only the engine log says so: under 16 KB in 6 s, or four times slower than our server in the same visit, counts as one. An address that
cannot be reached or is slow is left alone for the visit at once, one with three wrong or missing files then. So is one whose files all come in time, but
together 6 s later than twice our server's time for them (how long it takes to answer, and its rate by the bytes on the way): what is under way still comes. A file over 16 MB never comes from there: each is
checked whole, in memory. A file that the cache lost during a game, and the runs of Add leagues, ask our server only. Check: `test/publicfiles-check.mjs`.

**The picture when WebGL fails (`drawing.js`, 30 December 2026).** SDL asks the canvas for WebGL first and draws in 2D when its WebGL renderer
fails. A canvas gives only the first kind of context, so the 2D one was null and the game stopped at the start (an iPhone:
"SDL2.ctx.createImageData"). The 2D picture then goes on a second canvas (`#canvas-2d`) over the first, which keeps the keys and touches; without
one either, the page says so in a plain sentence. Do not ask the canvas for 2D early: that takes WebGL from everybody. Check: `end-check.mjs`.

**A file that a filter stops (`retry.js` stoppedOnTheWay).** An antivirus program or a work or school network may let no .exe or .dll
through (HTTP 403, which the server sends for a game file only on the preview, to who may not play there, or "network error"): the page names that as a possible reason. The start goes on without a
program that the game never opens (`gamefiles.js` unusedFile), `Cpuinf32.dll` among them.

**The first download (2 January 2027).** What the site sends a new player, all packed with brotli:
- **Not the 15 files that the game in the browser never opens** (`gamefiles.js`, the one list: the editor, the picture tools, the GDI build, `Cpuinf32.dll`).
  The server leaves them out of `files.json`, but still serves each at its address (`inventory`, `unlisted`; the stage puts them in the image, and
  `cloud-deploy.sh` takes them from the live site by the manifest): a tab opened before 2 January 2027's release asks for them, at Add leagues too. A later
  release can stop that: `unlisted` and its uses go; a start gets 404 then and goes on without them. The kept copy of a release of before lists them too, and without a connection would ask for each for 17 s: so
  `pruneCache` leaves them in the browser until the copy has moved on. Check: `app-check.mjs --only=fewerFiles`.
- **Packed as small as brotli goes** (`deploy/packs.mjs`, `web/deploy/README.md`, "The packed copies"). Check: `packed-check.mjs`, in old and other browsers too.

**Is a file here? (`loader.js` inCache, 30 December 2026).** By the cache's list of addresses (`cache.keys`), never by `cache.match`: WebKit loads the
whole file for that answer, and two looks a start took 2 x 468 MB through an iPad's tab (`docs/research/2026-12-30-ipad-start.md`). Check: `end-check.mjs`.

**The game files out of memory (`loader.js` LAZY_MIN, `vault.js` gameFile).** The page once read all 467 MB of game
files into the engine's in-memory file system at every start, though the game reads 18 MB of them on the way to its
first screen: the tab's JS heap was 497 MB at that screen, and an iPhone gives a tab about 2 GB. With a JSPI engine,
the vault wanted and the browser's cache storage, a file larger than 64 KB (491 files, 465 MB) now goes from the
download straight into the cache (counted on the way, never kept in memory), and the engine's file system gets a
placeholder of its size; when the game opens it, the vault takes its Blob from the cache (`response.blob()`) and the
game reads the pieces it needs, as it reads a save (below). The 272 smaller files (1.8 MB) come into memory as before.
The page's own reads of them (the editor copies the game's database for New data set) go through the vault
(`readBytes`). Measured with the live engine and the real files (21 November 2026): the first screen with a JS heap of
30 MB instead of 497 MB and the tab's process 504 MB instead of 936 MB; a new game and a holiday 792 MB at the most
instead of 1151 MB; a start from the cache 1.7 s, its files ready in 0.4 s instead of being read. With `-seed 7` the
game's own dump of its first news screen is the same, byte for byte, as before. The Asyncify engine (Safari and every
iPhone and iPad browser before iOS 27) does the same since 8 December 2026: its open and read are Asyncify imports
(`ASYNCIFY_IMPORTS` in `web.cmake`), so a wait for the cache unwinds the game's stack as its sleep does, and the page
hooks them through the engine's `Module.Asyncify` (`vault.js`, `asyncifyImport`). An iPhone's tab (Chrome, the Asyncify
engine) held all 467 MB of game files and iOS closed it while a new game was created (report 7ksrt3). The
saves stay in the vault too (below), out of memory, where the engine is hooked. An Asyncify engine built before has no
`Module.Asyncify` and is not hooked. Where it is on is the server's choice, `CM_ASYNCIFY_READS` (files.json
`asyncifyReads`): `webkit` by default (an iPhone, iPad or Safari, where the tab's memory ran out, Firefox, and since 25 December
2026 any device that tells 2 GB of memory or less; other browsers without JSPI keep every file in memory), `all`, or `memory` (every file in memory, as before: the way back,
with no rebuild, a restart of the server). A player's own way back is `?vault=0` (below). On that engine a wait for
the browser's storage has a limit (`WAIT_LIMIT`, 30 s): a piece that does not come tries a fresh copy of the file once
(from the server), a cache that does not answer counts as one that lost the file (the server again), and else the game
gets a read error and the log says why, so a read the browser never ends cannot hold the game for good. A download
from the server has no limit: 195 MB of language.ldb on mobile data takes minutes (review C74).
A server from before (no `asyncifyReads`) means `memory`. Without a cache (an http address that is not this computer), or when the engine's
reads could not be hooked, every file comes into memory as before.

**Where the saves live (the vault, `vault.js`).** IDBFS keeps every file of the user folder in memory and reads all of
it at the start, so a player with many saves ran the tab out of memory. With the vault on, saves, older copies and the
files of the data sets live in an IndexedDB store of their own (`cm0102-vault`), as Blobs that the browser keeps on
disk. The user folder holds a placeholder for each: its name, size and time, no contents, so the game lists it as
before. When the game opens one to read it, nothing is loaded: each read takes the pieces of the Blob it needs (4 MB
each, the last 12 kept), so a save is never in memory whole. Under JSPI the page makes the engine's `__syscall_openat`
and `fd_read` Suspending imports, through `Module.instantiateWasm`, so they can wait for the browser's storage. Before,
an open read the whole Blob in and a close dropped it, and the game opens a save about 100 times during a load: with
four saves of 690 MB (a player's size; a real 46 MB save padded, 15 November 2026) the Load Game list took 4.1 s and a
load 99 s with 5.6 GB of memory in the tab. In pieces: 0.04 s, and 7 s with 0.9 GB. A file opened to be written (and
not emptied) still comes into memory whole. A save from outside, an upload or a cloud download, goes into the vault as
it is (`storeSave` in `saves.js`, `vault.adopt`): only its header is read for the check, and the browser copies the
file, not the page. The page once read the whole file and copied it into the user folder: uploading one 690 MB save
took the tab to 3.4 GB; now it stays under 1 GB and takes about a second. That is where the browser's storage copies a
file (`disk.js` storageCopiesFiles). Where it keeps only a reference (WebKit, and Chromium, as a player's Chrome did), the page
gave the vault a copy of the whole file (`ownable`, `new Response(…).blob()`), and WebKit makes that copy in the tab's
memory: two iPhones (Safari 27, the engine with 896 MB) closed the tab at the upload of a 646 MB save (15 December 2026).
There the save goes in parts of 4 MB as cloud saves do (`vault.adoptStream`), read a piece at a time as the vault asks
(`disk.js` pieceStream: WebKit's `blob.stream()` reads a file ahead into memory while the reader waits); a save in a
`.zip` or a `.gz` is unpacked as it is read in the same way (`zip.js` zipStreamEntry, its size and checksum checked at
its end), wherever the vault takes parts. `test/upload-memory-check.mjs` in WebKit, 646 MB: the tab's peak 3.1 GB higher
before (3.7 GB for a zip or a gz), 61 MB now, in 2 to 7 s. Chromium's uploads take the same way in parts where its probe
says references (`--chromium --private`, a .sav of 646 MB: 3.1 s and 174 MB more in the tab, against 1.8 s and 206 MB
with the browser's copy before). A damaged `.gz` whose first bytes are a save fails while it is stored, with the same
reason as before ("it is packed (gzip) and does not unpack: it is damaged", review C164). The log has a line for each step of an upload (`page: upload:
<name>: <size>, the way: …`, every 128 MB stored, then stored, refused or failed), so a report of a tab that closed
shows where it stopped. A file the game or the page writes goes into the vault once it is closed and has
not changed for 1.5 seconds, and becomes a placeholder; a renamed file keeps its record (an older copy of the save
renaming keeps the old save's bytes), a deleted one loses it. At the first start with the vault the files move from
IDBFS's store, one at a time. The page reads placeholders with `readBytes`, `readView` and `readBlob` (`saves.js`);
Download and the cloud upload hand the Blob on without memory. The data set choice goes through ccall's async form:
the browser takes a Suspending import only inside `WebAssembly.promising`. The Asyncify build (Other browsers) has no
vault; files that an earlier visit put in it come back into the user folder. `?vault=0` or localStorage `cm0102-vault` = `off` turns it
off (the files in it then come back into the user folder).

**A save the browser can no longer read (`vault.js` unreadable, forget).** Chromium kept some records as a reference
to a file on the disk (an upload before 18 November 2026, `disk.js`). Once that file changed or went, every read failed
(NotReadableError, NotFoundError), and the game met a save it could not read: "Disk Space Error", then Setup..cpp
1044 (a player's report, 7 December 2026). The vault reads the first byte of each record when it mounts it (and when the
game opens a placeholder): a record that fails gets no placeholder, so the game never lists or loads it, and the game's
open of one that fails later gets ENOENT and loses its placeholder. Nothing is deleted by itself: the rounds keep such
a record, and so does the restore without JSPI (its `clear` removes every record but those). The page says once at the
start "This browser can no longer read {name}. Upload a copy of it, or remove it."; Saved games marks it with the
same words and Remove. A failure can pass (a busy disk), so Remove reads the save again first (`vault.retry`): one
that reads is back in the list; else the player confirms, and `vault.forget` removes it (it refuses a record that
reads). An upload under the name replaces it and clears the mark. The cloud sync (`planSync`, unreadable) replaces it
with the cloud's copy only when the record is the version the cloud has (the sync state's size and time); else the
cloud's comes in beside it as "… (other device)" and the record stays, with any play that had not gone up (review
C45). Download reads the first byte before it makes the link, so an unreadable file says "{name} could not be read"
rather than giving an empty file.

**Room for a save while the game writes it (`room.js`).** The game writes a save as `temp_save_file.sav`, opening it
about once per member to read its header, add the member at the end and write the header again (138 opens for a save
of 46 MB, under strace), then renames it. Emscripten's memory file system grows a file by 1.125 times whenever a write
goes past its room, copying the whole file each time: a save of 690 MB was copied about fifty times, and the tab went
from 0.9 GB to 3.8 GB while it was written. The page gives the file room at once for the largest save of the folder
(5% more); past that, or with no save in the folder, it grows as before. Room that is never written takes no memory of
the computer. Measured with a save of 690 MB written over one of that size (`/user`, the real engine's file system):
the tab's peak while writing 2.2 GB instead of 3.8, the write 0.4 s instead of 6.3, the peak while the vault stores it
2.3 GB instead of 3.0. What is left is the file itself and the vault's copy of it until the browser has stored it; the
first save of a large game, with nothing to size the room from, is as before.

**After a save: one copy, not three (`vault.js` putParts, `saves.js` storedFirst).** An iPhone (Safari 27, the JSPI
engine) closed the tab right after the game saved, "in the game" by the sudden-stop mark (21 November 2026). The
page's check every 2 seconds then started two jobs at once: the vault stored the new save as one Blob of its whole size,
a copy of it beside the file the game had written, and the cloud upload read the save at once, while the vault still
stored it, and made one more Blob of it from memory. With a save of a few hundred MB that is three copies of it and the
game, past what iOS gives a tab. Now the vault stores a written file in parts of 4 MB, each a Blob of its own written
on its own, as a cloud download is stored; a file that changes meanwhile is stored at the next round. The parts of the
version a save replaces go in the same round, when no other record (an older copy) names them. The upload waits for
the vault to store a save it finds in memory, then reads the stored copy from the browser's storage. The vault check
counts the Blobs made from memory: none is larger than 4 MB, for the store or for the upload.

**The version before stays until the new one is stored (`vault.js` persist; reviews C292, C293).** The game saves over a
file by deleting it: first with Save Safely off, after the new file is written with it on. The vault's round once removed
the old save's record as soon as no file had it, while it left the new file for a later round (not 1.5 s old, still open,
changed while it was stored, no room): for about 2 seconds after most saves the browser held neither, and a tab that
closed then lost the save (since the first vault, 11 November 2026). Now the record of a name goes only when no file has
the name and the game is not in a save (`_rt_web_saving`); the new version's record takes its place in one write, once
all its parts are in. The parts of a version that is not finished are named by no record, and go at the next round or the
next start. A save the player deletes goes at the next round as before, also when the engine stopped in the middle of a
save (`dropped`). With older copies on, the records of the renamed files move together in one transaction: one at a time,
the first save after a start wrote the save's record over the newest older copy's. A page that closes or is hidden starts
one more round; whether it ends or not, the storage has one whole version.
Where the storage has no room for both versions, the old one stays, the new one is tried again at every round, and the
card says that the version before it is still in this browser, with a Download, and **Make room**, which opens Saved games
(the sizes, and Delete); once it is stored the page says so. With Cloud Saves the new version goes up from the tab's
memory all the same: packing it writes a file on that same disk, and where that has no room either it is packed once more in the
page's memory (`packed`, `disk.js`; before 25 December 2026 the whole sync ended there, no other save went, and the page said "no
connection"). So is the save of an error report. "No connection" is said only when there was none (`noConnection`, `account.js`): a sync
that failed otherwise, or a save that cannot be packed, gets "it could not be sent", with the advice to download it now. The sync then notes which version the storage still had (`older` in its state, `account.js`
planSync): the next start finds that one, and the cloud's comes down over it. Without the note the older one counted as
changed here and went up over the newer game in the cloud. The vault keeps the size and time of each record itself and does not
read them then: with 0 bytes left Chromium closes the storage in the middle of it (review C552). Where that start still has no room for both,
the older one goes and the cloud's comes in its place (`downInstead`; a full disk gave the room back after 7 s). Only then:
after any other failure of the storage the older one stays and the next sync tries again. A new save of the cloud that finds no room here
waits (`noRoom`, `account.js`; until 31 December 2026 it was fetched again at each sync: once a minute and at each look at another tab, up to
the whole save each time). It is tried again when the site uses so much less than before that try that the save fits (looked at once a minute,
with no request), when the player presses **Try again** on its line in Saved games, or at the next visit: its start does not wait for a save that this device never had (`later`; a message says so), which is tried once while the game runs, named in the visit's mark (`cloudTry`):
when the tab closes suddenly during it, the save stays in the cloud on this device, with "Get it here" in Account, as one that closed the tab at the start (review C639). A save that
was here is tried at each start, since no file is replaced while the game runs. Meanwhile Saved games leaves out what the browser says it allows. Chromium's own number for the room
is no help: it said 1024 MB with 6 MB free. A save larger than the room the browser itself names is not fetched at all (not in Safari, which can give
more once asked; nor when the player asks, nor for a newer version of a save here). A failure that names no room is tried once more at the next sync; when that fails too, the storage is asked whether it works at all
(`outOfRoom`): then it is for room, and else the download is tried every 10 minutes (review C636). The save
stays in the cloud as it is, the other saves go on both ways, and a save here that waits with it (played on here and on another device)
still counts as not in the cloud: its message and its line in Saved games say that the one here is in this browser only, and not to delete it (`roomHere`, review C635). The error decides (`outOfRoom`):
the download is itself the try of the room the save needs. One that names room counts, and Chromium's `DataError: Failed to write
blobs (IOError)`, what it says of a Blob on every full disk tried (review C356). After one that names nothing (Safari's
`UnknownError`) the download runs a second time after 2 s, and it is for room when that fails as well while the storage takes a
small record (the vault's `canBeRoom`). There is no try with a file of
its own: filled to its last bytes, the disk made Chromium's next small write fail, and Chromium then looked at once for storage
to delete, this site's too ("Saves the browser deleted", below). The download itself can meet that too, by chance, and with 0
bytes left it is certain, unless the browser gave its promise (Chromium's own, on the page before this as well). A save
played on from the older one (no connection at the start) goes up with `over`, so the server keeps the cloud's 30
days (C295). A save
that the storage does not take leaves the others to be stored and synced; it is tried again at the next round, then
after 2 s, 4 and so on up to a minute, at once when a save is deleted or the tab is hidden: at every round, a full disk was written about 45 GB an hour
(C296). Taking the old one out first, held in memory, was tried: on
a full disk Chromium gave its room free only about 13 s later, with neither version in the storage. The records are as
they were: a page from before this change reads them. Check: `test/vault-keep-check.cjs`, in Chromium, and in Firefox
and WebKit too; on a small disk that is really full, `test/smalldisk-check.cjs` (Linux,
root or sudo; not in CI).

**A write counts when it is committed (`vault.js`, committed).** An IndexedDB request's success comes before its
transaction commits, and the commit can still fail: a full disk, or the room the browser gives the site
(QuotaExceededError). The vault once took the request's success as stored and dropped the save from memory; after a
failed commit the save was in neither place. The tab still listed it at its size, a Download of it was empty, and the
next visit did not list it. A player reported two saves of two days as 0 KB files and gone from the list (13 November
2026); this or two tabs (below) would each do that, and which one did is not known. Now a put or a delete waits for its
transaction's `complete`; on a failure the save stays in the tab's memory, the next round tries again, and the page
says once "A save did not reach this browser's storage … keep the tab open and Download the save" (`vaultRound`,
`loader.js`), then again when a round works.

**Saves the browser does not keep (`notkept.js`, review C273).** "Saved in this browser" was shown two seconds after a
save, before its write and whatever came of it. A browser that blocks the site's data (Chrome's "Don't allow sites to save
data", some private windows) has `indexedDB` and refuses only its `open`, so the start did not warn either, and the save
went with the tab. Now `createKeeper` compares each save's version (size and time) with what a finished write put in the
storage (the vault's `stores`, or the user folder's write as it began) and only then says so. A save that is not there after
a failed write (blocked, full, or an error) gets the card "NOT saved in this browser": why, a Download for each save, and
with Cloud Saves whether it is there. The card waits for no other card, and the tour waits for it. Close hides it until a
newer version fails; the Saved games button keeps its mark, and its list says the same. The page never loads again by itself
over such a save (Restart Game, Start again, New version, Join, the editor on its own: `leaveStored`, `goWhenKept`): it asks,
with the downloads, unless the cloud has it or the player downloaded it; closing the tab asks as well. An online host's
save, a phone's on leaving included, goes the same way. So does "Go to …" of the move card, where the player can
also stay in the game. Every text that says that the saves stay in this browser asks `notKeptLine` first: the error box, the
account's texts (Sign out, Delete account, a save too large for the cloud), Cloud Saves paused. With the vault on, a failed
write of the user folder is told of the settings and tactics (C410). At the start `storageOpens` opens a database of its own once: a
refusal gives the warning in the start box, and nothing there says that the saves stay. Tests: `test/notkept.test.js`,
`test/notkept-check.mjs`.

**Saves the browser deleted (`gonesaves.js`).** A player wrote "why do I lose my saved game every time". Chromium deletes the
whole storage of a site by itself when the disk is low. Its source (`storage/browser/quota`, read on 24 December 2026): it wants
2 GB free, or a tenth of the disk where that is less; below that, and when all sites together hold at least half of what is
missing, it deletes sites, the longest unused first, until it has enough. It looks 5 minutes after the browser starts, then every
30 minutes, and at once after a write or an open that met a full disk. A site that it gave its promise to (`navigator.storage.persist`) is
left out. Measured in the whole Chromium 159 on a disk of 1 GB with 40 MB free: the page open and nothing written, all of the
site's IndexedDB, storage buckets, OPFS and Cache API gone after 301 seconds, localStorage and cookies left; with the promise, nothing gone.
The page learns nothing before it: `estimate()` gives the same quota on an empty disk and a full one. Nor is there a second
copy to make in the browser: it goes too.

- *The promise* (`notkept.js` `keepAsk`). Chromium gives it without a question to a site that is installed, or among the player's
  10 most important: used a lot, with notifications allowed, or bookmarked (with more than 5 bookmarks, only the 5 most used of
  them count). It was asked once a visit, at the start, when a new player gets a no. Now it is asked again after a save (at most
  every 10 minutes), a sign-in, an install and when the player is back on the tab. A no does no harm: after 60 of them a bookmark still
  got the yes. Firefox asks the player, so it is still asked once a visit, at the first save.
- *Saved games* says behind its ⓘ how to get the promise, in Chromium, while it is not given. While Saved games is open the
  promise is asked every 3 seconds, so a bookmark or an install is seen at once.
- *The list.* `createSavesNote` keeps the saves of this browser (name, size, time, whether the cloud has it) in localStorage
  (`cm0102-saves-here`). It never leaves the browser: not in the log, a report, the statistics or a move to another address.
  At the start, before the start box (the game's files go too, so the page took such a player for a new one), `storageNow`
  asks the storage which saves it has. None, and the list has some: the card says that the browser deleted them, which
  the cloud still has, which are gone, and how to keep the next ones, until the player closes it or the save is here again (C361). One
  database that does not open is no answer, not an empty one (C362). In the open page the vault's round sees that its records are
  gone (`onLost`): the card comes at once and says to save in the game now. A file still in memory is stored again; where that fails it is
  only in this tab, so it gets the card with the download (C363).
- *What is not in the cloud yet* (25 December 2026). The deletion comes at once after a write that met the full disk, so also in the middle of a
  sync. It is Chromium's own deletion of a site, not an error of the storage that the page answers: measured with 20 MB free on a disk of
  900 MB, IndexedDB, OPFS and Cache API went together and localStorage stayed, in 10 of 10 runs of the whole Chromium without the promise and in
  0 of 5 with it. A small save that waited behind a large one was then in neither place. So the sync sends the small saves before it
  gets anything (*The order of a sync*, below; `test/smalldisk-check.cjs`), and a save whose record is gone does not hold up the others (review
  C560). A save deleted before its sync begins is still lost, and a large one (20 MB or more) can be when a download at the start meets the full disk.
- *A full disk.* With no room at all Chromium does not open the storage, though the saves may well be there. The card and Saved games then
  say so, instead of an empty list, and the list stays as it is.

Other browsers, from their own pages only (not measured): Edge is Chromium, and nothing was found on rules of its own. Firefox
deletes the least recently used sites when its limit for all sites is met, and keeps the ones the player allowed
(developer.mozilla.org, Storage quotas and eviction criteria). Safari leaves out a site with an open page or in persistent mode, and deletes a site's
storage after 7 days of use without a visit, not for a page on the home screen. The line on installing and bookmarks is not shown in Firefox and Safari.
Tests: `test/gonesaves.test.js`, `test/notkept.test.js`, `test/gonesaves-check.mjs`, `test/vault-keep-check.cjs`, and what Chromium itself
does, `test/lowdisk-check.cjs` (7 minutes, not in CI).

**The info button (`info.js`; the owner, 24 December 2026).** One ⓘ for the whole page: only the icon, named for a screen reader, which has the
lines as the button's description. A mouse over it, the keyboard's focus or a tap opens its lines in a bubble; a press keeps it open; a second press, a
press outside, Escape (the window stays) or the window closing shuts it. The bubble is one element, moved into the open window and
fixed over it, so no scroll box cuts it off; on a phone too small for it, it scrolls. `infoTag(id, label, lines)` gives the HTML;
a list that is drawn again calls `infoRedrawn()`, and an open bubble goes on at the new button. Settings has it (GROUPS, the
seventh field; its lines opened under the row before; a new search there closes an open bubble, and Escape in the search closes the bubble first, `closeInfo()`), and Saved games: beside the title, for the tab Saves, and at a mark of the Cloud column that does not
say it all (`markInfo`: Only here, Not yet, Goes up soon).

Above the list of Saved games one short sentence is left (`savesRisk`, `saves.js`): that the browser can delete the saves, and to
download the ones to keep. The rest is behind the ⓘ (`savesInfo`), each line only while it is true for this player: where the saves are and
what goes to the cloud, what deletes them (the disk while the browser gave no promise, Safari's 7 days in Safari), what helps, what
the (auto) files and the older copies are, where there are some. Help keeps the whole text for everyone (`storageWarning`).
Tests: `test/info.test.js`, `test/info-check.mjs`; in Settings `test/settings-check.mjs`.

**Without the vault: the save being written (`midsave.js`).** Browsers without the vault (an engine that could not be
hooked, Chromium before 137, `?vault=0`) keep the saves in the user folder, which the page writes whole to IndexedDB every
15 seconds, when the settings change and when the page is hidden. With the game's Save Safely off (it is on by default)
the game deletes the old save and then writes the new one under its name, so such a write in the middle left no save in the
storage, or a cut one, until the next write (measured with the real engine, 24 December 2026). Now that write leaves the
saves the game has in hand as they are stored: the ones it opened to write, and the stored ones that no file has, while
`rt_web_saving` is up. Everything else is written as always and nothing waits, so an engine that stops in a save, whose
flag stays up, holds back only that save: the version before stays, and the page names the cut one before it loads again.
What the page itself writes or removes (an upload, a cloud download, Delete) goes at once (`pageWrites`, `pageRemoved`).
Tests: `test/midsave.test.js`, `test/notkept-check.mjs`.

**A connection the browser closes.** The browser can close a site's IndexedDB connection by itself (Android's Chrome
did, in an error report of November 2026); every transaction on it then fails with "The database connection is
closing". The vault opens it again at its next request and tries that request once more. For the user folder the page
drops IDBFS's kept connection (`IDBFS.dbs`) when a write fails that way and writes again, which opens a new one; a
second failure in a row is reported as before ("the user folder was not saved").

**One tab at a time (`loader.js`, myTurn).** Every tab of the game writes the same storage, and each write once removed
what another tab had stored meanwhile: IDBFS's sync removes the files it does not have, and the vault's round removed
every record it did not know. A save made in one tab was gone from the storage 2 seconds later, while that tab still
listed it, and its Download was an empty file, which an upload refuses as "too short to be a saved game". A player's
screenshot of that message (13 November 2026, with nothing else known about the file) led to the find; whether two
tabs made that file is not known. The tab that runs the game now holds a Web Lock (`cm0102-game`), taken before the game files
load. A second tab says "The game is open in another tab" and offers Play here: it asks the first tab over a
BroadcastChannel to stop, and that tab ends its game (letEngineGo), stores its saves (storeEverything, as Restart Game
does), writes nothing from then on, lets the lock go and says "The game moved to another tab". What was not saved in
the game is lost there, as when the tab closes. A tab that does not answer in 90 seconds (the browser may have paused
it) gets Try again, or Play here anyway, which steals the lock; that tab then stops when it wakes, without storing. As
a second guard, the vault's round removes only the records its own page mounted or stored, and reading a placeholder
whose record is gone fails ("the browser's storage no longer has …") where it once gave an empty file; Download all
leaves such a file out and names it. An upload that is too short says its size, and an empty one says so. A browser
without Web Locks starts as before.

Two more holes are closed. A page loaded before this code takes no turn, so after a deploy a tab left open from the day
before would go on removing a new tab's saves: the vault's database is now version 2 (`VAULT_VERSION`), and opening it
asks the older page's version 1 connection to close (that page's code does, on `versionchange`); it cannot open version
1 again, so each of its vault rounds fails ("The requested version (1) is less than the existing version (2)") and it
removes no saves from the vault. That fences the vault only: the older page's user folder sync (IDBFS, every 15 s)
still runs, so until it is closed or loaded again it can remove the new tab's settings, tactics and data set notes,
and with the Asyncify engine or the vault off, saves too. Its own game can no longer open its vault's saves (the open
fails and the player is told nothing). A page older still, which keeps its connection, holds the opening up: the new page says "An older page of the
game runs in another tab" and goes on by itself once that tab is closed or loaded again. (Checked on the real engine
with the page of commit ce216d4 in one tab and this one in another: the new tab's save stayed whole.) And a tab whose
turn was taken with Play here anyway learns it from its lock request only once it wakes, maybe after a timer of its
own: every write of the storage (the vault's round, the user folder's sync, storeEverything) first asks the browser
who holds the lock (`navigator.locks.query`, stillMine) and stops the tab when it is not this one.

The browser may delete the saves by itself, without asking: when the disk runs low (unless it agreed to keep the
site's storage, `navigator.storage.persist`, see `keepAsk` in `notkept.js`: Firefox asks the player, so it is asked with the first
save of a visit and not over the game in full screen, the others at the start, which never waits more than two seconds for an answer), when browsing data is cleared, when a private window closes, and in
Safari after 7 days without a visit unless the page is on the home screen. Saved games and Help say so
(`storageWarning`, `saves.js`), with the advice to download the saves to keep or to use Cloud Saves.

**Auto Save.** The game's own Auto Save (Game Options, Game Settings; off until the player chooses how often) saves over the save
in play. With the option `auto_save_own_file` (off by default; features.js `auto-save-own-file`, Club Legends first;
`src/recomp_rt/win/auto_save.c`) it writes `<save> (auto).sav` instead, one file a career. Saved games says under that file's name
whether it is newer than the player's own save, and when that one was saved (`ownerOfAuto`, `autoNote`, `saves.js`). It stays in this
browser: the cloud sync leaves it out (`staysHere`, `account.js`), unless the cloud has a save of that name already. Only a file
that the game's Auto Save wrote: the engine lists them by size, time and name in `/user/auto_saves.txt`, and the page reads the list
(`madeByAuto`). A save that the player gave such a name is a save like any other: the Auto Save does not write over it either, but takes
`<save> (auto 2).sav`. Resume your online game opens the newest of the online save, the auto file and the career's own (`play.c`). The vault
keeps the last version until the new one is stored, as of any save (`vault.js` persist), and the engine replaces the file in
one step, so a crash or a full disk leaves the last auto save whole. Loaded, it is the career again: Save Game offers the
career's own name. Delete of the career's save names its auto
file and offers it with a tick, off by default (`askDelete`, `saves.js`); a save with no auto file has the browser's own question, as before.
The option's row in Settings has an info tag (what Auto Save is, off, on). On while the game's own Auto Save is Never, it says so
(`autoSaveOff`, `settings.js`): bit 0x2000 of the option word at offset 4 of `/user/game.cfg`, which the game reads at 0x7616ae and
writes on Ok of Game Settings (tried with the game: Every Week sets it, Never clears it).

Saved games says what the saves and older copies take and what the browser allows more (`spaceState` in `saves.js`,
`navigator.storage.estimate`; a nearly full disk can still refuse what the browser allows). When that is less than two
saves of the largest size, or than 300 MB, the line says so, the bar's Saved games button gets a mark and the player is
told once a visit, before a save fails for it. The list keeps room for about six rows. Older copies show their total
(the game keeps three of each save: 2 GB for one save of 690 MB), and Remove all older copies removes them at one
press. In the browser the game makes none by default: the page turns the engine's option
`save_backups` off once in `settings.txt` (`backupsOffOnce`, `saves.js`; a marker line says it did, so a player who
turns Save backups on again in the game's Options keeps it on). Three copies of each save took gigabytes, and players
keep their own copies (Download, Cloud Saves). With Save backups off, each start removes every older copy (those of
earlier visits, and the save editor's "before edit" copy of the visit before), except a copy the player named and
none while a save is in progress. Delete of a save takes its older copies with it (the question says how many), and with Save backups on, each start removes the older
copies of saves that are gone (deleted in the game, on another device, or before this rule: a player had 18 copies,
1.3 GB, of saves he had deleted; `removeOrphanCopies`, `saves.js`). A copy belongs to a save by its name (the engine's
`<save>.1.sav` to `.3.sav`, the editor's `<save> (before edit).sav`); a copy of a save the cloud keeps stays, a copy with
another name stays, and none goes while a save is in progress (`temp_save_file.sav`: the old save is then a copy and the
new one not named yet). A save the cloud had and lost (its files dropped, a store wipe or a new store, an error) keeps
its copies: its name stays in the sync file's `lost` (`account.js` `tidyCopies`). Only the player's Delete of a save in
the cloud (Saved games, `DELETE /api/saves/<name>?deleted=1`; not "Remove from the cloud", which keeps the save in that
browser) leaves a marker on the server (`deleted/<account>/<name>.json`,
its name and time; the saves list's `deleted`), and the account's other browsers then remove the copies of that save
made before it. A marker goes when a save of that name goes up again, after 40 days (the list and the hourly purge,
`cloud.mjs` `DELETED_DAYS`), and with Delete Account.

A data set's zip is read entry by entry, only the data sets in it, so a zip of Download all goes there too on a phone.
Delete removes a save or an older copy (with Cloud Saves, a save in the cloud goes there too). Download all gives one
zip of every save, older copy and data set, as the save folder holds them, or, when that is more than a zip holds (4 GB:
six saves of 690 MB pass it), a part of at most 3.5 GB at each press (`zipParts`), the button naming the next one (`zipOfBlobs`, `zip.js`: the files are stored
as they are and the zip is made of their Blobs, so the vault's files go from disk and a backup needs no memory). While the game runs,
without the vault (an Asyncify engine, or `?vault=0`) the page keeps the game files and the whole user folder in memory:
every save, older copy and data set (with the vault, the game files stay in the browser's cache too: The game files
out of memory). A browser that
runs out of memory stops the game with "Array buffer allocation failed"; the page then says so and suggests closing the
tab and opening the game in a new one.

**The engine is let go when the page goes (`loader.js`, letEngineGo).** A JSPI engine never returns from main: between
frames its stack is parked inside `emscripten_sleep`. The browser kept such a parked stack alive after the page was
gone, and with it the engine, its memory and the 467 MB of game files: in Chromium the tab's process grew by about
515 MB at each load of the page (Restart Game, Start again, a plain reload), 12.6 GB after 23 loads, and a player's
Chrome answered "Array buffer allocation failed" while reading the game files (12 November 2026). The page now wraps
the engine's sleep (it finds it as the `WebAssembly.Suspending` that Emscripten makes for the import
`env.emscripten_sleep`), and before the page goes (Restart Game, Start again, and `pagehide` for every other way out)
the sleep in progress ends with the error `EngineLetGo`: the game's stack unwinds through main and nothing stays
parked. With that the process stays near 800 MB over 45 loads. An engine whose sleep the page cannot find logs
"this engine's sleep cannot be ended". The game's working files
(`*.tmp`, the parts of the game in play, written at a load and at each save) do not go to IndexedDB (`skipWorkFiles`,
`saves.js`): a save packs them into its `.sav`, and copying them at every sync held tens of MB more in memory.

**The engine's memory refused after reloads (WebKit; `docs/web-port/ios-reload-memory.md`).** WebKit frees a
WebAssembly memory when its collector finds it unused, not when its page goes, and on an iPhone or iPad it maps a new
one with no collection first: after a few reloads in one tab the old engine memories fill the process's 16 GB of
address space, and the next engine is refused ("Out of memory"). When the engine's memory is refused, the page asks
for a shared memory with a large maximum, which makes WebKit collect at once (`memcheck.js` `nudgeCollection`), waits
and makes the engine again, up to three more times (0.5 s, 1 s, 2 s; `vault.js` `makeEngine`). When the
browser collected and still had no room (the nudge itself refused), the second refusal is the last. A refused grow in
mid-game is tried once more the same way (`growAfterCollection`). If the memory is still refused, the out-of-memory
box has **Open in a new tab** before Start again: `window.open` with `noopener`, so the new tab has a process of its
own, and this tab hands the game over to it as to any other tab (the saves go to the browser's storage first).
On the owner's iPhone the old memories survived that collection, and a tab from `window.open` was refused too: it
runs in the opener's process. So the page can take **the hop**: it goes to the site's other address (`files.json`
`hop`: the app's `fly.dev` address, or `CM_HOP_URL`), whose `/hop` redirects straight back to the site's own address
(`CM_PUBLIC_URL`), and WebKit gives the page that comes back a process of its own. The page hops once by itself when
the engine's memory is refused at the start ("Starting again with fresh memory…"; not again within ten minutes in a
tab), and Start again and Open in a new tab of the out-of-memory box go through it. Not in the app on the home screen.
Refused after the hop too (or with no hop), the page **reloads the tab once by itself** before the box (`memreload.js`;
the owner's iPhone, 14 December 2026: a plain reload then started the game). A note in the tab's storage says it did, and
the load that comes back takes it off as it starts: refused there too, the box comes, so there is no loop. It waits while
the move of the saves or a store of the user folder runs (30 s at most, then no reload). The engine's 896 MB is its
module's own minimum and the heap's base (768 MB) plus 128 MB, so a smaller memory is no way out
(`docs/web-port/ios-reload-memory.md`, section 10).

## Statistics and the admin panel

The page sends a heartbeat each minute while the game runs (`stats.js`): the seconds played since the last one (the
tab visible and an input in the last 5 minutes), how many saves, older copies and data sets the browser keeps,
with their size, and the browser's language (`navigator.language`, at most 16 characters: the admin page's
Languages list counts the people of the last 30 days by its first part, with `pt-BR` and `pt-PT` apart and any other `pt` as `pt`, to learn which languages the
page needs). Browsers, beside it, counts the same people by the last browser they used, from which version down (`browserGroups`: numbers
only, 1 or 2 people as "fewer than 3"; the admin tool `overview` has it too). Most iPads are in the row of the Mac, and a Chrome
on one in Chrome's: an iPad asks for the desktop site and calls itself a Mac. A stop of the game sends an error report with the last lines of the engine log (at most 3 a visit).
An automatic report holds no name of a save or a data set (`redact.js`: the page and the server both take them out).
Nor the name of an online game, its host or its managers, which the engine's own lines have (`redact.js` ENGINE; a new line of the engine
with such a name needs its pattern there and in `test/reportnames.test.js`). The names go before a text is cut, on the page
(`stats.js`, `lastvisit.js`) and on the server; the admin page shows an older automatic report through the same patterns.
Reports stored before that are scrubbed once by `scrub-reports.mjs` on a machine of the site (`fly ssh console -C "node
/app/web/scrub-reports.mjs"`, a dry run that prints counts only; `--write` for the run): the message and log of each
automatic report and its entry in `stats/stats.json`, with the patterns and, for an account, its cloud save and data set
names; each object written with If-Match, nothing deleted, a second run changes nothing. A machine that still holds an
entry as it was takes the stored one at its next write (`mergeStats`), and each write of the object is made with
If-Match on the version it read (read again and merged again on a 412, 3 tries a flush), so the names do not come back.
The game's own fatal errors show a box "Error" with only "v3.9.68 <source>..cpp <line>" and then exit with -1 (419
sites in the original, each `gui_show_message_box` 0x5e8290 then `exit(-1)` 0x945934). The runtime logs every box of
the game with its caller, and a fatal one with the return addresses on its stack (`waits.c`), and the page's error box
quotes it ("The game stopped on an error of its own: …"), so a report names the check that failed. Before that, a
player's save that would not load reported only "The game ended with code -1" (14 November 2026).
The page asks first (`CM_STATS` opt-in, the default): a quiet strip at the bottom (one sentence, a Privacy link, Allow and No thanks, which look the same); before a
yes nothing is sent and no id is stored, and No thanks sends only the answer with no id (`/api/stats/choice`), which the
admin page counts as the share of players who said yes. Settings, Options changes the answer; off deletes the id.
An account has its own answer (`stats` in its record, `on` or `off`; `/api/me` gives it, `POST /api/account/stats`
changes it). A new account starts `on`, and the sign-in dialog says so. An account made before has no answer: its
play counts only with the browser's yes until the page's notice (`#stats-notice`, loader.js) tells it once: OK only
(`on`), and Settings, Options to turn them off. A No said in the browser before does not carry over to the account:
the player turns them off in Settings once more (the privacy page says so). While signed in the account's answer wins: `on` beats need no browser id,
`off` beats are dropped by the server (server.mjs, `cloud.statsOf`), and Settings, Options changes the account's answer.
A signed-in player's No holds in the page from the click (`createAccountTeller` and `accountSaidNo` in stats.js), whatever the server says or does not say: no beat, no use, no error
report, also when an older `on` of the account comes late or another tab said it. Until the server has taken it, its note stays in the browser (localStorage `cm0102-stats-no`: the ids of the
accounts, `/api/me` `user.id`, no email); the next visit holds it for that account alone, and sends it again (also at Sign out and when the connection is back). The request names the account (`x-cm-account`), and the server refuses it (403) when the cookie is another's: the
note stays. A Yes that the server took, or the account's deletion, removes it. A No given before `/api/me` has answered waits in the same note (`?`) for the account that the next answer names, in this visit or a later one; it goes when nobody is signed in. Tests: `test/statspage.test.js`, `cloud-check.mjs`.
A person is an account, or without one a browser with a random id (localStorage `cm0102-anon`); no name, email or IP
address of an anonymous player is kept. When a browser signs in, its record points at the account and its play counts
for it. The server (`stats.mjs`) keeps one object in the bucket (`stats/stats.json`, written every 2 minutes and when
the server stops) and the reports as files (`reports/<day>/…`, deleted after 90 days); people idle for 400 days go.
Each write reads the object again and adds what its machine counted since (`mergeStats`), so two machines both count.

**Insights** (the admin page's Insights tab; `usage.js`, `insights.mjs`): with the same beats and the same consent (no
new cookie, no new id), the page also sends how many times this visit clicked each feature's button (`usage.js`
FEATURES, by the button's id: Online, Invite, Link download, Saved games, Squad Hub, Scout, Settings, Help, What's new,
Your year in CM and others; a new window gets its line there), `game: true` once a game was in play (`_rt_web_in_game`),
and the source of the visit read at the page's start (`sourceOf`: the referrer's host name only, without `www.`, and
`utm_source`; nothing when the referrer is this site). The server takes only known feature keys (at most 50 opens a
beat each) and cleans the source again (`cleanSource`: a public host name with a dot, never an IP address, `localhost` or a `.local`/`.lan`/`.internal` name; a `utm_source` only when it is plain `[a-z0-9._-]`, else dropped whole: review C188). A person's record gains `src` (the
first visit's, set only when the record is made), `dev` (`deviceOf`: phone, tablet or desktop, the system and the
browser's name), `steps` (the steps reached as bits: visit 1, game 2, saved 4, signed in 8; member is the plan's, added by `insights()`),
`act` (the day numbers it came back on in the 28 days after its first visit) and `feat` (the last day number of each
feature it used); a day gains `uses` (opens per feature). A record from before has no `src` and no `act`: it is left out
of the sources and the cohorts, and its steps are worked out from what it holds. `mergeStats` adds the `uses` of both
machines, joins the `steps` (OR) and the later day of each feature, joins the `act`s and keeps the source of the
earlier first visit; pruning after 400 days removes them with the person and the day. The admin route works out the
tab (`insights()`: an account counts with the browsers that signed in to it; accounts with no play record are left out)
for 7, 30 and 90 days, and sends the people without `act` and `feat`. The tab has one panel a question: features (players
and opens), the funnel of the people first seen in the period (each step counts those who reached it and every step before it; each with the share that stopped before it), weekly
cohorts of the last 12 weeks (only people whose earliest record kept the days back; the share back on day 1 and in weeks 1 to 4, a cell only once the window has passed for
someone), sources (sites and utm_source of the people first seen in the period) and devices (of the people seen in it).
It is part of the server's admin page, so no early access (`features.js`): the collection runs for every player who
allowed the statistics, Club Legend or not. Tests: `test/insights.test.js`, `test/statsuse.test.js`.

`/admin` has its tabs (the address's `#overview`, `#insights`, `#people`, `#members`, `#errors`, `#library` opens one). Members:
every Buy Me a Coffee membership the webhook told the server of, signed in or not (`members/`), and the last
notification with what came of it (`coffee/last.json`, no email); each row names the account whose Google email is
the membership's (Account) and the one an admin linked it to (Linked to). **Link** gives a supporter who pays Buy Me a
Coffee with another email than their Google sign-in the membership's level: the admin pastes the account id (People,
`g:…`); the link is a file of its own, `links/<id>.json` `{ sub, member: the hash of the membership's key, by, at }`, no
email (`cloud.linkMember`, `POST /api/admin/member-link`). `planOf` counts a linked membership that runs as the
account's paid level, so its renewals and its end follow, as an own one's do (a gift did not). One account per
membership (a second is refused with 409, naming the first), one membership per account (a new link replaces it);
Unlink takes it away. The 6-hourly sweep keeps a linked record that is over; deleting the account removes its link and
keeps the membership record (and, as for its own, refuses while a linked membership renews). Overview: what to look
at (reports sent by players, reports in the last 24 hours, a cause that comes again or came back after its fix, databases with no picture), the
totals (people, accounts and anonymous, active today, in 7 and 30 days, hours played, saves, older copies, data sets,
errors) and four charts of the last 7, 30 or 90 days (people active a day, hours played, new people, error reports),
each against the days before. People: 50 at a time, searchable, sortable, with filters (accounts, anonymous, Cloud
Saves, with errors, seen in 7 days); a row opens its details. Every signed-in account is listed: one with no play record (not counted, or not played since)
comes from its account record (`cloud.accounts()`), marked "no play recorded", with its email, name, sign-up and last
sign-in. A search whose matches the chosen filter leaves out says so, with Show all matches. Error reports follow the
account's statistics answer, as beats do: `on` needs no browser id, `off` is dropped. Error reports: their causes (Causes of error reports, below), then each
report; a report opens with its log, and Copy report, Copy log only and Download .txt (Copy in the list copies it
without opening). Each report has its state (Open, Fixed, No fix, No need to fix, Feature request, Ask Claude); several
are set at once by ticking them (the box in the table's head, or Select all shown, ticks all that show), choosing a
state and Set state: `PUT /api/admin/errors { keys, state }` (at most 100, `stats.mjs` `setStates`: one write of
`reports/states.json`), which answers `{ saved, failed }`; the page says how many were set, and those not saved stay
ticked. The selection is kept by report key, through the minute's refresh. A state set on the page is kept for 15 s
over what an answer of the statistics says: an answer asked before the change, or from the other machine inside its
10 s copy of the states, showed the report as it was before (the owner, 12 December 2026). A phone gets each row as a
card.

**How the admin page loads and refreshes (12 December 2026, `docs/research/admin-memory.md`).** The statistics and the
part of the tab that shows are asked for first, the other parts after (their counts in the tabs come a moment later).
Each part has one request at a time: a newer one (Refresh, or after a change) stops the older, and a late answer to an
older request is dropped; one whose answer has not come whole after 45 s (a body that stalls too) is given up, so
the next refresh asks again. Each minute, while the tab is in view, the page asks for the statistics and the members
again, unless the last answer is still on its way. `/api/admin/stats` names its version (`ETag`: a hash of everything
but the time of the answer) and answers 304 to a page that has it; the lists of the admin page go out packed (gzip) to
a browser that takes it. Only the tab that shows is drawn; another tab whose data changed is drawn when it opens. In
People, Error reports and Members a row is kept under its key (the person's id, the report's key, the membership's):
a row that says what it said keeps its elements, with what the admin typed, chose or selected in it. A tab opened by a
click starts at its top; Back and Forward return to a tab where it was left; an address of no tab opens Overview.
On the server the accounts, gifts, links, prizes, roles and memberships come from the store's lists (`cloud.mjs` `snapshot`:
one request for each 1000 objects names each record's version, and only a new or changed record is read), and every
account's level is worked out from them by `planOf` itself (`plansOf`: the list's records are its reads for that
answer only, never the minute's memory that sign-in and the players' levels read), so the lists are as fresh as a read
of each record. Before: some seven reads an account at each request, 55 s for 2,000 accounts, each minute. Tests:
`test/adminlists.test.js`, early-check.mjs ("The admin page: its tabs, its refresh, and a slow server").
**Versions on Overview** (`#by-version`; `summary()` `byVersion`, for the first hours after a deploy): the main site's last four versions of 14 days,
each with its visits, how many reached the game, its error reports and sudden stops (also per 100 visits) and the people last
seen on it, beside the seven days before the newest one. The server counts them a day at a time by the engine that a beat or a
report names (`days[day].by`, at most 20 engines a day), so the page sends nothing new. The visits are
of players who allowed statistics only; the reports count the sent ones too, as the days before do.
A change of the page alone brings no new engine: its counts stay with the version before. A sudden stop is told at the next visit, so
the first ones of a version can be the last ones of the version before. Tests: `test/stats.test.js` ("the counts of a version"), early-check.mjs.
**Data sent, on Overview** (`#data-sent`; `sentbytes.mjs`, `stats.mjs` `bytesSent`; 2 January 2027): the bytes the server sent a day, by kind (game sounds,
game pictures, other game files, engine, page, saves through the server, other) and by the region of Fly's edge where the request came in
(its header `Fly-Region`; without one: "not told"). Totals only (`days[day].sent`, 'fra sounds' -> bytes, 90 days, 60 regions a day): no address,
account, file name or time of a request. Counted at the connection when an answer ends: headers and packed bytes, without TLS; of a download that was cut off, what left
the server (at most what the system's buffers held, more than the browser got). Fly's health check is not counted. They wait in memory and go with the next write of the object, or in
one of their own after 10 minutes, and when the server stops, so a server that is killed loses 10 minutes at most; two machines add up (`mergeStats`). The page shows
what is written, so its own refresh stays a 304. Not in it: what the store sends straight to browsers (most cloud saves), and the relay's app. Tests: `test/sentbytes.test.js`, early-check.mjs.

**Requests to the store, on Overview** (`#store-asked`; `storeasked.mjs`, counted in `s3.mjs` `requestOnce`; 2 January 2027): how often the server itself asked its store a day, in two
classes, writes (PUT, a copy and a move too, and each page of a list) and reads (GET, HEAD), by the part that asked: `cloud` (sign-in, accounts, cloud saves), `cloudend`, `christmas`,
`draw`, `backups` (the hourly purge), `mails`, `stats`, `admin` (the admin page and its MCP), `other`. A job counts as its own all it asks, through any module (`asking`, an
`AsyncLocalStorage`, kept in its timers; the outermost part counts); what no job is around counts as its client's part (`s3FromEnv`'s second argument, `askedAs`). Each try counts; a deletion does not. Totals only
(`days[day].asked`, 'cloudend reads' -> n, 90 days): no key, account or name. They go with the next write of the statistics and make none of their own, but when the server stops, so an idle server writes nothing for them;
one that is killed loses what was not written. Both machines and the preview add up in the one object. Not in it: what browsers ask with a presigned link. A new job of the server: `asking('<its part>', ...)` around its start, and
its name in `ASKED_PARTS` (admin.html). Tests: `test/storeasked.test.js`, early-check.mjs.
The admin page is open to the Google accounts of `CM_ADMIN_EMAILS` (comma separated, signed in on the game's page) and to a request
with `Authorization: Bearer <CM_ADMIN_TOKEN>` (16 characters or more). **Support token**: `CM_SUPPORT_TOKEN` (16 characters or more, not the admin
token) reads the error reports and sets their state, and reads `GET /api/admin/online-running` (the count of running online games, counts only, and `store`, what the cloud's store does with a move; the relay's deploy guard uses it from a cloud session), and with `CM_SUPPORT_ANSWERS` answers one report at a time ("Answers with the support token"), nothing else, for a developer's session (Claude Code) to investigate
them: `GET /api/admin/errors` (the list, newest first: at, id, message, browser, engine, key, state; `?state=` only
those in a state, with up to 50 set to it that have left the list, `older: true`, `stats.mjs` `errorsOfState`; the report's window on the admin page shows its key, with Copy key; `?limit=` 1 to 200 of them), `GET /api/admin/report?key=` (one report: its log, note and a link to a sent
save for an hour; `&tail=` only the log's last lines, with `logLines` its whole count; `GET /api/admin/errors?causes=1` adds the causes and the versions a fix can name), `GET /api/admin/report-save?key=` (the
save of an error report, for one the player did not send a save with: the cloud save of the report's own account that the
report names (`play`: the name of the save in play, which the page adds to each automatic report of a signed-in player, stats.js; a plain save name
or nothing, stats.mjs), else the one that account saved last at or before the report; as gzip, its name in `X-Save-Name`
(URI-encoded), its time in `X-Saved` and which of the two in `X-Save-Chosen` (`named`, `before`); only the key counts, so
no other account's save and no list is reachable; 404 for a report of a browser without an account or with no such save;
each use is logged with the key, the file and the time, no email; the owner's ruling of 7 December 2026, for the cup crash
yf65ge, and the save's name in reports; web/test/reportsave.test.js, statspage.test.js; a report the player sent answers 404:
the player chose what goes with it, its `saveUrl`; only an account's report names its save, privacy.html says so). **A save
fetched this way** stays in the developer session's scratchpad, is never committed or copied anywhere else, and is deleted
when the investigation ends; the deletion is noted in the report's investigation doc (docs/research/) or, with none, in
the message that closes the investigation, before the report's state is set (privacy.html: "the developer's copy is
deleted afterwards") and `PUT /api/admin/errors`
`{ key, state }`. Any other admin route answers 403 to it. **A report's state**: open (until someone sets another), fixed,
nofix (no fix), notneeded (no need to fix) feature (a feature request, not an error) or claude (Ask Claude: for a developer's session to look into; the
others it leaves alone), in `reports/states.json` with who set it and when, and its last ten states in `reports/history.json` (a change is refused, 503, when that file cannot be read, rather than
write over it; two machines at once lose none: `sharedfile.mjs`; a state goes with its report after 90 days); the Errors tab has a
State select on each row and shows the open ones first (its chips: Open, Fixed, No fix, No need to fix, Feature request, Ask Claude, Any state), and the
tab's count and the Overview count open reports only. Set it with
`fly secrets set CM_SUPPORT_TOKEN=...`; unset, there is none. Such an account has an Admin panel button in
its Account dialog (`/api/me` says `admin`), which opens `/admin` in a tab of its own, so the game goes on. The people
table's Cloud Saves column shows each account's plan (free, paid until a day, given by an admin, or given by the
server list) and gives Cloud Saves to an account, or takes a gift back (`POST /api/admin/cloud`, Cloud saves below). Settings, Options turns them off for a browser
(localStorage `cm0102-stats` = `off`). `CM_STATS=optout`: on until the player turns them off, with no question (not for
players in the EU, whose consent rules want the question); `CM_STATS=off`: none. Without a bucket they stay in memory only. The privacy page says what is collected.

**Causes of error reports (`causes.mjs`, `causestate.mjs`, `stats.mjs` `setCause`; 22 December 2026).** Reports of one
fault are one cause, however their text varies: the original's error box by file and line; a crash by its kind and the
first game function of the stack (`f_<address>`, the same name in both engines, so JSPI and Asyncify have one cause), or, with
none, by our own functions of the engine there (never its glue or `onAbort`); a bad
call by the address it came from; memory (the game's heap, the browser, the build's heap); a page error by its text
without names, files and numbers, and its place. Sudden stops, a crash with no function in its log, an end with no
reason, and a page error with no place whose text is only the browser's (or only "The page did not start") are classes, not causes: they may be several faults, so they take no state as a whole. A report from Help is on
its own; one sent from the error box joins its cause. A report gets its cause when it comes; one listed before gets it when
an admin asks for the list, from its message or its file (24 files a request at most), once. Change the rules: raise
`CAUSE_RULES`, and the list's entries are done again the same way (a cause whose id changes starts without a state).
Who set a state is told by address on the admin page only: the support token and the admin MCP get `admin`. Under the causes,
folded, "Messages that come most" counts and filters by the exact text, as before the causes.

*A state for a cause* goes to its reports and to those that come later; the newest decision wins, a report's own or its
cause's. `PUT /api/admin/errors { cause, state, fixedIn?, key? }`, for the admin and the support token; in
`reports/causes.json` with its last ten states. `fixedIn`, with fixed: `live` or `preview` (what that site runs now), `next`
(the next version of the live site), or a release or engine version of `reports/versions.json`. There each server writes at
its start what it runs and when it was first seen, live and on the preview apart, and the preview also asks the main site
(`files.json`, every half hour and before a fix is named), whose server may be of before that file. A fix that only the
preview ran counts for the live site once that same build is live (a promote); in another live build of later it cannot be told. A later report from a version **with** the fix opens the cause again by itself ("Came
back"); from one **without** it (an old tab) it is Fixed like the others; when it **cannot be told** (no version said, an
engine that ran before and after the fix) it stays Fixed, marked "Reported again", and the cause still shows under Open.
Automatic reports say the page's release too (`release`; privacy.html says so), so a fix in the page alone can be told.

*A notice of a cause that came back* goes to the webhook of the sent reports (`CM_REPORT_WEBHOOK`, `stats.mjs` `tellBack`):
one for a cause and the version it came back in, whatever the number of reports and servers. The server that writes it down
in the cause's record (`told`, with If-Match) sends it; one with no webhook leaves it to one that has it. It names the
game's own faults by their label and any other as "an error of the page", so nothing a sender wrote leaves the site; 30 a
day, counted apart from the reports'. One that does not arrive is not sent again: the admin page has the cause at the top.

*Beside a server of before the causes* (the live site while the preview runs this): `states.json`, `answers.json` and the
report files keep the form they had, so each reads what the other sets. A cause's state is written to its listed reports'
lines too, so the older admin page shows it; a report of the cause that comes later is Open there. What the older server
does not know is in files it never opens (`history.json`, `causes.json`, `versions.json`), since it writes a line of
`states.json` whole. It writes that file without If-Match, so its write can put back what was there before: five seconds
after a change the states are looked at once more and set again if so (`settle`). A report set back to Open there has no
time of it (`noTime`). The older page shows each later report of a closed cause as Open, so while both run set states on the
preview's page. It keeps the last 200 reports of both kinds in the list, so while both run an older sent report can
leave the list as it does today; its file, state and answer stay.

*Counts* are by day in `stats.json` (90 days, 500 causes), so they hold more than the list: the last 200 automatic and the
last 200 sent reports. One person's automatic reports of one cause past 20 a day, and past 60 in all (on a machine), are
counted, not stored; the first of each cause is always stored, and a counted one still opens a fixed cause. Labels hold a
sender's words, so the admin MCP has them under `untrusted`. Tests: `causes.test.js`, `causestate.test.js`,
`sharedfile.test.js`, `reportcauses.test.js`, admin-mcp.test.js, early-check.mjs ("Errors: the causes").

**Send to the developer (`report.js`).** The error box, a message of Saved games that says something went wrong (a
refused upload, a download that failed), and Help (Something wrong?) have Send to the developer. After a refused upload
the dialog offers the refused files first, so the file that did not load goes as it is (an empty one too). It is a dialog
with the error, a note the player may write, and a choice of saved game, preset to the save in play (the last one the
game read from past its 262 KB header, which a load does and the Load Game list does not, or the last one it wrote);
with none in play it is No save, so a save goes only when the player picks one. Send posts the note, the error and the last 2,000 lines of the engine log (`/api/report/send`); the server
keeps it as a report file marked as sent, with no need of the statistics' consent, since the player sends it. The log
goes first, so it arrives even when the save does not. The save then goes packed with gzip in the browser, straight to
the bucket with a link the server signs for its packed size (`/api/report/save`, then `/api/report/save-done`, which
checks it is there), as `reports/<day>/<time>-<random>.sav.gz` beside the report. Only the page that sent the report can
add its save (a token in the report file, gone once the save is there). When the bucket does not let the page in (its
CORS rules missing or wrong: on the live site the first try failed so, "the connection to the store failed", where Cloud
Saves had gone through the server unnoticed), the page sends the packed save through the server instead
(`/api/report/save-body`), and the engine log says why. The server writes it to a file on its disk with its sha256
and streams it to the store (`s3.putFile`), so a large save (a player's was 446 MB, more than 150 MB packed, which
the server once held in memory and refused) needs no memory; at most two such files at once. A server without
a bucket takes the log only, and the dialog says to send the save another way. When the save did not go (the server
busy, the store failing), Send the save again sends it to the same report. The page cuts each log line to the 400
characters the server keeps, so a log of long lines still fits. A save may be 400 MB packed straight to the bucket; a
machine takes 200 reports, 40 saves and 4 GB a day, and the server checks a save it takes itself (its report, token
and announced size) before it reads a byte of it. The
admin page marks such a report "Sent by the player", shows the note and the save, and Download the save gets it from
the bucket (a link for an hour) and unpacks it under its own name. Reports and saves go after 90 days.

**Answers to reports (`answers.js`, `stats.mjs` `setAnswer`; 8 December 2026).** The admin page's Errors tab has an
Answer button on each report: the text (2000 characters at most, English as written, no personal data: the box says
so) goes to `reports/answers.json`, by the id the report itself carries (`g:<sub>` for an account, `a:<uuid>` for a
browser); a report with no id (`a:unknown`) can't be answered. `PUT /api/admin/report-answer { key, text }` (an empty
text takes it away) is the admin's: the admin page (`x-cm`, same site) or the admin token; the support token's only with its switch (below).
The page asks `GET /api/report/answers` (its `mail`: whether an answer can come by email too) at its start and at each change of account: the signed-in account's answers by
its session, and this browser's by its id (`?anon=`, sent only when the statistics are allowed, as the reports). An
answer not seen yet gives a toast once a visit and the dot on Help's button; Help lists the answers (as text, never
HTML), and opening Help marks them seen (`POST /api/report/answers/seen`, the page's own ids only). A new text is unseen
again. At most 20 answers an id, the newest; they go after 90 days with the reports, and an account's go when it is
deleted. The log names the report, never the text or the player. Support for every player, not an early-access feature.

**Answers by email (`answermail.mjs`, `drawmail.js` `answerMail`; 23 December 2026).** An answer in Help reaches only a player who comes
back. Beside Save answer, for a report of an account, "Also send it by email" (ticked for a report the player sent, not for
an automatic one, nor when an answer is edited) sends it once, at that press: `PUT /api/admin/report-answer { key, text, email: true }`
from the admin page of a signed-in admin only; the admin token or the MCP saves the answer and sends nothing (the support token: below). The email: the report's day,
the player's words (500 characters; else the error's, with the names taken out), the answer as written, a link to Help
(`/?help=answers` opens it; from the preview to a player of the main site, the plain address), a stop link; no log, no save's name, no picture. In the language of the account's draw entry, else
English. The answer is saved first and stays: a failed email is said in the box, which stays open to try again; `emailed` is
kept with the answer and shown in the list. Two presses, or two servers, send one (`mailClaim`). Right before it goes, the player's stop, the account and the answer are read again: one
stopped, deleted or taken back meanwhile gets no email. The stop link
(`/api/report/mail-off`, a sealed token; also a mail app's one click) asks on a GET, stops on a POST and can start them again;
who stopped is in `reports/nomail.json` by account id until the account goes: Stop in an email of a deleted account writes nothing, and the ids of accounts that a server
of before deleted are cleared at each server's start and once a day (`tidy`). The log names neither the address nor the player.
These emails come from `CM_ANSWER_FROM`, by default support@cm0102.app (Resend verifies the domain, not each address:
resend.com/docs, "Sender email addresses in Resend"); a reply goes to `CM_CONTACT`.
It needs `RESEND_API_KEY`, `CM_PUBLIC_URL` and `CM_SESSION_SECRET` (`CM_CONTACT` as for the others); without them the box
says that the server sends none. Send to the developer says how an answer would come (Help, email, or none: a guest with the
statistics off). The Errors tab: "Sent, not answered" (every state but No need to fix, the oldest first; its count is on the tab),
the same count on an open cause, and at Fixed a ready answer in the box, which goes only when it is saved. Tests:
`test/answermail.test.js`, `early-check.mjs`.

**Answers with the support token (`answermail.mjs` `bySupport`, `stats.mjs` `supportAnswer`; 25 December 2026).** Off unless
`CM_SUPPORT_ANSWERS` is `1` (in Help only: a request with `email` is refused, 403, and nothing is saved) or `email` (by email too). Then a
developer's session may answer one report by its key: `PUT /api/admin/report-answer { key, text, email? }` with the support token.
- *Which reports:* one that the player sent, or that came with the error box that stopped the game (`where` is `fail`; not a sudden stop,
  which is a guess), of the last 30 days.
- *The reply:* `{ key, saved, mail }`, mail being `sent`, `already` (an email of this report went, or may have gone: none goes again),
  `limit`, `in Help only` (the player was signed out: it shows in Help in that browser), `no account` (deleted), `stopped` or `failed`, and
  nothing of the player, as the log.
- *The text (`supportTextRule`):* 1000 characters; links only to `https://cm0102.app`, no other web address, no email address but
  support@cm0102.app, no phone number, and no character but the letters of the site's languages, digits, usual marks and
  pictures (one that shows nothing could hide an address). The refusal says which rule. It goes out in the site's name, and whoever holds the
  token reads what strangers wrote in their reports; no filter keeps one player's words from another, so that stays the session's duty.
- *The limits:* 20 answers written or changed a day (UTC), 20 emails a day, one email a report, for all players and both servers, in
  `reports/support-answers.json` (the reports' keys and times, 30 days), counted before an answer is saved or an email goes: what cannot be written
  is not sent. An email that the mail service refused may be tried again; one that may have gone (no answer in time, a 5xx) not. The same text again changes nothing.
- *An admin's word stands:* an answer of an admin, or one an admin edited, is not written over, and a report whose answer an admin took back gets
  no other (409). A version of before this does not note that an admin took back their own answer: use the Admin of a site that runs this one.
- *What is shown:* the list says "Answered by support"; Edit answer and Remove the answer work as for any other. The player reads "Answer from the
  CM 01/02 Web team", in Help and in the email, not "The developer answers", until an admin edits it. A page of before 25 December shows it
  without that head, and its message and the line over the list say that the developer answered.

The MCP can't send. **The preview sends no other email**, also with the mail key (`mail.mjs` `mailersOf`): no welcome, draw or membership email. Its
emails with answers link to the main site; only their stop link is the preview's, for it works where it was made. **Before emails are on, the paragraph on answers by email in the main site's privacy page** ("Emails from the site") must be there,
agreed by the owner. The owner's commands: `web/deploy/README.md`, "Answers with the support token". Tests: `test/answermail.test.js`, early-check.mjs.

**All reports of a person (`stats.mjs` `personReports`; 23 December 2026).** The list keeps the last 200 reports (and the last
200 sent ones); the files stay 90 days. On the admin page, People, a person's details, All reports (with the person's count; also the button where the Errors tab,
filtered to a person, lists fewer than were counted) looks through the files
for those that carry the account or one of its browsers, the newest first, with Open, Answer and the state, also for one
that has left the list. `POST /api/admin/person-reports { id, before }` is one step: at most 400 files read (4 at once, about 4 s), one
search at a time on the server, then the page asks on from `before`, with a pause, and says how far it got; after 20,000
files read it stops until Go on. Of a file it reads the first 200 bytes (the id is there) and only the person's own whole. A
new report's file name ends in a mark of whose it is (`x` and 16 hex digits of the id's hash), so others' are passed without a
read; the log leaves the mark out. For a signed-in admin's page only: not the admin token, the support token or the MCP. Not
found: a report sent signed out with the statistics off (it says no person), and automatic ones past a day's limits
(counted, never kept). Tests: `test/personreports.test.js`, `early-check.mjs`.

**Your reports (`myreports.js`, `stats.mjs` `sentBy`; features.js `my-reports`, Club Legends first; 22 December 2026).**
Help, under the answers, lists the reports this player sent with Send to the developer, the newest 50 of the last 90
days: the day, the start of their own words (without a note, the error the box showed), and how each stands: *Received*
(Open, Ask Claude), *Fixed*, *Fixed in the next update* (the version with the fix is not live yet, `causestate.mjs`
`fixLive`), *Noted as an idea* (Feature request), *Closed* (No fix, No need to fix), and whether it has an answer. The
answers themselves stay in the list above, for every player. Automatic reports are not listed. The page asks
`GET /api/report/mine` each time Help opens: signed in, the account's own by its session; signed out, this browser's by
its random id (`?anon=`, sent only when the statistics are allowed). The server gives no key, cause or name, and until
the day it answers only a Club Legend (403 with the day). Tests: `test/myreports.test.js`, `test/myreports-check.mjs`.

**20 sent reports a person a day.** By the account, the browser's random id, or, without one, a hash of the
address under a random key of that day, in memory only and gone when the day ends (`stats.mjs` `send`; a day is UTC). The next one is refused (429 with `limit`), and the dialog says so and that what the
player wrote is kept: it is in this browser (localStorage `cm0102-report-draft`, a month) after any report that was not sent,
in the box again when it opens, and goes with the next one that is sent. Check: `test/reportlimit-check.mjs`.

**A notice of each report (`notify.mjs`).** With `CM_REPORT_WEBHOOK` set (web/deploy/README.md), each sent report gives
the developer one short message on a Discord, Slack or Telegram webhook: the game's error, the browser, whether there
is a note, the save's name and size, and a link to the admin page (`CM_SITE_URL`, or the app's address on Fly; never the
request's Host, which a sender could set). The note, the log and the save stay on the server. The message waits up to
90 seconds for the save, so a report is one message, and at the end of the wait it reads the report file, so a save that
reached the other machine counts. At most 30 a day, then one that says more came.

**Tactics (`tactics.js`).** The game keeps a player's tactics as it does on a PC: Tactics, Save As on the tactics screen
writes `<name>.tct` in the folder `tactics` of the user folder, and Tactics, Load lists that folder. A saved game
keeps the tactics folder of the computer where the game began (`E:\tactics` from the Bosman Edition on a PC,
`C:\Program Files (x86)\Championship Manager 01-02\tactics` from the original): the engine takes such a path as the
game folder's `tactics` (`src/recomp_rt/win/tactics_path.h`, in `win_host_path`), so an uploaded save saves its tactics
here too (before, Save As said "could not be saved", or wrote where Saved games does not look). The same for the
manager's `training`, `search` and `print` folders (Save Training Schedule, Save Quick Search, Save Printout; before,
"Unable To Save", or a file in `/user/_outside/...`; docs/research/2026-12-18-pc-save-user-folders.md), also from a PC
game folder on D:. At the start the engine moves the files an older version kept in such places into `/user/<folder>`
(`old_folders.c`; "(2)" where the name is taken, nothing overwritten). Saved games has a
Tactics section to download them, upload others (from the PC game or a friend; several at once) and delete them, and
Download all takes them too (`tactics/` in the zip). An upload must be a tactic of the game: a version word of
0x98EC54 to 0x98EC5E at offset 0, in either byte order (big-endian when the file ends with 0xF1FFFFF1, as the loader
0x5b5d10 reads it). The presets that ship in `Data` (`*.pct`) store the version plus 0x075BCD15 and differ in nothing
else from the same tactic saved by the game; the tactics screen's Load refuses such a file ("Unable To Load"), so an
upload of one, as a `.pct` or a `.tct`, is stored with the plain version and as `.tct`, and then loads. A file is judged by what it holds, not its name (18 December 2026: a player's forum tactic came as `.tac`): a
tactic named `.tac`, `.tct.txt` or with no extension is stored as `<name>.tct`, the only name the game's Load lists
(`file_dialog_build` 0x58f7c0 searches `<folder>\*.tct`), and a `.zip` gives every tactic in it (`tacticsOfUpload`); Upload
a save does the same with a zip's tactics. They stay in the
browser's storage with the rest of the user folder, and with Cloud Saves they go to every device of the account
(Cloud saves, below).

**Training schedules, searches and printouts (`userfiles.js`; features.js `user-files`, Club Legends first).** The
game writes three more kinds of a player's files, each in a folder of the user folder beside `tactics` (the folders of
`HUMAN_MANAGER::reset_human_record` 0x5fb810): training schedules (`training/*.tsh`, Load and Save Training Schedule),
searches and short lists (`search/*.pls`, Load and Save Short List, the search screen) and printouts (`print/*.txt`,
Save Printout, the Hall of Fame). Saved games has a tab for each, after Tactics: a list, Download and Delete, and
Upload for training schedules and searches (several at once, or a zip). An upload is judged by what it holds, as the
game checks it: a training schedule starts with 0x200CB and 1 (`training_schedule_read_file_header` 0x8b5820), a search
with 0x24A9E, 1 and its kind 1 to 3 (`player_search_read_file_header` 0x7bcee0); anything else is refused with its
reason. A search keeps the password of the manager who saved it (+0x134; the Load list compares it with the manager's,
`HUMAN_MANAGER::get_password` 0x5fde40, so the game asks for it): the note says so. A search made in another game can
list other people (the game drops the invalid ones, `purge_invalid_results` 0x7b1520). Printouts only download: the
game never reads them. Download all takes the three folders for every player (the zip holds a player's files as a PC
does), and Upload a save brings a zip's `training/` and `search/` back to Training and Searches for a player who has
the tabs (anyone else gets a note that says why they were left out); `print/` stays in the zip (the game never reads a
printout). A search's kind is 1 to 4: 4 is the search screens' player search (0x7bd25f, written by the constructor at
0x7ae432). Not in Cloud Saves:
a later decision (the owner, 18 December 2026). The research: docs/specs/2026-12-18-tactic-import.md. Tests:
`test/userfiles.test.js`, userfiles-check.mjs.

## Cloud saves

Cloud Saves are one of the two parts of **Membership**, the paid plan (the other is the Scout, "The Scout"): a member
has both; the account record's flag stays `cloud`, and the settings below keep their names. Players can sign in with
Google. An account with cloud saves keeps its saved games in the cloud as well as in the
browser: a save made on one computer or iPad is there when the game starts on another. Without an account, or on an
account without cloud saves, nothing changes: the saves stay in the browser, and Saved games downloads and uploads
them as files.

**How it works.** The server (`cloud.mjs`) runs the Google sign-in (the authorization code flow, with PKCE) and keeps a
signed cookie; no script of Google's runs on the page. The saves go to an S3 store (Tigris on Fly.io, `s3.mjs`),
gzip-compressed, under the account's Google id. The page (`account.js`):

- Before the game starts, the saves made elsewhere come into the user folder, so Load Game lists them. A slow
  connection gets a "Start without them" button after 5 seconds.
- After each save, the new or changed save goes up ("Saved to the cloud"). With no connection it goes up later. A
  large save (100 MB and more) that went up less than 10 minutes ago waits ("Goes up soon" in Saved games) and goes at
  the next minute's try once that time is past, or at once when the tab is left (hidden): a player who saves a game of
  690 MB every few game days would otherwise send about 300 MB packed at each save, and the other saves would wait
  behind it (`BIG_SAVE`, `BIG_EVERY_MS` in `account.js`). Its first upload goes at once. On an iPhone, an iPad or an
  Android phone a large save does not wait (`holdBig: false`): they stop a page seconds after it is left, too soon for
  a large upload, so the save stayed here and the other device played the older copy.
- While the last version of a save is only in this browser (on its way, waiting its time, or not taken), the bar's one
  cloud note (`#cloud-status`, `loader.js` `drawCloudBar`; the owner, 16 December 2026, "one place": it replaced three
  buttons) says "Not in the cloud yet" (after 4 seconds; its title is that state's one short line, its click opens Saved games, whose
  `#saves-behind` line says it too, with the whole sentence and the save's name behind its ⓘ; with the cloud full,
  only new versions of saves it holds), so a player does not go on with an older copy on another device (`loader.js`
  `drawBehind`). A page that comes back into view sends what is behind at once, not at the next minute; on an iPhone,
  an iPad or an Android phone (leaving stopped its upload) a message also says it is not in the cloud yet.
- When a tab is left or closed (`pagehide`, or hidden) while a save is not in the cloud yet, the page leaves a note
  of it on the server with a keepalive request (`account.js` `leaveNotes`, `POST /api/saves/<name>?unsent`: the save's
  name, the time of its version, this device's id and name, no save bytes; once per version, and again at the next hide when the server did not take it). The store keeps one per
  save and device (`unsent/<account>/<name>.<device>.json`). The account's other devices get the notes in the saves
  list (`unsent`) and show one quiet warning, in the bar's cloud note ("On another device", its title one short line, its click
  opens Saved games) and at the head of Saved games, one muted line however many: "3 saves on another device not uploaded". It opens
  to a sentence for each: "<save> on <device> isn't in the cloud yet. Open the game there to finish uploading it." It asks nothing and blocks nothing; "newer replaces older" is unchanged. A note goes when that
  version or a newer one reaches the cloud (an upload through the server or straight clears it; the list drops one the
  cloud has caught up with) and 14 days after it was left (`cloud.mjs` `NOTE_DAYS`). An account keeps `maxSaves * 4`
  notes at most: one more is refused (507), and a list reads no more than that. Under the sentences stands "This does not stop your
  other saves from uploading": a note is only shown, the sync never reads it. A device's name is its kind and
  browser from the user agent ("iPhone (Safari)", `deviceName`); its id is kept in the browser's storage
  (`cm-device`), so a device never sees its own notes. Notes are left, and the warning shown, for every account with
  Cloud Saves: not early access (the owner's choice, 6 December 2026). Tests: `test/cloudnote.test.js` (two devices against the server), `cloud.test.js`
  (the notes on the server), cloud-check.mjs (the bar, Saved games).
- **Saved games on a small screen** (the owner, 24 December 2026, on a player's phone held sideways: "The orange filling most of
  screen."). The cloud's messages over the list (`#saves-notices`, `loader.js` `drawNotices`) are a line each: Reload to sync, this
  device's own saves not in the cloud, other devices' saves, saves of the preview, in that order, so the one that asks something of the
  player is first and plain. More than two: the first, and one line for the others ("2 more messages"). Lines open, and are folded at
  each opening of the window. On a phone (up to 640 px wide or 480 px high) the text, Install the game, the Membership line and the room
  left stand under the list (CSS `order`; a warning of little room stays over it); sideways Close is on the title's line and the tabs on
  one line, except on the tab Careers, which scrolls whole. `test/savesroom-check.mjs` holds it: the list's head and a whole row in
  view at 667 x 375, 844 x 390 and 375 x 667, under every message, in ten languages, also in a wide font; `--measure` gives only the numbers.
- The X of such a warning (a player's saves were gone from the phone, and nothing ended its notes; 24 December 2026) hides that one
  note, of that save and device (the X of the line: all of them), on all devices of the account (`account.js` `hideNote`, `POST /api/saves/<name>?unsent=hide` with the
  device and the time of the version shown). No save is touched. The store keeps the note as `{ name, device, saved, at, hidden }` for 90
  days (`HIDDEN_DAYS`): the same version left again stays hidden, a newer one is told again, and a newer note than the one shown is not
  hidden. It has no `deviceName`, so a page or a server from before this shows nothing for it (such a server forgets it after 14
  days, or when the device leaves the note again there). A device that deletes a save in Saved games takes its own note of it away
  (`deletedHere`, `?unsent=gone`), without a connection at its next sync (`unnote` in the sync's file), which does not wait for it, and it
  gives up after 15 seconds (review C365: it held the start of the game); other devices' notes stay, they may
  still have the save. All are POSTs: a server from before answers 400, where a DELETE would have deleted the save.
- The tactics of the folder tactics go too (`tacticsync.js`, `/api/tactics`): the cloud keeps one record per account
  (at most 200 tactics, 1.5 KB each), and a sync at the start, after an upload or a delete in Saved games, and each
  minute when the folder changed merges it with the folder, per name the newest wins (a file's time, or the time it was
  deleted in Saved games, so a deletion reaches the other devices). It goes up over the version it read; when another
  device wrote meanwhile, it reads and merges again. settings.txt stays on each device: it holds what suits that
  device (the picture size, the window).
- A save changed on two devices since they last synced: when the one in this browser is the newer (its time against
  the time the cloud's was saved), it goes up over the cloud's and nothing comes down. The server keeps the version it
  goes over for 30 days (`cloud.mjs` keepReplaced: `backup/<id>/<time>/replaced/…`, copied on the store before the write;
  the newest 3 of a save, 10 of an account), and a message tells the player, who brings it back in Saved games (the save's ⋯ menu,
  "Bring back the other device's version", `POST /api/saves/<name>?back=<time>`; the list's `replaced` says which there
  are), beside the later save, as "<name> (other device).sav"; an admin can as well (Cloud backups on the admin page). With
  the cloud full it stays kept. Data sets have no such copy: there both are kept, whichever is the later (`datasets.js` keepBoth). Without that copy nothing is written over: both
  are kept, as below. When the write fails, the copy goes only if the store answered with an error and still has the version
  of before: an answer that is lost says nothing, and one copy too many costs nothing. A page whose answer was lost sends
  the file again and is refused (409): it knows its own upload by the fingerprint and records it (`account.js` settled).
  An upload takes its place only over the version that the server looked at, or where there was none (`writeSave`: If-Match or
  If-None-Match on the PUT, or on the store's rename of a direct upload), so two servers of one store do not write over each
  other's saves; refused, the page keeps both. Tigris promises this between regions only for a single-region or multi-region
  bucket; for a global one within a region (the log line of `renameHonours` names the bucket's location). Data sets and the
  tactics are written on the same condition (`writeSave`, and the tactics' PUT): the live site has two machines. Tests:
  `test/cloudrace.test.js`.
  A store can name a version (HEAD) and refuse that very version in the condition, for good; why is not known (a tester's save stayed out of the cloud at
  every sync, 27 December 2026): the ETag it names is not the one its conditions use, or HEAD tells of an older version than the one there. A save's
  upload then asks once more after 2 s, and after that writes over nothing: what is there is moved to the replaced versions (kept 30 days), and the save goes
  to the free place (`setAside`; the log: "the store refuses the version it names"). What was moved may be another device's save that nobody saw: when it is
  the later by its own time (one that has not come yet does not count), and not this device's, it goes back to its place and the upload is refused; the save here goes in once it is the later. Refused at the free
  place too, the server looks once more with a move, and writes without a condition: one copy on the store, right after that look (an upload through the server
  waits in `incoming/` for it). On an error the version of before goes back. One server at a time goes this way for a save (`alonePass`: a mark in `incoming/`, five
  minutes at most); another one refuses its upload meanwhile. What is left: an upload over an empty or misread place that a second server writes in the usual way between
  that last look and the copy (one request) is gone over unseen, and so is one that the store lets through on a condition that is not true. This device's own version of before is deleted only once its bytes have its fingerprint (the page
  sends that of the last version it had: `mine`, `X-Mine-SHA256`).
  Where that fails too, the upload is refused (409, `refused`): on the page the save waits 10 minutes (`planSync` refused, of any size; a computer's tab that
  is left tries at once, a phone's does not), so that it does not go up whole every minute, the page says so, and no copy is made of the cloud's.
  Data sets have no such way: theirs stays refused. Each 409 of a save leaves its reason in the server's log ("an upload refused before it was sent", "at its
  end", with the start of both ETags), and so does a move that is answered 404 (the upload, or the version it goes over, is not found).
  A list that is behind must not bring an old version down over a later save: the page remembers the last ten versions it had of the save or went over (`knew`), and
  when the list names one of them again, older than the one here, nothing changed. After three refused pins an older version does not come through the server either. Only once the
  store refused its own version of a save (`doubt`, until the next upload that goes in as usual) do the times decide as well: a save here that is later than the cloud's, which the cloud has under
  no other name, is then kept beside it. Not on a healthy store: another device's clock may be slow. Tests: `test/cloudpin.test.js`.
  At its start the server tries the move on small files of its own (`renameHonours`, `meta/probe-rename-…`, deleted after): to a free name only, and over the version named, of a
  file that was sent, moved or copied to its place; the log says yes or NO for each, and so does `store` in `GET /api/admin/online-running` ("sent yes, moved NO, copied yes"). With one NO it copies uploads to their place, as the site did before 2027. What the copy
  loses against the move: it asks no condition. On one server uploads of a name still wait their turn and nothing is lost; with two (a second machine, or the preview beside the
  main site) an upload of another device that lands between this server's look and its copy, a few requests to the store, is gone over unseen (`docs/investigations/cloud-save-race.md`).
  These copies go with the save when the player deletes it (the question says so), with the account, and after 30 days. Remove
  from the cloud leaves them, still to be brought back, so a player with a full cloud can remove this very save and bring
  the other version back.
  When the cloud's is the newer, both are kept, nothing is lost: the other
  device's version as "<name> (other device).sav", in both places. A player asked for it (21 November 2026): "if the
  browser's version is newer than the cloud's, use it and update the cloud".
- *The order of a sync* (`account.js` planSync; `test/cloudorder.test.js`; 26 December 2026):
  1. up, the saves under 20 MB, the small ones first: they are only in this browser, and a full disk can empty it (*What is not in the cloud yet*);
  2. down, the saves here that another device played on: a large upload that does not get through, or "Start without them", must not leave the
     old career here to be played on (review C561);
  3. the saves kept twice, and those set aside; 4. up, the large saves; 5. down, what is new from elsewhere;
  6. up, the new saves for which the cloud has no place (the server says so once).
- *No place left in the cloud* (30 saves). The free places go first to the versions kept twice or set aside, then to the newest new saves. A save goes
  over another device's version only once that version's copy is in the cloud; where the copy finds no place, the server keeps the version
  itself (`x-over`, as above: 30 days) or refuses, and then nothing goes over it. The state remembers the copy (`beside`), so a sync that
  was cut goes on from there, with no second copy. While that copy waits, as it came, and the other device plays on, the later version takes its
  place at the next start, once it is stored whole; a copy played on here stays, and the later version comes beside it. While a game runs no file is replaced: the
  later version comes in beside the copy, the save here goes up in the same visit, and the copy of before (`outdated` in the state) is not sent and goes at the
  next start. It goes only while that very later version is here (size, time and fingerprint, read again from the file) and the cloud has no other one of
  its name: deleted, played on, renamed, not to be read, its name given to another career, or a note that does not say, and this copy is a save like any other (review C570
  and after). In the same way `beside` counts only while the copy is as it came (`besideAs`): else the server keeps the version that the save here goes over. Saved games
  says at its mark that it goes, and how to keep it. One such copy at the most. A message says that the copy is only in this browser and that a save has to be
  removed from the cloud; after that it goes up by itself. Before, the other device's version was written over and kept nowhere in the cloud.
- A cloud copy that this device sent itself is not a change made elsewhere. An upload can go through after its tab
  closed (a large save goes when the tab is left), and the page then never recorded the cloud's new etag: the next start
  took the copy for another device's and brought it down as "(other device)", at every reload (an iPhone, 21 November
  2026). The page now keeps the version it sends before it sends it (`sending` in the sync's state), and a copy whose
  length and save time, to the millisecond, are those of the file here or of that version is this device's own
  (`planSync`): nothing moves, or the newer save here goes up over it. The engine log says why each save moves
  (`page: cloud saves: <name>: up (changed here)`).
- Each save goes up with its fingerprint, the SHA-256 of its bytes (metadata `sha256` beside `raw-size` and `saved`;
  `X-Save-SHA256` through the server, `sha256` in a direct put), worked out in a worker while the save is packed
  (`sha256.js`: `crypto.subtle` wants the whole file in memory). Two versions with fingerprints are the same save
  exactly when the fingerprints agree, whatever their times: a save sent again, or the same bytes saved on two devices,
  is never kept twice, and other bytes with the same length and time are never taken for the same. A local version's
  fingerprint is worked out only when a decision needs it (the cloud's changed and has the same length) and kept in the
  sync's state (`prints`). Cloud saves sent before December 2026 have none: the length and time decide, as before.
  A data set's zip has one too, which the server works out itself on both ways in (`cloud.mjs` `sha256Of`), so a write
  that the store refused is never told as stored because the set there has the same length and time.
- A download never goes over a save that took its name after the list was read (`account.js` `down`, `saves.js` `comesIn`): an
  upload being stored or stored since, or a save in the game. That one stays, and the next sync finds both (above). An
  upload while a save of that name comes down gets a free name, as if it were here.
- A download straight from the store is pinned to the version its link names: the GET carries `If-Match` with the
  link's ETag, so a version another device sent between the link and the GET is refused (412), and a new link is asked
  for (at most 3 times, `direct.js` `downDirect`; then the file comes through the server, and the log has the status and the start of both ETags); a store that ignores `If-Match` is caught by the ETag it answers
  with. The bytes kept are always those of the ETag and fingerprint recorded. Through the server, one GET gives the
  bytes, the ETag and the fingerprint together (`cloud.mjs` `getSave`). `If-Match` makes the browser ask the store
  first (a CORS preflight): the bucket's rule allows every header (`*`, set by the server or in the console); a rule
  that did not would send the downloads through the server for that visit.
- A sync cut while it keeps a save twice (the other device's version came down, an upload did not finish) makes no
  second copy at the next sync: the cloud's version, kept here already as "(other device)", is no longer a change to
  bring in, and the save here goes up over it; the kept copy goes up at the next sync if its own upload was cut. Each
  cut sync used to make one more "(other device) (2)" (`docs/research/2026-12-06-cloud-save-copies.md`).
- While the game runs, a save in the browser is never replaced from the cloud; only new ones come in.
- Saved games shows where each save is, and Remove takes one out of the cloud (it stays in the browser).
- Account has Sign out and Delete account (the account and all its cloud saves, its statistics, share links, own
  background pictures and draw entry). `/privacy` says what is kept. A session counts only while its account record is
  there (`cloud.mjs` `liveSession`; every sign-in writes the record, so a sign-in whose record is not written fails): a
  cookie kept on another device after the deletion is signed out at its next `/api/me`, and the routes that write for
  an account (Cloud Saves, options, share links, own pictures, the draw, reports) take it as no one. A share written
  while its account is deleted checks the account again after its writes and goes (`shares.mjs` `hasAccount`).
  The statistics, share links and draw entry are forgotten each on its own (`server.mjs` `forgetAccount`): one that
  fails is tried again after 5 s, 1 min and 10 min, and kept in `forget/<sub>.json` until done, so the next start of
  the server takes it up again (`forgetLeftovers`). Each deletion's cleanup has a generation of its own (in the
  record): a sign-in that would make the account again finishes what is left first (`finishPending`, through
  `cloud.mjs` `beforeAccountCreated`; while a step still fails the sign-in fails, "try again"), and an older retry or
  restart then stops, so it never removes the new account's data. The account's own record is checked too: once
  `accounts/<id>.json` is there, no retry round starts, no record of what is left is written back (a round of the other
  machine that ends after the sign-in), and a start drops such a record unrun.
  The preview makes no draw and no Christmas module, but its Delete account erases the entry and the Christmas record
  too (`deletionSteps` with `s3`), and either server finishes a cleanup the other left. A step the server does not know
  (a newer server's) stays in the note, and holds up a new sign-in there; so a step's name, once shipped, is not
  dropped or renamed. Before 22 December 2026 a start skipped such a step and removed the note: the preview's for
  `draw` and `christmas`, the main site's for `christmas`.

**Gifts and another bucket.** Cloud Saves an admin gives are a file of their own (`grants/<id>.json`), which only Give
and Take back write; the admin page and `/api/me` read the store, not the server's minute-long copy, so both machines
agree at once (the admin page's People by the store's list of the gifts, which names each one's version: `plansOf`). The store has an id (`meta/store.json`, made at the first start on a bucket) that the lists name: when
the server is pointed at another bucket (`BUCKET_NAME` or its key changed), each page sends its saves and data sets to
it again instead of showing them as Only here. Gifts, accounts and statistics are files of the bucket too, so another
bucket starts without them.

**Straight to the store (`direct.js`, `cloud.mjs` "direct").** A save or a data set goes from the browser to Tigris and
back without passing the server's machine. The server checks the plan, the name, the size, the version (409) and the
count (507), then signs a link for 15 minutes (`s3.presign`, Signature Version 4 in the query: the length and the
headers are signed). The page sends the file to `incoming/<account>/…`; the server then reads its start (a save's
header; a data set's zip is read whole, 48 MB at most), checks it, and copies it to its place on the store (the bytes do
not come to the server); a file that fails the check is deleted and never replaces the save before it. A download is a
link too. At the start the server sets the bucket's CORS rules for the site's origins (`CM_PUBLIC_URL` and
`https://<FLY_APP_NAME>.fly.dev`, or `CM_CORS_ORIGINS`); the log then says `saves and data sets go straight between the
browser and the store`. `CM_DIRECT=on` skips the setting, for rules set in the store's console (`web/deploy/README.md`, "Straight to Tigris":
the key of `fly storage create` may not set them). When the store takes no rules, with `CM_DIRECT=off`, or when the
store does not answer a page
(the page's log says `did not answer this page directly`), the files go through the server as before. Uploads left in
`incoming/` go after a day.

*An upload that stands still* (27 December 2026, a tester's iPhone: "Saving…" for ten minutes; `test/cloudstuck.test.js`). Every sync waits for the
one before it, and a browser may never end a request whose connection died. So no request of a sync, for saves or data sets, waits for ever for its answer (`direct.js` `request`,
`sendFile`, `PATIENCE`; the body of a download has no limit yet): an upload is given up when nothing more of it has gone for 2 minutes, an answer after 3 (so is an upload of which nothing goes at all), counted in the page's own ticks, so
the time a phone slept does not count. It is then a lost connection, and tried again as one; an upload that is slow but moves goes on. The server lets a
file's upload take 2 hours as long as something comes, and lets it go after 2 minutes of nothing (`server.mjs` `timeBody`; Node's own limit
of 5 minutes for every request cut a save of 90 MB below 2.4 Mbit/s, each time from nothing). After a restart the last step (`?direct=done`)
waits for the check of the store, and answers 503, never 200, for an upload that it did not put in its place. An upload that was cut still begins again from its start.

*The tab's memory while a save goes up* (`disk.js` `steady`, `sha256.js`; `test/memorypace.test.js`). WebKit's `blob.stream()` reads a file ahead of its
reader, and the save is read twice, to pack it and for its fingerprint: 870 MB more in the tab for a save of 210 MB, 2,100 MB for one of 600 (WebKitGTK
2.52, which packs in memory; an iPhone packs on its disk, not measured). Both now read pieces of 4 MB: 610 and 1,270 MB. Chromium keeps the file's own
stream, for a stored file must not be cut there. A fingerprint that does not come within 5 minutes is left out, and the save goes up without it.

**Who has cloud saves.** The accounts in `CM_CLOUD_USERS`, every account with `CM_CLOUD_FOR=everyone`, and the
Google emails with a running Buy Me a Coffee membership of a level that gives them (`members/<sha256 of the
email>.json`, Payments, below), the accounts whose record in the store (`accounts/<id>.json`) says `"plan": "cloud"`
until `planUntil`: you set that by hand in the Tigris console. And the accounts an admin gave Cloud
Saves on the admin page (Give, in the Cloud Saves column of People): the record then holds `"given": { by, at }`, a
field of its own, and Take back removes it. A gift is as good as a payment: the
player's Account dialog says "Given to this account", from the page's next load.

**What players see.** The start box of a first visit, the Account dialog and Saved games show the two plans: Free
(the whole game, saves in the browser, download and upload) and Cloud Saves (`CM_PRICE`, "$5 a month"), with the
links to `/pricing`, `/terms`, `/refunds` and `/privacy`. Signing in alone changes nothing; it is how cloud saves
know their account. A signed-in account without Cloud Saves gets the "Become a member · $5 a month" button and the
email to join with; the button opens the membership page of Buy Me a Coffee in another tab (the game keeps running).
The page then asks the server every 5 seconds for 20 minutes, and at once when the player comes back to its tab, and
turns Cloud Saves on by itself once Buy Me a Coffee's webhook has come; the running game's saves go up. A member has a
Your membership button (Buy Me a Coffee: change, pause, cancel); a member of a level without Cloud Saves is told so.
After the first save in a browser, a
player without Cloud Saves gets one message about them.

**Payments (Buy Me a Coffee).** Cloud Saves are sold as a membership on Buy Me a Coffee, paid by the month or by the year. Its webhook
(`/api/coffee/webhook`, signed: `x-signature-sha256` is the hex HMAC-SHA256 of the body with the webhook's signing
secret, `billing.mjs`) names the supporter's email; the server keeps the membership by that email
(`members/<sha256 of the email>.json`: the email, the membership's id, level, state and the end of its period; no
name, no amount), so a player may join before signing in. Delete account keeps that record while the membership still runs (a
cancel for the period's end), so signing in again gives the level back at once, with no second welcome; one that is
over goes with the account, removed only at the version read (as the sweep below), and a record that changed
meanwhile is read and checked again: a renewal that makes it renew again stops the deletion with "Cancel your Buy Me a
Coffee membership first", and nothing of the account goes (`test/deleteetag.test.js`). A record that cannot be read,
or a removal that fails, answers 503 "try again in a minute" and deletes nothing (review C57). A record that is over and whose
email no account has is removed by a sweep, each 6 hours
(`cloud.mjs` `sweepMembers`; privacy page, "Deleting your data"; tests `test/memberdelete.test.js`). The sweep removes
only the version it read, so a renewal that Buy Me a Coffee writes meanwhile stays: a DELETE with If-Match on its ETag
where the store honours that, else a conditional PUT that blanks the record (`{ on, swept }`, nothing of the member)
and keeps the key; a blank is removed a day later, by the sweep, only if a second read finds that very blank (review
C58). The server finds out which at its first sweep, on a scratch key, and says so in the log ("the store
honours If-Match on DELETE" or "does not"). Tigris documents If-Match on PutObject; for a DELETE its docs say only
that a failed condition answers 412 (`test/membersweep.test.js`). The account whose Google email is that email has Cloud
Saves while the membership runs: an active one to the end of its period plus three days (for the renewal's webhook),
one canceled for the period's end until then, a paused or canceled one none. Its level counts as a site level
(`CM_LEVELS`, "Levels and early access" below): Squad Player and up have Cloud Saves. An older event of the same membership than the last one (a retry) changes nothing; a test
event of the dashboard (`live_mode` false) is only logged. A player who joined with another email: give Cloud Saves on
the admin page. An account with a running membership cannot be deleted until it is canceled. In Buy Me a Coffee:

1. Memberships: turn them on and make the levels (for example Supporter, Squad Player, Club Legend); the monthly price
   of the Squad Player level goes in `CM_PRICE`.
2. Integrations, Webhooks: a webhook `https://<your-app>.fly.dev/api/coffee/webhook` with the events
   `membership.started`, `membership.updated`, `membership.cancelled` and `membership.paused`. Keep its signing secret.
   Send test event: `fly logs` shows `Buy Me a Coffee test event …: the signature holds`.
3. The settings below (`BMC_*`, `CM_COFFEE_URL`, `CM_SELLER`, `CM_CONTACT`).

**Paddle** was the first way to pay, and was removed on 7 December 2026: no one had a subscription through it. Its
route, webhook, checkout and settings are gone; Buy Me a Coffee is the one way to pay.

**Set it up** (once). It is off until all of these are set; the server says at the start which ones are missing.

1. Google: in [console.cloud.google.com](https://console.cloud.google.com), make a project. Google Auth Platform,
   Branding: the app name, a support email, and the privacy page `https://<your-app>.fly.dev/privacy`. Audience:
   External, then Publish app (while it is "Testing", only the test users you list can sign in). Clients, Create
   client: Web application, with the Authorized redirect URIs `https://<your-app>.fly.dev/auth/google/callback` and,
   to try it on your computer, `http://127.0.0.1:8080/auth/google/callback`. Keep the client id and the client secret.
   The app asks only for the basic scopes (openid, email, profile), which need no review by Google.
2. Tigris: a private bucket and an access key for it. On Fly, `fly storage create` in `web/deploy/stage` makes both and
   sets `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` and `BUCKET_NAME` on the app.
   With a key of your own Tigris account, set those five yourself (`fly secrets set`, below); `AWS_ENDPOINT_URL_S3` is
   `https://t3.storage.dev` (or `https://fly.storage.tigris.dev`), `AWS_REGION` is `auto`.
3. The rest, as Fly secrets (`web/deploy/README.md`, "Accounts and cloud saves"), or as variables for a local server:

| Variable | |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | the client of step 1 |
| `CM_SESSION_SECRET` | 32 characters or more, random (`openssl rand -base64 48`): seals the cookies. A new one signs everyone out |
| `CM_PUBLIC_URL` | the site's address, `https://<your-app>.fly.dev` (default: the address the browser used); `www.` of it goes on to it |
| `RESEND_API_KEY` | the key of Resend (resend.com): the draw's emails ("The monthly draw"); unset: none sent |
| `CM_MAIL_FROM` | the sender of the emails (default `CM 01/02 Web <draw@cm0102.app>`; its domain verified at Resend) |
| `CM_MAIL_LIMITS` | how many emails Resend takes, `<a day>/<a month>` (default `100/3000`, its free plan); `0`: no such limit, so a paid plan of 50,000 a month is `0/50000`. The same on the preview, which shares the count |
| `CM_ANSWER_FROM` | the sender of the emails with answers to reports (default `CM 01/02 Web team <support@cm0102.app>`) |
| `CM_SUPPORT_ANSWERS` | `1`: the support token may answer a report, in Help only; `email`: by email too ("Answers with the support token"); unset: it may not |
| `CM_CLOUD_GRACE_FROM` | the day the two weeks after Cloud Saves end start, YYYY-MM-DD (default 2026-12-29; the terms name it); `CM_CLOUD_GRACE=off`: no deletion |
| `CM_DIARY_SYNC` | `on`: the Career diary's copy in the account (`careers.mjs`); unset: off, the diary stays in each browser |
| `CM_DRAW_FIRST` | the first month the draw draws, YYYY-MM (default 2026-11, drawn on 1 December 2026); `CM_DRAW=off`: no draw |
| `CM_MOVE_DATE` | the first day of the move to a new address, YYYY-MM-DD ("The move to a new address"); unset: no move |
| `CM_MOVE_TO` | the new address of the move (default `CM_PUBLIC_URL`) |
| `CM_MOVE_OLD` | the old addresses, comma separated (default `https://<FLY_APP_NAME>.fly.dev`) |
| `CM_MOVE_STOPS_MONTHS` | months the old address runs the game (and Cloud Saves) from `CM_MOVE_DATE`, then only the move card (default 3) |
| `CM_MOVE_ENDS_MONTHS` | months after which the old address sends visitors on (301; default 5; `none`: never; never before the stop) |
| `CM_CLOUD_USERS` | emails with cloud saves, comma-separated |
| `CM_CLOUD_FOR` | `everyone`: every signed-in account has cloud saves |
| `CM_PRICE` | the monthly price of the Squad Player level on Buy Me a Coffee, which the page and the pricing page name (default `$5 a month`). No page names another level's price, and the terms name no amount: each level's price is its own there |
| `CM_SELLER`, `CM_CONTACT` | your name and contact email, on the terms, refund, privacy and pricing pages; the name also ends the footer "Made with ♥ by …" of those pages and of the game's page (a strip under the game; not in full screen or on a short screen) |
| `CM_YOUTUBE_URL` | the YouTube channel of the how-to videos (an `https` address of youtube.com or youtu.be): "Video guides" in the game page's footer and a line in Help |
| `CM_UPGRADE_URL` | without Buy Me a Coffee: where "Get Cloud Saves" leads |
| `BMC_WEBHOOK_SECRET` | the signing secret of the Buy Me a Coffee webhook; with it (and a membership page) Cloud Saves are sold as a membership. Without it nothing is sold and the webhook answers 404, but the memberships in the store still count (the preview reads the main site's) |
| `BMC_MEMBERSHIP_URL` | the membership page (`https://`); default `CM_COFFEE_URL` + `/membership` |
| `CM_LEVELS` | the Buy Me a Coffee level names (or ids), lowest first, comma separated, any case: the first is Supporter, the second Squad Player, any later one Club Legend (default `Supporter,Squad Player,Club Legend`); a level not in it counts as Supporter |
| `BMC_CLOUD_LEVELS` | the older setting, read only without `CM_LEVELS`: its levels are Squad Player, any other Supporter (the log says `CM_LEVELS` replaces it) |
| `CM_CLOUD_MAX_SAVES` | the most saves an account keeps in the cloud (default 30) |
| `CM_CLOUD_MAX_SETS` | the most data sets an account keeps in the cloud (default 5) |
| `CM_DIRECT` | `off`: saves and data sets go through the server, not straight to the store; `on`: straight, with the bucket's CORS rules set in the store's console (the server does not set them) |
| `CM_CORS_ORIGINS` | the addresses the bucket's CORS rules let in, comma separated (default `CM_PUBLIC_URL` and the fly.dev address) |
| `CM_UPLOAD_BUDGET_MB` | the data set uploads the server holds in memory at once, through the server (default 160) |
| `CM_CLOUD_MAX_PACKED_MB`, `CM_CLOUD_MAX_RAW_MB` | what one cloud save may be, compressed and as it is (default 400 and 1024) |

A good start prints `accounts and cloud saves: on`. Each save is gzip-compressed by the browser; the server checks that
it is a saved game of CM 01/02 (400 MB compressed at most, 1 GB as it is; `CM_CLOUD_MAX_PACKED_MB` and
`CM_CLOUD_MAX_RAW_MB` set others) before it stores it. A save that comes through the server goes to a file on its
disk (`spool.mjs`), is checked from there and streamed to the store, so the machine's memory holds none of it (at
most two of the largest on disk at once; a third waits for the next sync). The limits were 64 MB and 256 MB while the
server held each upload in memory; long careers make larger saves (a player's was 446 MB). The saves list tells
the page both limits (`maxPacked`, `maxRaw`), so a larger save is not sent at all: it stays in the browser, Saved games
says "Too large for the cloud", a message says so once, and the sync goes on with the other saves. It goes again only
when it changes. Before (a player's log, 15 November 2026: "Hertha BSC 2011-12-11.sav up: HTTP 413"), the 413 stopped
the whole sync, so the saves after it never went up, and the failed sync packed and sent that save again each minute.

## Edit a saved game

Saved games has **Edit in Squad Hub** in the ⋯ menu of each save (the row: Play, Season review, Download, ⋯; the
menu holds Edit in Squad Hub and Delete, last and in red; the Databases tab's rows have the same menu). It opens the save editor (`editor.js`, `savedit.js`) in **Squad Hub**,
the page's name for the Editor since it also shows and scouts players (its bar button, its title and Help; once a save
is open, the title is the save's name and Players and Scout are its tabs):

- Search a player by name or club; the best players come first.
- Change current and potential ability, date of birth, the twelve position ratings, the 31 attributes the game shows
  (Technical, Mental, Physical, Goalkeeping, with Determination) and the hidden ones (Consistency, Important Matches,
  Injury Proneness, the feet, One On Ones and others). A change counts as soon as its field is left (Tab, Enter or a
  tap elsewhere), with no Apply to find at the end of the form; **Undo changes** beside the name puts the player back
  as he was shown, and **Save the game file**, shown once there is a change, writes them. A new player of a data set
  has **Add this player** and **Clear** beside his name instead.
- In a saved game, also what the GK Save Game Editor changes of a player (`savedit.js` `readMore`, `writeMore`;
  docs/research/2026-11-26-player-editor-fields.md): Player details (nationality, second nationality, caps,
  international goals, transfer value, club first-team and reserve squads; the national squads and the European
  registration shown, as the game sets them), Reputation and morale (home, current and world reputation, morale),
  Preferences (`preferences.dat`, the staff row's +0x65: three favourite and three disliked players or staff, and of
  clubs; a box offers the names that match), Personality (Adaptability, Ambition, Loyalty, Pressure, Professionalism,
  Sportsmanship, Temperament: staff +0x56..),
  and Contract (`contract.dat`: weekly wage, squad number, start and end, goal, assist and clean-sheet bonuses, the
  release fee and the five release clauses, transfer listed by club or by request, listed for loan, squad status).
  Also, as GK's other tabs (docs/research/2026-11-26-condition-retirement-fields.md): the playing condition (`injury.dat`:
  a percentage is full fitness and that match condition; Exhausted or Lacking match practice, words the game works
  out from fatigue, set its fatigue), the retirement state shown (general.dat's staff state; not changed: retire.dat
  would change length), Leaving on a Bosman, the release clauses' active state, played and missed in a row, the
  grievances (contract +0x45) and those about the club (+0x40) bit by bit, and an existing loan (the staff state's
  loan contract: wage share, dates, cup matches, against the parent club, status). These members are read when a
  form first opens (`SaveGame.loadMore`), not when the save does, so a large save opens as quickly as before.
  Only what changed is written; the wage and the contract end go to the contract and to the staff row's copies; a new
  nationality takes the player out of his national team. The game moves morale, reputations, value and squad
  numbers itself as the season goes on. A member's; a feature of `features.js` (`player-details`): Club Legends first.
- A saved game's player (for a member) and a member of staff are shown in tabs, as the GK Save Game Editor's: a
  player's Details, Attributes, Personality, Contract, Unhappiness and Loan; a member of staff's Attributes, Details,
  Personality, Contract and Unhappiness (a tab only when it has something). The tab chosen last stays chosen from
  one player (or member of staff) to the next. Every form of Squad Hub (players, staff, clubs) uses one field system
  (index.html, "The fields"): a field is its words and its control in a row, the control's width says its kind (a
  1–20 rating, money, a date, a choice), and ticks are a group of their own, the box before its words. Money shows
  with the language's separators and is plain digits, all selected, while it is typed in; a tick row is 44px high on
  a touch screen. The 1–20 colours are tokens (`--band-*`), which Red for the best sets anew. Another tab of Squad
  Hub (Players, Scout, Staff, Clubs) empties the right-hand panel. Under a player's + Shortlist and + Scout, a line
  says whose they are ("For Klaus Kastelmann"); with two or more human managers it is a choice of them, the same
  choice as the Scout's Manager list (kept for the save).
- The values are coloured on the game's 1–20 scale (low, middling, good, high; a position only where he plays): green
  for the best, or, by the viewer's choice above the attributes (kept in the browser; `features.js` `attribute-colours`,
  Club Legends first), red for the best with the low end grey. The same choice colours the game's own attribute numbers:
  Settings, Options has it as Colours (`gamecolours.js`, `features.js` `game-colours`, Club Legends first; a player who has it not
  yet sees the locked line there), and the page gives it to the game at each start and each change
  (`rt_web_attribute_scheme`, `src/recomp_rt/win/columns.c`: the running game only, settings.txt is not written). In
  the game red for the best turns the bands round, 16 to 20 red and 1 to 5 bright green, from the next screen it opens;
  the desktop builds have it as `attribute_scheme` in settings.txt and as Best attributes on the Squads tab of the
  options box. And
  the attribute groups stand side by side on a computer, as on the game's profile screen. On a phone upright the head
  has the way back, Save and Close on its first line and the file's name with Season review or Back to the game on the second; a name
  with room on the first line stands there when no button needs the second (`nameBeside`). A player's form has one way back, to the list.
- The numbers are those of the game's player profile. The game keeps 18 attributes relative to current ability (the
  technical ones, Anticipation, Decisions, Positioning): the editor turns them into the right bytes, and keeps them
  when the ability changes. A rating that the game cannot show with that ability (Heading 3 at ability 195, for
  example) gets the nearest one, and the editor says so.
- The save is written under its own name, so Load Game lists it; the file as it was goes to `backups/` as "<name>
  (before edit).sav" (Saved games, Older copies). With Cloud Saves on, the edited save goes up as any other save.
- With the vault (Where the saves live), a large save is not read whole: the editor reads the save's header and the
  nine tables it edits (a few MB) from the browser's storage, and writes the new file as a Blob of the parts it did not
  change (slices of the old file, which the browser copies on disk) and the tables it changed. The older copy is a copy
  of the save's record (`vault.copy`), so it is not read either, and the save keeps its name all the while (when it was
  renamed away first, a cloud sync in between could bring the cloud's version back over the edit). Before, a save of
  690 MB was read whole and written whole, three copies in the tab's memory. Without the vault (the Asyncify engine)
  the save is in memory anyway, and the editor copies it as before.
- If the save is loaded in the running game, save the changes in the editor and then load the save again: the game
  keeps its own copy until it loads.

Contracts, clubs, names and reputations are not edited, and a saved game gets no new players. The facts, with the
game's code addresses: `docs/research/2026-11-10-save-editor.md`.

## Levels and early access

Every account has a level (`levels.mjs`), each with everything below it: **Free** (what everyone gets), **Supporter**
(the same, as a thank-you), **Squad Player** (Membership: Cloud Saves and the full Scout) and **Club Legend** (Squad
Player, and early access). A player with no account is Free. The level is the highest of: the running Buy Me a Coffee
membership of the account's email (its level through `CM_LEVELS`), a gift of the
admin page (Squad Player or Club Legend; `grants/<id>.json`, one kept before levels is Squad Player), the server's
lists (`CM_CLOUD_FOR`, `CM_CLOUD_USERS`, a plan set by hand: Squad Player) and being an admin (Club Legend, so the
admin sees what Club Legends see). `/api/me` says `user.level` (`free`, `supporter`, `squad`, `legend`); `user.cloud`
is Squad Player and up. The account dialog names the level. The admin page's People shows it and where it comes from
(paid, gift, admin, server list), with Give Squad Player, Give Club Legend and Take back; Members shows the level each
membership counts as; Overview splits the members by level.

**Early access** (`early.mjs`, `early.js`): the owner releases each feature of the page in two steps, to Club Legends and then
to everyone, on the admin page (the owner's wish, 25 December 2026). A day is a calendar day and opens at its 00:00 UTC. On the
main site a feature is in one of three states:

| State | Players | Club Legends | Admins |
|---|---|---|---|
| **Not released** (every new key, until the owner says otherwise) | Nothing of it at all | Nothing of it at all | The feature, with a **Not released** badge |
| **Club Legends** (from their day) | Dimmed where it would be: "Club Legends have it now · everyone from {date}" (or "no day for everyone yet"), Sign in, Become a Club Legend | The feature, with an **Early access** badge | As a Club Legend |
| **Everyone** (from its day) | The feature, under its usual rules | The same | The same |

- **Nothing of it** means: no locked line, badge, row, tab or empty group, nothing in What's new, Help, the tour or the installed
  app's shortcuts, no answer of its server routes (as for an unknown one, or 403), and an option of the game locked with its row left out of the
  game's own options box (`rt_web_option_lock`). What a player set before (on the preview, or before it was taken back) is
  kept and not used until it is released.
- **The record** in the store is `early/release.json`: `{ features: { key: { legends: day | null, everyone: day | null } } }` (no `legends`: not
  released; no `everyone`: no day yet). Every decision is made from it, and one change, of one feature or of a wave, is one conditional write of it: all of it or nothing.
  The first run of the main site writes it once: a key with a day in the store, or of `RELEASED_BEFORE`
  (`features.js`: the 41 the live site had), is released, its day for everyone as it stands; every other key is not.
  A day that someone saved for a new key on the preview's admin page before then counts too: look at the list after the first run.
- **The preview's admin page** lists each feature as it stands on the main site (`early.plan()`), though the preview's players have every one, and its box says so. While
  the store has no record, the main site has not run a build with releases: the list is then what its first run will write, and each key that is not of
  `RELEASED_BEFORE` says "not on the main site yet". Afterwards the store does not tell which build the main site runs, so a feature that only the
  preview has stands under Not released with no mark, and the group's text says that the newest may not be there yet.
- **Plans.** For those keys alone, and only while there is no record, the preview's admin page takes days (the owner, 25 December 2026): one feature or a wave,
  or cleared; never "now". They stand in the record's file as `{ planned: { key: { legends, everyone } } }`, written as a change of the record is: one conditional write,
  `was` compared in it, read back. The build of before reads only `early/features.json`, which the preview never writes, so no player of the main site has anything of a
  plan, and that build's writes cannot touch one. The main site's first run puts the plans into the record it writes (`withPlans`), above any
  day the older file has for the key; a day that has passed means that the feature comes out with that version. The preview's own players see nothing of a plan.
  **A build that knows the record and not the plans (main between `621f04e1` and this) must not go live over one**: it takes the file for unreadable, so what the
  live site had counts as open to everyone and every new feature as not released.
- **The copy**, `early/features.json` (`{ key: day for everyone }`), is the older file. It keeps its form, because a build from before reads only it, and this build
  never decides by it. It is written after the record. If that write fails, the change holds all the same, and the next read (within a
  minute) writes it again; a way back in that minute would show the day of before. The key `written by the site` in it holds what this build
  wrote (older builds pass over it and keep it), so a later change by an older build is seen.
- **After a way back**, when this build runs again: a day that the older build set (its admin page, or its own 14 days for a key without one) is taken over into the record, once,
  for the players had it. Two are not taken over: a day for a feature that is not released (it stays hidden), and a later day for one that is open
  to everyone (it stays open). For these the admin page says which day it was, until the owner changes the feature.
- **`everyone: true`** (`features.js`; the owner's choice, e.g. `year-story`): one day, for every player at once. **`legends: true`** (`preview`):
  one day, for Club Legends, and never for everyone. A new key of either kind waits for its release as any other.
- **`needs`** (`features.js`; an option of Settings, Patches needs `game-options` by itself): the features without which one is half a
  feature. Admin asks before it is released without them, or before they are taken back from under it. Looked at and found to need nothing:
  `own-club` (its tab, its player form and its gates ask for no other key; the other tabs of Squad Hub are there without it, and it without them) and
  `career-diary` (its pictures are part of the same key).
- **The page** asks `earlyState(account.me, key)` (`early.js`): `open`, `early` (draw `badgeHtml(account.me, key)` beside it) or
  `locked` (draw `lockedHtml(day, { signedIn, offer })` in its place, which is empty for a feature not released). What stands around
  the gate (a tab, a heading, a line of Help) has `data-gate="<key>"` (more keys: there while one of them is); `applyGates` takes those off the page with
  one rule, in the Angular screens too. `noday: [key]` in the answer: no day for everyone yet. Such a key also has a day 14 days on in `features`, only
  for a page from before this in an open tab, which would otherwise show the feature as open; the page itself never shows it (`withNoDays`). `/api/me` says `early: { legend, features: { key: day }, opened, hidden: [key] }`, and for
  a Club Legend `released: { key: day }`; an admin gets `unreleased` in place of `hidden`. `features.js` itself is a public file of the page, so somebody who
  reads the code can see the names of what is to come.
- **A route of the server** asks `early.allows(key, { level, admin })`.
- **When the store cannot be read**, the last answer holds. A server that never had one counts the 41 as open and hides every other
  key, with `unknown: true`; the page then keeps what this browser had at the last good answer (localStorage `cm0102-features-had`).
- **What's new** follows the release to the player's level: a Club Legend sees a feature as new from the day it was released to
  them, everyone else from the day it opened to them. The panel opens by itself, once, at the player's next start ("What's new" below).
  For it the record also keeps `came: { key: { legends, everyone } }`, beside `features`: when a feature first opened to each, where its day does
  not say it (released with "now" in the middle of a day, or its day moved or taken back after it had opened; with the main site's first run: that
  moment for every planned day that had passed). `/api/me`'s `early.since: { key: { legends, everyone } }` is what this player has, with those moments.
- **The admin page's Early access tab** (`admin-early.js`): what comes when, in days; the lists Not released, Club Legends now and Open to
  everyone, each feature with its line and its two days; Release to Club Legends now, Open to everyone now, Take back (it says that
  players lose it, and asks); several selected and changed as one wave. A day for Club Legends fills in the one for everyone 14 days later, to change or to empty.
  Each change carries the days the admin saw (`was`; without it: 400), and every attempt to write compares them with what the store has at
  that moment. So of two admins or servers who change the same feature at the same time, one succeeds and the other gets 409, with nothing of their wave written; changes of
  different features both hold. This rests on the store's conditional writes; as it is not proven that the real store keeps them, each save is also read back and compared, and
  the page says when something else is there. Without them one case stays unseen: two who save within the same second or so.
  The routes: `GET /api/admin/early`, `PUT /api/admin/early { changes: [{ key, legends, everyone, was }] }`. A change reaches the players within
  about a minute (each server reads the store every 60 seconds), and an open page at its next `/api/me`.
- **The preview** shares the store, hides nothing (a feature not released is there as early access, for the preview's own audience) and
  changes nothing: its Early access tab only shows the days, says so, and links to the main site's.
- **A Library database** has its own single day: the library form's "Club Legends only until", empty by default:
  everyone at once. A community database is never locked (the owner, 30 December 2026); a day is only for a season of our own. Until that day `/api/library` lists it with `early` and, for a player below Club Legend,
  `locked`; its zip and its download link answer 403 with the day. Its picture stays public.
- **Going back** to a build from before the two days (`cloud-deploy.sh --back`): it reads `features.json` alone. The features it does not know it
  does not have, so nothing that waits comes out, nor on a page newer than the server: an open tab, the browser's kept copy, or a deploy with one machine still old (early.js `withNoDays`: what the server does not
  know is hidden, also a single feature that a build with releases does not have yet: `/api/me`'s `early.knows` names those it has; reviews C385, C387). A feature of its own with no day for everyone yet gets 14 days there, and that day then holds: give it one before going back. One of its own 41 that the owner had taken back shows there again, by its day for everyone.
- Tests: `test/early.test.js`, `test/adminearly.test.js`, `test/release-check.mjs` (every key of `features.js`: nothing of it while
  not released, all there once released), `test/mainsite-check.mjs` (the real server on the day a new version comes to the main site),
  `test/adminearly-check.mjs` (the admin tab on a laptop and a phone), `test/early-check.mjs`.

### Testers

A **tester** is a player whom an admin trusts to try what is new (the owner, December 2026). They see every feature that is not released, with the
badge Not released, and have everything of a Club Legend, free and with no end date. They have nothing of an admin's.

- **Given and taken back** in Admin, People, on the person's card: Make tester, Take the tester role back (`POST /api/admin/tester { id, on }`,
  an admin or the admin token). The list and the card say "Tester · since …", with the own level beside it; the filter Testers lists them.
- **The record** is `roles/<id>.json`, `{ sub, rights: [{ right: 'tester', since, by }] }`, with no email, in the store both sites share.
  `cloud.mjs` `setTester` writes it over the version it read (`If-Match`), and keeps any other right in it. Taken back, the list is empty. Delete Account removes the file.
- **The level**: `planOf` gives `legend` and `tester`; `ownLevel` and `cloudOwn` stay the account's own, so the admin page's levels, Members, Insights and the polls count a
  tester by that. Who also pays keeps the membership as it is; the card says so.
- **Not released features**: a server route passes `tester` beside `admin` to `early.allows`. `isAdmin` never means a tester: a new use of either is decided on its own.
  For admins only: Admin and its routes, the Admin MCP, the pretend days, backgrounds not published, and a preview that is for admins only.
- **A store that does not answer**: nobody is a tester from it, and the plan says `readFailed`, on which nothing is noted, told or deleted. The next good read has the role again.
- **Taken back**: the own level at the next load, what is not released gone, and the cloud saves under "When Cloud Saves end" (the email, two weeks). A gift stays until it is taken back too.
- **A version that does not know testers** (`--back`, or a main site older than the preview): see `web/deploy/README.md`, "Testers and going back": until the version to go back to
  knows them, a tester gets the gift Club Legend too.
- **The draw**: `draw.mjs` `TESTERS_OUT` leaves testers out of it (not drawn, not invited, no news), as the draw's rules say (`draw-rules.html`, "Who can join"; the owner's yes of 27 December 2026).
  An entry stays, and counts again once the player is no tester. The rules and the switch change together only.
- Tests: `test/tester.test.js`, `test/tester-check.mjs`.

## The preview of an update

A Bosman Edition update goes to Club Legends first, on a second site (`https://preview.cm0102.app`, Fly app
`cm0102-web-preview`, `CM_CHANNEL=preview`), for at least a day; the deploy, the promote and the owner's setup are in
`web/deploy/README.md`, "Preview". The server's part is `preview.mjs` (the release of a site, `preview/state.json`), the
page's `preview.js` (features.js `preview`, the Club Legends' for good: `early.js` `legendState`).

- It is also the owner's beta: a preview of the main site's own release is for admins only (preview.mjs `audience`;
  `cloud-deploy.sh --preview --legends / --admins` overrides), and a Club Legend there gets "This is a test version of
  the site, for admins only" (files.json 403 `for: 'admins'`). The main site offers a link only to a newer release
  not deployed `--admins`, decided from its own release (C42); `--legends` on the main site's release is refused. Tests: `test/previewbeta.test.js`, early-check.mjs ("the preview for admins only …").
- **For every signed-in player** (`cloud-deploy.sh --preview --players`, `CM_PREVIEW_FOR=players`, audience `'players'`):
  only by that flag, and only on the main site's own release. Levels, early access and limits are the main site's (the
  same accounts and store; Christmas's week too, whatever `CM_CHRISTMAS_PREVIEW` says: `weekLive`); what is an admin's
  stays an admin's. The gate wants a session whose account is there: signed out, or a deleted account's old session, 403
  `for: 'players'` and the box with Sign in; the store not answering, 503. Players then share cloud saves between two
  builds of one release, which review d refused for `--legends`; the owner, told that the two sites share cloud
  saves, wanted "Same restrictions as in main site, just not admin only" (23 December 2026). `files.json` `testSite: true` has the page tell a player who is no admin, once before the game (localStorage
  `cm0102-testsite-told`) and in Help. The main site never links to it. Tests: `test/previewplayers.test.js`,
  previewplayers-check.mjs.
- Every answer of the preview, whoever it is for, says `X-Robots-Tag: noindex, nofollow`; robots.txt stays open, as a
  crawler kept off a page never reads that.
- The preview's game is for a signed-in Club Legend or admin (`files.json`, `/engine/`, `/game/` answer the others 403
  `{ preview: true, signedIn, main }`, and the page shows its box with Sign in and Back to the main site, and Download
  all when this browser keeps saves made there: `countHere`, `downloadAllHere`, no engine needed, review C326).
- On the main site, while a preview of a newer release runs (`/api/me` `preview: { url, game, since }`), Settings,
  Account offers a Club Legend Open the preview with the Early access badge; everyone else sees the locked line.
- Each cloud save keeps the release that made it (metadata `game`; `files.json` `game`). The main site's list marks a
  save of a newer release `newer`; the page never brings it into the user folder (Saved games says it stays in the
  cloud), the server never takes a save over it (409 `newer`), and a save of the same name played here is renamed
  "<name> (main site).sav" before the game starts and sent under that name (`account.js` `planSync`, `setAside`). The
  sync's download of a held save is refused too (409 `newer`, review C30), and `down` writes nothing; Saved games has a
  Download beside each held save (`?file=1`, `downloadCloudSave`).
- A tab left open across a promote runs the old engine while the server runs the new release. Each save-sync call of
  the page names the release the page loaded (`x-cm-game`, files.json `game` at the start, fixed for the tab's life;
  `account.js` `createCloudSync({ game })`). For an account with Cloud Saves, `cloud.mjs` answers a call of another
  release, older or newer, with 409 `{ error: 'reload', game, tab }` before any work: the list, an upload, a download,
  a deletion and the direct links. The player's own download to a file (`?file=1`) and the note of a save not in the
  cloud yet (`?unsent`) are no sync and still go. An upload is stamped with the tab's release, which the check makes the
  server's. The page then pauses its sync for the tab's life (`paused`), asks nothing more, and shows **Reload to sync**
  as the bar's cloud note (the most urgent of its three states; while it shows, one click on it reloads, the page asking
  first if the game runs: the owner, 16 December 2026) and the sentence with **Reload** in Saved games (a toast once). Play, save, load, Upload a save and Download
  go on in the browser as before, and nothing here is deleted or replaced; the saves not in the cloud go up at the
  reload's sync. A page from before the header (no `x-cm-game`) counts as `PAGES_BEFORE_RELEASE_HEADER`, 0.8.1, the
  release live when the header came (7 December 2026): it syncs as before until a promote, then it is asked to reload.
  While paused, Delete of a save that is in the cloud and Remove from the cloud say to reload first ("Reload the page
  to delete {name}: …") and leave the save here as it is: nothing half done, nothing queued (review C41).
  Tests: `test/syncrelease.test.js`, cloud-check.mjs ("a tab of another release …", "C41: …").
- A preview withdrawn with no promote (`cloud-deploy.sh --stop-preview`, review C29): the main site offers it no more,
  and its saves stay held with "… which has ended", and their Download.
- The preview's reports carry `channel` and `game` (the admin page's Errors: Preview); it runs no draw, no
  end-of-Cloud-Saves emails and no move.
- Tests: `test/preview.test.js` (both sites on one bucket, the gate, the stamp, the plan and the sync), early-check.mjs
  (the Account line for a Club Legend, a Squad Player, signed out and with no preview; the preview site's box; Saved
  games' line, a withdrawn preview's line and its Download), `test/bosman-guard-test.sh` and
  `test/promote-guard-test.sh` (the deploy's guards), `test/way-back-test.sh` (going back).

## Features and their checks

Every key of `web/features.js` has a check that opens the screen where the feature shows, with it on, and finds it
there (skill `early-access`, step 6). A change that takes a feature off the player's screen (a Bosman Edition update, a
refactor) fails its check, **where that check runs**. `test/release-check.mjs` goes through the whole list by itself: a new key needs its
place in `PLACES` (`test/feature-places.mjs`), or it fails. Where each check runs:

- **CI** is the full run on the machine of the change, `node web/test/run-all.mjs` (since 2 January 2027; GitHub runs none by
  itself): `npm test`, and every check that `test/checks.mjs` lists without a `why`. A new check goes into that list, and into a
  group of the matrix of `.github/workflows/web.yml`, which is started by hand only, in an emergency. Its
  browser jobs check out `web/`, `tools/clean_files/` and `docs/web-port/` only: a check that reads a file elsewhere needs its folder there.
- **By hand** too: `test/screen-options-check.mjs` (the same needs, and start.sav of tests/fixtures): attribute_display and
  hidden_attributes on a player's profile with the real engine, the stars of the columns of one size. About three minutes.
- **By hand** too: `test/squad-facilities-check.mjs` (the same needs, and node): the squad status of a computer club's player and a
  club's training facilities out of 20, off and on, with the real engine.
- **By hand** too: `test/submenu-check.mjs` (a browser build of the engine and the game files; `--asyncify`): on a phone held sideways, a tap
  on an item with a submenu opens it, in the side bar, the search, a player's Action and the tactics; the mouse as in the original. Two minutes.
- **By hand** too: `test/matchview-check.mjs` (a browser build of the engine, the game files and `start.sav`): a match is played to full time
  under the 2D match; the option off and on, every line of the game in view under the pitch, no goal before its line, the figures equal to the game's, the large
  view, and with `--save` and `--off` the two saves to compare. `--speed` takes another Commentary Speed, `--slow 4` and `--phone` are for the frame times, `--look` only takes pictures. About five minutes.
- **By hand**, not in CI and in no release list: `test/colours-check.mjs` (a browser build of the engine and the game
  files), `test/sdl-check.mjs` (the SDL probe, `test/build-probe.sh`) and every `tests/smoke/` run (a native build,
  the game files, and the saves of `tests/fixtures/fixtures.py`; `prematch.sav` is made by hand). A Bosman Edition
  update runs them all (skill `bosman-update`, step 5); any other change that touches their part of the game runs its
  own. So for `pinch-zoom`, and for the game's side of `game-colours` and of the eight Patches options, CI alone does
  not find a loss.

A new key adds its row here. `test/features.test.js` (in `npm test`) fails for a key with no row, for a row whose
check file is not in the repository, and for a check name (in quotes) or a case (`--cases x`) that is not in its
file. A check still on its own branch is written ``(branch `b`, until YYYY-MM-DD)``: it passes until that day, and not
once git sees the branch merged into origin/main; then the row names the file on main.

| Key | Where it shows | Runs | The check that finds it |
|---|---|---|---|
| `shortlist` | Squad Hub, Scout: the star of each row, + Shortlist on a player | CI | `test/scout-check.mjs` ("a star puts the player on Klaus", "the panel, for Mike: + Shortlist") |
| `scout-request` | Squad Hub, Scout: the Scout button after the star, + Scout on a player | CI | `test/scout-check.mjs` ("each row has a Scout button after the star", "the panel, for Mike: + Scout") |
| `nationality` | Squad Hub: the Players list's Nationality list, the Scout's Nationality filter | CI | `test/scout-check.mjs` ("Players: a Nationality list", "Scout: Nationality France finds only the French players") |
| `value-for-money` | Squad Hub, Scout: Sort by, Value for money, and Value up to | CI | `test/scout-check.mjs` ("value for money") |
| `scout-export` | Squad Hub, Scout: Export to a spreadsheet | CI | `test/scout-check.mjs` ("export") |
| `league-club` | Squad Hub: the Players list's League and Club lists | CI | `test/scout-check.mjs` ("Players: a League list", "Players: a Club list") |
| `manager-attributes` | Squad Hub, Managers: a manager's or coach's attributes | CI | `test/scout-check.mjs` ("Managers: the twelve attributes") |
| `club-finances` | Squad Hub, Clubs: a club's finances, record and stadium | CI | `test/scout-check.mjs` ("Clubs: the balance, the wage bill", "Clubs: the record") |
| `own-club` | Squad Hub, a data set: the Create club tab (pick a club, style, details, the squad, ↻, Make the whole squad again) and the Create player tab | CI | `test/ownclub-check.mjs` ("the squad: 16 made players", "↻ makes that player again", "Create player: the form") |
| `player-details` | Squad Hub, a player: Details, Personality, Contract tabs | CI | `test/scout-check.mjs` ("a player: his form in GK's tabs", "a player: his contract, personality and details") |
| `squad-planner` | Squad Hub, a saved game: the tab Planner (the squad by position, the signs of contract, loan, injury and ban, the gaps) | CI | `test/planner-check.mjs` ("Club Legend: the tab Planner with the club and the badge", "a position has its players, the best first, and how many", "contract, loan, injury and ban: a mark and words for each", "the gaps") |
| `attribute-colours` | Squad Hub: Red for the best | CI | `test/scout-check.mjs` ("a player: Red for the best paints the high values red") |
| `game-colours` | Settings, Options: Colours, and the game's attribute numbers | CI; by hand | `test/scout-check.mjs` ("colours: Settings shows the choice"); the game's red: `test/colours-check.mjs` ("the first start: the game paints red") |
| `game-options` | Settings, Options: the game's options | CI | `test/settings-check.mjs` ("the game's options, in the game box's groups and words") |
| `injuries-bans` | Squad Hub, a saved game: the tab Planner, its view Injuries and bans | CI | `test/unavailable-check.mjs` ("Club Legend: the view with the badge", "the injured, the soonest back first", "the banned: why, how many matches, from when", "the opponent's", "the next match") |
| `season-review` | Saved games: Season review on a save's row, a season's review | CI | `test/review-check.mjs` ("a save's row is Play, Season review, Download and ⋯", "the review: club, trophy, table") |
| `career-diary` | Saved games: the tab Careers (the list of careers, a career's seasons, notes and hall of fame, the picture) | CI | `test/careers-check.mjs` ("Club Legend: the tab Careers with the badge", "a career in the list: clubs, seasons, trophies and its save", "a season's trophies are pictures, each with its name", "the titles and cups open the trophy cabinet, the most important first", "the hall of fame: games, goals and ratings") |
| `career-timeline` | Season review: the seasons as a timeline with their events, Share the story (PDF, picture); Careers: a career's tab Timeline | CI | `test/timeline-check.mjs` ("Club Legend: the timeline with the badge", "a season of titles stands out, with its trophies and events", "Save as PDF gives a PDF with every season", "Save as picture gives a PNG", "Careers: the tab Timeline, the same timeline") |
| `squad-progress` | Squad Hub of a saved game: the tab Progress (two saves of a career compared, a player's changes, who joined and left) | CI | `test/progress-check.mjs` ("Club Legend: the tab Progress with the badge", "it opens on the save before, a season earlier, and says what changed", "Enter opens a player in place", "who joined and who left") |
| `plain-pc-download` | Saved games: a save's ⋯ menu, Download for the PC game (without the Bosman Edition) | CI | `test/review-check.mjs` ("open: a save's ⋯ has Download for the PC game, no badge", "open: the copy has a fixtures part a year and no merged part") |
| `user-files` | Saved games: the tabs Training, Searches and Printouts | CI | `test/userfiles-check.mjs` ("Training: the list of the folder training, with the Early access badge (it is there)", "open: the tab and its list, no badge, no locked line") |
| `uncapped-attributes` | Settings, Patches row; the game: a player's profile shows values above 20 | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/uncap_run.py` ("on: values above 20, each in blue"; prematch.sav) |
| `school-wonderkids` | Settings, Patches row; the game: Find, Player, "School" lists the wonderkids only | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases school` (start.sav) |
| `any-club-finances` | Settings, Patches row; the game: a club's View menu has Finances, Income and Expenditure | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases finances` (prematch.sav) |
| `manager-attributes-own` | Settings, Patches row; the game: your manager's profile has a Profile tab with his attributes | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases manager` (prematch.sav) |
| `hidden-attributes` | Settings, Patches row; the game: a player's profile has the 4th column of hidden attributes | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/hidden_column_run.py` ("the profile has the eleven hidden values more") |
| `all-jobs-together` | Settings, Patches row; the game: Job Information lists the clubs' jobs too | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases jobs` (start.sav) |
| `chairman-attributes` | Settings, Patches row; the game: a chairman's profile has his seven lines | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases chairman` (start.sav) |
| `history-appearances` | Settings, Patches row; the game: Player History's career list shows appearances as one number, or league only | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases history` (start.sav after a holiday) |
| `board-allows-any-fee` | Settings, Patches row; the game: a deal above what the board allows goes through | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/board_veto_run.py` ("on: the same check lets the deal go through"; start.sav) |
| `compare-without-asking` | Settings, Patches row; the game: Compare Players in a player's Action menu sets him at once, without the question | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases compare` (start.sav) |
| `attribute-display` | Settings, Patches row; the game: attributes as stars, or hidden, on every screen of the game that shows their numbers | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases attributes` (start.sav) |
| `clear-future-line` | Settings, Patches row; the game: the Future line that names a team mate has no darker band | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases future` (start.sav) |
| `more-offer-amounts` | Settings, Patches row; the game: the amounts of a bid go up to 175 million, and the Asking Price list has them too | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_options_run.py --cases amounts` (start.sav) |
| `keep-notes` | Settings, Patches row (group Transfers); the game: a note on a player is still on his Contract tab after he joined your club | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/keep_notes_run.py` ("on: his note is there, with no reason now") |
| `no-bids-on-loan` | Settings, Patches row (group Transfers); the game: Approach To Buy for a player on loan says that he is on loan and makes no bid | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/no_bids_on_loan_run.py` ("buy on: the game says he is on loan, and there is no bid", "world on: none does"; start.sav) |
| `no-price-complaints` | Settings, Patches row (group Transfers); the game: an unsettled player's Transfer tab no longer says that the club's valuation of him is unrealistic | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/price_complaints_run.py` ("squad on: nobody is upset about it", "screen: his Transfer tab has the line about the valuation off, and not on"; start.sav) |
| `any-squad-status` | Settings, Patches row (group Squads); the game: the Contract tab of a computer club's player has the row Squad Status | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/squad_facilities_run.py` ("on: the row Squad Status shows for each status", start.sav); `test/squad-facilities-check.mjs` ("on: the row Squad Status says what the save has", the real engine in the page) |
| `facilities-number` | Settings, Patches row (group Squads); the game: a club's General Info has its training facilities out of 20 after the words | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/squad_facilities_run.py` ("on: each club has its number after the words", start.sav); `test/squad-facilities-check.mjs` ("on: the club has its number", the real engine in the page) |
| `contract-back` | Settings, Patches row; the game: a player you are buying keeps Offer Contract in his Action menu until he answers your contract, and it opens with your offer filled in | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/contract_back_run.py` ("on: Offer Contract is back", "on: the offer is updated"; start.sav) |
| `quick-result-button` | Settings, Patches row (group Game); the game: the match screen's Quick Result button before kick off, there with the option on (the default), gone with it off | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/quick_result_option_run.py` ("on: the match screen has Quick Result", "off: no Quick Result"; start.sav) |
| `auto-save-own-file` | Settings, Patches row (group Game); the game: its Auto Save writes "<name> (auto).sav"; Saved games says so under the name of that file | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); ("Saved games: the Auto Save's file says that it is the newer one, and when the own save was made"); `tests/smoke/auto_save_run.py` ("on: the player's own save is as it was", "on: one auto save a week") |
| `tactics-positions` | Settings, Patches row (group Game); the game: the tactics screen shows each player's position in every entry of its View menu | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/tactics_positions_run.py` ("the first eleven's positions on, none off"; start.sav) |
| `middle-scores` | Settings, Patches row (group Game); the game: the two scores of a match screen side by side in the middle | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/middle_scores_run.py` ("the save after the match is the same on and off", and the away score's place in pictures; start.sav, to the first match) |
| `squad-size-limit` | Settings, Patches row; the game: the Rules tab's row, and a squad of more than 50 at a human's club | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/squad_size_run.py` ("the squad screen lists every player, those of the extra slots too"; a new game at 75, filled to 70 by its test switch) |
| `substitutes` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row, the bench and the substitutes used in the matches of a game started with it | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py substitutes` |
| `european-squad-30` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row, the registration news in August and the screen it opens | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py squads` |
| `national-squads` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row, the squad screen of a national side | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py squads` |
| `basque-any-player` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row `basque_clubs_any_player` | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py signings` |
| `foreign-limits-in` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row `no_foreign_limits_in` | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py signings` |
| `loans-end` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row `loans_end_any_time` | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py signings` |
| `restricted-tactics` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row `restricted_tactics` | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py tactics` |
| `no-club-best` | Settings, Patches row; the game: Find, Player, "No Club" lists only good players without a club | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/search_codes_run.py` ("no_club_best: No Club lists the good players") |
| `tactics-positions-only` | Settings, Patches: the third choice of the row Restricted tactics (No positions for anyone), with the row's ⓘ; the game: the Rules tab's row `restricted_tactics` at Places, the tactics screen with With Ball and Without Ball grey and Load and the presets there | CI; by hand | `test/settings-check.mjs` ("the ⓘ says what each choice does", "its choices, badge or locked line"); `tests/smoke/patch_rules_run.py tactics`, `positions`, `match` and `online-rules` |
| `manager-potential-200` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row `manager_potential_200` | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py manager` |
| `marking-limit` | Settings, Patches row (group Rules of a new game); the game: the Rules tab's row `marking_limit` | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/patch_rules_run.py marking` |
| `pause-injury-levels` | Settings, Patches row (Off and On open to everyone, the two new levels locked); the game: the options box's Pause on injury row (Off, Game, Bigger, Every), the match pauses for a knock | CI; by hand | `test/settings-check.mjs` ("four levels and the Early access badge", "Off and On stay, as On, with the locked line under them"); `tests/smoke/smoke_run.py` ("pause-injury-knocks20", "pause-injury-every") |
| `rules-this-game` | Settings, Options: the Rules row (where to change them, or the locked line); the game: the Rules tab's this-game column has a button for each of the six rules that can change, a confirm, and the next save carries the value in bosman_rules.dat | CI; by hand | `test/settings-check.mjs` ("rules of this game, a Club Legend", "no Club Legend", "signed out", "open"); `tests/smoke/rules_this_game_run.py` ("open: the tab offers the six rules of this game", "open: the save carries it in bosman_rules.dat", "locked: nothing is set, the save has no rules part") |
| `backgrounds` | Settings, Options: Backgrounds; the game's background pictures | CI | `test/backgrounds-check.mjs` ("the chosen set shows its pictures", "and the pool of pics.cfg names them") |
| `pinch-zoom` | A touch screen: a pinch zooms the game's picture | by hand | `test/sdl-check.mjs` ("a pinch out zooms the picture about the fingers") |
| `squad-selection-presets` | Settings, Patches row (group Squads), with its ⓘ; the game: between Sort By and Assistant on the player's squad screen, a drop-down with his presets, Save, Rename, Delete and Undo, and the button Save | CI; by hand | `test/settings-check.mjs` ("Patches: the options this site added to the game"); `tests/smoke/squad_presets_run.py` ("the label and Save, step by step", "everything of a preset comes back", "the preset is offered where the game asks for one before the match"; start.sav); `test/squadpresets-check.mjs` (a phone and a computer; "the typed name is the label, and Save is grey", a phone, the real engine in the page) |
| `match-view` | Settings, Patches row (group Game; the page's own option `match_view`, off by default); the match opens with a pitch, the commentary and the match's figures between the tabs of Match Overview, and the button 2D Match at the foot of the game's side bar goes to the usual middle and back | CI; by hand | `test/settings-check.mjs` ("2D match: off at first, on and off again at once"); `test/matchview-check.mjs` ("the option on: the match opens on the pitch", "every line of the game is on its bar", "never a goal before its line", "the shots are those of Match Stats", "a press on the pitch: as large as the page"); `test/matchcup-check.mjs` ("the score at the top and the goal in the list change when the ball is in the net") |
| `my-reports` | Help, Your reports: each report this player sent, with its day and state; the locked line below Club Legend and signed out | CI | `test/myreports-check.mjs` ("each report with its state", "a free account: the locked line, no Sign in, no list", "open: the browser's own report, no badge") |
| `online-play` | Online, Host a game (the bar's Online button; it was Settings, Online): Host a game (how to start, the invite link and code once the game is open online), with the badge while early; after the early days a member hosts and a free player sees "Hosting is for members · joining is free"; the game's Start Network Game is refused to a player who may not host | CI; by hand | `test/online-check.mjs` ("a Club Legend: Host a game, with the Early access badge", "signed out: the locked line has Sign in", "after the early days, a member hosts, with no badge", "after the early days, a free player joins"); `tests/online/browser_two_pages.mjs`; each outcome of hosting in the tab and a toast: `test/online-check.mjs` ("hosting, the host pass did not come: a toast says it too", "hosting with Online play off: the tab and a toast say where to turn it on", "hosting, the game is open: the toast", "hosting, the relay connection keeps failing: the tab and a toast say friends cannot reach the game", "joining while the host is away: a toast says the host's game is paused, and why on one phone"), `tests/online/browser_restore_host.mjs`; a restored game that waits for its managers, and Play on a network career: `test/managerstatus.test.js`, `test/online-check.mjs` ("a restored game waits at Manager Status: the Online window says to click your name, your friends too, and when Finish works", "Play on a network career: asks, and says where Host again is; No opens nothing"); the host's invite card: `test/invitecard-check.mjs` ("Copy link copies the link, and says so", "the bar's Invite opens it again", "Share on a phone: the share sheet gets the title and one text with the link, the Home Screen note and the code") |
| `browser-tip` | A phone in a browser (not the installed app): a dismissible line about the Home Screen app, with the code of a ?join= link and Copy code. Everyone from the first day (`everyone: true`): the owner exempted it from early access on 16 December 2026, because joining is free and the tip mostly helps invited friends. The host card's Copy code is part of `online-play`'s invite card | CI | `test/invitecard-check.mjs` ("an iPhone in the browser, no ?join=: the browser tip", "from a ?join= link the tip also gives the code and Copy code", "a phone browser, not a member: the tip, no badge, no locked line", "inside the installed app: no tip", "Host a game has Copy code") |
| `install-app` | Help, As an app, and a phone's browser tip: Install the game (the browser's own question, or the steps of this browser, an Angular screen); the icon's shortcuts Continue, Online and Saved games; on a computer a double click on a .sav opens it with the app | CI | `test/install-check.mjs` ("on a phone the browser tip has Install the game with the badge, and its text as before", "Help has the button under As an app, with the badge", "one press opens the browser's own question, and no steps", "Continue asks first, with the last save's name, and loads nothing by itself", "Saved games: the link Install the game under the warning, in Safari on an iPhone, whose 7 days the info button names"). **Before the main-site deploy the owner decides:** the manifest is one for all, so the three shortcuts and the install window's pictures reach everyone with the app at once, not Club Legends first (before the day a shortcut opens Help at the locked line) |
| `add-leagues` | Squad Hub, its start: More leagues in a career, and its window Add leagues to a career (an Angular screen): the save, the countries that can be added now, the others with their month, the new save | CI | `test/addleagues-check.mjs` ("Squad Hub has More leagues in a career, with the badge", "the countries that can be added now", "the new save is named, and stands beside the old one") |
| `online-plain-pc` | Online, Host a game: "Friends on the PC game may join", the same rules | CI | `test/online-check.mjs` ("a Club Legend: the option for friends on the PC game, no longer marked untested") |
| `online-pc-address` | Online, Host a game, under "Friends on the PC game may join" (ticked): what the PC friend does with no download (open the link or type the code, Join from the PC game, then the relay's address in Join Network Game), with the badge while early; the locked line for a host below Club Legend; nothing where the relay names no address. A friend's invite card: Join from the PC game first (the game password, then the address to type; the button stays for another try, and once the arming's 10 minutes are over the card says so), CM01/02.app Link after it | CI | `test/online-check.mjs` ("PC by address, a Club Legend: what the friend types (the address, the code) with the Early access badge", "PC by address, a member while early: its locked line, no address", "PC by address, open: a member sees the line with no badge", "the friend's card: Join from the PC game, before Link", "the friend's card: armed, it says what to type in the game within 10 minutes (the relay's armSeconds)", "the friend's card: another try arms again with the same password, no new link", "the friend's card: once the arming's time is over, it says so and offers Join from the PC game again", "the friend's card: a relay set to 180 s, the card says 3 minutes"); `test/onlinepc.test.js`, `test/onlinepage.test.js`, `tests/online/pc_e2e.mjs` |
| `online-reload-pause` | Online, Host a game while the game is open: "If this page reloads or closes, the game waits 5 minutes for you…" with the badge while early (below Club Legend: the locked line, and "closing it ends the game for them"); the "Resume your online game" box on the page after a reload | CI | `test/online-check.mjs` ("reload pause, a Club Legend hosting", "reload pause, a member hosting before the day", "reload pause, open to everyone", "reload pause, the page after a reload", "reload pause, a member before the day: no Resume box") |
| `online-phone-host` | Online, Host a game on a phone (iPhone, iPad, Android): Host a game marked Experimental, with the badge while early; a phone without the key sees its locked line in place of Host a game; while it hosts, "Keep this page open; switching apps pauses the game for your friends", and with no screen wake lock "Set Auto-Lock to Never while you host" | CI; by hand | `test/phonehost-check.mjs` ("an iPhone, a Club Legend: Host a game, Experimental, with the badge", "an iPhone below Club Legend: the phone's locked line", "Host a game, marked Experimental", "the screen is kept on (a wake lock), so no Auto-Lock line", "the wake lock is asked for again when the page is back", "play goes on: the friend's click while away reaches the host"; the note and the Auto-Lock line while the phone hosts, and the host away and back of an iPhone and an Android phone) |
| `online-open-games` | Online, Open games: the games hosts listed (nickname or clubs, database, season and date, players of the host's limit, whether PC players can join, a password), each a button that joins as a code does, with the badge while early; the locked line (with Sign in when signed out) and no request to the lobby for everyone else; Host a game's "List my game in Open games" (on by default but for a career with other human managers, with its line; the limit; an optional nickname) | CI | `test/online-check.mjs` ("Open games, a Club Legend: the finder with the Early access badge, and the listed game", "the locked line, no list, no request to the lobby, no List my game", "Open games, signed out: the locked line has Sign in", "Open games, open to everyone: a free player sees the finder, no badge", "Open games: a tap on a game joins it as a code does (?join=<code>)", "Open games, a host: listed by default, 2 players, no nickname, and a plain line says so", "Open games, a host: a nickname and a limit of 4 go to the lobby; unticked, the game is unlisted and the line says so", "Open games, a career with other human managers: not listed by default, and the line says why", "Open games, unticked while the lobby does not take it: removing, then still listed with Try again, never not listed"); `test/opengames.test.js`, `test/opengamespage.test.js` |
| `online-my-games` | Online, My games: the careers this browser hosted (clubs, season, last played, code and link with Copy and Share, Host again's steps with the career's name and whether the code stays, C170's line, Remove that keeps the code) and the games it joined (whether the host is online, from the lobby's relay-state; Join again; Remove), with the badge while early; the locked line (with Sign in when signed out) and no request to the lobby for everyone else | CI | `test/online-check.mjs` ("My games: the Online window has its tab between Open games and Host a game, then Join a game (one window, no new button)", "My games, a Club Legend: the Early access badge, two careers hosted and two games joined, newest first", "My games: Host again gives the steps with the career's name, and that the link stays the same", "My games: Remove takes the row away, and the career keeps its code", "My games, open to everyone: the rows, no badge", "My games, signed out: the locked line has Sign in", "Host again with a game in play: asked first, Restart Game, then the walk once the start screen is back (as Play)", "Host again: the walk finds no save (9): plain words, and the steps to do it by hand", "Host again with no save file name known: the guided steps, no walk"); `test/mygames.test.js` |
| `stop-save` | After the game stopped on the screen: a card over the game's start screen, the newest save and Open it | CI | `test/stopsave-check.mjs` ("Club Legend: after a stop on screen the newest save and when, with the badge", "below Club Legend, before the day") |
| `year-story` | Help, Your 2026 in CM (20 December to 6 January): the year story, slide by slide, and its card (everyone's: `everyone: true`) | CI | `test/christmas-check.mjs` ("the story: every slide in order on an iPhone 13", "the story's last slide: the card with Share…, Facebook, X, WhatsApp and Download") |
| `year-invite` | Before the game, 20 December to 6 January: the year story's invite, once, for a player with a save; then the pill "▶ Your 2026 in CM" with its ✕, above the start box and in a laptop's bar (everyone's: `everyone: true`) | CI | `test/christmas-check.mjs` ("the invite before the game: on its day, a player with a save", "the pill after the invite, on the start screen, above the start box", "the pill in the bar, in the game") |
| `poll-online-worlds` | A card at the game's first menu, once, for a player who was here before; Help: Our poll, and its window (everyone's: `everyone: true`) | CI | `test/poll-check.mjs` ("the card at the first menu", "Help leads to the poll") |
| `preview` | Settings, Account: Open the preview (a Club Legend), the locked line (the others), while a preview runs | CI | `test/early-check.mjs` ("the preview, a Club Legend: Open the preview with its address, the release and the Early access badge", "the preview, a Squad Player: the locked line with Become a Club Legend, no link to the preview") |


What's new ("What's new") has no key: it is every player's, not early access (the owner's decision, 7 December
2026). Its check is `test/whatsnew-check.mjs` (CI): "returning: the panel shows before the start box and the game",
"Help: What's new opens the panel again, Help closed, no card over it", and its cards "never two cards at once".
## Season review

A save's **Season review** (Saved games, and Squad Hub's head while a save is open; the Angular screen `app/src/review`, opened by
`review.js`, which also has the picture and the texts other parts share; the facts are `career.js`'s) shows one
finished season of its human manager: the trophies won and the finals lost, the game's own final table (the top five,
the club and its neighbours, the bottom three), the top scorer, the player of the season (the best average league
rating, ten league games at least), the biggest signing and sale (by fee), the biggest win and the worst defeat, the
record in all competitions and the league finish. Every season the save holds is listed, newest first, with the
running one. The trophies won are pictures, as in Careers (`trophyart.js`, below), a tap or the mouse shows a name (`app/src/tips.ts`;
the owner's wish, 22 and 23 December 2026: pictures in place of the names in words); while they are on their way their places, without their file the names in words. In the table the club's name gives way, never a number: on a small phone, or with
large letters, it has a line of its own (`review.scss`, `.rv-table`). **Make a picture to share** draws a PNG of 1200 x 675 in the page's language with the site's address
and the season's shout (Champions!, Runners-up!, the trophies), with a few lines of text under it (Save picture, Copy
text). Read only: the save never changes.

The game removes retired players from the save (0x7a59e0, docs/research/2026-11-26-condition-retirement-fields.md), so an
old season's squad can be incomplete. `Career.unsureOf` compares the players' league goals with the club's in its
matches of that league, when the save has them all (play-off goals are a player's league goals, and not in the table;
review C263), else in the final table: up to 3 more of the club's are own goals; with more, the review says under the facts that the player of the season
and the biggest signing and sale are not certain, and beside the top scorer, when a player who is gone could have scored
as many, how many of the goals were found. The names stay. The picture and the text give only numbers that are true
("scored 20 goals"), so they are as before.

Two leagues finished in one season at two clubs (one that ends in November, then one that ends in May) are two seasons of
that year, each with its own Review, in the list, the year card and the year ledger. For one club a season counts once,
its first finish. The career's first season (the ledger's and the year card's key) stays the one finished first.

**A league with two tables a season** (Argentina: August to December, then February to May): each half is a season of its
own in the list, the review, the year card and the year ledger, with its own table, matches and title; its name has the
month it ended in ("2001/02 (December 2001)"). How the save keeps them was seen in saves of the game's own engine (the
Career diary's design, "Found on the way", 8), not read from its code: the clubs' rows of both halves name the season's
first year, the first half's first, and a title of either is a row of the year after. `Career.halfOf`: a league had two
tables in a season when more than one of its clubs has a second row (`doubled`; in games played for this only Argentina's
have, whose second division plays 24 matches, then 14, with one club less); a December finish of the
season after such a one is a first half too. The first December of a save cannot be told yet and reads as a whole season.
The matches of a first half are those from day 170 to 31 December, of a second those from 1 January to day 169. With a
title for each half the winner is the half's first (`titleOf`); with one a season (the second division) it is the second
half's, once the season is over. The players' records are one a season: both halves show the same ones, a line says so, and
"not certain" compares them with both halves' goals. As a league's finish in the save's first autumn can meet the
database's title of that same year (the season before), that title counts only when it names the table's first two, or the
league had matches before the summer (`olderTitle`).

**What a season is** (`seasonrules.js`): the year, the halves, whose a title or a final is, and the leagues with rules of
their own are one module, which the Career diary's reader (`savepieces.js`) asks too, so both say the same of a save.

**Brazil:** a state championship ends by May and its table and title have that same year, so it is the season of the
calendar year, and the national league is the second of that year (`n`). The players' records are of the year, both leagues
together (`shared`), and "not certain" compares them with both leagues' goals. `was` on a season and `older` on a career say
how the page before showed them, for the year ledger.

**A season whose finish the game never wrote** (`seasonsOf`, review C266): in Croatia's
three leagues the game writes the managers' finishes only when no two neighbours of the final table are level on points
(the addresses are in seasonrules.js). Such a season comes from the final table, when the manager had taken the club's job before
April and no job of his changed until the season's end; with any doubt it stays out. The Season review button counts it too.
Poland's first division plays 2001/02 in two groups to November and two more to May, and the game writes the finishes after
the first two, with the place in the autumn's group. There the final table's season takes the finish's place, on the same
conditions; with any doubt (he left in the winter, the season is not over) the season stays as the finish has it. The year
ledger puts the place of a kept one right (`rightPlaces`). In a save's first winter such a finish is there with no league
table at all: the Season review button stays off.

**A season's name** (`called`, by `seasonName` and `oneYear` of `seasonrules.js`): "2002" for a league played within one calendar
year (Sweden, Brazil, Japan and others, told by the date of the finish), "2002/03" for any other; the same in Season review, its
picture, Careers, and the year story and its card (seasonnames.test.js; careers-check.mjs compares the two windows for a
Brazilian, a Swedish and an English save). A career's rules and exceptions: the Career diary's design, point 30.

**Which season a trophy belongs to** (`Career.trophies`, review C230): the game's history names a calendar year, and two
editions of a cup can end for a club in one (won in March, out of the next one in November). The season's own league is
the row of the year it finished in. Of any other competition, the row is the run of the club's matches that ended in that
year against the row's other finalist; of several, one whose last match the row's winner did not lose, the earliest; with
none against the finalist, the year's only run, else the last. So a cup stays in its season however late the save is read.
The database has the winners of the year a new game begins in too, from before its first match (review C264): a row of the
save's first season counts only with its final, the club's run that ended against the other finalist with no match of two other clubs
in that competition from 6 days before to 60 after. Without one it is the database's, and no season is given it.

**Share** goes as a song does from Spotify: the text with a link, and the app it goes to (WhatsApp, X, Discord,
iMessage, Reddit) shows the picture as the link's preview (`shares.mjs`). The page sends the picture (JPEG) with its
title and text once for a season and a language (`POST /api/shares`); the link `/s/<id>` is a small page with the
picture, the text and a button to the game, and the tags (Open Graph, Twitter) the apps read; `/s/<id>.jpg` is the
picture. A phone gives the text with the link to its share sheet; a computer copies it, to paste into a post. Signed in
only (a Club Legend while `season-review` is early), at most 30 links a day and 100 kept for an account (a newer one
removes the oldest), deleted with the account; the links name `CM_PUBLIC_URL`. Without a link (signed out, or the
server did not take it) a phone shares the picture file with the text, and a computer saves the picture and copies
the text. Making the PNG and the upload take time: after every wait, `sharing.js` goes on only while the same picture is
still shown in an open window, in the same language and to the same account (there and back is another one). Else there
is no sheet, download, copied text, link or message. A screen says what it shows with `still()`. Where each fact is in the save: docs/research/2026-12-03-season-review-in-save.md; the design:
docs/superpowers/specs/2026-12-03-season-review-design.md.

At the top left of the window is one way back, in sight however far the review is scrolled: from a season's picture to
the season (**← Review**), from a season to the list (**← Seasons**), and from the list to where the review was opened:
**← Saved games** (the Saves tab, scrolled as it was, the focus on the save's button), **← Careers** (that career still
open) or **← Squad Hub** (the same save and tab). `review.js` `open(file, season, from)`; a window that went meanwhile
leads to Saved games. Close and Escape are as before: from the saves they lead to the game, from the other two back to
the window under the review. The browser's own Back is not the page's: it leaves the site.

A save with no finished season shows the button dimmed (aria-disabled): a press says why. To know it, the page reads a
few MB of each save once (`hasSeasonReview`: the header, the tables and the staff history) and keeps the answer in this
browser (`cm0102-review-known`, by name, size and time). A feature in early access, `season-review`.

## The Career diary (Careers)

Saved games' second tab, **Careers**: every career the player has as a manager, season by season, kept also when its save is
deleted. features.js `career-diary`, Club Legends first. The design, with every rule and why:
`docs/superpowers/specs/2026-12-22-career-diary-design.md`.

- **Who does what:** `diary.js` the career as a record, its merging and its view; `savepieces.js` and `diaryworker.js` read a
  save in pieces; `seasonrules.js` the rules it shares with Season review (`career.js`); `diarystore.js` the browser's IndexedDB (`cm0102-diary`); `diarybook.js` the diary of the page (looks at
  the saves, notes, removing, the account's copy); `diarycard.js` the picture; `careers.mjs` and `careerfiles.mjs` the server.
  The screen is Angular: `web/app/src/careers/` (`careers.ts` the tab, `list.ts`, `career.ts`, `note.ts`, `hall.ts`,
  `picture.ts`, and `words.ts`, which alone makes sentences of the diary's facts).
- **In the page** (`loader.js`): `createDiary` once the game's files are there; `diaryFollows` gives it the account at each
  change. With no answer of `/api/me` (offline) it is the account of the last visit (`cm0102-diary-who`); with none kept the
  diary stays shut and the tab says why. While the feature is locked nothing is looked at, asked or kept.
- **When it reads:** a while after the start and after each save, and when the tab opens. The players of a season are read
  when its career is opened; on an iPhone or iPad with the game running only after "Read them".
- **What isn't certain says so** on the screen: results that may have changed since, a top scorer with goals missing, a season
  whose save went before its players were read.
- **The trophies** are pictures (`web/trophyart.js`): of a shape people know (the European Cup, the FA Cup), else a shield, cup or
  plate in the country's colours. All drawn here: no official logo, nothing copied, nothing downloaded. A competition is known
  by its number in the save (`BY_ID`), which stays when a season renames it, and by its name (`BY_NAME`) where the number says
  nothing. It is a file of its own, asked for at the press that opens Careers or a Season review (`review.js` `artOnItsWay`,
  `app/src/trophies.ts`). While it is on its way each trophy has its place, in its size and with its name, and after 300 ms one
  sign for all of them (`app/src/loading.ts`, `<cm-loading>`: any screen's sign that something is coming); the names in words
  are only for a file that can't be had, or gave no answer for eight seconds (the owner, 24 December 2026: the loading is not to
  be seen; `test/loading-check.mjs`). A file that comes after that is for the next opening; a try after a failure asks at another
  address, as some browsers never ask again at the same. The four on top have no names until the drawings are there, which know
  which four they are. A press on Share or Save picture
  before the pictures are there is kept and done with them (`picture.ts`); when the browser no longer counts it by then, the player is asked to press again (`sharing.js`). `tops.ts` has the first four with how often, above the strip of places (`strip.ts`, left out when the league was won
  every season); what a career won comes from the diary (`won`). `app/src/tips.ts` is the bubble with the name: it goes by the press,
  not by the click, which on an iPhone calls itself the mouse's after a tap (WebKit bug 282988). The shared picture gets them from the screen
  (`forPicture`; `diarycard.js` `drawCareer(canvas, career, art)`); `pictureOf` there is all that is drawn, and the shared link's key is made of it. A new competition: its name into `test/trophies-names.mjs`; the sheet of all:
  `test/trophies-sheet.mjs`.
- **Season review** opens from a season (`review.js` `open(name, { place, year })`): the diary's `place` counts from the last
  manager, `Career.managerAt` gives the review's number.
- **The copy in the account** (Cloud Saves) needs `CM_DIARY_SYNC=on` on the server; off, the tab says that the diary is only in
  this browser for now. Delete account clears the diary of this browser too (`mountAccount` `onDeleted`).
- **On a phone** the whole panel scrolls (index.html, "Careers on a phone"), and `keyboard.ts` keeps Save note above the
  on-screen keyboard, which on an iPhone covers the page and does not make it smaller.
- **Tests:** `test/diary*.test.js`, `test/savepieces.test.js`, `test/careers.test.js`, `test/trophies.test.js`; the component tests `careers.spec.ts`; in
  the browser `test/careers-check.mjs`. The made-up careers are `test/diarybook-fake.mjs`, the page with them
  `test/careers-site.mjs`.

## The timeline of a career

`features.js` `career-timeline`, Club Legends first. In Season review the list of a save's seasons is a timeline, and in Careers a career
has a tab Timeline: the same component, `app/src/timeline`, behind `@defer`, so that it is fetched when the tab is opened. Without the key the
list is the plain one. The design and the rule of the main events:
`docs/superpowers/specs/2026-12-25-career-timeline-design.md`.

- `story.js`: the seasons of a save (`fromCareer`, `readFacts` in small pieces) or of the diary (`fromDiary`, no notes) as one shape, the
  events (`eventsOf`), the chapters (`storyOf`) and every word of them.
- `storyfile.js`, fetched at the press of a file's button: `storydraw.js` lays out the pages (a cover, then a card for each season) and `storypicture.js` the picture as drawing steps, `storyblocks.js` has what both share,
  `storypdf.js` writes the PDF (our own writer; the fonts in `fonts/`, Inter, whole letters and their codes, so the text can be selected),
  the canvas in `storyfile.js` paints the picture (for a chat: 1080 wide, at most 2160 high, no letter under 28; seasons it has no room for are counted in a line).
  Nothing of it goes to the server. A file goes only to who asked for it: `timeline.ts` `of` (the career, the account, the language) and `drop`.
- While the players of the seasons are read, the sign for it stands in the space over the first club and takes no room of its own, and
  what was read is shown once no button is held (`app/src/press.ts`): a list that moves between pressing and letting go of Review gives
  the browser no click, and nothing opens (Firefox 115's check, 26 December 2026).
- **Tests:** `test/story.test.js`, `test/storydraw.test.js` (`test/pdf-read.mjs` reads the PDF back), `test/storypicture.test.js`, the component tests in
  `timeline.spec.ts` (a change while a file is made), `review.spec.ts` and `careers.spec.ts`, and in the browser `test/timeline-check.mjs`.

## Progress between saves

Squad Hub's tab **Progress**, for a saved game: the players of a club or a Short List in two saves of one career, what they
won and lost, and who joined, left and retired. features.js `squad-progress`, Club Legends first. It reads saves and writes
nothing.

- **Who does what:** `squadread.js` reads a save in pieces (`savepieces.js`), in `squadworker.js`; `squadchange.js` compares
  (pure, no page in it); `squadbook.js` has the saves of the browser, the pair to start with and the reads, one save open at a
  time. The screen is Angular: `web/app/src/hub/hub-progress.ts`, with `hub/progress/` (`row.ts` a player, `words.ts`, which
  alone makes sentences). `loader.js` puts them together (`page.progress`).
- **The same player** has the same number, the same names and the same birth date in both saves: the game gives about one number
  in twenty a season to a youth player. An earlier birth date is an edit of Squad Hub; a later one another person.
- **One career:** as many people in both saves, and the potential of nine in ten unchanged; two games of one data set
  share two in three at the most. The potential is read for this only: neither it nor the ability is shown or sent on. How it was
  measured: `docs/research/2026-12-23-progress-player-numbers.md`.
- **Wage, contract and own club** are the main contract's, never the staff row's. A squad is the club's own players, the
  lent ones too, and the ones it has on loan.
- **The pair to start with:** the open save and the same manager's save nearest to a year before it, older copies too, then
  those of another manager. A save with another number of people is of another game and is left out at once; one that turns out
  to be of another career gives way to the next, three at the most. There is no second save of this career is said only when
  every save that could be one was looked at; else how many of them were, and the player chooses.
- **Two rows, one player record:** who retired keeps the number of his record, and the game gives it to a youth player on
  another row. The reader takes a person's record from his own row, never the person from the record.
- **Two saves that went on from one** (the same career loaded again and played another way) count as one career.
- **Hidden attributes** are never counted. An opened player lists those of the game's own option Hidden attributes column when
  it is on, without the two of the person (Adaptability and Loyalty).
- **Show attributes as: Hidden** (`attribute_display`) hides them here too: no attribute, no sum, no better and worse, and no
  sorting by them; value, wage, age, contract and who came and went stay. Stars are numbers here, as in the rest of Squad Hub.
- **On a phone** the choices are one line with Choose others until they are opened, so that the players come first.
- **On an iPhone or iPad** a save that is only in the game's memory is not copied for this: the tab says that it is not stored yet.
- **Tests:** `test/squadchange.test.js`, `hub-progress.spec.ts`, in the browser `test/progress-check.mjs`; with
  `--measure`, alone on the machine, it gives the tab's opening times against the budget.

## Squad planner (Planner)

A tab of Squad Hub for a saved game (features.js `squad-planner`, Club Legends first, then a part of Membership as the
Scout): the squad of the human manager's club by position and side, and its gaps. It only reads.

- `planner.js` has the facts, with no words and no DOM: `squadOf(game, club)`, `plan(squad)`. Where each field is in the save,
  with the addresses in the original: `../docs/research/2026-12-23-squad-planner-fields.md`.
- `app/src/hub/hub-planner.ts` is the tab (who has it, the manager, the reserves), `planner-squad.ts` the picture,
  `planner-words.ts` its sentences.
- It opens in steps, each on screen before the next is worked out (`app/src/painted.ts`), and none moves what is there: its
  heading with a quiet reading line, the gaps, the positions. The save's members are unpacked one by one in between.
- What it takes of the page is `plannerPart` in `loader.js`: `member()` is the one place that makes it a part of Membership
  (`() => true` there gives it to everyone), `ability()` is false with the game's option Show attributes as: Hidden.
- A player stands under his best position (the highest rating, then the better side, then the middle of the pitch from the
  back), and is cover in every other position from 15, as the Scout counts them. The number is his current ability, the first
  number of the Players list.
- A season ends on 30 June, and a contract that ends in the July after it counts with it; in a league of one calendar year
  (`seasonrules.js` SUMMER) on 31 December, with the January after.
- The gaps are the first team's; the reserves show on request, and a player out on loan always. One gap a position, the
  worst: nobody, nobody first (nobody plays there as well as in his best place, or from 18, but someone can cover), only one,
  every contract or loan ends this season, nobody under 30.
- Injuries and bans come from `unavailable.js`. A ban from his national team's matches alone does not count; one by time is
  only "Banned", for the game says how long it takes only roughly.
- A player opens his form in the tab Players; Back there leads to the Planner again, with him in view.

Tests: `test/planner.test.js`, `app/src/hub/hub-planner.spec.ts`, `test/planner-check.mjs`; the made-up squad is
`test/planner-fake.mjs`.

## Injuries and bans

The second view of Squad Hub's tab Planner (`app/src/hub/hub-planner-tab.ts` has the two choices; Squad comes first, but
for a player who has this view and not the squad this one does, with Squad and its invitation beside it; the tab remembers the view chosen while a file is open): the injured and the banned of the manager's club, and of the club it plays next, with the
reason and how long it still takes. features.js `injuries-bans`, Club Legends first, then everyone's: only the view
Squad is a part of Membership. It reads and changes nothing.

- `unavailable.js` reads the save: `injury.dat`, `discipline.dat` and the fixtures. The layouts, the addresses and the comparison with the
  game's screens: `docs/research/2026-12-23-injuries-and-bans-in-a-save.md`.
- The screen is `app/src/hub/hub-unavailable.ts` ("Squad Hub's state, and a tab of it as a screen"); its words are in
  `app/src/hub/unavailable/words.ts`.
- **Only what the game tells.** The game shows any club's injuries and bans on the player's screen, with the time in words ("about
  ten days"). The tab uses the same words and never the exact days, which the save has.
- A save whose bans it can't read shows the injuries, and says so in place of the bans. It never guesses.
- With two or more human managers the choice is the Scout's: one manager for all of Squad Hub.

## The Scout

A saved game open in Squad Hub (the Editor) has two tabs over its list: Players (the search, as before) and Scout (`scout.js`;
`app/src/hub/hub-scout.ts` the tab, `scout-filters.ts`, and `scout-search.ts`, when it searches). The Scout finds the save's players as of its last save by age (from–to), a position (a rating of 15 or
more there), the lowest potential (PA) and ability (CA), and up to three attributes with the lowest value each, on
the 1–20 scale the game shows (savedit.js's `read`: the game's own ratings, 0x543540). The matches come best first
(PA, then CA, then name), at most 100; one opens the player's form beside them
(`page.hub.showPlayer(row, { beside: true })`), and Back on a phone returns to them with the
filters kept. The players are read once when the tab opens (60,000 in about 200 ms in Node) and a search takes a few
milliseconds; it runs 250 ms after the last change of a filter. A change of a player reads only him again
(`scoutUpdate`). The two tabs are tabs to the keys too: the arrow keys, Home and End move between them (through
keyboard.js's `onPageKey`, since its guard keeps the page's keys from the elements' own listeners). A data set has no
Scout.

**Value for money** (`scoutPrices(index, game)` and `order: 'worth'` of `scout.js`; features.js `value-for-money`, Club Legends
first). The choice Sort by puts first the players who cost least for their ability. What a player costs is his value and 52
weeks of his contract's wage (without a contract the wage is not known: the row says so, and his value alone counts); what is usual is the median cost of the players of similar current ability who have a club, in this
save. The row shows the value, the wage and how far below or above the usual he is, and Value up to leaves out who is valued
higher. A player who has retired is not in this order (under Potential he is, as before). The values and wages are read (`hub.more()`) when the order is first chosen, so the Scout opens as fast as before. While it is
early for a player, the locked line shows in the place of the choice, and the order stays by potential.

**Export to a spreadsheet** (`save` in `app/src/hub/hub-scout.ts`, `sheetFile` in `scout.js`; features.js `scout-export`, Club Legends first).
The button over the rows saves them as an `.xlsx` file: the rows on the screen and what each shows, so a free player's file has the three rows
that player sees. It was a CSV file at first: Excel splits a CSV at the sign of the computer's region, which a page cannot read, so it could
open in one column (review C438), and a name in a save could be read as a formula. In an `.xlsx` a number is a number and a text a text.

**Presets.** Wonderkids (`scout.js`, `WONDERKIDS`): 19 or younger with potential 180 or more, the other filters cleared
(John Locke's School search of CM 01/02).

**To the shortlist** (`shortlist.js`; docs/research/2026-11-25-shortlist-in-save.md). A star beside each Scout result,
and "+ Shortlist" in the player's panel, put the player on a human manager's Short List in the saved game, or take him
off. "Manager" chooses the manager when the save has two or more (for both buttons, the shortlist's and Scout's); the choice is kept for the save
(localStorage `cm0102-shortlist-manager:<save>`). The save's `scout_manager.dat` holds ten lists for each of 16 human
manager places, list 0 the Short List; the entry is built as the game's `add_player` 0x7af720 builds it, the list kept
in staff id order with its capacity at least its count, and a removal sets the removed bit as the game does. A change
counts as a change of the save and goes with Save the game file (the writer then records the member's new size).
Members only, as the full Scout; a free player's star opens the Account dialog. A feature of `features.js`
(`shortlist`): Club Legends first.

**Clubs** (`app/src/hub/hub-clubs.ts` the tab, `club.ts` a club; `savedit.js` `clubInfo`, `clubFinances`, `writeClub`; docs/research/2026-11-26-club-finances.md,
docs/research/2026-11-26-club-editor-fields.md). A fourth tab of a saved game: search a club, pick it, and the
right-hand panel shows and changes what the GK Save Game Editor changes of a club, in its groups: General
(professional status, training facilities, reputation, Euro seeding, public limited company; a linked club shown, as
the game sets it), Preferences (three favourite and three disliked players or staff, three rival clubs: a box offers
the names that match what is typed), Kits (the six colours of colour.dat, with their colour), Finances (balance,
highest wage allowed, bankrupt), Stadium (capacity, seating, expansion, owns stadium, roof, undersoil heating, city
attraction, average, minimum and maximum attendance, home match day). Below, the club's finances as `finance.dat` keeps
them (359 bytes a club): the balance, the weekly wage bill and top wage, and this year's and last year's players sold,
prize money, TV money, players bought, wages, bonuses, signing-on fees, other costs and league fines. The game shows
them for the player's own club only. Each change is written at once (`writeClub`, cut to the game's ranges; an id that
names nothing changes nothing) and saved with the game file. The game keeps no transfer budget: it works it out from
the balance (`Finance::get_transfer_budget` 0x598800), so a larger balance is a larger budget; it works out the
highest wage allowed and bankruptcy again in its own finance runs, and the Euro seeding at each season. A stadium and
a city can be shared by clubs: a change applies to all of them. A member's (a free player sees the Membership
invitation). A feature of `features.js` (`club-finances`): Club Legends first.

**Staff** (the tab was Managers; `app/src/hub/hub-staff.ts` the tab, `member.ts` one of the staff; `savedit.js` `managerAttributes`; docs/research/2026-11-26-manager-attributes.md). A third tab of a saved
game: each human manager (the named places of `scout_manager.dat`) with the twelve attributes the game keeps for a
non-player and hides for the human managers (the HumanManagerAttributes patch of CM 01/02 showed them): Coaching
Goalkeepers, Coaching Outfield Players, Physiotherapy, Working With Youngsters; Adaptability, Determination, Level of
Discipline, Man Management, Motivating; Judging Player Ability, Judging Player Potential, Tactical Knowledge. Rated
as the game rates them (0x543fd0: as stored, or relative to the manager's current ability). The list starts with
the human managers; its search finds any manager or coach of the save (`nonPlayers`: every staff row with a
non-player record). The details open in the right-hand panel and can be changed: current and potential ability
(1..200) and each attribute (1..20), stored back as the game reads them (`writeManagerAttributes`, the inverse of the
relative rating) and saved with the game file. A member's,
as the Scout's potential; a free player sees the Membership invitation. A feature of `features.js`
(`manager-attributes`): Club Legends first. The tab is called Staff: its search finds any member of staff of the save by name or club, and its Job list
(`STAFF_JOBS`, the names of `database_get_job_name` 0x53ad0f) shows one job's staff, best first by current ability:
the save's scouts, physios, chairmen and the rest; a row shows the club and the job.

A human manager's card starts with his **Name** (`writeManagerName`, 8 December 2026), under the same gate: first name
and surname, 25 letters each (the size of the game's Enter Name entry, 0x1a at 0x8210b7 and 0x8211b2), written in
place into his own first and second name rows (the last rows of the name tables, load_database 0x52a9d3) and into his
place in the save summary (build_save_game_summary 0x591f80, general.dat +4: 16 places of 0x78 bytes from +0x7e4,
the full name then the club), which the game writes again at each save. Nothing else of his row changes; his common
name stays blank, as Enter Name leaves it. Refused: a blank name, a letter the game cannot show (Latin-1 only), and
name rows that are not his own (an edited data set). News keeps ids, not text, so old news shows the new name.

Like GK's Edit Player/Staff screen for a non-player (docs/research/2026-11-26-manager-editor-fields.md): his home,
current and world reputation (nonplayer.dat +0x08, +0x0a, +0x0c) and preferred formation (+0x43); the bytes the game
keeps hidden, as a playing style (Attacking, Directness, Free Roles, Marking, Offsides, Pressing, Coaching Technique)
and as a chairman (Business, Interference, Patience, Resources); and the player form's Details, Personality and
Contract (a contract only where the save holds one: most database managers and chairmen have none). Only a value that
changed is written. The game lowers reputations day by day and gives a new chairman new board values.

**Nationality** (`savedit.js` and `dataset.js` `nationNames()` and `search(text, limit, nation)`, `scout.js` `nation`). A
Nationality list beside the Players search (of a save and of a data set) and a Nationality filter in the Scout: the
nations of the data's players, by the names the data has. A feature of `features.js` (`nationality`): Club Legends
first; while it is early for a player, neither list shows. It has a line of its own under the search.

**League and Club** (`savedit.js` and `dataset.js` `leagueNames()`, `clubsOf(league)`, `search(text, limit, nation,
{ league, club })`). Two lists under Nationality in the Players list (of a save and of a data set): the leagues of the
players' clubs, and the clubs of the league chosen (every club with players without one). A club's league is its
division, club record +0x57, an id into `club_comp.dat` (+4 its name; checked on the base data: Juventus 24, Italian
Serie A; Arsenal 7, English Premier Division); a save reads `club_comp.dat` with its other tables. A league or a club
chosen lists all its players, not the best 80 (the Premier League of the 2025/26 data: 849). A feature of `features.js`
(`league-club`): Club Legends first; while it is early for a player, the locked line shows in their place.

**Scout a player** (`shortlist.js`; docs/research/2026-11-25-scout-request-in-save.md). An eye beside the star, and
"+ Scout" in the player's panel, ask the chosen manager's club to scout the player, as the game's own "scout him" does;
a second tap takes the request back. The requests follow the searches in `scout_manager.dat`: 17-byte records (club,
player, the day asked, reports sent) as `add_scout_request` 0x7f9290 builds them, kept in the game's order (player, then
club), which its binary search needs. The game then waits 30 days and has the club's scouts send up to three reports
as news. No button for a player already at that club, or for a manager without a club: the game would drop the
request the next day. Members only; a feature of `features.js` (`scout-request`): Club Legends first.

The Scout is part of Membership. A member sees the best 100 matches; a free player the first 3, then blank shapes, the count
("The Scout is part of Membership: 44 more players match.") and the Account dialog's own button (Sign in, Become a
member, or Sign in with Google, free; none when the account is not known, offline at a first visit, where the
Account dialog would be empty). The held-back players are never put in the page, and the Players list is
emptied while the Scout shows. An open Scout follows the account: a player who joins sees every match at once. A
member is whoever `/api/me` names with `user.cloud`; the last answer is kept in
localStorage (`cm0102-member`), so a member offline keeps the whole Scout. Where no one could pay (no accounts, or
nothing to buy, as on a server that gives Cloud Saves to a list of emails) everyone has the whole Scout. The limit is
the browser's: the save lives there, and the server is not sent saves to scout them.

## Edit a data set

The **Editor** button in the bar opens the editors: a saved game (as above), or a data set for new games.

- **New data set** copies the game's own database (the 20 files, about 60 MB) into `Databases/<name>` in the user
  folder. Start a new game and choose it under Database: the game lists such folders as it lists Update Team data
  sets. The game's own data stays as it is.
- Search a player, then change his names, nationality, club, contract end, ability, positions, attributes and
  Determination. The numbers are those of the database: 0 to 20, where 0 means the game sets the attribute when a new
  game starts (most players of the data have 0s). The form says how the game uses them: at a new game it sets the
  level of a player's attributes from his current ability (CA), so the attributes give his shape (the spec of Create
  your own club, point 3).
- Dates as the game uses them: an Update Team database keeps them years early (a player born in 2007 is in the data
  as born in 1982), and the game moves them when a game starts. The editor measures that shift as the runtime does and
  shows the real dates (born 2007), with a note; it writes the data's own dates back
  (`docs/research/2026-11-10-data-set-editor.md`, "Dates of an Update Team database").
- **Add a player** to any club, or as a free player. A club takes 50 players at most.
- **Save the data set** writes the changed files; the data set's other files stay.
- On a phone the head's Save button reads "Save (23)" (the full label is its title), so Close stays in view (the owner,
  7 December 2026; `test/ownclub-check.mjs` and `test/editor-check.mjs` check it).
- The Editor's home lists the data sets with Edit and New data set. Delete and the rest of the managing are in Saved games, Databases (the owner, 16 December 2026: one home), which the home leads to with Open Databases; only the editor on its own (a big data set, `bigset.js`), where Saved games is not there, keeps a Delete in the home (`test/editor-check.mjs`, `test/uiarea.test.js`).
- **A large data set on an iPhone or iPad** (`bigset.js`; the triage of 10 December 2026, 3d: iOS closed the tab when
  a data set of 152,479 players opened beside the running engine, of 1,920 MB then). For a data set of 150,000 players or more
  (index.dat's player count; none stopped at 139,769) with the game running there, the page asks in its own box, with
  three ways (the owner's decision on review C92): **Open it on its own** (recommended: save your game first; the page
  waits for a save being written, stores the user folder and loads again with the editor alone, a note in
  `sessionStorage` taken off as it is read), **Open it here anyway** (beside the game, as before), or Cancel. That visit is a normal start (user folder, vault, cloud saves) without
  the game's `main`, so the engine's memory stays at its first size (896 MB; 768 MB then); its step is "in the editor on its own". Back
  to the game (the editor's head, or the box behind it), or any later load, starts the game. Smaller data sets, the
  game not running, and other devices: in place, as before. `test/editor-check.mjs` checks it with stand-in data sets
  of 152,479 and 139,769 players.

**Database library (`library.mjs`).** Databases that the admin offers every player, free and with no account, each
for a season: the Databases tab of Saved games lists them under "Available to download" (name, season, size, note), and **Get** brings one
into Databases with its season noted, straight from the store where the pages go direct (else through the server);
**Use** then opens with that season. One got when the game did not have its season yet was noted with the game's last
season then; its note goes to its own season when the library's list comes (`catchUpSeasons`). A database from the library is marked in its folder's note (`.web.json`:
`library: { id, mtime }`): while its files are as they came, the Cloud column says "From the library" and the data sets'
cloud sync leaves it out (any device gets it from the library again, and it takes none of the player's 5 places); an
edit makes it the player's own. The admin page's **Database library** section adds one (a zip of the 20 files, as
Download gives it; its name, season and a note), changes those or removes it: the zip goes straight to the store with a
signed link (else through the server) to `library/incoming/`, and the server lists it only once it holds the 20
database files (`inspectSetZip`, at most 128 MB). The store keeps `library/index.json` and `library/<id>.zip`. Routes:
`GET /api/library`, `GET /api/library/<id>` (`?direct=get` for a link), `GET /api/library/<id>/card`; for the admin
(`CM_ADMIN_EMAILS` or the token) `GET|POST /api/admin/library`, `PUT …/<id>/body`, `POST …/<id>/done`,
`PATCH|DELETE …/<id>`, `POST /api/admin/library/cards`. It needs the bucket.

**Title cards (`rgn.mjs`).** An Update Team release brings its intro pictures (`logo.rgn`: the release's title card,
800x600, "CM0102 … October 2024 Data Update"). When a database comes into the library, the server reads its
`logo.rgn` (else `splash.rgn`; the game's RGN format: a header of 12 numbers, then 16-bit pixels, `src/si/rgn_loader.c`),
makes it 200x150 and keeps it as `library/<id>.png` (about 50 KB); the list says `card: true`, and the library's list
shows it beside the name (64x48, 80x60 on a phone), or the season in a box of that size. The admin page's **Make their
pictures** reads the zips of the databases added before the cards, once. Only on the page: the game never reads a data
set's pictures (Q205, `src/recomp_rt/win/files.c`), since its intro allocates by each picture's colours, and a card in
place of the 520x520 logo of 46 colours would change the game's later days (Q152, `tools/release/make_intro_logo.py`).

**Data sets in Saved games.** The Saved games dialog lists the data sets under the saves (`setspanel.js`,
`datasets.js`), as it lists the saves:

- **Use** chooses one for the next new game, in a season (2001/02 to 2026/27, the engine's `seasons_db.h`; a copy of the
  game's data is 2001/02). It does what the Choose Season screen does, through the runtime call `rt_web_choose_data_set` (`season_screen.c`): the
  call sets the options, and Start New Game moves the game date to the season (the page calls between two frames,
  where the runtime must not run the game's code). The button at the top left of the game's first screen shows the
  choice the next time that screen opens. An engine built before that call: the page writes `database` and `season`
  in settings.txt, and the choice counts from the next start of the page. A season database that the game knows keeps
  its own season.
- **Download** gives a zip of a folder with the 20 files, which the desktop Bosman Edition takes too (unpack it into
  Databases in its save folder).
- **Upload** takes a zip (each folder in it with the 20 files becomes a data set, named by the folder: an Update Team
  zip, a data set of another browser) or the 20 `.dat` files (asked for a name). A data set keeps the other Data files
  of its folder that the game reads from a data set (`.cfg`, `.pct`, `.lng`: an update's own player_setup.cfg,
  euro.cfg, weather.cfg and tactics); pictures (`.rgn`) always come from the game's own Data. An uploaded data set
  starts on the latest season under Use: the game measures a database's year from its dates of birth and moves it to
  the season chosen, its players keeping their ages (`season_dates.c`).
- **Delete**; with Cloud Saves, a Cloud column and Remove, as for the saves.
- With Cloud Saves, the data sets go to the cloud too (zips in Tigris, `CM_CLOUD_MAX_SETS`, 5 by default, 48 MB each
  at most) and come to the other devices once their game is up; a data set changed on two devices is kept twice.
  A set's files reach the browser's storage one by one, a little after they are written, and not at all with no room. A
  tab closed before that left the version before, or a mix of both, while the sync's state named the new one: the next
  start sent the old set over the newer one in the cloud, or took the mix for the cloud's own. Now the state marks a set
  until all its files are stored (`unstored`, `datasets.js`), with the times of the files of the version
  last stored whole and of those that were not, before a file of it is stored and before the cloud is asked. The next start looks at the files here against it (`lookOf`): the version before, or a mix, comes from
  the cloud again; a set edited since is kept beside the cloud's; a version that never reached the cloud leaves an ordinary set.
  No clock is compared, so another device's may be wrong. A set changed on two devices is kept twice whichever is the later,
  unless the two are the same byte for byte: the cloud's version is first safe under "<name> (other device)", stored here or
  up there, and only then the one here goes up, over that very version (a newer one is a conflict, for the next sync).
  Check: `test/setsync-check.cjs`.

Players are added to data sets in the game's own layout (format 1: the game's data and copies of it) and in the Update
Team's (format 2: every Update Team data set of the Library, and its 3.9.60 and 3.9.65 originals): there a new person
also gets a preferences row (table 22), and adding one is behind Create club's early access (`own-club`), whose writer
it shares. `DataSet.layoutProblem` reads the layout first; a layout the page does not know gets one line ("This data
set's layout is not supported yet …") in place of Create club, Create player and Add a player, and nothing is written;
its players can still be edited. The facts, with the game's code addresses and the checks:
`docs/research/2026-11-10-data-set-editor.md` and `docs/research/2026-12-09-update-team-create.md`; on real Library data
sets: `test/ownclub-format2-real.test.js` (`CM_UT_DIR`).

**Create club (`ownclub.js`; features.js `own-club`, Club Legends first).** Its screen is `web/app/src/hub/hub-ownclub.ts` with
`own-club.ts` (what the player chose, kept while the data set is open), `own-steps.ts`, `own-style.ts` and `own-details.ts`; `ownclub.js` is the
making, without a page. A data set's tab in Squad Hub, beside
Players (`docs/features/ideas/create-your-own-club/README.md`; the owner approved the screens on 7 December 2026). Four
steps, each with its button in the same place (the panel's title row): **Club** (a nation, a league, the club whose
place the new club takes; key clubs greyed with "The game itself looks for this club"), **Style** (Professional,
Semi-professional, Amateur, Youth-driven, each with its numbers for the league; 16 to 30 players), **Details** (name,
short name, ground and capacity, six kit colours, reputation, cash with the game's limit, status; reputation, cash and
status start from the style) and **Squad**: Make the squad takes the club over and adds the made players; ↻ on a row
makes that player again, Make the whole squad again makes them all again, a row opens the player editor with a line on
CA and Make him again. Over them **the players you put there**: whoever else is at the club, made with Create player or Add
a player or moved there (a player's report, 19 December 2026: he was in the club, and the list did not show him). A player whom
the person created (Create player, Add a player) stays when that club is made new, before or after the squad, moved out and back, and after a Save;
the club's others are released, a player of the data set who was moved there by hand too (the owner, 27 December 2026)
(`dataset.js` `createdAt` and `created`, handed on by `hub.js` `writeSet`; not known any more once the data set is closed), and
the Club step says how many stay and how many leave. A division of clubs of many nations (the data's "A Lower Division" and "A Premier Division",
no nation with half of its clubs) is listed under each of its nations with a warning that a club made there plays in no
league fixtures, and its squad is fitted to the clubs of the made club's own nation in it (`clubgen.js`
`mixedDivision`; the owner, 8 December 2026); when they have no players, to that nation's clubs anywhere, and when it
has no other club, to the whole division (C63). The warning says which. The step line's steps are links once they can be reached (Club; Style and Details once a club is picked; Squad
once it is made), on a computer in the panel and on a phone above the squad list (C66); going to a step changes
nothing until its button is pressed. Back to Details after the squad: the details are applied again and the squad stays. Save the
data set (the bar's button) writes it all; the tab then starts again. The key clubs come from the player's own
`cm0102.exe` (`/game/cm0102.exe`); a file the page cannot read stops the tab with a line. Check:
`test/ownclub-check.mjs` (desktop and phone, the button heights and places, early access; run again on data in format 2
and in a layout the page does not know); shots on the game's own
data: `test/ownclub-shots.mjs <game folder> <out>`.

**Create player (`web/app/src/hub/hub-ownplayer.ts`; the same key `own-club`).** A data set's tab beside Create club (the
spec's point 10, the owner's own tab, 7 December 2026): the player editor's new-player form titled Create player, with
the Early access badge: names, birth, nation, positions, CA and PA up to 200, attributes, and the club (the made club,
any club, or none). Create the player writes him as Add a player does (`DataSet.add`); the tab's list shows the players
made there since the data set was opened, each opening in the player editor. The line under the head says how many players his club has now. In a new game a large
squad is split: the club's Squad screen shows the first team, the rest are in the Reserves. Check: `test/ownclub-check.mjs`
("Create player: the form", "the player is made").

**Create your own club: the writer (`dataset.js`, `keyclubs.js`).** Built in parts
(`docs/features/ideas/create-your-own-club/README.md`). `takeOver` makes a club of
club.dat the player's new club in its place: names, reputation, cash, professional status, kit and its ground's name
and capacity (a ground that another club or national team names too is copied first, so theirs stays); its players
are released (no club, no job: free agents at a new game). It keeps the club's row, nation and division, so every
league keeps its count. `takeOverProblem` refuses a **key club** (below), a national team, a club with no league
and an Update Team data set. The cash counts only below 1.5 x reputation squared (`cashLimit`). `addMade` writes a
made player with name rows the tables already have (no name row added, no count moved); `dropMade` takes the last
made players out again (Make again). Key clubs: `keyClubNames` reads the 366 names of the game's key club chain from
the player's own `cm0102.exe` (the addresses of `g_key_club_chain`, `src/cm3/key_ids_table.c`; a test keeps them
equal), compared as the game does (ASCII case only). Tests: `test/ownclub-writer.test.js`; on the game's own data
`CM_GAME_DIR=… node --test test/ownclub-real.test.js` (Exeter City taken over with 22 made players: every other byte
unchanged). Format 2: `test/dataset-format2.test.js` (the new rows, Make again, layouts the page does not know: nothing
written); on Library data sets `CM_GAME_DIR=… CM_UT_DIR=<set>[:<set>…] node --test test/ownclub-format2-real.test.js`
(a club taken over with 22 made players and one Create player in each: every other byte unchanged, Make again undoes it).
**Create your own club: the squad generator (`clubgen.js`).** Built in parts
(`docs/features/ideas/create-your-own-club/README.md`). `makeSquad(ds, club, { style,
size, seed })` makes 16 to 30 made players (22 by default: a 4-4-2 team first, then the rest; three goalkeepers in
22) for the club's league, read from the data set itself (`leagueProfile`: the CA and PA of the league's players, its
foreign share and nations, its clubs' reputations). Styles, by percentile of the league's CA: Professional (best 11 at
about P75, the rest P40), Semi-professional (P50, P20), Amateur (P25, P10, ages 18 to 36), Youth-driven (5 or 6 older
players at P50 to P75, the rest 17 to 21 with the league's PA at P60 to P95 and CA by the game's youth rule, below the
league's median). PA from CA by age as in the data; attributes from a donor of similar CA and position, as the game
fills an attribute of 0; names from the rows of the player's nation, picked as the game picks them, never a pair a
real person has. The same seed gives the same squad; `makePlayer` makes one slot again. `clubDefaults` gives the made
club's reputation (from its league's clubs), cash (below what the game uses) and status by style. Tests:
`test/clubgen.test.js`; on the game's own data `CM_GAME_DIR=… node --test test/clubgen-real.test.js` (every style in its
band in six leagues, three seeds each).

## The page around the game

- The game fills the page: the canvas has the picture's shape (1280x800, or 800x600 in classic mode), as large as
  the window allows, drawn at the screen's own pixels (sharp on a high-DPI screen), with no bars.
- The bar above it has Saved games, Settings, Help and Full screen (and the Account button). In full screen the bar becomes three small buttons over the
  corner, and Escape goes to the game (in Chrome, hold Escape to leave).
- Keys go to the game unless a dialog of the page is open.
- "Saved in this browser" shows once a save is in the browser's storage, never before; a save that is not gets the card
  "NOT saved in this browser" ("Saves the browser does not keep").
- "Working…" shows at the top left when the game keeps the tab busy for more than a second or so (a database load, a
  long day): the tab has not stopped.
- A long job of the game shows in the bar with its share and time once it has run 2 seconds, for example "Player
  histories 45% · 0:38" while a new game is made (`progress.js`; the engine logs `recomp: progress: <stage>` when a
  stage starts, and `rt_web_progress` gives its share, display.c). A player of a new game on a phone waited minutes on
  one stage and thought the game had stopped.
- A tab that the system closes while the game loads or runs (iOS for its memory, then "A problem repeatedly occurred
  on …", an iPhone, 17 November 2026) is found at the next visit (`lastvisit.js`): the page keeps a mark in
  localStorage with its step ("downloading the game files", "Loading game data", "in the game") and takes it off when
  it closes or stops on its own. A mark that the next visit finds (and no other tab plays) goes to the log and the
  statistics (a report "sudden stop"); the player is told nothing of its cause (Mike, 5 December 2026): only the newest save
  after a stop in the game (below; Mike, 26 December 2026), and the one line of a cloud save that came when the tab closed: it stays in the cloud on that device ("… Account has it, with Get it
  here").
  - **The newest save after a stop** (`stopsave.js`; features.js `stop-save`, Club Legends first): "The game stopped last
    time. Your newest save is {name}, from {when}.", with Open it (Play of Saved games, `play.js`) and Close. A card of
    `cards.js` over the game's start screen, not a line of the start box: a returning player has no start box, and only here
    are the browser's saves and the cloud's read.
    *No locked line,* unlike the other early features: a player who does not have it yet sees nothing, for "Club Legends have it now"
    right after a crash would be an offer to join at the worst moment (the orchestrator, 26 December 2026). The admin page lists it as any other.
    *When:* the mark says that the game ran (`gameRuns`) and was on screen, and the last note says the same (`here`). No note, one that says
    anything else, a stop before the game ran: nothing. It is told at one start only.
    *Which:* the newest by its own time that reads (its header, `saveProblem`), a file of the Auto Save named as one. Nothing when there is no save, when the cloud's list
    or another device's note has a newer one (`newest` in `account.js`), or when an account with Cloud Saves did not reach it.
    It looks again each second, so a save that comes or goes changes the line, and a game in play takes it away.
    *Which message wins:* the iPhone's line and the cloud save's line of the start box, the card of saves that are not kept, "Resume your
    online game", an invite or the way back to an online game, and the icon's shortcuts all come before it; the background text is of another kind of stop.
    No save is read for a player who does not have the feature (review C582). It is read by its parts (`readSave`), with no Blob made from a stored one. The card takes the focus once, not while the player types (review C583), so Tab goes to its buttons (`keyboard.js` keeps its keys from the game).
  - One more line, on an iPhone only (any browser): a second sudden stop in a row while a new game is made shows "An
    iPhone may not have the memory to make a new game. An iPad or a computer can." in the start box, no modal. One
    stop shows nothing, and other stops stay silent. The mark knows a new game from the log's steps (Initialising game
    data … Creating Shortlists, `NEW_GAME_STEP` in loader.js). The count (`newGameStops`, localStorage
    `cm0102-newgame-stops`) starts again once a new game is made: the page is still alive 2 minutes after "Creating
    Shortlists took", or, as the engine writes a step only from 2 s on (a small game has no such line), after the engine has the game and no step
    runs (`newGameMade`, `madeHere`). A stop outside a new game neither counts nor resets it. The report and the log are unchanged.
    Every iPhone player sees it: no early access, the owner's choice (6 December 2026: not a game feature, a hint
    that only helps).
  - The mark also says when the page is in the background
    (another app or tab: `visibilitychange`); iOS closes such a tab to free memory without a pagehide, and the player
    saw nothing stop, so a mark found with `away` is only a log line ("closed in the background: not a sudden stop"), no
    report. One with a cloud save coming still is reported, with its line (its report ends "(in the background)").
    Where the visit was last is also in IndexedDB (`createLastNote`, database `cm0102-lastnote`: "here", "away" or
    "closed", written only at a change): Chrome writes localStorage to disk 5 s after a change and at most 60 times an
    hour, so a player who swiped Chrome away on a phone left a mark that still said "on screen", or one that had been
    taken off, and a close was reported as a sudden stop (`docs/research/2026-12-23-android-stops.md`). A mark whose
    note says closed is dropped; one with a cloud save coming is a log line only, no report, whether the note says closed or
    away (`isSuddenStop`), and the save still stays in the cloud with its line; one whose note says away is the log
    line only, without the start box's "The game stopped while it was in the background" (`byNote`). A mark that is older than the note
    of a later visit is an old one that was still on the disk (a reload, played on, then the browser swiped away): that later visit judged it
    when it began, so it is no stop, unless the later visit itself was on screen. A stop that is told is noted as told, for its removal
    waits for the disk too; in both cases a cloud save that was coming still stays in the cloud. A mark that was alive after the note, or
    that itself says away, is told as if there were no note: browsers close a page's database by themselves in the
    background, and then a word is lost until the next one opens it again. Players see no change.
    Every 5 s, in the same write as the memory breadcrumb (`lastvisit.js` `batch`), and at once with each of the game's
    progress lines, the mark also takes the log's last 30 lines (a line repeated in a row once, with its count; folded
    and scrubbed again only when the log has a new line), how long the visit has run and the device's memory (Chrome
    tells it), so the report's log says what the page did last ("the last visit was last alive … its last log lines:").
    It was every 10 s, and a tab that died within those 10 s left its last lines out (research of 18 December 2026,
    `docs/research/2026-12-18-sudden-stops.md`). With it go when the engine last worked between two of its sleeps
    (`workAgo`), the player's last input (`inputAgo`) and the game's last day in the log (`gameDay`, a weekday, a date
    and a part of the day only: `breadcrumb.js` `gameDayOf`); the report says "at the last heartbeat the game was at
    work (its last work 1 s before), the player's last input 35 s before; the last game day in the log: …"
    (`activityLines`). The whole tab's memory goes into the breadcrumb (`tab`, "the tab n MB") only where the browser
    measures it: `performance.measureUserAgentSpecificMemory` (Chromium 89 and later) in a cross-origin-isolated page,
    which this site is not, so today no browser; Chromium browsers (Chrome, Edge, Chrome on Android) give the
    JavaScript heap (`performance.memory`, already in the breadcrumb), Firefox and Safari nothing. The log says which
    at the start ("the tab's memory in a sudden stop's report: …"). Diagnostics only: nothing a player sees.
  - Chrome's own crash report of the tab says why it died, where it knows (17 December 2026, research
    `docs/research/2026-12-16-claude-marked-errors.md` on `claude/error-triage-1216`, "1. Sudden stops"). The game's
    page (`/` only) has `Reporting-Endpoints: default="<site>/api/crash", crash-reporting="<site>/api/crash"` (an
    absolute https address: Chrome takes no relative one; crash reports go to `crash-reporting`, else `default`).
    `<site>` is the address the page came from (its Host), else the site's own: Chrome sends a report to another
    origin only after a CORS preflight, which `/api/crash` refuses, so the fly.dev address once named the site's own
    and none came through (`test/crashreport-check.mjs`, 18 December 2026). The
    browser itself posts its reports there (`application/reports+json`, an array; Chromium browsers only, not Safari
    or Chrome on an iPhone, and not guaranteed). `POST /api/crash` (server.mjs `crashRoute`, stats.mjs `crash`): 32 KB
    at most, 1 to 20 reports, of the last hour (`age`); only the types crash, intervention and deprecation (other types
    or junk: 400). A batch is taken whole or refused whole (429), so the browser's retry counts once (review C183).
    Limits (review C182): 10 reports a minute and 30 crash reports a day from one address (kept in memory only, never
    stored), and 60 crash reports a minute and 3,000 a day a machine. Crash reports are kept in the statistics object (`crashes`, the last 1,000, 90
    days): the reason (`oom`, `unresponsive`, or none when Chrome gives none), the page's path (no query, except
    `?engine=asyncify|jspi` as `engine`), the browser and system (`browserOf`), when (now − `age`), this server's
    release, and whether the tab was on screen (`visibility`: the body's `visibility_state`, `visible` or `hidden`
    only; the owner, 17 December 2026), and what the page was doing (`doing`, `load`: `crashword.js`, below). A deprecation or an intervention (one for each page load that uses such a feature) is only counted, by its
    id and day (`browserNotes`, at most 100 ids a day), so they cannot push the crashes out. No IP, account, cookie or
    the rest of the report (`is_top_level`, a message or file): a crash report comes from every visitor, whether or
    not they allowed the statistics (the owner's yes, 17 December 2026; privacy.html says so), so nothing in it can
    name a player. The join (`crashOfStops`) is a match,
    not a link: a sudden-stop report knows when its visit was last alive (its log's "last alive N min ago", kept as
    `aliveAt`), and a crash report of the same browser and system from 90 s before to 5 min after that, the nearest,
    each crash once, is taken for it; another player's tab on the same browser could match. The admin page's Errors
    tab words it so (review C184): "A Chrome crash on the same browser near that time: out of memory, the tab was on
    screen" (or "the page was unresponsive", "it crashed, no reason given"; "in the background"), and a panel
    "Chrome's crash reports" counts the last 30 days by
    type and reason. Admin only: no player-facing text, no early access.
  - What the page was doing, in that report (`crashword.js`; 26 December 2026, the owner's yes; why: `docs/research/2026-12-26-stop-experiments.md` on
    `claude/stop-experiments`, section 10). Where the browser has `window.crashReport` (Chromium 159 does; elsewhere nothing happens), the page leaves one of its own
    fixed words there (`CRASH_WORDS`: the start box, the files, the engine, the stored saves at the start, cloud saves, a new game, opening a save, in the game, saving, reading a stored
    save, Squad Hub, an error box) and whether it had been loaded before in the same tab. The words come from the visit's step, the start's phases and the memory
    breadcrumb's; a step's own text can hold a save's name and never goes. A read of a stored save counts for 3 s more, for its Blob is read just after it is given; of two that overlap
    the end of one leaves the other's word. The report comes also from players who said no to the statistics, so it has no id and no name, and the server keeps a word of
    the list and drops anything else (`crashWordsIn`). Admin says it beside the matched stop ("The page: opening a saved game") and in the counts of Chrome's reports. A new
    word: in `CRASH_WORDS`, and the page and the server have it. Tests: `test/crashword.test.js`; `test/crashreport-check.mjs` with a real Chromium.
  - Sudden stops in three groups (`stopgroups.mjs`; 26 December 2026; why: `docs/research/2026-12-25-sudden-stops-causes.md` on
    `claude/sudden-stops-causes`). Over the Errors tab's list, for the automatic reports that the list keeps (the newest 200, of every state): **Crashes**: the game's
    own error box (an error, memory, an error of the page once a game ran), and sudden stops with a browser's crash report near their time, told as "very likely the same
    one" (a match: one of several can be chance). **Not clear**: gone on screen, in a browser that sends crash reports and sent none; in one that never does (Safari, Firefox, every browser of an iPhone or iPad); from a page that
    could not read its last note (its report has the line "page: the last note was not read: none there | too slow | failed (<the error's name>) | of an earlier visit | not kept to the end", always the report's last, `unread` in the list; the last two: that visit could not write its own, `noteGap`;
    the stops that an Android player sent in December 2026 could each have been Chrome swiped away, and nothing in them said that the note was missing); and
    those from a page without the last note (`createLastNote`), which counts normal closes too. Its report has neither the page's version nor
    the line "page: the last note says: …" (`noted` in the list; the main site's corrected line sends that and no version, review C581), which is how the server knows it. The version is that of the page that reports, so a close on such a page that the
    player's first visit after an update finds is in "Gone while on screen" (review C375). Also not clear: a tab that ended in the background while a cloud save was
    coming. **Closed normally**: the visits that told so (How visits end, below); "Not counted" while
    none has. Beside it stand the visits of those days.
    Each row says its stops and players, and when a few players with five or more had most of them, that ("2 players had 54 stops"); no name. A row pressed shows its
    reports below (the page has the newest 100 automatic ones). Not in the groups, and told in a line under them: a game that did not start (the
    connection, a file, a browser that cannot run it; review C374). Reports that players sent are left out. Tests:
    `test/stopgroups.test.js`, early-check.mjs.
  - How visits end (`visitend.js`, `stats.mjs` `ended`; 26 December 2026, the owner's yes with the privacy page's words). Only where the statistics are allowed: while the game loads or runs
    the page keeps a note of the visit in this browser (`cm0102-visit-facts`, every 30 s and at its end): tab or installed app; the save in play's size, the number of nations whose leagues run
    and the season of its date (read from the engine's memory, `gameFacts`: `wasmMemory`, a global of the engine's script, for Module has no view of it), its data set; the MB of the game's working and language files in memory (`workingMB`) and
    of the vault's read cache. The next visit takes it, says how that one ended (closed, closed in the background, stopped while on the screen: gone, or an error box; `endOf`, from the note, the
    visit mark and the last note; a mark that was taken off is a normal close, also when "closed" itself did not reach the disk: 31 December 2026) and sends it to `POST /api/stats/end`, with no id. The server puts the numbers in ranges and counts them for the day (`days[day].ends`: `closed`, `mb:50|closed`; at most
    300 names a day and 40 visits from one address a day), with the browser's system. An end that is not known is not sent, nor a visit after which the player never comes back. A page
    loaded again counts as closed. A few normal closes stand under "in the background": the browser hides the page before it closes it, and on a busy device the page's last
    word ("closed") does not always reach the disk. None of them is a stop on screen.
    The data set: a save does not say from which it was made, so it is known only of games made in this browser from now on (`madeHere`: a game in play and no save loaded, looked at every 5 s; `cm0102-save-sets`, by the save's name, in the browser
    alone). Only the site's own go by name (3.9.60 and the others of the engine, a library set that was not changed, by its id, which the server turns into its name); any other is
    "own". A start that failed (the game never ran) is not told. A No to the statistics (Settings, the account's answer, another tab: `forgetVisits` in loader.js) takes the note, the list and an end not sent yet. Admin: the number under Closed normally, and "Which visits stop more often": of 100 visits, how many stopped on screen, by each of these (a dash under 20 visits). Tests: `test/visitend.test.js`, `test/statspage.test.js`, lastclose-check.mjs, early-check.mjs.
  - A stop in the foreground on an iPhone or iPad whose last memory breadcrumb (`breadcrumb.js`) has the engine's
    memory at its start size or over it (896 MB, `memcheck.js`) adds "page: a stop on screen on an iPhone, the engine's memory …" to
    the report (`memoryStopLines`; report 7ksrt3, 8 December 2026). The engine has that memory from its start, so on
    those devices nearly every foreground stop after the start gets the line, and it names no cause (up to 26 December 2026 it said
    "probably closed by iOS for memory"). (Up to 0.8.1 the mark was 1 GB, and the engine a reserve of 1,856 MB once the game ran.) Numbers only,
    no save name.
  - More diagnostics (8 December 2026, nothing a player sees): the breadcrumb's phase is also "loading save" (the size of
    the save the engine reads while the game says "Loading game data"; one log line at the load), "editor open" and
    "editor writing" (Squad Hub: the players of the set or save open and the bytes written; `editor.js` `onActivity`).
    The log gets a line at pagehide, visibilitychange (hidden or visible) and freeze, with the seconds since the page
    started (`lifecycleLine`; the last two also write the mark's tail at once), and at the start the device's memory
    (`navigator.deviceMemory`, "not given" where the browser lacks it: Safari). English log text, numbers only.
  - The download breadcrumb (9 December 2026, the owner's iPhone: restarts in the first download, then "stopped while
    starting the engine" with an empty log): from Start to the game's first step the mark also keeps where the start
    was (`dl`: the phase, download, engine load, files install, user folder or engine main; the bytes; the files done;
    the game files in flight with their bytes; the connections; the trial compile: running, done, skipped or failed),
    written at once on a change of phase, a large file begun or done and the compile's end (with the log's last lines,
    as the heartbeat does), else at most once a second. The next visit's report says it ("page: the start at the last download breadcrumb …", `downloadLines`).
    Numbers and the paths of game files only. Inside "user folder" (10 December 2026, an iPhone's Asyncify start that died there in a loop)
    the phase names the sub-step: vault open, user folder read (with the site's storage before it, and the files and
    bytes IDBFS read after it), vault restore (the files and bytes left in the vault, read whole) and cloud saves; the
    breadcrumb also says whether the engine's reads are hooked, and while they are not, the game files' bytes still
    coming into memory (`intoMemory`, phase "files into memory").
  - WebKit (Safari, every browser of an iPhone or iPad; `webkitCuts` in `loader.js`): the game files come on two
    connections instead of six, language.ldb (204 MB) on its own with no other file at the same time, and an iPhone or
    iPad skips the trial compile of the engine (a second copy of the 58 MB Asyncify engine in the tab's memory). The
    engine log says so ("page: WebKit: 2 connections, …"). The same files and the same engine: only how they come.
- A start that stops on an error before the game loads the page again once, then shows "The page did not start" with
  the message. A page that the service worker gave from its copy (a server slow to wake) gets the copy's scripts too.
- The browser asks before the page is left while a game runs, and the screen stays on.
- The second start needs no click: when the game files are in the browser, the game starts by itself.
- **A new version (`release.js`).** The server names its release at `/version.json` (and in `files.json`): a hash of
  the page files' names, sizes and times and of the engines' versions, so every machine of a deploy agrees, and a
  deploy that changes neither keeps it. The page asks every 10 minutes and when it comes back into view; when the
  release changed, a New version button shows in the bar, with one message. It loads the page the way Restart Game
  does (the saves stored first; with a game in play the page asks first). The page never loads itself: a player in the
  middle of a match decides when. A tab hosting an online game always asks first (`updateAsk`): the reload ends the
  game for the friends in it, and `/version.json` `play` (the version of online play) tells the host whether online
  play needs the new version (a page-only deploy: no, finish the game first; an engine: yes, host again after).

### Look and feel

One system for every part of the page (`index.html`, its `:root`), from the UI skills in `.claude/skills/`
(ui-ux-pro-max's priorities, the taste skill's "one system", Emil Kowalski's `mobile-native` and
`emil-design-eng`, impeccable's audit):

- **Tokens.** Colours, the hover shades (`--line-hi`, `--raised-hi`, `--accent-hi`), one radius scale (`--r-sm` 6,
  `--r` 8, `--r-lg` 12, `--r-xl` 14) and one ease (`--ease`, 140 ms ease-out). Text is 5.4:1 on its ground at the
  least (WCAG AA is 4.5).
- **Every control answers.** A lighter face on hover, only with a mouse (`(hover: hover) and (pointer: fine)`: a tap
  leaves no hover stuck); a press at 0.97 when the finger lands; a faded, not-allowed look when disabled; a green ring
  for the keyboard on every control (`:focus-visible`), and a green line on the field that has the focus. Delete is a
  link that turns red under the pointer, so the row's buttons stay the safe ones.
- **A finger's target is 44px** (Apple's 44pt) where a button is drawn smaller: an invisible margin round it on a
  touch screen; the tabs are 44px tall there.
- **The tabs of Saved games** are a WAI-ARIA tab list: Left and Right, Home and End move between them, one of them is
  in the Tab order, each section is its tab's panel. The handler runs on the window before `guardKeys`, which stops
  every key of an open dialog there so that the game gets none.
- **Less motion asked for** (`prefers-reduced-motion`): nothing slides, pulses or fades in; the long-press ring and
  the busy mark stay, as they tell the state.
- **On a phone held upright** (under 640px) each row of a list is a card: its name, then its size, date and place,
  then its buttons, all on the screen; the lists do not scroll on their own, the dialog does. The columns of a table,
  scrolled sideways, hid Play, Download and Get past the edge (the screens review, `test/screens.mjs`).
- **On a phone held sideways** (landscape, 520px high or less) the bar is a column of icons at the right edge, not a
  row above the game: the game has the screen's whole height. An iPhone showed the bar above taking an eighth of the
  height while the room beside the game stayed empty (21 November 2026); on a phone of 814 by 380 the game is now 608
  by 380 instead of 528 by 330. Full screen keeps its own place for the buttons (`layout.js`, barPlace).
- **Zoom stays off** (`user-scalable=no`), against the usual rule, on purpose: two fingers on the game are its mouse
  wheel and its right click, and a page zoomed by a pinch would leave the game half out of view. A pinch on the game
  zooms the game's picture only (Pinch to zoom, "On an iPad or another touch device"). Every field is 16px,
  so no browser zooms into one either.

## Angular screens

New screens of the page are written in Angular with some parts of Angular Material (the owner, 22 December 2026; the design:
`docs/superpowers/specs/2026-12-22-angular-foundation-design.md`). The rest of the page stays as it is, and nothing of
Angular is fetched before the game runs.

- **`web/app/`** is the Angular workspace, with its own `package.json` and exact versions. Its `.npmrc` is needed: npm 10
  stops without it. There is no `zone.js`: it would wrap every timer and promise of the page, the engine's too.
- **Build:** `node web/build-app.mjs` installs the packages when `web/app/package-lock.json` changed and builds into
  `web/app/dist` (seconds, not in git). It needs Node.js 22.22.3 or later in 22, 24.15 or later in 24, or 26 and later. The
  same source gives the same bytes; the entry holds a hash of the packages and the build's settings (`CM_BUILD`), so another
  build gives it another name. `--check` builds into `web/app/dist-check` with sample screens for the browser checks
  (`src/extra.check.ts`), which is never on a site.
- **Without a build** the server runs and `npm test` passes: files.json says `app: null`.
- **While you write a screen:** `npx ng build --watch` in `web/app`, the server as usual, and reload the page. The
  component tests: `npx ng test` in `web/app` (`*.spec.ts` beside the code).
- **The server** serves the scripts of `web/app/dist` at `/app/`, kept for good by the browser, because each name holds a
  hash of the contents; `/app/3rdpartylicenses.txt` has the licences. files.json names the entry (`app`) and all files
  (`appFiles`). They are not in `shell`, which is copied before the game runs. A build with other files is another release
  (`release`); online games stay joinable (`play`).
- **A screen uses the page's own modules**, so there is one language and one account: `import { language } from '/i18n.js'`.
  The build leaves that import alone. A module may be imported when loader.js loads it already, directly or through
  another, and `externalDependencies` in `web/app/angular.json` lists it. `test/app.test.js` checks both.
- **How a screen lives in the page** (`appscreens.js`): in an element with `data-app` inside one of the page's own dialogs.
  The dialog stays the page's: its title, Close, Escape, no focus on opening, and the keys back to the game. The screen is
  made at each opening and taken away when the dialog closes. Several can be there at once: one over another in a dialog of
  its own, and closing it leads back to the one under it; or two in one dialog, each in its own `data-app` element. Opening
  again in the same element replaces what was there.
- **Before it is asked for** (`appscreens.js` `ahead(...names)`): the files, the application and the code of screens that are likely
  next, at the page's quiet moments, with nothing drawn and nothing told when they do not come: the opening tries again. Never at the page's
  own start, not with data saving on, and it waits while a screen the player opened is on its way. Squad Hub's start is got ready at the
  first sign that it is wanted (`loader.js` `hubStartAhead`: the pointer over its button, a finger down on it, its focus), and for who has
  opened Squad Hub in this browser before (`cm0102-hub-used` in localStorage) once the game has been quiet for some seconds
  (`hubStartWhenQuiet`). Its list of players comes when it opens, while the player chooses a file; a player's form and the other tabs once
  a save or a data set is open. Season review comes once the list of Saved games shows a save with a finished season (`review.js` check).
  `web/test/app-check.mjs --only=ahead`; the times: `app-measure.mjs --home` and `--save`.
- **While a screen comes** (the owner, 24 December 2026: the player is not to see the loading) its place has `data-coming` and
  `aria-busy`: nothing for 300 ms, then one ring (`index.html`), until the screen stands. What the screen reads after that
  goes on under the same ring: `<cm-loading>` in Angular, `waitingHtml` of `ui.js` in the rest of the page, whose line stays
  until the screen stands. Words come only after 300 ms of their own. Nothing old or half is drawn first and replaced.
  Squad Hub's window comes with its start in it: until that is drawn it is not seen, for a tenth of a second at most.
- **A screen that does not come** leaves a line in its place, and the log says why: the server has another release (the
  tab's own files are gone there; the bar gets New version, which works before the engine runs too), no connection, or a
  browser too old for it: one that cannot read the code, or one older than the screens are built for in which all files came
  and the screen broke. When trying again can help, the line has a Try again button, which opens the same
  screen with the same data; the next opening tries again too. The files come by `fetch` before `import()`, because
  Safari never asks again for a script whose import failed. A part that a screen loads later by an `import()` of its own is
  not fetched first: in Safari, one that failed stays away until the page is loaded again.
- **Without a connection** (`keepAppFiles` in loader.js): once a visit, 15 s after a new game is made or a save has loaded,
  the page fetches `appFiles` into its release's cache, without running them: only on a page that has an Angular screen,
  and before each file it waits until the game is at none of its long jobs and no save is written or stored. Never in the
  first menu or after an error box. The service worker answers `/app/` from any kept release first, so an old tab still
  opens its screens after a deploy.
  - A new release takes the files with the same names from the older copy. When others are missing, the pointer stays at
    the older copy, whose screens work, until `keepAppFiles` has fetched them (the log: "the copy … stays at release …"). Not when the new release has another game
    file (a new season table is enough): a start removes the older one, and the older copy could no longer start the game. Then the
    pointer moves at once, and right after it, never before, the files of `appMoved` come, as when those windows were page files:
    for 20 s at most. The rest, and the other screens' files, come once a game has run a while.
  - A screen the player opens goes into the copy at once. With data saving on, only the files of windows that the page had
    before as plain ones are fetched in the background (`appMoved` in files.json, from `MOVED` in `appfiles.mjs`): a plain
    window was in the copy from the first start, so the pointer waits for these too. It moves without the other files, and a
    new screen that changed opens without a connection only once it was opened. **A window that moves adds its screens' names
    to `MOVED`.**
- **Its keys** go to the screen's own elements and end at the document (keyboard.js `guardKeys`), so the arrows work on a
  row of tabs, Escape closes a menu before the screen, and none reaches the engine, which listens on the window.
- **Its look** is the page's: `theme.scss` gives Material our colours, corners and sizes from the variables in index.html.
  Only Material's tabs, menu and question are used. Buttons, fields and tables are plain elements with the page's own CSS.

### Writing a screen

1. **The dialog** in index.html, with the screen's name as its id, like any other and with `data-app` on its body:

   ```html
   <dialog id="diary" aria-labelledby="diary-title">
     <h2 id="diary-title" data-t>Career diary</h2>
     <div class="dlg-body" id="diary-body" data-app></div>
     <div class="row dlg-foot"><span class="spacer"></span><button id="diary-close" data-t>Close</button></div>
   </dialog>
   ```

   A button opens it with `data-app-open="diary"`. From code: `appScreens.open('diary', { data })` in loader.js. In one
   tab of a plain dialog, `data-app` goes on the tab's panel: `open(name, { host, data })` when the tab is chosen and
   `close(host)` when the player goes to another tab.
2. **The component** in `web/app/src/diary/diary.ts` (the file has the screen's name: appscreens.js finds the built file by
   it), and its line in `web/app/src/screens.ts`: `diary: () => import('./diary/diary').then((m) => m.Diary)`. `web/app/src/sample/` has one of everything below.
3. **What it gets of the page** is `inject(PAGE)` (`page.ts`: the log, a toast and so on). What it needs besides goes in as
   a part of its own, `page.diary`: typed in `page.ts`, filled in loader.js's `appPage`. The object is made once, so what
   changes is a function. What belongs to one opening ("which save") is `data`: `readonly data = input.required<…>()`.
4. **Texts**: `t` and `tn` from `texts.ts`, never from `/i18n.js`, or an open screen keeps its old language. A value made
   from `t()` in code is a `computed()`. They join the page's English in the ten tables (below, "Languages"), and English
   written straight into a template fails `test/i18n.test.js`.
5. **Account and early access**: `inject(Account)` (`page.ts`) has `me()` and `access(key)`, drawn again when they
   change; `<cm-badge feature="…" />` and `<cm-locked feature="…" />` (`early.ts`) are the badge and the locked line.
6. **A question**: `injectAsk()` (`ask.ts`); its box and Material's dialog load at the first question (`ask-box.ts`), so a
   screen that rarely asks does not weigh them. A short message: `page.toast`.
7. **State** goes when the screen closes. What must stay (a draft) is stored by a plain module as it is typed.
8. **Tests**: `*.spec.ts` beside the component, drawn with `draw()` of `testing.ts`; in the browser, an id on what a check
   looks for (a `<mat-tab id="…">` too), never one that Material makes up.

### Squad Hub's state, and a tab of it as a screen

`hub.js` holds what is open in Squad Hub: the saved game or data set, its changes not saved yet, the line under the head, the
human managers with their Short Lists, and the writing. `editor.js` is the window over it; a tab, an Angular screen, gets the same
as `page.hub` (`web/app/src/hub/types.ts`), or as signals from `inject(Hub)` (`hub/hub.ts`). Neither owns it. A value is
written into `file().model` at once and told by `change(key)`; Save is the page's button. Tests: `test/hub.test.js`.
A save being written is held by its path too (`saves.js` `whileWritten`, `writtenNow`), also after Squad Hub is closed: opening
it again, and Play and Delete in Saved games, wait for the write and say "Writing the game file…". The game's own Restore Saved
Game does not wait: until the write ends it reads the version before, whole. A data set's files are written in one go.

A tab is a screen of its own: `web/app/src/hub/hub-<tab>.ts`, its line in `screens.ts`, and in index.html

- its button in `#editor-tabs`: `data-pane="<tab>" data-screen="hub-<tab>" aria-controls="editor-<tab>"`, with `data-beside` when it shows
  something beside its list,
- its panel beside the others: `<div id="editor-<tab>" role="tabpanel" aria-labelledby="editor-tab-<tab>" data-app hidden>`.

`editor.js` needs nothing: it opens the screen when the tab is chosen and the file is read, over the whole width (with
`data-beside`: in the list's column), and takes it away at another tab, another file and Close. So a screen lives within one open file. `showPlayer(row)` opens a player's
form in Players, and Back there leads to the tab that called it: the screen is made again, so it keeps its own place (a
variable of its module). `web/app/src/sample/hub-sample.ts` is one.

What tabs with a list and a form share:

- `<hub-beside>` (`hub/beside.ts`): what is chosen in the list, drawn in the page's right-hand panel (`#editor-form`), with its
  name and, on a phone, the link back.
- `hub/fields.ts`: the boxes of a form, in the page's one field system (index.html, "The fields"): `<hub-number>`, `<hub-money>`,
  `<hub-tick>`, `<hub-choice>`, `<hub-names>`. A box shows the model's value and tells what the player gave (`(given)`); the form
  writes it and calls `Form.drawn()`, so a text that was cut or refused does not stay in a box. `Form` goes in the form's `providers`.
  `<hub-text>` and `<hub-date>` too: a date is written once its year can be one. `Form.marks`: a changed box gets the page's mark.
- `hub/form-tabs.ts`: `<form-tabs>`, the tabs of a form; the form draws what the chosen one holds.
- `hub/more.ts`: what a save keeps of a player or a member of staff beyond the list (`more-types.ts`, savedit.js `readMore`), in groups:
  `<more-details>`, `<more-personality>`, `<more-preferences>`, `<more-contract>`, `<more-unhappiness>`, a player's `<more-condition>`,
  `<more-reputation>` and `<more-loan>`. `hub/colours.ts`: the Colours choice.
- `showPlayer(row, { beside: true })`: the player's form beside the tab's own list, which stays; `page.hub.player` is the row whose form shows
  (null for none), and `'player'` tells of a change of it. The form is a screen of its own, `hub/hub-player.ts`, in the right-hand panel:
  `editor.js` opens it with the first player, keeps it from one to the next, and says whose it is and where Back leads (`page.hub.form()`,
  `hub/player-types.ts`). Create club and Create player open the same form.
- `<hub-panel>` (`hub/beside.ts`): the right-hand panel for a tab's own steps, without a list's head (Create club); `covers`: a phone shows it in
  place of the list.
- The home (`hub/hub-home.ts`) is a screen too: the saves and the data sets, which `hub.js` lists, makes and deletes (`sets()`, `makeSet()`,
  `removeSet()`); `show(kind, name)` opens one in the window. `editor.js` is the window alone: its head, its tabs, Save, Close and the note.
- A form is made anew for each person, club or opening (`@for (… of [one]; track …)`): a number typed for one is never the next one's.
- A press leaves the box typed in, and so changes it, before it is a click: what moves the page then waits until it has ended (`afterPress`, hub.js), or the
  click finds another place. A press that leaves the focus in the box (a screen reader's) leaves it in `editor.js` first.
- A group tells its change only (`Edit`, `more-types.ts`; `Picked`, `fields.ts`), and the form makes it in what the file holds at that moment.
- A list that can have thousands of rows is drawn in parts, the first 200 at once (`hub-players.ts`), and the browser lays out only the
  rows in sight (`content-visibility`, index.html).
- `Place` (`hub/place.ts`), in a tab's `providers`: its list is where the player had scrolled it after another tab; the tab calls `rows()`
  once its rows are drawn.
- The two buttons of a list, for the chosen manager: `listed(row)`, `toggleListed(row)` (the Short List), `asked(row)`, `canAsk()`,
  `toggleAsked(row)` (the scouts). `players()` has every player to search through, read once; `'players'` tells of one written anew.
- `page.membership`: whether this player has what is a part of Membership, and the invitation.

### The budget

A screen that misses it is not merged: first its Material parts give way to the page's own, then its rare parts are loaded
when they are needed. Only the owner raises a limit.

| | Limit | Held by |
|---|---|---|
| Files of `/app/` fetched before the engine runs, or run before a screen is opened | 0 | `test/app-check.mjs` (CI) |
| A screen's first opening, all it fetches | 125 kB of brotli | `test/app-size.mjs` (CI) |
| What the screens share, from the second screen on | 100 kB (95 until 23 December 2026; raised for the preview by the orchestrator, the owner confirms it before the main site; why: `LIMITS` there) | the same |
| A screen's own files, with those only the tabs of its window share (`hub-…`), from the second screen on | 25 kB, and what the plain code it replaces weighed (`REPLACED` there) | the same |
| Elements left after ten openings | 20 | `test/app-check.mjs` (CI) |
| The first opening, the processor slowed four times | 600 ms | the author, with `test/app-measure.mjs` |
| Opening again, slowed so | 200 ms | the same |
| The longest stop of the page at the first opening, slowed so | 400 ms | the same |

What a screen itself loads with `import()` while it opens is not in the 125 kB. The page gets a turn before a screen is
made and before it is drawn (`turn` in main.ts), so the longest stop is mostly the first drawing: what is not in view at
once can be drawn later. Compare two builds in turns, on a quiet machine: the same build differs by a quarter between runs.
Three runs of 12 visits each are enough for a number to give (`--visits=12`); of single visits the slowest takes twice the
fastest. The sample screen, which players do not have and which carries more of Material than any of theirs, opens in 555 to
680 ms in the container where the screens are written, on every build since 22 December 2026: read it as a comparison, and hold
a real screen to the limits. Season review (`--review`, 23 December 2026, three runs of 10): 404 to 452 ms, again 113 to 141,
the longest stop 63 to 73; as plain code it was 143 to 197, again 107 to 118, 30 to 38.
With the timeline (25 December 2026, a slower machine, 6 visits each): 583 ms, again 166, the longest stop 91; the plain list there 461 to 531, 149 to 156, 79 to 93.

## Settings

One screen for the account and the options (`settings.js`; design: docs/superpowers/specs/2026-12-01-settings-screen-design.md).
It is the Account dialog (`#account`) with four tabs: Account, Options, Patches and Backgrounds (on a phone the row
scrolls sideways, the chosen tab in view). The gear in the bar opens it on **Options**, the Account button
(and every sign-in link, the draw, Membership) on **Account**, which is account.js as before. Help keeps only help, with
a line that opens Settings, and **Colours**, a shortcut to the one Colours row of Options (shown once the game runs, as
the row is; supporter emails name the path Help, Colours): the choice comes into view with the focus, or, while the
colours are someone else's early access, the access line.

Options has two groups:

- **This page**: Language and Colours (early access `game-colours`), kept in this browser; Statistics is last, below the
  game's options, out of the way. Their blocks
  keep their old ids (`help-lang`, `help-colours`, `help-stats`), so loader.js and gamecolours.js run them unchanged.
- **The game**: the rows of the game's own options box (`src/recomp_rt/win/options_screen.c`), in its groups and order
  (Screen, Game, Squads), with its notes, less Remember window and Save folder (nothing to do in a browser), Online
  play (not supported in the browser yet) and Best attributes (Colours above). Before the game runs the group says to start it. While it runs the rows come from
  the engine each time the tab is drawn (`rt_web_options`: `name=value` lines) and a change goes to it
  (`rt_web_option(name, value)`, 1 taken, 0 refused; `src/recomp_rt/win/web_options.c`). The engine holds the change
  and makes it the next time the game waits for the player (`web_options_idle`, called from user32.c's idle rest),
  through `options_screen_apply`, the box's own apply: settings.txt is written by `options_set` exactly as a click in
  the box writes it. The row says "Applies when the game next waits for you" until Settings opens again.
  `RECOMP_TEST_WEB_OPTION=name=value` holds one change at the start, for a native run.
  Every option of that box a browser has a use for has a row here (`test/gameoptions.test.js` compares the two), also the thirteen that were in the box alone
  until 24 December 2026 (Goal difference, Star players, Side bar text and the rest); everyone's, as in the box.

**Find an option** (`#settings-find`): one field above Options and Patches while the game runs. Typing shows the rows of both tabs that have
every word in the label, the note or the option's English name, under their groups, and the page's own settings by their label; accents
and capitals do not count. Empty again, or Escape, the tab it began on is back. Everyone's from the
start: it only finds what is there.

**Rules of the game in play** (features.js `rules-this-game`, Club Legends first; the owner's decision of 14 December
2026): Options ends with a Rules row that says where six rule options can change for the game in play (the game's own
Options box, Rules tab, rules.c `rule_game_changeable`). The page tells the engine at each `applyLocks`
(`rt_web_rules_this_game`, web_options.c): locked, the tab shows the game's values fixed as before; open, each of the six
has a button in its this-game column, with the original's confirm. Not offered in a network game, hosted or joined.

**Patches** has the options this site added to the game (Attributes above 20, School: wonderkids only, Any club's
finances, Your manager's attributes, Hidden attributes column, All jobs together (`all-jobs-together`), Chairmen's
attributes (`chairman-attributes`), History appearances (`history-appearances`: Split, Total or League, docs/research/2026-12-07-history-appearances.md),
Compare without asking (`compare-without-asking`, docs/research/2026-12-22-patch-screens-1.md with the next three),
Show attributes as (`attribute-display`: Numbers, Stars or Hidden),
Clear Future line (`clear-future-line`),
More offer amounts (`more-offer-amounts`, in the group Transfers),
Squad status of every player (`any-squad-status`) and Training facilities as a number (`facilities-number`), both in the group
Squads (the Contract tab of a computer club's player, and a club's General Info,
docs/research/2026-12-23-squad-status-and-facilities.md; in an online game both show on the host's own screens only),
No price complaints (`no-price-complaints`, in the group Transfers: a human's players no longer get upset about their asking
price, docs/research/2026-12-23-asking-price.md; it changes the game's decisions, and in an online game the host's setting
holds for every manager),
Keep notes when a player joins (`keep-notes`, in the group Transfers: the original deletes a manager's note on a player that
day, docs/research/2026-12-30-manager-notes.md; in an online game the host's setting holds for every manager),
No bids for players on loan (`no-bids-on-loan`, in the group Transfers: while a player is out on loan no club may bid for him,
docs/research/2026-12-30-no-bids-on-loan.md; it changes the game's decisions, can be switched at any time, and in an online game
the host's setting holds for everybody),
Board allows any fee (`board-allows-any-fee`, on its own group Transfers: the first
option that changes the game's decisions, docs/research/2026-12-05-board-veto.md), Contract back (`contract-back`, in the group Transfers: change the
contract offered to a player you are buying before he answers, docs/specs/2026-12-18-contract-back.md), Squad size limit (`squad-size-limit`, in the
group Transfers: 50, 60 or 75 players in the squad of a club a human manages; a rule option of a new game, kept by the game, the
game's box has it on its Rules tab; docs/specs/2026-12-14-squad-size-limit.md), Pause on injury (`pause-injury-levels`: Off, Game's own warnings, Bigger knocks,
Every knock, with an info tag (the seventh field of its `GROUPS` row); stored as off, on, knocks_20 (strength 20 and up) and every_knock; injury_pause.c. It was a switch in the game's box for
everyone, so its lock is partial: Off and On stay open to every player on the page and in the box, and only the two new
levels wait, `options_lock_open`; the sixth field of its `GROUPS` row is that count), Quick Result button (`quick-result-button`, in the group Game: on, the default, is the match screen's
Quick Result button of Bosman 0.8.0; off takes it away, docs/specs/2026-12-18-quick-result-option.md; locked, it runs at
its default, so the button stays), Squad selection presets (`squad-selection-presets`, in the group Squads: a drop-down with the
player's presets and Save on his squad screen, src/recomp_rt/win/squad_presets.c, docs/specs/2026-12-31-squad-selection-presets.md; that one manager's
presets never reach another's computer in an online game is shown by tests/online/squad_presets_net_run.py; on from the start, and off
while it is locked (the `locked` field in options.c), since its default would open it before its day), Scores in the middle (`middle-scores`) and Positions in tactics (`tactics-positions`), both in the
group Game, docs/research/2026-12-22-patch-screens-2.md, and in the group Rules of a new game the rule options
of 22 December 2026, which only the next new game takes (docs/research/2026-12-22-patch-rules-*.md): each with its own key in features.js, the fifth field of `GROUPS`; Restricted tactics has a second key for its third choice, `tactics-positions-only`, in the row's eighth field `more`: while that alone waits, the row is On and Off and the engine locks that value only, `rt_web_option_lock(name, 2)`, docs/research/2026-12-28-tactics-positions.md), apart from the game's regular ones; they work as the rows of Options (the game's box has them too, on
Squads). A new such option goes on Patches by its key. While one is in early access and not open to the player, its
row has the locked line and the engine has it locked too (`rt_web_option_lock`, `web_options.c`): at its default, out
of the game's own box, settings.txt keeping the player's value; the page says so at the game's start and at each change
of account, and the engine makes the change when the game next waits for the player. **Backgrounds** is the Backgrounds section below.

**The choices follow the player** (`gameoptions.js`): a change in Settings, or in the game's own Options box (the page
sees settings.txt change, every 2 s), is kept in the account when signed in and in this browser's localStorage (`cm0102-game-options`) when not. Signed in,
the page sends only the options that changed (`POST /api/account/options { changes, fill }`); the server merges them into the
account record's `options` (`/api/me` says `user.options`), one read-change-write at a time per account
(`cloud.mjs changeRecord`, which the statistics answer uses too), so two quick changes both stay. A change the server
did not take waits in that account's queue in this browser (`cm0102-game-options-pending:<email>`): the next start
counts it (over the account's) and sends it again. (Two server machines writing one account at the same instant are not
ordered: the store has no conditional write.)
Before the engine reads settings.txt at the start, the page writes those choices into it (`withOptions`; the player's
other lines stay), so a reload or another device of the account starts the game with them. The running game goes on as it started, and Settings
shows what it does; what another device chose counts at the next start. **Only what the player changed here is sent**: the lines of
settings.txt that differ from before, a line that was not there against the engine's default (`changed`; `DEFAULTS`), never the
whole file, or this device's old values would go over a newer choice of another one. What a browser has from before (other than a default,
and kept nowhere yet) is taken over at the start (`start`), and the browser's signed-out choices go to an account with none: both as
`fill`, which the server uses only where the account has nothing. A start without an answer of the server takes nothing over: signed in or out is not known then. What a player changes while signed out goes to the account that signs in in the same tab,
over an older value there (`changed`, `signedIn`). The main site and the preview share the accounts, so the server leaves options it does not
know in the record (`storedOptions`); a server from before 24 December 2026 drops them at a write, and the next start in a browser that has them puts them back. Only the Settings rows go
(`KEPT_OPTIONS`); Display mode, Text size and Load every player stay with the device. A signed-in account with none yet starts from the browser's.

**Load every player** (`load_all_players`, group Rules of a new game; everyone's: the game's own Options box has it, Rules tab).
Help, Missing a player?, leads to its row (`openOption`) and names the smaller step, Game Settings, Database: Maximum. Measured on
24 December 2026 with a new England game on the 3.9.68 data, native: Minimum 7,200 players, a save of 17 MB; Normal 13,500 and 22;
Maximum 31,900 and 35; every player 143,200 and 89 (the whole run 147 s against 37). In the browser
(3.9.60 data) the engine's memory grows from 896 MB to 1,064 with every player, and the game is made in two minutes, not in 30 s;
not tried on a phone. Refused that much it asks for less (1,065, 986, 969 MB); 905 is the least that such a game needs. Refused
that too while a new game is made, the box names the option and says to turn it off, not that the browser cannot run the game
(`memoryRefused`; `cm0102-every-player` in localStorage keeps whether it is on), and so does the start box's line on an iPhone after
two stops in a row (`iphone-newgame-hint`); `test/page-check.cjs` has both, with the option on and off.

**The Database size of a first start** is Normal (`firstsize.js`, one value for a computer, a phone or tablet, and a weak computer: 4 GB
of memory or less, or one that has refused the engine its memory). The page tells the engine (`RECOMP_FIRST_DATABASE`), which takes it
where the original takes Minimum (`src/recomp_rt/win/first_database.c`: why Minimum), also for Reset in Game Settings. A player with a
`game.cfg`, which is everyone who has started before in this browser, keeps the size in it and sees no change. The box of a first start has a
line on what Maximum gives and costs. A change of a value changes Help's Missing a player? too. The numbers behind Normal, and against
Maximum: `docs/research/2026-12-24-first-start-database.md`. Checks: `test/firstsize.test.js`, `test/settings-check.mjs`, and with the
game `tests/smoke/first_database_run.py`.

`test/settings-check.mjs` checks the tabs, the moved blocks and the game's rows with the stand-in engine, and on a computer and at a phone's
width the search, a change in the game's box that shows here and is kept, and Auto Save's row.

## Backgrounds

The game's background pictures, chosen in Settings, Backgrounds (a tab of its own) (`backgrounds.js`, `bgpics.js`; spec
docs/superpowers/specs/2026-12-03-own-backgrounds-design.md; features.js `backgrounds`, Club Legends first):

The choice (the list and **Use my own pictures**) is kept only with **Apply**, beside the list: on (and green) while
the tab shows a choice not kept yet; once pressed, "Applied: the game shows these pictures from its next start." The
game reads its pictures once, at its start, so with the game running Apply asks to restart it now (loader.js
`restartForPictures`, Restart Game's path: the saves stored first, then the page loads again; with a save in play the
question says that what was done since the last save is lost). No: the new pictures come with the next start. Leaving
the tab without Apply keeps the choice as it was.

A set's pictures and a player's own go into the game under a black layer of 40% (bgpics.js `DIM`, written into the
RGN files at the start), so the game's text reads on a bright picture; the tab's previews show them as dark. The
pictures kept (the set's on the server, own ones in IndexedDB and Cloud Saves) stay as they were.

- **The game's pictures** (default): nothing changes.
- **A set**: the admin page's Backgrounds tab makes sets of pictures for every player (`backgrounds.mjs`: the store's
  `backgrounds/index.json` and `backgrounds/sets/<set>/<pic>.jpg` with a thumbnail; `GET /api/backgrounds` lists the
  published ones). Only pictures the admin owns or may use.
- **My pictures** (Club Legends only, a lasting perk): added in the section (JPG, PNG, WebP; cropped to the screen's
  shape, kept as a 1600x1000 JPEG), up to 12, in this browser (IndexedDB) and in the Club Legend's Cloud Saves
  (`/api/backgrounds/mine`, the store's `backgrounds/users/<id>/`; deleted with the other cloud files when Cloud Saves
  end, cloud.mjs dropCloudFiles). Beside the game's pictures or a set, the box **Use my own pictures** adds them (ticked, and fixed, with "My
  pictures"; choosing a set or the game's after "My pictures" starts it unticked). A player who is no Club Legend sees
  that own pictures are a Club Legend's.
  - Each picture in IndexedDB names its account (the email); only that account's are shown, used and synced, so two
    accounts on one browser keep their own. A sync round is for one account: another signing in cancels it. Each
    request names that account (`X-CM-Account`, its email): the cookie is the browser's, so another tab may have
    signed in to another account before this tab hears of it; the server then answers 409 and the round stops, so no
    picture goes to the other account and none of its comes here.
  - A deletion leaves a marker in the cloud (`backgrounds/users/<id>/deleted.json`, listed as `deleted` by
    `GET /api/backgrounds/mine`; a PUT of a deleted id answers 410), so another device deletes its copy instead of
    sending it up again.

At each start, before the game reads `Pictures/pics.cfg` (setup_background_system 0x41b3d0, once), the page writes the
chosen pictures into the engine's memory file system as `/game/Pictures/bg01.rgn` .. (RGB565 RGN, 800x600 in classic,
1280x800 in widescreen, which the runtime draws as it is) and a `pics.cfg` whose `[NATIONS]` pool names them (LF ends:
the game keeps a CR on a line's last name and drops it). A set gives all its pictures at each start (40 at most), and the player's own
all theirs (12 at most). The pool goes in lines of 12 names at most (`Pool1:`, `Pool2:` ...), no longer than the game's
own 35-name line; the picker draws a line, then a name (0x41bfb0), and a native start showed a picture of the second
line. Each picture is a file of the screen's size in the engine's memory (2 MB in widescreen, RGN has no compression), so a
full set and 12 own pictures take about 100 MB on a computer. A phone or tablet (`pointer: coarse`) gets 16 at most a
start, at random (half each for "Use my own pictures" with a set, `startShares`), as 800x600 files (0.96 MB): the
runtime scales an 800x600 picture by 1.6 to cover the widescreen screen and cuts 50 rows off its top and bottom
(display.c, picture load 0x5e40d0), so the page draws the picture in the 800x500 between (`pictureFrame`; a native
start showed a frame drawn there on the screen's edges). About 15 MB. The start does not wait on the network for the game's pictures
(nothing is asked), nor for the cloud (its round goes on beside the game: own pictures are this browser's); a set's list
and pictures have 5 seconds, then what came, else the game's pictures. The game picks a background at random from
the pool at each new screen (0x41bfb0); in game it changes only with the game's own setting Background Changes on.

Another picture sends a game another way from the same save, as the game's own random pick of a picture does: the fades
allocate a block for each colour of the picture (0x5e30e0, 0x5e31e3; tools/release/make_intro_logo.py), so pictures of
other colours leave the game's memory otherwise, and later days differ (a pool of two test pictures, a new game, 14
days: another save; the same pool twice: the same save). The game's pictures, the default, change nothing.

`test/backgrounds-check.mjs` checks the choice, the files written at the start, no request for the game's pictures, a
set that does not come in time, a Club Legend's own picture to and from the cloud, two accounts on one browser, a
picture deleted on another device, all of a set and of one's own at the start, and the locked line; `test/bgpics.test.js` the RGN and the pics.cfg; `test/backgrounds.test.js` the server.

## The first-visit tour

Once in a browser, a moment after the game has started, a card beside each of the page's own buttons says what it is
for (`tour.js`): Saved games, Squad Hub, Online, Keyboard and Right click (on a touch device), Full screen (where the browser
offers it: not on an iPhone) and Help, with Back, Next or Done, and Skip the tour. Membership has no step (the owner's
decision, 7 December 2026): the start box, the locked lines of early access and Help tell of it. The button it is about
wears a green ring. New players arrive from Facebook groups and the video guides and see a row of icons around the
game (on a phone, icons only; held sideways, a column), and one could not find the Editor.
The card sits below its button when the buttons are a row and beside them when they are a column, never over one of
them; it does not hold the game, and Escape ends it while it has the focus. Help's "Show the tour" runs it again. A
step whose button is not shown is left out (Right click on a computer; in full screen with the buttons folded away,
none: the tour then waits for a later visit). It waits for any card on the screen, and the cards wait for it ("Cards
and toasts"). The browser keeps `cm0102-tour-seen` in localStorage once the tour has ended, and a signed-in account
keeps it too (`/api/account/shown`, `tour: true`), so a new device does not show it again; a private window signed
out keeps nothing and shows it at each visit. `test/tour-check.mjs` runs it on a laptop, a phone held upright and one
held sideways.

## What's new

A returning player to whom something is new sees one panel, What's new (`whatsnew.js`), at the very beginning: before the
start box and before the game starts. Got it closes it. New is a release of the site they have not seen, and a feature that
opened to **them** since they last saw the panel (the owner's wish, 26 December 2026): a Club Legend has it from the Club Legends'
day, everyone else from the day for everyone. All of it at once, however long they were away; nothing new, no panel. For
every player, not early access (the owner's decision, 7 December 2026). Its sections, in order, each left out when empty:

- **A note** from the site to every player (`news.js` `note`, under its entry's `title`, with a button where `show` says:
  the note of 24 December 2026 and Your 2026 in CM, "Christmas 2026"; the note of 18 December 2026 and Open Online, "Online
  play"; each note is its own section with its own button). An entry of `news.js` shows from its `date` until its `until`.
- **Game update**: the Bosman Edition release in it, in one line (`news.js`).
- **New for you**: the features of `features.js` that are new to this player, for a Club Legend with the Early access badge while
  they are early. Each has an icon of where it lives, its name and one line (`title`, `line` and `where` beside its key in
  `features.js`, translated as every text), and Show me, which takes the player there (Squad Hub, Saved games, Settings on its
  tab, Help's pinch row), once the game runs. One that needs another (`needs`) comes once both are out to this player. One without those
  words is told of nowhere; a Club Legends' "for good" (`legends: true`) with words is told to Club Legends alone, and is on no list of Help's.
- **Fixed**: short lines a player notices (`news.js`).
- **Coming soon**, only when the player opens the panel from Help: for one who is not a Club Legend, the features still early, by the
  day they open, and Become a Club Legend.

A release is an entry at the top of `news.js` (`id`, a day YYYY-MM-DD, and `date`, `game`, `fixed`); with several
releases not seen, the panel holds them all. A browser that has not played here (no game files, no tour seen) sees none: everything already out counts as seen,
and the latest release and the features are marked seen at once (its account too, when that has seen nothing anywhere).
What was seen is kept per person: signed out, in localStorage `cm0102-news-seen` (the guest's); signed in, with the
account (`POST /api/account/shown` `{ news }`, cloud.mjs `setShown`, only forward; `/api/me` `user.shown`) and in the
account's own key in this browser, `cm0102-news-seen:<a hash of its email>`, so a new device shows nothing seen
already. One never becomes another's: Alice's Got it does not mark Bob's account when Bob signs in on the same
browser, and a guest's does not mark the account that signs in after it (we cannot tell they are the same person).
Who is playing comes from `/api/me`: when it has not answered within 3 s, the panel waits for a later visit, and no
marker is read or written (the guest's is not an account's).

**Which features were seen** is kept as two moments: of the newest feature seen among those open to every player, and among those
released to Club Legends, which moves only while the player is one. A feature is seen when it opened to everyone up to the first or to
Club Legends up to the second. So one who had it early is not told again on the day for everyone, also when the membership has ended, and
a new Club Legend is told of all that is early then. The moments are the owner's releases, not the player's visits; the account keeps them
in its record as `shownFeatures: { everyone, legends }` (the same route, only forward, a moment to come refused; beside `shown`, which a
build of before writes anew), and `/api/me` says them in `user.shown`. The browser keeps them too, with the keys themselves
(`cm0102-news-seen-features`, an account's with its hash): where the browser is not behind the account, the keys decide, which also tells
apart what the owner took back and released again. The page never asks the browser's clock what is out: the server's UTC day decides.
When the store did not answer (`unknown`) no feature is told and none marked.
**From before 26 December 2026** there is a release id alone (`seenBefore`): of the 41 features of then (`RELEASED_BEFORE`) those are new that
opened from the day of the next release the player did not see; the others may have been in the panel they saw, and are not told again. An
account that saw the release of 24 December was a Club Legend that week and had all 41. Every newer feature is new to them.
A guest who signs in: the account's own marker counts, so an account that has not seen a feature is told, also when the guest of this browser was.

Help's first line, What's new, opens the panel at any time, with the latest release and what is new to the player; a New mark there and a
dot on Help's button show while something is new. The start waits until the panel closes, and the browser tells of that only
with its next picture: the start box comes a moment after the press, and a panel opened again from Help before that keeps the start
waiting only until the browser tells (26 December 2026: it waited for good). `test/whatsnew-check.mjs` runs the flow, with a wave for each level;
`test/whatsnewfor.test.js` who is told what and when, from the owner's change to the panel; `test/whatsnew.test.js` the content rules.

The same line names the release the site runs, "Game version: Bosman Edition 0.8.1": the `game` of files.json that
this tab loaded (no build id), so a player can tell support which version they are on; with no release known, nothing.
On the preview site (`CM_CHANNEL=preview`, files.json `channel`, or its box for a player it is not for) the bar shows
Beta beside the name; never on the main site. Information, not a feature: no key in `features.js`, so every player
sees it at once. `test/early-check.mjs` checks both.

**Replay the start** (the owner's beta): on the preview, Help shows an admin (and no one else) two buttons, As a
returning player and As a new player. Each sets `cm0102-replay` in sessionStorage and loads the page again, for one
visit. As a returning player is exactly a returning player who reloads: only What's new's markers go
(`cm0102-news-seen` and its accounts' keys), the account reads as having seen only the release before the latest, and
the tour stays seen, so the visit gives What's new, the start box and the cards, and no tour. As a new player clears
every marker of the start (also `cm0102-tour-seen`, `cm0102-draw-seen`, `cm0102-home-hint-seen`, and the account's
tour reads as not seen): no panel, and the tour once the game runs. `whatsnew.js` and the tour send nothing to the
server meanwhile, so it can be repeated; saves, game files and settings are left alone. The main site drops it.
Checked by `test/early-check.mjs`.
**Each level's panel, on the preview:** signed in as an admin, Help, As a returning player shows a Club Legend's (with every feature newer than
the 41, for the preview has them all). For everyone else's: Help, Pretend the date is …, a day on which a feature opens to everyone (each such day to come is
among the buttons, planned ones too: `/api/me` `pretendDays`), then Help, As a returning player. On a pretend day the page is that of a player
without a level (an admin who pays for a Club Legend's membership stays one), the features are those the main site has by then, and nothing seen
is kept, in the browser or the account. Today ends it. Checked by `test/whatsnew-check.mjs`.

## Focus

(The owner, 12 December 2026: "we have initial focus on many screens, let's remove it".) A screen or dialog that opens leaves
`document.activeElement` on the page or on the dialog itself, never on one of its buttons or fields: nothing is outlined
before the player does anything, and no keyboard opens on a phone. `modal.js` (`openModal`) opens every dialog and puts the
focus on the dialog (`tabindex="-1"`, `dialog:focus` has no outline); Escape and Tab work as before. Check:
`test/focus-check.mjs` (CI, the "vault, editor…" group).

| Call | What | |
|---|---|---|
| `showModal()` of every dialog (browsers focus its first control) | became `openModal` | removed |
| editor.js, `search.focus()` after a save or data set opened (two) | the search field | removed (it opened the keyboard on a phone) |
| whatsnew.js, OK button | the panel | removed; Enter on the panel still closes it (an `onPageKey` handler) |
| yearcard.js, the X on open | the story | removed (Escape works on the dialog) |
| tour.js, Next at each step | the tour's card | the card itself has the focus (`tabindex=-1`, no outline), not a button; Escape ends the tour and Enter goes on (keyboard.js `pageOwns` includes `#tour`) |
| loader.js, `bigset-alone` of the large data set box | its first button | removed (no Enter default: the player chooses) |
| loader.js and touch.js, `canvas.focus()` (start of the game, a click, the end of the tour, a dialog closing, a page button used) | the game's picture gets the keys | kept: the game is not a screen with a control, and its keys need it |
| yearcard.js, back to the opener when the card closes; saves.js, `previousElementSibling.focus()`; settings.js, the select that had the focus before a redraw | return of the focus | kept |
| saves.js, the first item of a menu a click opened | follows the player's own action | kept |
| editor.js, loader.js (Saved games tabs), settings.js: arrow keys on a tab row | follows the player's own key | kept |
| settings.js, the option a link pointed at | follows the player's own click | kept |
| keyboard.js, the on-screen keyboard's field | the player pressed Keyboard | kept |

## Cards and toasts

The cards over the game come one at a time (`cards.js`): the statistics' question, the account's statistics notice,
the monthly draw's card, the open poll's (Polls, below), the move card and the newest save after a stop. Each module shows its card as before; `cards.js` lets one of them show, in
the order they asked, and holds the others (class `card-wait`) until it closes. None shows before the game runs (a start
that stops shows them with its error box, as before), while
What's new is open or while the tour runs; a card marked `data-now` shows even then (a new Home Screen icon's "Your saves from the old icon", at
the start box; a move of the saves the player started, an address where the game no longer runs, the old address that opens the new one by itself). The tour waits
for any card. Toasts come one at a time too (`ui.js`): one that comes while another shows waits for it, each shows for
its own time (an error 8-12 s), and none is dropped unseen (`test/toast.test.js`).

## Polls

A few questions to every player, signed in or not, answered once and counted (`polls.js` the questions, `polls.mjs` the server, `poll.js` the
page, `app/src/poll` the window, `admin-polls.js` the result). The first one asks about online worlds (`poll-online-worlds`).

- **A next poll** is a new entry on top of `POLLS` in `polls.js`, its key in `features.js` (`everyone: true`), its place in
  release-check's `PLACES`, its row above and its translations: no other code. An id is never used again.
- **Open and close:** the owner gives the key its day on the admin page's Early access tab; **Take back** there closes the poll (its
  counts stay). `until` in `polls.js` closes it by itself on a day. Closed, the card and Help's line are gone and an answer gets 410.
- **The card's moment** is the calmest the page has: the game's first menu, 3 seconds after it is there, with no career loaded, no window open, and
  no other card or What's new (`cards.js`); a first tour goes before it.
  Nor over the game's own Game Settings box of a first start (no `/user/game.cfg` yet: the box writes it on Ok and on Cancel, `first_database.c`).
  Not at a start after the game stopped on the screen: that one is for the newest save (The newest save after a stop). A career that starts takes the card away. Only for a player who was here before, never on a visit
  through a friend's link, and once: 10 seconds in view, closed or opened, it does not come by itself again (`cm0102-poll:<id>` in this
  browser: `seen`, or `sent`). A browser that keeps no such note gets no card. **Help, Our poll** leads to it as long as it is open.
- **The window:** each question may be left out, one answer at least. After an answer marked `last` ("No, I prefer to play alone") the later
  questions are not asked, and what was chosen there is not sent. Then a thank-you; no results.
- **What is kept:** counts only, `polls/<id>.json` in the store: each answer in all and by language, level (`out`: signed out; `unread`: the account
  could not be read) and device, the pairs of `cross`, and answers per day. Fixed lists: anything else in the request is refused (400).
  No name, account, email, address, id or text, nothing in the log. The poll is not among the statistics' features (`usage.js`) on
  purpose: those are kept per browser or account and would say who opened it.
- **Tests apart:** answers on the preview, and an admin's on the main site before the release, go to `polls/<id>.test.json`; the admin page shows them apart.
- **Answering twice** is possible: another browser or device, a private window, cleared site data, signed in or not. A mark per account would be
  the list of who answered, so there is none. One send at a time, given up after 20 seconds. Move my saves
  takes the note to the new address (`move.js`; `sent` wins over `seen`). Against floods: 10 answers an hour from an address (scrambled, in memory, an hour) and 2000 an
  hour in all, per machine; then 429. So a big shared network can meet the limit.
- **The admin page's Polls tab:** state, total, each question's numbers and shares, by language, level and device, "Would you join?" by pace, answers per day.
  The admin MCP's `polls` reads the same.

Checks: `polls.test.js` (the server's lists, limits and counts, the routes), `app/src/poll/poll.spec.ts`, `test/poll-check.mjs` (the page and the
admin page, with an answer that arrives). A stand-in site has polls only when asked (`startDemoSite({ polls: true })`), so no other check meets the card.

## Languages

The page around the game speaks English and the nine languages of the game: Spanish, Portuguese, Italian, French,
German, Dutch, Danish, Norwegian and Swedish (`i18n.js`, the tables `i18n-<code>.js`). The game keeps its own
Language setting; the page does not change it. The language is the one chosen in Settings (Options, Language), else the browser's
first one the page speaks (`pt-BR` is Portuguese, `nb` and `nn` Norwegian), else English; `?lang=de` picks one for a
link. The choice is kept in localStorage (`cm0102-lang`). A change takes effect at once, with no reload: the open
dialog, the bar, the tour card and the start box are drawn again, and the game keeps running. Only the chosen table
is loaded.

The English is the key: `t('Saved {name}', { name })`, `tn(n, { one: '{n} save', other: '{n} saves' })` for a count
(each language's plural rules, `Intl.PluralRules`), and in `index.html` `data-t` (the text), `data-t-html` (a
sentence with a link or bold in it) and `data-t-attr="title,aria-label"`. A text missing from a table shows in
English, so a new feature never breaks a language. The modules the server imports too (`zip.js`, `savedit.js`,
`dataset.js`, `saves.js`, `upload.js`) never import `i18n.js` themselves (`tactics.js` does, and does nothing with it
on the server): their errors carry `key` and `vars` beside the English
message, and Saved games gets the page's `t` and `tn` when it is mounted. What stays English: the engine log and the
report to the developer, the server's own answers (its error texts, library names), save and file names, and the
legal pages, whose links say "(English)" in the other languages. The price from the server (`CM_PRICE`, "$5 a
month") shows its period in the page's language when it has that shape (`priceText`).

The tables were translated by machine; Help says so in the other languages and offers Send to the developer for a
better word. To change a word, edit its entry in `i18n-<code>.js`; to add a text, write it through `t` and add it to
the nine tables: `node web/test/i18n-delta.mjs [out.json]` lists the texts the tables lack and the entries whose English
left the page, `test/i18n-brief.md` is the brief for a translator (a person or a helper agent), and
`node web/test/i18n-table-check.mjs <code>` checks one table (missing, stale, placeholders, markup, plural forms). Push
the English and the tables together: the English alone leaves stale entries, and CI fails (the skill `web-languages`
has the steps). `node --test web/test/i18n.test.js` (and CI) fails on an entry whose English is no longer on the
page, a wrong `{placeholder}` and a plural without every form of its language, and lists the texts missing from a
table; with `I18N_STRICT=1` a missing text fails too. `test/i18n-check.mjs` chooses the language by `?lang=`, by the browser
and in Settings (with a dialog open), and sweeps the start box, the bar, the tour, Saved games, Account, Settings, Help, two toasts
and a refused upload with a stand-in table that marks every text: any English left outside the marks fails.
`test/screens.mjs <folder> de` takes every screen in one language on a laptop and a phone held upright and sideways,
and fails when a label, a tab, a dialog button or the tour card is cut or leaves the window. The statistics count
the people of the last 30 days by their browser's language (Statistics and the admin panel).

## On an iPad or another touch device

| Do | The game gets |
|---|---|
| Tap | A click; on an item of a menu that has a submenu (the small arrow), the submenu opens |
| Drag | The button held and moved: scroll bars, the tactics board |
| Right click (the button in the bar), then a tap or a drag | The right button for that touch: a tap is a right click, a drag a right-button drag |
| Long press (a ring fills under the finger), then lift or drag | The right button, down when the ring fills and up when the finger lifts: a right click, or a right-button drag |
| Tap with two fingers | A click of the right button |
| Drag with two fingers | The mouse wheel: lists scroll with your fingers |
| Pinch with two fingers | Nothing: the page zooms the game's picture (Club Legends first, below) |

The game needs the right button for much of its tactics: a right click on a player, in the list or on the board,
opens his instructions (Passing, Tackling, Forward Runs, Marking and the rest). A long press is that click, but a
finger that wanders more than 12 pixels before 450 ms makes it a drag, and on the board a drag moves the player. On a
small picture (a phone) the limit is 10 of the picture's pixels, at least 6 on the screen: the rows of a list are a few
pixels high there, and a drag onto the next row must be a drag.

A substitution, or a swap of two players, is a drag of one player onto the other in the list (the drop at 0x8a1d22
calls `Tactics_Screen::swap_slots`, 0x8ab7e0). The game reads the mouse once a frame: its pump (0x68d520) handles
every message that waits, and the place it then uses is that of the last move (WM_MOUSEMOVE, 0x68d922; a button
message carries none). The page sent a drag's press and the finger's moves together, so the game read the press where
the finger had got to, two or three rows on. A drag that then starts and ends on the same player is a click on him, and
his page opens: a player on an iPhone could not make a substitution that way (21 November 2026). Now a press made by the page stands alone for
80 ms (`CLICK_MS`): the moves and a lift that come in that time wait and go after it.

**A tap on an item with a submenu** (`submenu.js`; a player's report of 30 December 2026: Search, Assign Scout on a phone). While a menu
is open (Display mode 1, `0x560c30`) the game opens a submenu when the pointer has rested on its item for 300 ms (`0x560f56..0x560fab`),
and any press of the left button closes the whole menu, on such an item too (`0x560fe2..0x56102d`; the item has no action, so nothing is
chosen). A finger has no hover: every tap there closed the menu, since the page has touch, and only a held finger opened the submenu. Now
`touch.js` asks at the lift of a tap whether such an item is under the finger, read from the engine's memory as `managerstatus.js` does,
and sends no press there: the pointer has rested on it since the finger landed, so the game opens the submenu itself, 300 ms after that,
at every depth and to either side; a second tap there leaves it open. Any other tap is the click it was, at the same moment. The place is
worked out as SDL does (`pointerAt`), for on a phone one CSS pixel is two of the picture's. A mouse, on a touch device too, is not
touched: resting opens, a click on such an item closes, as in the original. The page alone does it, so both engines have it; so has the
guest of a network game, whose menus are in its own Display, and the host gets no click for such a tap.

The Right click button (`touch.js`, armRight) has no timing: tap it, then tap the player, and that one tap is the
right click; the button turns green while it waits and is off again after it. The long press shows a ring that fills
under the finger and, on Android, the phone buzzes when it becomes the right click. Both opened a player's
instructions on the real tactics screen with touch in Chromium (November 2026).

A player's run (the dashed arrow on the board) is a drag with the right button: the game drags a widget of flag 0x100
while the right button is held (`FUN_00561210`, `b67a38`; docs/research/2026-10-13-input-inventory.md 2.6). A player
on Reddit could not make one (14 November 2026): a long press and Right click then gave a right click only, the button
down and up at once. Now the long press puts the right button down when the ring has filled and lets it go when the
finger lifts, so a finger kept down drags with it; after Right click, the next touch is the right button's for its
whole length, a tap or a drag. On a Mac, Control and a click is the right button (a trackpad makes no other
right-button drag easily), but the browser reports the left button with Control, which the game took for a left
click: on the game, the page turns it into the right button from the press to the release (`mountMacRightButton`,
`touch.js`). The game reads no Control with a click, so nothing is lost. With a mouse the right-button drag worked
already (a run of the real engine in Chromium: the dashed target while held, the run after the release).

**The 2D match** (`matchview.js`; features.js `match-view`): with the option 2D match on (Settings,
Patches; `match_view`, kept with the player as the game's options are, `gameoptions.js` PAGE_OPTIONS, but unknown to the engine) a match opens with a
pitch on the match screen's Match Overview. It is off by default; a change counts at once; off: no button, and the engine takes no notes.

- *Where*: everything between the upper and the lower tabs. The score bar, both rows of tabs, the side bar and the stadium bar stay uncovered.
  `overview()` finds the places from the game's widgets, so it holds in every picture size. The other tabs have no pitch. At the left the pitch in nearly its
  real shape, under it the commentary, at the right the figures. On a small picture (a phone held sideways) the figures go without the shot map; under
  420 px of width (a phone upright) there are none, but large they stand below the pitch.
- *The commentary*: `speak()` reads the game's own commentary widget each frame, its words, its colours (the attacking club's) and, at a goal, its flashing, which
  is the game swapping the two colours. The line before stands small below it. Nothing is written into the engine.
- *The figures* (`matchstats.js`): shots, Last 5 mins, goals, cards and substitutions come from the game's record of the match, the one Match Stats and Player Ratings are drawn
  from; the game fills it after the last line of a moment, so they are never ahead (a goal comes sooner, below). Attacks by minute (ticks with the ball at a man in the last third, home up, away
  down, three minutes a bar) and the place of a shot come from the engine's notes; a shot is on the map when the record has counted it. The record keeps no
  minute of a yellow card: it is the one of the card's event in the notes (45 or 90 in added time, as the game writes it). Each tick
  has where its half ends, from the engine, so this holds too when the option is switched on in the middle of a match.
  Last 5 mins is what the game's own bar has (after the last whistle the record goes a step further than the bar). Where the events are too many for the place, `kept()`
  leaves the newest on top whatever it is, then the weightiest (goals, red cards, missed penalties, yellow cards, substitutions, injuries), and the last row says how many more there
  are. A press on the list, or on its head, shows them all there, to scroll, and the next one the few again; the list takes its own presses, the game gets none.
- *The score* (`MatchFigures.goal`, `numbers()` in `matchview.js`): the game's own score bar has a goal only when the last line of its step is told, seconds after "GOAL FOR ...!!", with
  the option off too. With the pitch there the page draws both numbers over the game's, the whole time, so that their look never changes. They and the goal's row in the list of events change when the
  ball is in the net: the notes have the engine's count with the goal's line, and the scorer's event comes right after the goal's. Never before the net: at a quick speed the game can count first, and the page
  waits. A goal that is disallowed is never counted, as in the game. The usual screen, the other tabs, a menu and the kicks show the game's own numbers.
- *The button*: 2D Match, at the foot of the game's side bar, in the look of the game's own buttons there; yellow while the view is on. It
  goes to the usual middle and back (first half or second, date, competition, referee, attendance and weather are there); the next match opens from above again.
- *Large*: a tap (or click) on the pitch makes it as large as the page beside the page's own buttons, with the clubs, goals, minute and events at the left; one more, a menu or a question
  of the game, another screen, half time and the end bring the usual size back. A tap on the view never reaches the game under it (`takes()`, asked by
  `touch.js`); a pinch, a long press and a drag on the usual size do what they do on the game. Large, the view takes all of them.
- *Before the kick-off* nobody is placed yet, so the usual screen stays, with the button: yellow, the match will open on the pitch; a press changes that.
- *In a pause*: the engine notes a tick only when the match goes on. Switched on in Settings (or the page opened) while the match stands, the pitch is there at once all the same: `standing()`
  (`matchnotes.js`) reads the men's parts, numbers and names where the engine has them, and the ball only when no line waits to be told. The figures come from the record as ever;
  a card from before the notes began has no minute.
- *When there is none*: after a Quick Result, and at a friend's computer in online play (the match runs on the host's). From the start of
  a penalty shoot-out on the usual middle has the rest: the engine takes about one step a kick, too few to draw. A goal told just before the kicks is played out first
  (`owes`), six seconds at most; the game does not wait for it. A menu of the game hides the view while it is open.
- *What the engine gives*: the match engine keeps each player and the ball in one of 9 x 12 parts of the pitch, once a tick, 11 ticks a minute.
  `src/recomp_rt/win/match_record.c` (its head has the addresses) copies the ticks, the events and the shown lines to a buffer of its own while the
  page asks (`rt_web_match_record`); it only reads the game. `matchnotes.js` reads the buffer. When the host and a friend play each other, the friend's turn moves
  the match on too, and those ticks are noted as the host's own.
- *What is ours*: the movement between the parts (`matchplay.js`). Each man must be in his part at each tick, the ball with the man the
  event names; between them the paths change speed as little as they can and nobody stands on another. It is a picture of the match, not a record of steps.
- *Where a man looks, and the ball's way*: a small point at the edge of each disc, under all the discs so that it covers no number, towards where he runs, or standing towards the ball
  (`facing()`); he turns no quicker than a man can. A line runs from the kick to the ball and fades when it has come, broken where the ball is in the air; it goes on to the receiver, with an arrow,
  only when that touch is told, and never for a shot (`way()`).
- *While the match stands at a line* nobody stands still (`idle()`): the men walk about their places, each within his part of the pitch, the taker of a free kick steps back
  from the ball, and near the goal the nearest four go towards the wall's place. Only for the eye: the paths stay. Not with less motion.
- *A goal and its line* (the owner, 2 January 2027): the shot flies, and "GOAL FOR ...!!", the score and the row among the events come with the ball in the net, a goal that will be disallowed too. Until then the
  line before stays on the bar. At Medium and slower the line is one of those kept back (`due`); at Fast, Faster and Fastest it alone is (`kept`, `holds`, six seconds at most). The game can be at its next line by
  then: ours shows the goal's first all the same, long enough to be read (`READ`, `QUICK`). At Very Fast, online and with less motion the match cannot wait, and the line comes first.
- *Pause is pause* (the owner, 2 January 2027): while the match is paused, by the player or a friend (`paused()`: the count the live step itself asks), nothing on the pitch moves, and a ball on its way goes on
  after it. Half time is no pause: they run off. Checks: `matchcup-check.mjs --pace` and `--goal-pause`.
- *Never before the line*, for everything else: the engine works out a whole attack before it tells the first line of it. The men already run to what comes, but the ball does
  not get there before its line is on the match screen. An event that gets no line is played once it is over: when it has left the game's ring of the last twelve (`MatchNotes.over`). Until
  then an important event can still bring a line for it, while the match went on for several ticks with no line waiting. `matchcup-check.mjs` counts the moves that came before their line: none.
- *Pace*: the game goes through quiet minutes, and at a quick Commentary Speed through its lines, faster than men can run. So the picture goes on at the newest
  line when it would come too late, and at a goal before all else. It does not jump there: the men and the ball glide from where they are drawn, about a second, with a soft start and end
  (`glide()`). Only over a kick-off (after a goal, half time) is it a break, with a short dark (`apart()`).
- *The game waits for the pitch* (`waitsFor()`, `rt_web_match_hold` in `match_record.c`): from Medium on the next line comes only when the pitch has played the one on the bar. It is the original's
  own pause between two lines, only longer (15 seconds at most), so the match is the same: the save differs only in leftover heap addresses, as it does between two of the original's own Commentary
  Speeds (`tests/smoke/match_hold_run.py`). At Fastest and Faster only a goal, a penalty or a red card that is being played holds the next line, at Fast only a goal. Not at Very Fast, where the original leaves out every pause (0x6b5686), not in online play, not with
  less motion, and not while the pitch is away or a menu of the game is open. The page asks again at each picture: one that stops, or is hidden, holds nothing for more than a third of a second.
- *No jump between two lines* (`patient`: where the game waits, so Medium, Slow and Very Slow): the engine takes its steps and the next line in one go, so the game's line is on its own bar while the pitch is
  still at the one before. Our bar keeps it back (`due`, `said`, `late()` in `matchview.js`; the figures and the list too) until the ball is where its move begins: two thirds of a second as a rule, twelve at
  most. What is played until then is what the match did in between, the engine's own steps, some left out when they are many (`ways()`), never a step over a kick-off. Nobody runs quicker than 8.9 m/s and the ball
  flies at most at 30 (`follow()`); only the men near the ball must be in their places for the next step, the others are on their way (`onWay()`). After a goal all walk back, and a man plays the
  ball to the middle (`fetch()`). Nothing glides and nothing is cut. A menu, another speed and the usual screen tell a line kept back at once. Nothing drawn for a second or more (another tab of the browser): what was told meanwhile is over, the newest line is on
  the bar at once and the men are where the match has them (`missed()`). At Fast and Very Fast the match goes on by itself, so there the picture glides (Pace).
- *How long a match is* with it, by the number of its lines (1 January 2027): at Medium 334 lines 11.6 minutes and 435 lines 14.7, where two recorded matches played again without any waiting last 5.8 and 7.1. One line takes
  about 2.1 seconds at Medium. The same match (210 lines) with the option on and off, in minutes: Very Slow 9.4 and 6.6, Slow 8.8 and 5.7, Fast 3.1 and 3.1, Very Fast 1 and 1; at Medium off 4.4, and on a machine
  four times slower 8.2 with it, nobody too quick and no cut: a weak machine does not stretch it. Faster lasts 0.9 and Fastest 0.7 with it. In online play nothing waits.
- *Fastest and Faster* (`BRIEF`, `brief`): the lines leave no time to play everything, so only the main moments are played out, from the build-up to the end: goals, shots, penalties,
  red cards. Between them the pitch is a little darker and the men go calmly to where the match has them, the ball with them. A goal comes before every other moment, and none
  is given up; where time is short the build-up is shortened, not the end. Commentary Speed can be changed at any moment; a goal on its way is kept.
- *Half time* (`leave()`, `restart()`; `isHalfTime()`: the match screen at a stop, the engine's clock at 495 and the half's end at 990): what was told is played, then all run off to the tunnel, at
  the halfway line by the near touchline, the ball with one of them, and the pitch stands empty. With the second half they come from there to their places in two seconds at most, while the picture
  goes on. Only the engine's men of the second half come, so the substitutes do and the men taken off do not. Come back to in the middle of half time the pitch is empty at once. No other stop is like
  this: in a pause, before extra time, between its halves and before the kicks the men stay.
- *A weak machine* (`Pace`): drawing the pitch takes time that the match needs too, and a host's friends wait for that match. When much of the time goes on late frames for
  three seconds, the pitch is drawn ten times a second at Fastest and Faster, 30 times at the other speeds, instead of at every frame (the log says so); the line stays as quick. Late is against the screen's own beat, so a
  screen of 30 a second (an iPhone in Low Power Mode) keeps its full rate, also with a few dropped. Half a minute later the full rate is tried again, then less and
  less often. Hidden, the view draws nothing. Each chart and the list of events is drawn again only when its own content changes.
- *SVG, no canvas*: Chromium hands every canvas on the page over again with each picture of the page, drawn on or not, on the thread the match runs on. Pitch and charts are SVG
  therefore; of it only what changed is painted, and attributes are set only when they are another (`put()`). On a machine four times slower than ours, with no graphics card, a whole match at Fastest lasts 53 s with the view and 50 s with the option
  off (62 s on canvases; each the mean of three, 1 January 2027); at 2560 x 1600 and two dots a pixel the page shows 41 pictures a second, 43 with the option off, 20 on canvases. The canvases are
  kept for a while, for an iPhone could prefer them: on the preview, `?pitch=canvas` in the address turns them on in this browser, `?pitch=svg` off (`flatTest()`, `paint()`: the same nodes, painted).
  `matchview-check.mjs --time --slow 4`, with and without `--off`, says how long the same match lasts.
- *Away and back* (`back()`): what was told while the player was on the usual screen or another tab of the match is over and is not played on the pitch afterwards. A goal told on
  the pitch and not played out yet still is, unless the player was away for more than six seconds.
- *The discs*: the shirt number of the game's own match record, in the club's colours of the score bar (`kits()`: another colour when the two are alike or
  like the grass); a keeper has a green ring, the man on the ball a yellow one and his name. 
  With less motion asked of the device, still pictures: one at each line.

By hand, with the game files and a browser build: `web/test/matchcup-check.mjs` plays a whole match as a manager would and counts lines, goals, moments and delay (its head has
the options: extra time, the kicks, a penalty, a red card, every speed, the speed changed on the way); `tests/fixtures/cup_eves.py` makes the saves of the eve of a cup tie for it;
`tests/online/browser_match_2d.mjs` plays the host against a friend, each in a page of their own, with and without the option; `web/test/matchspeeds.mjs` makes a table of every Commentary Speed; `web/test/matchfilm.mjs` makes a film of Fastest with everything played beside the main moments alone.

**Pinch to zoom** (`touch.js`; features.js `pinch-zoom`, Club Legends first): two fingers moving apart zoom into the
game's picture, up to 3x, about the point between them; moving together zoom out. While the two fingers stay down,
moving them moves the zoomed picture. A pinch that ends under 1.1x is the whole picture again, and so is a new size of
the page (the on-screen keyboard, turning the phone, full screen); a pinch under way then ends, and its fingers do
nothing until they lift. The two fingers' distance changing by 24 px before
their centre has moved 36 px (one step of the wheel) makes the gesture a pinch; the other way round it is the wheel,
zoomed or not, and a short two-finger tap is still the right click. One finger taps, drags and long-presses on the
zoomed picture as before. The zoom is a CSS transform of the canvas (index.html: `--zx`, `--zy`, `--zs`); SDL places
the mouse by the canvas's box, which the transform moves and scales too, so a tap lands on the picture under the
finger (sdl-check.mjs, with the real SDL backend). The page itself still never zooms (below). Until its day the
gesture is locked for players below Club Legend: a pinch does what it did before, and Help's touch table and the
option below show the locked line. Settings, Options has the option **Pinch to zoom** under Language, on a touch
screen only: on by default; off, a pinch does what it did before (the wheel). The choice is kept in this browser
(localStorage `cm0102-pinch-zoom`, `0` for off).

The game draws its text entries (a name, a search) on the canvas, so the device does not open its keyboard by
itself. When a text entry of the game takes keys, a "Tap to type" chip shows on the game's red title bar, at its
right end (`layout.js` `chipPlace`; at the entry's row it covered the column heads and the buttons under them, a
player's report); in full screen with the page's buttons over that corner it goes beside them on the same row, or
below them when there is no room, never under them: tap the chip, or the text entry, and the keyboard opens. The picture moves so the entry stays above the keyboard, and the keyboard closes when the
text is entered. The Keyboard button in the bar opens and closes the keyboard at any time. A mouse, a trackpad or a
keyboard connected to the device work as on a computer.

These need an engine built from this version of the code (`rt_web_type`, `rt_web_key`, `rt_web_picture` and
`rt_web_typing_row` in `src/recomp_rt/win/user32.c`): build it again after `git pull` (step 4). With an older engine
the page still runs; it has no Keyboard button then.

## Add leagues to a career

Squad Hub, "More leagues in a career" (features.js `add-leagues`, Club Legends first). The player picks a save and countries,
and gets a **new** save beside it, "<name> more leagues.sav"; the save picked is only read.

- **The screen** is `web/app/src/leagues`, a window of its own. `leaguespart.js` is what the page hands to it; `leaguesadd.js`
  and what it needs are fetched when the window opens.
- **What can be added** (`careerIn`): the countries of `addleaguesmonths.js`, the months in which test careers were right
  (docs/research/2026-12-24-add-leagues-by-month.md). The others say from which month, or "Not possible yet". Only careers
  with the leagues of England, with changing rules, without Load every player, from the game's own database, with one manager
  who has a club and no national team. A save holds the club and country names of the game's language: they are read back to
  English by row, from the save's own language files (`englishNames` in `addleagues.js`), so the language makes no difference.
- **The work** (`addTo`), four runs of the engine one after another, each in a worker of its own that ends after it
  (`leaguesrun.js`, `leaguesworker.js`): the career once more with a map of its parts; a second game with the added leagues in
  the career's season; then `leaguesmerge.js` puts the two together, and the engine loads the result for the first time and
  writes the player's save; at the end that save is loaded once more, as the player will load it.
- **The checks** (`leagueschecks.js`) go over that save every time, and `enginelog.js` over the engine's lines. One fault, and
  nothing is stored. The merge and the checks run in `leaguesmaker.js`, beside the page.
- The same work stands in Python (`tools/research/merge_leagues`), which measured the months: `same_page.mjs` and
  `check_page.mjs` there compare the two. A change to one is a change to the other. `leaguessites.js` is made by
  `save_sites.py --page`.
- **The end:** Done names the countries, the day of each one's first league match, and the cups that wait for next season
  (`added`). A new save that the browser does not keep (no room) is offered as a download. Stop, closing the window or the
  tab leave nothing behind: nothing is stored before the checks have passed.
- **Browsers:** Chrome, Edge and Firefox from 115 on a computer (`fits`); any other gets that line and how to do it from
  there: on a computer, and the new save comes back through Cloud Saves (an account that has them) or as a file. Not while a game is in play.
- **A phone, behind a test switch** (`leaguespart.js` `phoneTest`; the owner's test, December 2026): `?leagues=phone` in the address of the preview turns it on in
  that browser, `?leagues=off` turns it off; the main site ignores both. The work needs about 1 GB with two countries, 1.8 GB beside the open game, and an iPhone's tab has
  about 2 GB, so the page loads again without the game (`bigset.js` `askAlone`) and opens this window only: two countries at a time, the screen kept on (`screenOn`).
  While it works a note is in the tab's storage (`takeWork`): still there at the next load, the phone closed the page in the middle, and the window opens again and says so.
  The visit's mark has the step ("adding leagues: season"), so a sudden stop's report says where it was. Nothing is stored before the checks have passed, as elsewhere.

## As an app, and without a connection

Add the page to the home screen (on an iPad: Share, then Add to Home Screen) or install it from Chrome's address
bar. It then opens full screen, without the browser's bars. After one good start the page, the engine and the game
files are all in the browser, so it also starts with no connection (`web/sw.js`). With a connection the server is
always asked first, so a new version is used at once. This needs https, or 127.0.0.1 on your own computer.

**Install the game** (`web/install.js`; features.js `install-app`, Club Legends first). Two ways in, no bar button and no
tab: Help, under As an app, and a phone's browser tip. In both it is one button; Help also has the locked line, and says
so where there is nothing to press (installed already, Firefox on a computer, another browser that cannot).

- **The browser's own question** (`beforeinstallprompt`: Chrome, Edge, Android). The event comes once, often before the
  modules, so a script in index.html's head keeps it in `window.cmInstall`. Nothing calls `preventDefault`: the browser's
  own offer stays as it was for everyone. One press asks; an event asks once, so after a no the button opens the steps
  until the browser offers it again. `appinstalled` is kept in this browser (`cm0102-installed`) and forgotten when the
  browser offers it again (the app was removed).
- **The steps** where there is no such call (`installKind`): Safari on an iPhone, an iPad and a Mac, Chrome and other
  browsers on iOS, the browser inside another app (it cannot; open the site in Safari or Chrome), Android's others.
  The Angular screen `web/app/src/install`, with drawn pictures, no maker's logo; a file of its own, fetched when opened.
- **The saves come first.** On iOS, iPadOS and in Safari on a Mac the installed app has a storage of its own, so saves
  do not come along. With something to bring the sheet says so before the steps, with Download all and the count; with
  no saves there is no word of it, and a storage that does not answer in 2 s names Saved games. With a game in play it
  says to save that first. Download all there takes the game's folder while the game runs in the tab (a save the browser
  did not store is only there) and what the storage has beyond it; before the start, the storage alone. The count is of
  what the zip will hold. What is missing is always said, with why: files the storage lost, by name; a storage that did
  not answer; more than one zip, of which a browser can drop one. The move card's Download all does the same, and
  Saved games' names the saves the browser could no longer read at the start as well, and says when the vault did not
  open (`folderWhole`), whose saves its list lacks too.
  In Chrome and Edge the app uses the same profile, storage included (web.dev, "WebAPKs on
  Android"; Firefox on Android not checked): no such part, only a word to save a game in play before the app is opened.
- **From Saved games**: under the warning that Safari deletes the saves after 7 days without a visit, the link Install the
  game, in Safari on an iPhone or iPad only: WebKit exempts Home Screen apps from that rule, and says nothing of a Mac's
  Dock. A player without the key sees no new words there.
- With a phone on its side the bar is a column at the right, and the browser tip ends before it: no button is covered
  (before, the tip lay over two or three until it was closed; for every player).
- Inside the app nothing of it shows (`inAppWindow`; a browser's own full screen is not the app).
- **The icon's shortcuts** (`shortcuts` in the manifest: `/?open=continue`, `online`, `saves`). Any site can link to them, so
  each only opens a window, once the game runs in that tab and no other window is open; Continue asks, with the save's name
  and date, before it loads anything. An invite (`?join=`) in the address wins; another word opens nothing; the address
  loses `open` at once, so a reload does not repeat it. Before the feature's day they open Help at the locked line. A game that
  runs in another tab goes on: the new one asks first (one tab at a time); over a game in the same window the browser
  asks, as at any leaving. They start from the kept copy too (`sw.js` answers a page's address with any query).
- **A save opened with the app** (`file_handlers` in the manifest, `takeOpened`; Chrome and Edge on a computer, from 102; no
  Android, Safari or Firefox: nothing changes there). A double click on a `.sav`, or Open with, opens the app at
  `/?open=saves`; the browser asks once whether the app may open the file. Once the game runs in that window the file goes
  into Saved games the way an upload does: refused with its reason when it is no save, under a free name (`Career (2).sav`)
  when the name is taken, never over a save, and none is loaded: the player presses Play. The very same file again (`sameSaveHere`:
  its name or the free one it got, its size, its bytes) adds nothing, and the page says that it is there; Upload still adds a copy. What comes at the same time (Upload too) is
  stored one after the other, so two saves of one name get two names. Over a game in play no window
  opens, a word says what came. With the game open in another window the new one asks first, as always, and has the file after
  Play here. A file is taken once per window, also if the browser gives it again after a reload (`cm0102-opened`, sessionStorage).
  Before the feature's day: Help at the locked line, nothing comes in. An app installed before this gets it when the browser
  next reads the manifest; the system decides whether the app is what a double click opens. No page test can press a real double click:
  tried in Chromium with its own commands (`PWA.install`, `PWA.launchFilesInApp`).
- **The manifest's pictures** (`shot-*.png`, `shortcut-*.png`) are made by `test/manifest-shots.mjs`: our own windows with
  made-up careers, never the game's screens. Only the browser's install window asks for them, so they are not in the kept
  copy. The manifest is one for all: its names and labels are English.

Checked on the real engine (14 November 2026): one start with a connection, then the browser offline: the game started
in 4 seconds, its 467 MB of files all from the browser, and the save made before was there. The page check does the
same with the stand-in engine. Without a connection, Cloud Saves, sign-in, Send to the developer and the statistics
wait; the saves of the flight stay in the browser, and Cloud Saves send them once the connection is back. The browser
must have room for the game files (a browser that refuses them, as one with a full disk does, has nothing to start
from), and Safari deletes a site's files after 7 days without a visit unless the page is on the home screen.

**The kept copy is one release, whole** (`web/sw.js`, `loader.js` `keepCopy`; 12 December 2026). The page files and
files.json of a release go into a cache of their own (`cm0102-shell-r-<release>`, the release of files.json); the
engine is in `cm0102-shell-engines` under its version (a page of the code before this removes every engine but its
own from `cm0102-shell`); the pointer `/__copy/current` in `cm0102-shell` names the release that is the
copy, and moves only when that release's files are all kept and its engine too. A load that is cut leaves the copy
before it. The copy is made right after files.json came, on every load, and again from an error box or a blocked
start, so a load that never starts the engine (out of memory on an iPhone) refreshes it as well; before, only a
started engine did, and such a phone kept a copy that was weeks old. The worker notes for each tab where its page came
from (in the cache: a browser ends an idle worker). A page from the copy gets every file from that release's cache.
A page from the server gets its files from the server, however late: before, a script that took more than 6 s came
from the copy, an old script beside a new page. When the network fails for one file, it comes from the copy only if
the copy is the page's own release. The log says "this page came from the kept copy (release …)". A copy from before
this (one cache, no release) is used until the first whole copy is kept, then removed. The worker's tidy keeps, at most,
the copy's release, the releases of the tabs open now, and the engines those run: a tab still on the release before
can start its game with no connection after another tab made a newer release the copy.

A server that does not answer in 6 seconds (a machine waking up, often right after a deploy) gets the page from the kept
copy, with that copy's files.json, while the game files always come from the server. After a deploy their sizes then
differ from the list ("Seasons/names.tsv: 261848 of 261854 bytes", reports of 7 December 2026), which no retry mends.
On such a size, the page asks /version.json, and when the server has another release it loads again once, from the
server (release.js `reloadForNewer`, at most once in 10 minutes; web/test/stalepage.test.js).

## The monthly draw

Each month one signed-in player who joined wins a month of Club Legend (`draw.mjs`, `drawui.js`, `drawmail.js`,
`mail.mjs`; the spec `docs/specs/2026-11-29-monthly-draw-spec.md`; the rules `/draw-rules`, English and binding).

- **The page.** A card in the corner (once a month in a browser, until the player joins): Sign in to join, or Join the
  draw; Not now; the rules; last month's winner. Join: "I don't live in Italy" (with why: Italian law asks for an
  authorisation the site does not have; no country is asked or kept), "I am 18 or older" and "my name may be shown"
  (the three needed), "news by email" (not needed). Account has the draw's line (in it,
  drawn on, how many; Leave the draw). The winner gets a card once ("You won the draw!"), and Account says "Won in the
  monthly draw: Club Legend until …". The card and the line go while the draw is paused. It is for everyone, not Club
  Legends first: it is how players come to see Club Legend.
- **The news on the page.** In the month a draw is held, everyone sees once in a browser (signed in or out, in the
  draw or not; not the winner, who has the prize's card) a card with who won, the next draw's day, Join the draw (or
  "You are in the next draw"), and Become a Club Legend for one who is not one (`drawui.js`; `/api/draw` `last.you`
  tells the winner's own page).
- **The draw.** On the 1st of each month, from 00:05 UTC, the server holds that month's draw among everyone in it,
  named for that month (the December 2026 draw, 1 December), its record kept under the month before (an hourly check; a server
  down on the 1st draws when it starts). Who can win: an entry (its player said they do not live in Italy), no prize in the last 12 months, not paying
  for Club Legend. One winner with crypto's random index, from the entries sorted by id; the record
  (`draws/<YYYY-MM>.json`: entries, a SHA-256 of the list, the winner and the shown name) is written only if absent
  (If-None-Match, `s3.put(..., { ifAbsent })`), so Fly's two machines draw a month once. The prize, `prizes/<id>.json`
  (Club Legend for 30 days), counts in the account's level beside what it pays and an admin's gift (cloud.mjs `prize`),
  and ends by itself. Emails by Resend from `CM_MAIL_FROM` (`RESEND_API_KEY`; without it nothing is sent, the log says
  so): the prize at the draw (its dates and what it gives), and five days before its end (what happens after: the
  cloud saves are deleted two weeks after the prize ends unless the account has Cloud Saves by then; a winner who pays
  (Cloud Saves of their own) has no date and no word of deleting. The date, `deleteAfter` in the prize, is set with this
  reminder, from the plan then (the owner, 13 December 2026), never less than 13 whole days after it; no look at saves from
  before the prize or at any file's date; cloud.mjs `dropCloudFiles`); Become a Club Legend on Buy Me a Coffee's
  membership page with the account's email); HTML with a plain-text copy, in the language the player joined in.
  That rule is for draws held from 1 January 2027 (draw.mjs `NEW_RULE_FROM`, the record's month `2026-12`). An award
  drawn before it (the 1 December 2026 draw) keeps the rules published at its draw (505b650f): the draw wrote `deleteAfter`
  only for a winner with no cloud files then, and at the reminder (`originalTerms`) a winner who had files then, one with
  a file in the store dated before the prize began, or one where that cannot be told (a list that fails, no date from the
  draw) gets the original email ("until the prize end + 1 year; after that they may be deleted"), `terms: 'original'`,
  no `deleteAfter` (the draw never deletes them) and `keepUntil` (that day; none for a winner who pays). cloudend.mjs and
  christmas.mjs leave those files alone until `keepUntil`; after it, the rule for every account (told first). Such an
  award that ends with no reminder accepted gets the same `terms` and `keepUntil` from the draw's tick (C124), and until
  the draw has decided (no date, no terms, not reminded, not handed over) cloudend and christmas leave it alone too
  (christmas.mjs `drawHolds`, which also holds `NEW_RULE_FROM`).
- **The news after a draw.** Right after a draw with a winner, each player in it who ticked "news by email" when
  joining gets one email (`drawmail.js` `resultsMail`, in the language they joined in): who won, that they are in the
  next draw already (its day), what Club Legend gives and Become a Club Legend (Buy Me a Coffee, with the account's
  email). Not to the winner (the prize's email), a paying Club Legend or an admin. The winner's
  email and the news go through the queue ("How many emails a day" below), 250 ms apart (Resend takes 10 a second); the machine
  that wrote the draw's record puts them there (`draw/mailed/<YYYY-MM>.json` says it is done; not done in 10 minutes, the
  next hourly check does it).
  Each has a stop link, `/?news-off=<token>` (the account sealed with `CM_SESSION_SECRET`, 400 days: server.mjs
  `newsLinks`): the page asks first, then `/api/draw/news-off` turns news off and the player stays in the draw. The
  same address takes a mail app's one-click stop (`List-Unsubscribe`, `List-Unsubscribe-Post`); opened in a browser
  (a GET, a mail app without one-click) it goes to `/?news-off=<token>`, and changes nothing by itself. Each player's
  entry is read again just before their email (a stop while it waits counts; an entry or a plan not read: later again), and a
  stop whose entry cannot be read answers 503 (the page: "open the link again in a minute"), changing nothing. Without
  `CM_SESSION_SECRET` no news is sent. A test: `node web/mailtest.mjs you@example.com en results`.
- **The use and the conversion.** While a prize runs the server counts the winner's days (`/api/me`), saves sent to the
  cloud, databases taken (`?direct=get`) and Scout searches (`/api/draw/use`, from the page, at most once a minute);
  the admin's Draw tab shows them with the winner's level now (paying or not).
- **A test email.** `fly ssh console -C "node web/mailtest.mjs you@example.com [lang] [reminder]"` sends the winner's
  email (or the reminder) as a draw would, "[Test]" in its subject, by Resend with the app's key.
- **An entry whose account is deleted** (one deleted on the preview before 22 December 2026 stayed) is marked "account
  deleted" in the admin's Draw tab, with a count and Remove (`remove-entry`: the server looks the account up again and
  removes only the entry of one that is gone). When the accounts cannot be read, none is marked, and the tab says so.
- **The admin's Draw tab.** On / Paused, Skip a month, Draw now (a finished month from the first one on), past draws,
  the entries (email, news, joined), new accounts a month. Routes: `/api/draw` (the banner's state),
  `/api/draw/join`, `/api/draw/leave`, `/api/draw/use`, `/api/admin/draw`.


A player who pays for Club Legend (`/api/me` `user.paidLevel` `'legend'`) gets no invitation to the draw (the card and
Account's "Join the draw"): the prize is what they have. One already in the draw still sees "Leave the draw". A paying
Squad Player still gets it (the owner, 10 December 2026).
## The site's emails

By Resend (`mail.mjs`; `RESEND_API_KEY`, `CM_MAIL_FROM`; a reply goes to `CM_CONTACT`), HTML cards with a plain-text
copy (`drawmail.js`), in the player's language (the browser's at the first sign-in; the page's when they joined the
draw; else English):

| Email | When | Sent by |
|---|---|---|
| Welcome (`signupMail`) | the first sign-in: free play, the draw, what Membership adds and where to join | cloud.mjs `onAccountCreated` → server.mjs |
| Thank you (`welcomeMail`) | a Buy Me a Coffee membership starts, starts again, or moves up a level (by level) | cloud.mjs `onMemberStarts` → server.mjs |
| Goodbye (`cloudEndMail`) | a membership has ended: sorry, tell us why, the cloud saves kept until a day, Join again | cloudend.mjs |
| You won (`winnerMail`) | the monthly draw: the prize, its dates, what it gives | draw.mjs |
| The end is near (`reminderMail`) | five days before a prize ends: the day the cloud saves go, Become a Club Legend; to a winner with Cloud Saves of its own: a Squad Player (who pays, or a gift) goes back to that level with the cloud saves kept, a Club Legend keeps it all and is not asked to join; no word of deleting. A membership that could not be read: no reminder and no deletion that hour, tried again the next | draw.mjs |
| An answer to your report (`answerMail`) | an admin saves an answer to a report of an account with "Also send it by email" ticked: each by that press, none by itself | answermail.mjs |

`node web/mailtest.mjs you@example.com [lang] [signup|welcome-squad|welcome-legend|welcome-supporter|goodbye|reminder|reminder-squad|reminder-legend|results|answer]`
on the app (`fly ssh console -C "…"`) sends one as a test, "[Test]" in its subject; with no kind, the winner's. It is not
in our count until Resend's figures correct it at the next email.

### How many emails a day

Resend's free plan takes 100 emails a day (a UTC calendar day) and 3000 a month, the ones received counted too, and refuses
the rest (429, `daily_quota_exceeded`, `monthly_quota_exceeded`; resend.com/docs, "Usage limits"). `CM_MAIL_LIMITS` says the limits.

- **One count** (`mailbudget.mjs`, `mail/budget.json`, the main site's machines and the preview together): a place is taken
  before an email goes (If-Match) and given back when Resend refused it or did not answer. Resend's own figures (`x-resend-daily-quota`,
  `x-resend-monthly-quota`) correct it. A 429 for the quota: nothing more until midnight UTC, whatever the count says.
- **The order.** First what somebody waits for: an answer to a report, a winner, the thank-you, the welcome. 30 of the 100 a
  day and 300 of the 3000 a month stay free for these. Then what has a day: the end of a prize, the Christmas reminder, the
  goodbye (each keeps its own state and asks again each hour; nothing is deleted before its email was accepted, and a 409,
  "this key was used with another text", is not that: tried until the key has lapsed, 24 hours, at worst a second email). Then the
  news, only when none of those waits: they said so at their last hourly look (from 03:00 UTC one that did not look is off).
- **The queue** (`mailqueue.mjs`, `mail/queue/<account id>/<kind>.<ref>.json`): the winner's email, the news, the welcome and
  the thank-you (`welcomemails.mjs`) wait there until Resend took them, each 5 minutes and at once for a new one. An entry has
  the account's id (for a member with no account, the key of the membership's record), the language, the level and the time:
  no address and no name. The email is made when it goes: an account deleted, a stop or a leave meanwhile drops it. Too old is
  dropped: the draw's after 14 days, the other two after 7. Once each, with two machines or a stop in the middle: a claim on
  the entry (If-Match, 10 minutes) and Resend's `Idempotency-Key` (a hash, 24 hours); one that may have gone a day ago is
  dropped. When two in a row get no answer (or a 5xx), the round ends, and the next begins with those two: an outage leaves
  two in doubt, not a day's. A draw's email that went, or was dropped for good, leaves a note (`mail/done/<account id>/…`, only the day it may
  go: 15 days after the draw), for the draw may queue its list again: who has a note gets no second one. Delete Account clears them and these notes (`deletionSteps`, `mails`; on the preview too).
- **The admin page**, Draw, "The site's emails": sent today and this month, what waits by kind, about when the last goes.
  Then numbers only, counted when the tab is opened (kept 10 minutes; `/api/admin/draw?reminders`): every account once by what
  becomes of its Christmas reminder (christmas.mjs `view`: reminded, waiting, a member now, deleted; or none, and why; files
  with no record are a warning in the two days it looks, then they are the goodbye's), and the goodbyes told, waiting and deleted (cloudend.mjs `view`).
- The preview sends answers to reports only, and counts them. Tests: `test/mailqueue.test.js` (a stand-in for Resend that
  refuses at 100, `test/fakeresend.mjs`), `draw-check.mjs` (the Draw tab).

## When Cloud Saves end

From `CM_CLOUD_GRACE_FROM` (29 December 2026; the terms say so) an account's cloud files are kept two weeks after its
Cloud Saves end, then deleted (`cloudend.mjs`, each hour, from that day; no email before it). Whom an hour looks at comes from
the store's lists (`storelists.mjs`: a record is read once and again only when its version changes), so a quiet hour is some
sixteen lists however many accounts there are, and the files of no single account are listed; the same for `christmas.mjs` (one
list once its two days are over and no record is held), `purgeBackups` and `sweepMembers`. The lists only leave out an account there is
nothing to do for now; before an email or a deletion its plan, records and files are read themselves, and a list or a read
that fails means neither that hour (`test/storelists.test.js`). An account with cloud
files and no Cloud Saves is noted (`cloudend/<id>.json`), and an hour later, if still so (a failed read of a membership
must not frighten a member; rights, a record or files that could not be read in full count as no look at all: nothing is noted, told or deleted, review C378), gets a goodbye: sorry to see you go, tell us why (a reply goes to `CM_CONTACT`), its
cloud saves kept until the day, Join again; the two weeks start only when Resend accepts that email (a failed send, or
no `RESEND_API_KEY`, is tried again each hour and nothing is deleted until it goes); and two weeks on, checked once more, its files go (cloud.mjs `dropCloudFiles`: saves, data sets,
tactics, pictures, the year ledger, the careers of the Career diary, unfinished uploads). Cloud Saves again before that (joining again, a gift) removes the note;
Cloud Saves again after a deletion removes it too, so when they end once more the account is told and gets its two weeks
again (review C236). A draw winner's
prize has its own two weeks (`prizes/<id>.json` `deleteAfter`), which need its reminder accepted (a prize that ends with
no reminder sent goes to this rule instead). So do the cloud saves of the Christmas week ("Christmas 2026" below). Until the files go, the account can list and download its own saves left
in the cloud, read only (`GET /api/saves`, a save, `?direct=get`; no upload, deletion or sync): Account shows how many
and until when, and lists each save with its own Download, and Download all, which downloads every save one after the other (the
.sav file of each, unpacked as it comes: no zip, so no 4 GB limit; the browser may ask once to allow several downloads;
Upload in Saved games takes them back). The email: `drawmail.js` `cloudEndMail`
(`node web/mailtest.mjs you@example.com en goodbye` sends it as a test). `CM_CLOUD_GRACE=off`: none of it.

**The 30-day backup** (the owner, 13 December 2026). Every deletion of an account's cloud files (this rule, the draw prize,
the Christmas week: cloud.mjs `dropCloudFiles`) first copies them on the store to `backup/<id>/<deleted at>/<their own keys>`
(saves, data sets, pictures, tactics, the year ledger, the careers of the Career diary; unfinished uploads are only deleted), where no page, sync or API of
the account looks. `purgeBackups` (each hour, the main site, server.mjs) removes a backup 30 days on, with a log line of the id
and a count. The admin page (People, an account's details, **Cloud backups**) lists them by date and restores one
(`GET`/`POST /api/admin/backups`): each file returns under its own key, one that exists again is not overwritten, also not one that is uploaded at that
moment (`moveFree`: the turn of the file's key, and the store's rename with `If-None-Match: *`, which holds between two servers
too; the server first tries on scratch keys whether the store honours it, `renameHonours`, and copies in the turn when it
does not: then an upload through another server between a look and the copy after it would be written over;
`test/restorerace.test.js`), and an account
with no Cloud Saves meets the normal rules again (told first, two weeks). The account's own deletion (`DELETE /api/account`)
is a real, immediate erasure: no backup, and every backup of an earlier deletion (`backup/<id>/`) goes with it before it
reports success (`eraseBackups`; a failed removal means the account is not deleted, and the request can be repeated).
The deletion's forget steps include the backups (`deletionSteps`, so a cleanup left by a restart erases them), the hourly sweep
erases the backups of an account that is gone (deleted before this), and a restore is refused for an account that is gone. privacy.html says "Deleted cloud saves may stay in our backups for up to 30 days".
The browser's own saves are never touched by any of it (`test/cloudsync.test.js`).

**The careers of the Career diary** (`careerfiles.mjs`; the design's slice S0, `docs/superpowers/specs/2026-12-22-career-diary-design.md`:
the live site deletes, counts, backs up and restores them before the preview writes the first one, as both share one store).
A career is one object, `careers/<id>/<career id>.json`, its body the career's record itself (no wrapper, unlike the year
ledger's). One taken out of the diary stays as a small record with `gone` above `life`: it goes with the account's other
files, but is no file of the player's: it counts nowhere, and an account with nothing else gets no email. Delete Account
erases them at once and empties `careers/<id>/` once more after the account's record is gone (`deletionSteps`, server.mjs:
one that went up meanwhile; review C237). A record that
cannot be read as JSON counts as a career; a store that fails counts as nothing decided (tried the next hour). While the
account has careers, the goodbye, the reminder of a draw prize and the Christmas email name them, and Account counts them
(`user.kept.careers`) and downloads them as one file, `Careers.json` (`GET /api/careers?file=1`: the player's own export,
signed in, with or without Cloud Saves; a damaged one is in it as its text). With none, every email, `/api/me` and Account
are as before, word for word (`test/careerfiles.test.js`, `test/cloud-check.mjs`).

## Christmas 2026

The design: `docs/superpowers/specs/2026-12-07-christmas-design.md` (agreed with the owner on 7 December 2026). A gift to
every player, not a feature of the game: no early access (the year story has its `features.js` line, `year-story`,
`everyone: true`, only to record it and its check). Every date is in `christmas.js`
(`CHRISTMAS`), for the page and the server alike; each window is from its first moment to the next day's 00:00 UTC.

- **Christmas week as a Club Legend** (24 December 2026 00:00 to 1 January 2027 24:00 UTC): every signed-in account is
  a Club Legend. The server decides (cloud.mjs `planOf`, a date window: `createCloud({ christmas })`, which server.mjs
  passes unless `CM_CHRISTMAS=off`; the tests' sites have none). A higher level stays and none goes down: the level is
  the highest of the account's own, a prize's and Christmas's. `from` is `'christmas'` while Cloud Saves come only
  from it, and `/api/me` `user.christmas` `{ until }` while Christmas raises the level, so Account names it "Christmas
  Club Legend until 1 January". `cloudOwn` and `ownLevel` leave Christmas out (the draw's rules read them).
- **The end** (`christmas.mjs`, each hour, the main site only, like the draw): the cloud saves of an account that had
  Cloud Saves only through Christmas follow the draw prize's rules, never `cloudend.mjs`'s goodbye. A day before the
  start, `christmas/2026/had.json` lists the accounts with cloud files from before (by the files' dates, so a list made
  late is right): theirs keep the rule for every account. From the end, for two days, each other account with cloud
  files and no Cloud Saves of its own (no prize with its own two weeks) gets `christmas/2026/<id>.json` and the
  reminder email (`drawmail.js` `christmasMail`, the prize's warm words: "Hope you enjoyed Christmas as a Club Legend.
  Your cloud saves stay until {date}: download them, or keep them with a membership."). `deleteAfter` is set only
  when the email is accepted: two weeks after the end (16 January 2027 00:00, "until 15 January"), never less than 13
  whole days after the email; a failed send is tried each hour and nothing is deleted without it. At `deleteAfter` an
  account with Cloud Saves then keeps them; else its cloud files go. `cloudend.mjs` asks `covers(sub)` and leaves those
  accounts alone. The page: Account's line with the saves to download (read only, as today), and the same line once
  as a toast at the page's start (never over a game). The records hold the account's id only; an account deleted
  loses its record (server.mjs `forgetSteps`).
- **Pretend the date is …** (Help, an admin on the preview only: `createCloud({ pretendOn })`, `channel === 'preview'`):
  20 December, 24 December, 2 January, 15 January or Today. `POST /api/admin/pretend { day }` sets a cookie; `/api/me`
  then answers as of that day's noon, as for a player without a level of its own (`planOf(user, fresh, { at,
  asPlayer })`), with `pretend: day`, and the page's clock for Christmas (`christmas.js` `pageNow`) follows it. The
  server's own gates are untouched: the admin keeps every right. The page reloads at each change.
- **"Your 2026 in CM"** (`yearcard.js`, 20 December to 6 January, for everyone, signed in or not): the year story, a
  Spotify-Wrapped-style story made in the browser from the saves in the user folder (local ones and the cloud saves the
  page has brought here), read as the Season review reads them (`career.js` `review`), and at its end the card to share
  (the owner's mockups, `docs/design/year-story/`, 10 December 2026; `features.js` `year-story`, `everyone: true`: no
  early access, a Christmas gift). `yearSummary` sums the year over every career (one in two saves counts once): the
  finished seasons, the record (matches, wins, draws, losses, goals), the biggest win and worst defeat (by the margin,
  then the goals), the best scorer and the player of a season, the biggest signing and sale, the trophies won, the
  clubs, and the manager type (`managerType`; its rules in `docs/design/year-story/README.md`). Play time is not in a
  save, so it is left out.
  - **The slides**, in order, each only when the saves have something for it (`storySlides`): the intro (seasons
    finished, careers), the clubs, the work (matches, wins in green, the W/D/L bar, goals for and against), the night to
    remember (the biggest win), your hero (the best scorer, the player of the season), the big money (the biggest
    signing and sale), the cabinet (the trophies, as badges), the one that hurt (the worst defeat), your manager type,
    and the card. No career at all: one slide that says so.
  - **The controls**: full screen on a phone, a phone-shaped frame on a laptop; a tap on the right goes on, on the left
    (30%) back, a hold pauses, a swipe sideways goes on or back; each slide goes on by itself after 6 seconds
    (`SLIDE_MS`), its bar at the top filling; the arrows go on and back. The X at the top right (44 px, named Close),
    Escape and a swipe down on a touch screen close it; a click outside the frame does not (the owner, 11 December 2026:
    the backdrop close of review C93 is gone); the focus is on the X when it opens and goes back to Help's button when
    it closes. On a laptop the sides around the frame carry the current slide's own background, darker towards the
    screen's edges (about half its colour at the frame, black at the edge), and change with the slide (a fade; at once
    with reduced motion).
    "Skip to your card" goes to the card. With
    prefers-reduced-motion nothing moves and no slide goes on by itself (a tap does).
  - **A slide shared**: each slide but the card has a small share button: the slide as a picture, 1080 x 1920
    (`yearcardart.js` `drawSlideArt`), to the system's share sheet with the card's short link, else saved.
  - **The invite before the game** (`loader.js` `yearInvite`; the owner, 11 December 2026; `features.js` `year-invite`,
    `everyone: true`; mockups `docs/design/year-story/invite-*.png`): once in this browser while the story is on
    (localStorage `cm0102-year-invite-2026`), for a player with at least one save here, signed in or not (`vault.js`
    `savesInStorage` reads the browser's storage, read only, before the game runs), the page shows the story's card
    alone: "Let's wrap up your 2026.", "Watch your year" (the story, read from the browser's storage) and "Start the
    game" (the game, or the start box first when files are to be fetched). The game only starts after the choice, so it
    is never over a game. Afterwards the pill "▶ Your 2026 in CM", with a ✕ inside (32 px, named Close), is the way in
    (the owner, 12 December 2026: "I liked this kind of wrap 2026 year style button, just add an X to close"; mockups
    `docs/design/year-story/invite-chip-*.png`; `loader.js` `yearChip`, `yearPill`): above the start box while it shows,
    and in the bar, after the status, on every other screen of a laptop or a tablet (it takes no row of the game's). A
    phone's bar has no room for it: there the start box's pill and Help's line are the way in. Full screen and a phone's
    side bar leave it out. The pill opens the story; its ✕ closes both for good in this browser (localStorage
    `cm0102-year-chip-2026` = `closed`, this year's: next year's story comes back) and never opens the story; in a game
    the keys go back to the game. It took the place of the strip under the bar (11 December), by the owner's choice.
    Help keeps its line. No save: no invite, no pill. Still (nothing moves). The checks' stand-in site turns it off
    (`createApp({ yearInvite: false })`, files.json `yearInvite: false`; demo-site.mjs unless a check asks), so the
    other checks never meet it in its window.
  - **The card** (the last slide, `docs/design/year-story/final.html`): "That was your year / Show it off", the card (a
    PNG of 1080 x 1350, `yearcardart.js` `drawCardArt`: the trophies in gold, seasons, wins, the best scorer, the biggest
    win, the manager type, Merry Christmas and cm0102.app), the note, then the buttons: Share… (the main one: the
    system's share sheet with the PNG wherever it takes a file, a computer included; with the line and the link where
    it takes none; with no share sheet, the picture to the clipboard, "Copied"), Facebook (#1877F2), X (black, a light
    border) and WhatsApp (#25D366) with white marks (their share pages with a line and the short link, drawn inline: no
    script of theirs; they cannot carry the picture), and Download, an icon, each at least 44 px. One row where it fits;
    else (a narrow phone, a longer Share…) Share… takes the first row and the four icons the second, spread evenly. No list of facts above the card and no Close at the bottom (the owner, 10 December 2026).
    The saves stay on the device; the card's figures and names go to the server for the share link (below). Help has it
    while it is on, and the note of 24 December has its button (whatsnew.js `show: 'yearcard'`, which waits for the game
    to run). A first small piece of the Career diary (`docs/features/ideas/career-diary`).
- **The card's link** (`yearlink.mjs`, `yearcardart.js`; the owner's choices of 10 December 2026): Share…, Facebook, X
  and WhatsApp share a short link, `https://cm0102.app/y/<id>`, whose preview in those apps is the player's own card.
  - `POST /api/yearcard/link` (the page, as soon as the story opens): the card's figures only (seasons, trophies,
    clubs, up to three trophy and club names, the biggest signing, the best scorer, and since the story the wins, the
    biggest win with its opponent and the manager type; the language, the year), checked
    field by field (at most 4 KB; whole numbers in range; names of letters, digits and a few marks, at most 40 each, at
    most three in a list), 20 a minute an address, never logged ("a link made"). They are kept in the store as
    `yearcards/<id>.json` `{ f, at }`: the figures and the day, no account and no address. `<id>` is 11 url-safe
    characters (66 bits), a keyed hash of the figures (HMAC-SHA256, a key derived from `CM_YEARCARD_SECRET`, the same on
    the main site and the preview, else `CM_SESSION_SECRET`): the same card gets the same link, kept 90 days from the
    last time it was made. Without the store or a secret: 503. The page shares its own site's address
    with the id (review C90), or the main site's when the server names that: a link made on the preview, as a Season
    review's or a career's there, names the main site (`preview.mjs` `shareSite`, review C328), which reads the same
    store, lets everyone play and stays when the preview goes. The preview still serves `/y/` and `/s/` without a sign-in. The main site must not get a page that makes short links before its server serves `/y/<id>`. Until the link is back, or if it fails, a share carries the bare
    `https://cm0102.app`; an icon tapped meanwhile opens its window at once and sends it on when the link comes.
  - Kept 90 days: older is gone on read already, and deleted by a sweep once a day on the main site (`sweep`, by the
    store's time of the record; the preview shares the bucket and runs none). It deletes only the version it listed
    (If-Match on the listed ETag): a card opened again between the list and the delete rewrites the record, the
    store answers 412 and the refreshed link stays. Tigris's docs say a DELETE with a failed condition answers 412
    but list If-Match only for PutObject; a store that ignores it deletes as before (`cloud.mjs` logs which, "the store
    honours If-Match on DELETE").
  - `GET /y/<id>`: for the apps' preview bots (`CRAWLER`) a page with the Open Graph and Twitter tags (`og:image`:
    `/y/<id>.png`, 1200 x 630, `summary_large_image`), in the card's language, every field escaped; a person is sent
    on to the game (302 `/`). An unknown or expired id, or no id at all: everyone to the site (302 `/`, so a bot sees
    the site's own preview); its picture is a 404.
  - The signed links of the first days on the preview (`/y/2026?d=…&k=…`, the figures in the link, `k` a keyed hash)
    still show their card; nothing makes them any more.
  - A record kept before the story (no wins, biggest win or type) still decodes and draws with what it has (clubs in
    place of wins, the biggest signing in place of the biggest win). A link's `d` is at most 1600 characters (the
    story's figures with every name 40 accented letters: 1202).
  - `GET /y/<id>.png` (and `/y/2026.png?d=…`): the card drawn by the server with the page's own drawing (`drawCardArt`, the wide shape)
    on `@napi-rs/canvas` and the bundled font DejaVu Sans (`fonts/`, its licence beside it). Pictures
    cached by their bytes (24 MB at most), one drawing at a time (at most 4 waiting), at most 120 drawings a minute in
    all and 30 from one address (an IPv6 /64 counts as one; the counts kept for 5000 addresses at most, the oldest
    dropped first); over any of these, the plain card from `yearcard-default.png`.
  - The server's one dependency: `@napi-rs/canvas`, pinned in `package-lock.json` with its integrity hashes. The stage
    installs it on the host (`deploy/stage.mjs` `stageDeps`: `npm ci --omit=dev --os=linux --cpu=x64` into
    `stage/deps/node_modules`, again only when the lock changes, the musl build dropped), and the Dockerfile only
    copies it to `/app/node_modules` (its own layer, about 36 MB): the image build needs no network. It failed in a
    cloud session, whose proxy and CA do not reach into `docker build` (the preview deploy of 10 December 2026).
    `--no-deps` stages without it. Without it (not installed, or it fails to load) the server starts as before and the
    picture is `yearcard-default.png`. Locally: `cd web && npm ci`.
  - The card's line says "Made in your browser from your saved games, which the card only reads. To make the share
    links, the card's figures and names are kept on our server for 90 days." privacy.html, "Your year card", says the
    same at length.
  - Untested before a deploy: the apps' own preview tools (Facebook's Sharing Debugger, X's card validator); the tags,
    the PNG and a bot's request are tested here (`test/yearlink.test.js`).
- **The page at Christmas** (`snow.js`, 20 December to 1 January): snow on the start screen (a canvas in `#stage`,
  under the start box, `pointer-events: none`) and a Santa hat on the badge. While the game runs the snow keeps
  falling around the game picture (the margins and letterbox): the game canvas's box, measured each frame (resize, full
  screen, pinch zoom), is cleared from every frame, so not a flake covers anything played. When the picture fills the
  whole stage there is no margin, and so no snow once the game runs. Once a visit, when the game first
  shows (its menus), a lighter snow falls over the picture too for 20 seconds and fades out over 2 (the owner, 10
  December 2026); a save's load or a new game (the engine's progress line, loader.js `log`) stops it at once. About 30 frames a second, at most 120 flakes; the
  browser stops it in a hidden tab. None with `prefers-reduced-motion` (the hat stays). Settings, Options has
  "Christmas snow and hat" while it is on (this browser: localStorage `cm0102-christmas-off`). Not early access, no
  `features.js` key (the spec: a gift, not a feature).
- **Paying players** (`/api/me` `user.paying`: Squad Player or Club Legend by payment, from planOf's `paid`; not
  Christmas, not a gift, not an admin): the note's `notePaying` (a thank-you, no word of free Cloud Saves), Account's
  "Club Legend until {date}: … A Christmas thank-you for your support." in place of the gift's line, and never the
  after-Christmas line, toast or email (they have Cloud Saves at the end: no record, no `kept`). An admin's pretend day
  keeps the admin's real payment and drops the rest (the admin level, a gift), so it shows what the admin's own
  payment would see.
- **The note of 24 December** in What's new (`news.js`: an entry with `note`, `show` and `until`). An entry of
  `news.js` now shows from its `date` (the page's clock, an admin's pretend day included) until its `until`
  (`whatsnew.js` `outOn`), so the note waits for 24 December and goes on 2 January. In ten languages; its English is the
  owner's approved text.
- Checks: `test/christmas.test.js` (the windows' edges, a higher level stays, the pretend, the end's rule with cloudend),
  `test/yearcard.test.js` (the card's facts), `test/christmas-check.mjs` (CI: Account on each day, the warm line, the
  pretend switch only for an admin on the preview, the card from Help with its PNG, the snow and hat on their days,
  stopped by the game, off with reduced motion and with the switch, the note on 24 December and not on 23 December or
  2 January). A CI run from 20 December to 6 January sees the snow, the hat and the note in the other checks too: they
  are out of the way of every control (the snow is under the start box and lets clicks through).

## The move to a new address

The page moves from its fly.dev address to `cm0102.app` (`docs/specs/2026-11-29-move-to-cm0102-app-spec.md`,
`move.js`). A browser keeps a site's data per address, so a player's saves, older copies, data sets, tactics and the
page's choices stay at the old address until they are moved. One server serves both addresses; `CM_MOVE_DATE`
(YYYY-MM-DD) starts the move, `CM_MOVE_TO` (else `CM_PUBLIC_URL`) is the new address, `CM_MOVE_OLD` (else the app's
fly.dev address) the old ones; `files.json` gives the page the move and its dates.

The months below are the defaults; `CM_MOVE_STOPS_MONTHS` and `CM_MOVE_ENDS_MONTHS` (`none`: never sent on) change
them, so the card's dates stay true (move.js `moveFromEnv`). The owner's period (8 December 2026): 12 months of the
game and Cloud Saves at the old address, then the card only, never sent on (`CM_MOVE_STOPS_MONTHS=12`,
`CM_MOVE_ENDS_MONTHS=none`).

- From the day, for three months: both addresses run the game. The old one shows the move card above the start box:
  Move my saves (or Go to the new address when this browser keeps nothing), and Later (back after a day). The card
  names the last day.
- Months three to five: the old address runs only the card (and a line in the start box); the game no longer starts there.
- After five months the server sends every request to the old address on to the new one (301), Fly's check aside.
  Saves still left at the old address in a browser stay in that browser, out of the page's reach.
- `www.` of the public address goes on to the address itself (the sign-in knows only that one).
- Until then (8 December 2026) the old address is a site of its own for the cloud (cloud.mjs `origin`): a change from its
  page (the Origin of the address the request came to, and `x-cm`) is taken, its sign-in comes back to it and its
  sign-out works, so a player there keeps Cloud Saves. For that, its Google callback
  (`https://<old address>/auth/google/callback`) stays registered in Google's console, and the bucket's CORS rules keep
  its origin (`corsOrigins`: the fly.dev address is in them by default), for as long as the old address runs (with
  `CM_MOVE_ENDS_MONTHS=none`: for good). Only the addresses the move lists, from its day until it sends visitors on;
  any other Origin is refused as before. A refusal names the site
  (`site`, CM_PUBLIC_URL), and the page then says "Cloud Saves work at {site}: open the game there." in place of "sign
  in again" (account.js).

Move my saves opens the new address (`/?move=1`), and the two pages talk with postMessage, each checking the other's
address (the new page takes records only from the old addresses and only from the page that opened it). The records go
as the browser keeps them: IDBFS's store of the user folder (`/user`, `FILE_DATA`), the vault's store and its parts.
A Blob passes without being read, one record at a time, each answered, so a large save is never in memory twice; the
new page checks each Blob's size. Nothing is overwritten (`planMove`): a file there already the same (size and time)
is left, another one is written as "Name (moved).sav" ("(moved 2)" …), a data set with a file that differs moves whole
as "Set (moved)", and the game's own files at the top of the user folder (settings.txt, game.cfg) stay as the new
address has them. The page's choices go when the new address has none (language, the statistics answer and its id,
the tour seen, the colours, the shortlists); its state (the tab's turn, the vault's marks, the cloud's notes) does not.
Only a whole move is remembered: after a partial one the card asks again. Cloud Saves members move the same way
(each save checked one by one: a member can keep saves only in this browser). From month three, and after a failed
move, the card has Download all: a zip of the player's files written from the stored Blobs (`exportFiles`), since
Saved games no longer opens at the old address. The new page takes nothing while another tab there plays the game (its next save of the user folder would remove what
came), and starts its own game only after the move. The old address keeps its copies and remembers the move
(`cm0102-moved`): at its next visit it opens the new address by itself, with Stay here this time and Move again. A
Cloud Saves member's saves come from the cloud at the sign-in on the new address anyway (one sign-in per address).
The admin Overview counts the browsers that moved and their saves (`/api/stats/moved`, no id).

On an iPhone or iPad Home Screen icon (`navigator.standalone`) the card has no Move my saves: such an icon keeps its
storage apart from Safari's, and the move would land in Safari. It offers Download all (to Files) and the steps to
upload the zip in a new icon, and says to keep the old icon until the save opens in the new one. The new icon with
nothing in it says once where the saves are (docs/specs/2026-11-29-move-to-cm0102-app-spec.md).

## Browser requirements

The page checks the browser before it downloads anything, and stops with the reasons when the game cannot run:
no WebAssembly; no JSPI, when the server has no Asyncify build (Other browsers); or no room for the engine's memory (`memcheck.js`: the page asks for what the engine takes at its start, a memory of
896 MB with a 4 GB maximum, in a Worker that is ended as soon as it has answered, so that memory is gone before the
engine's own is made; without a Worker, in the page. On an iPhone or iPad only a memory of one page with that
maximum, in the page, as a second large memory before the download costs the tab there. An engine refused its memory
later, at its start or when a large game grows, gets the same words, "This browser cannot run the game", with the
size the game needed then). See "The engine's memory" below. After Start it compiles the engine once, before the game files
download, so a browser that lacks a WebAssembly feature of the engine stops there (not on an iPhone or iPad, for its
memory: there such a browser stops at the engine's start). The engine's file is asked for again once after 2 s when it does not come (the network,
or the service worker's own fetch: an iPhone back on the tab, 10 December 2026); a second failure says "The engine did
not load: The server did not give …", not that the browser cannot compile it (`engineBytes`, vault.js). After a save's
load the log has one line with the engine's memory and the guest heap's high-water ("page: after Loading game data: …"),
to compare the two engines. A device with no mouse, or a
browser that keeps no data (a private window), gets a warning but may start.

## Other browsers

The engine of step 4 needs JSPI, which Chrome 137 and later have, and Safari 27 and later (WebKit, WWDC26): so an
iPad or iPhone on iPadOS or iOS 27 runs it in every browser, Chrome included (all of them are WebKit inside). Older
Safari, and every browser of an iPad on iPadOS 26 or before, need a second build of the engine, with Asyncify in place
of JSPI. The server serves both, and each
browser gets the one it can run (`web/engine.js`): JSPI where the browser has it, else Asyncify.

Firefox (on a computer or Android; not Firefox on an iPhone, which is WebKit) gets the Asyncify build although it has
JSPI, when the server offers one: six Firefox players (155 to 162) on the JSPI engine had the run's promise rejected
with `undefined` and no error, three just after the tab was hidden and once after the vault's `too much recursion`
(`docs/research/2026-12-16-claude-marked-errors.md`, group 4). It reads the game files from the browser's cache as it
did on JSPI (`asyncifyReads` `webkit` or `all`; `memory` puts them in memory), and the engine log says `Firefox gets
the Asyncify build`.

For the preview (the owner decides on everyone): Asyncify is slower in Firefox. Firefox 155, the engines of 16 December
2026, `memory-check.mjs --firefox`: a new game 70.7 s on JSPI, 81.7 s on Asyncify (+16%); 14 days of holiday 24.0 s
and 32.0 s (+33%); the settings screen about the same (9.8 s, 9.4 s); the two saves byte-identical. The way back to JSPI
for a Firefox player: the page's address with `?engine=jspi` (a bookmark of it; the address keeps nothing between
visits), or localStorage `cm0102-engine` = `jspi` (the browser's console) for good; the engine log then says `chosen
with ?engine=jspi`. `memory-check.mjs --firefox` ("Tests") prints the times of the start, the new game and the holiday
for either build.

A test switch: `?engine=asyncify` in the address (or localStorage `cm0102-engine` = `asyncify`) makes a browser that
has JSPI run the Asyncify build too, when the server offers one; `?engine=` is the normal choice again, and the address
beats the stored value. The other way: `?engine=jspi` (or localStorage `cm0102-engine` = `jspi`) gives the JSPI build
in a browser that has JSPI, Firefox included (its way back, above); without JSPI it is the normal choice. Like
`?vault=0` the address keeps nothing: it is read at each load. A
forced Asyncify engine reads the game files from the browser's cache (as an iPhone does by default), also on a
computer and whatever `asyncifyReads` says, and keeps the saves in the vault, as JSPI does. The engine log
says `chosen with ?engine=asyncify`. Without the option nothing changes.

Test plan on an iPhone (iOS 27, Safari has JSPI): open the page with `?engine=asyncify` after the address; the Engine
log (Help, Send report) starts with `page: engine /engine/asyncify/ (asyncify build, version …); chosen with
?engine=asyncify`, and the report's engine field says `asyncify …`. Start, then create a new game (the step where iOS
closed the tab); the log must say the game files are read from the cache, not held in memory, and "the vault: N files
(…) stay in the browser's storage until the game opens them". The saves of the vault stay there; saves an earlier
Asyncify visit kept in the user folder move into the vault ("N files of the user folder moved to the browser's storage
(the vault)").

```bash
cd ~/Projects/cm0102-web
source ~/emsdk/emsdk_env.sh
emcmake cmake -S . -B build-web-asyncify -G Ninja -DCM0102_EXE=$HOME/cm0102-game/cm0102.exe -DCM0102_WEB_SUSPEND=asyncify
cmake --build build-web-asyncify --target cm0102_recomp
ls build-web-asyncify/cm0102_recomp.wasm
```

The server finds it in `build-web-asyncify` beside `build-web` (or at `CM_WEB_BUILD_ASYNCIFY`) and prints
`second engine, for browsers without JSPI: …` when it starts. The season tables come from `build-web`. The stage for
Fly takes it too (`web/deploy/README.md`). Engine log, first lines, names the build a browser runs:
`page: engine /engine/asyncify/ (asyncify build, …)`.

What to know about the Asyncify engine:

- It is larger and slower: Asyncify adds code to every function that may be on the stack when the game hands time
  to the page, and in the recompiled game that is nearly every function. The build takes longer too.
- Its saves are in the vault, as with JSPI (10 December 2026, the owner's go): an iPhone on the Asyncify engine read
  every stored save into memory at the start (IDBFS, or the vault's restore), and iOS closed the tab in a loop. The
  engine's open and read wait for the browser's storage through its Asyncify, as for the game files (The game files out
  of memory): a save is read in pieces of 4 MB, one wait for its Blob and one per piece, not one per open; a save
  opened to be written comes in whole, as with JSPI. A call of the page into the engine while the game sleeps (keys,
  options, Play, the data set choice) cannot wait: none of them opens a save, and one that did would get EIO, not a
  hang. The data set choice is a plain call there (`choicePromising`). An Asyncify engine built before 8 December 2026
  (no Asyncify for the page) or `asyncifyReads` = memory keeps every save, older copy and data set file in memory, as
  before: a player with many saves can run the tab out of memory; Saved games, Download all and Delete keep the folder
  small.
- The engine needs 896 MB of memory at its start, and more as a large game grows (Browser requirements, "The
  engine's memory"). An iPad with little memory refuses it, and the page says so before it downloads anything. Try it
  on a real iPad before you tell players it works there.

## The engine's memory

Design, measurements and the checks: `docs/web-port/memory-reserve.md` (section 10 for what was built). In short:

- Up to 0.8.1 the engine had the desktop's layout of guest memory: the game's heap at 0x70000000, so the
  WebAssembly memory was grown to 1,920 MB before the game's first instruction, although a new game writes about
  270 MB of it. Chrome on Windows counts every page of a WebAssembly memory against the tab once it is made, written
  or not; a 32-bit device seldom has 1,856 MB of address space in one piece.
- Now the browser build has the **compact layout** (`src/recomp_rt/rt_layout.h`): its own data from 0x01000000
  (between the game's image and its stack), then the stack as before, the static block at 0x11000000, the player
  search's zone at 0x13000000 (256 MB, one constant: `RT_ZONE_SIZE`), the host function names, and the heap from
  **0x30000000**. The memory starts at **896 MB** (`-sINITIAL_MEMORY`, `host/web.c` `WEB_START`) and grows with the
  heap, 64 MB at a time. The desktop builds keep their layout.
- Why the heap is not lower: the game's later days depend on the heap's addresses modulo 512 MB (found in a game of
  every league: with the heap 32 MB higher or lower it was another game by day 60, with it 512 MB or 1 GB away the
  same game). 0x30000000 is the desktop's 0x70000000 less 1 GB, so the browser plays what the desktop plays and what
  the engine of 0.8.1 played, and a save made before goes on as it would have, while the heap stays
  below 256 MB. Past that (a long game of every league) the desktop and 0.8.1 cross 0x80000000 and this layout does
  not, as the original never did: such a game goes another way from then. The lowest place, 0x24000000, would
  start at 704 MB and send large games another way.
- To compare a browser save with a desktop save: the bytes differ although the game is the same, because a save holds
  addresses. Use `tools/research/memory-reserve/compare_layouts.py`, and run the desktop build from a game folder with
  a short path (`/tmp/g`). The game keeps the folder's path in its memory: a long path makes that block larger, and
  every address after it moves by a few bytes more (48 with a path of 46 characters). Checked on 23 December 2026: a
  new game of England, 14 days, with every rule option off and with nine on. With the short path the saves differ in
  19,553 and 19,562 moved addresses and the folder's name, nothing else.
- The page asks the browser for those 896 MB before it downloads anything (`memcheck.js`), in a Worker that is ended
  as soon as it has answered, so the check's memory never lives beside the engine's.
- The engine's own data and malloc heap have 240 MB (0x01000000 to 0x10000000). A game with changing rules holds
  176 MB of it from its new game on (the same after a season and in a game of every league; 134 MB with the Winter
  2025 database; 61 MB without changing rules). `host/web.c` `__wrap_sbrk` checks every growth of that heap and stops
  the game with "the browser build's own heap is full" before a block could lie in the game's stack
  (`test/memory-check.mjs --host-full`). The memory breadcrumb carries that heap and its room, so a report shows the
  margin.
- The same game, checked: the saves of the two layouts differ only in the addresses they store, each moved by its
  region's shift (`tests/smoke/smoke_run.py --ref-moved`), natively for England and for every league (120 days) and
  in the browser itself, the engine of this layout against the same code built with the old one. A save made by
  either layout loads in the other.
- `-DCM0102_COMPACT_LAYOUT=OFF` builds the engine of 0.8.1 again; `memcheck.js` `ENGINE_NEED_PAGES` must then be
  0x78000000 / 65536 (`test/memcheck.test.js` holds the three numbers together).

## Online play (network games between browsers)

Spec: `docs/specs/2026-12-14-browser-online-play-spec.md`; research: `docs/research/2026-12-14-browser-online-play.md`.
The original's network game runs as on the PC: the host runs the game and sends its screens, a human manager draws
them and sends clicks. In the browser the network under it is new:

- **The engine** (`src/recomp_rt/host/net_web.c`): a network inside the tab. TCP between sockets of the engine itself
  (the original's loopback test passes), relay links that the page holds, and no UDP that leaves the tab. The lobby
  (`win/lobby.c`, its browser half) and the relay (`win/relay_web.c`) have no threads: they hand their work to the page.
  The PC's code above them (`net_core.c`: the join check, the framing, the click rule; `net_lobby.c`; `invite.c`) is the
  same. The version of the join check is the version of online play (`files.json` `play`, server.mjs `playVersionOf`):
  the game's release and the engines' builds, not the page files, so a page-only deploy keeps running games joinable
  and both tabs of a game run one engine (JSPI and Asyncify of one build play together: the same C code, only the wait
  for the browser differs). A tab of another engine is refused before it joins, in the page's words (`online.js`
  `versionLine`): the host and you run different versions of the site's game, reload the page. An engine deploy still
  ends the joins to games hosted before it (the host reloads and hosts again); a page of before this change sends the
  site's release, which never matches, so it gets the same refusal (its own older words), never a desync.
- **The page** (`online.js`, `Module.cmOnline`): the lobby's calls with the host pass (`/api/online/host-pass`), the
  heartbeat, the relay's WebSockets and their batches, and a host's resume after its connection broke (a phone that
  switched apps: the relay keeps the human managers up to 10 minutes). The engine only pulls from it; it never calls the
  engine, which may be asleep.
- **The lobby and relay**: `online.mjs`, its own Fly app (`deploy/README.md`, "Online play's relay"). The site names it
  with `CM_ONLINE_URL` (`files.json` `online`); without it online play is off.
- **The Online panel** (the owner, 16 December 2026: players could not find others to play with): the bar's Online
  button (only where the server names a lobby) opens a panel with four tabs, Open games, My games, Host a game and Join
  a game. Host a game and Join a game are what was Host and join (before that Settings, Online), split in two, each in
  numbered steps (`docs/superpowers/specs/2026-12-20-online-tabs-design.md`, the owner's of 20 December 2026). Host a
  game: 1 Start a network game (ticked, "Your game is online", once it is), 2 Invite your friends (code, link, Copy,
  Share, List my game in Open games, Friends on the PC game may join, the reload line, the relay-down line), 3 How your
  friends join (in a browser; on the PC game by address in three numbered lines with the address drawn large, its
  locked line, or the Link route); the Kick line under them. A step not reached yet is dimmed; its controls still work.
  Join a game: 1 Type your friend's code, 2 Choose where you play (Here, in this browser: Join; On the PC game, on this
  PC: Join from the PC game, with the game password where the game has one), 3 In the PC game, within the arming's
  minutes. Join and Join from the PC game stay off until the field holds a code (spaces and small letters are taken),
  with "Waits for step 1: your friend's code." by them; the field starts with the code of an invite link; the red "That is
  not a game code" line shows only for something typed that cannot be one, never for an empty or half-typed field, and
  the placeholder reads "e.g. K7M2Q9RT" (the owner's iPhone test of 21 December 2026). The invite card of a link
  (`?join=`) uses Join a game's steps and words. Each step shows its state, live (the owner's "step should be visibly
  detectable", 21 December 2026; `data-state` on each step): current (accent border, a filled number), done (a check
  mark, calmer) or waiting (dimmed, dashed, with a line saying what it waits for: "Waits for step 1: your game online",
  "Waits for step 2: your invite sent (Copy or Share)", "Waits for step 1: your friend's code", "Waits for step 2: Join
  from the PC game"). Host a game: step 2 is current once the game is online and done once Copy link, Copy code or
  Share was used; step 3 current then. Only a step's look is dimmed: List my game in Open games, the players, the
  nickname and Friends on the PC game may join can be set before the game is online, as before. Settings has no Online tab any more
  (the owner, 16 December 2026: the Online button is the one place). What's new's Show me for `online-play` opens Host
  a game. The window opens on Open games, on Host a game while hosting, or on Host a game for a player for whom Open
  games is locked.
- **A restored game waits for its managers** (`managerstatus.js`; docs/research/2026-12-30-host-reload.md; a player's report of 30
  December 2026). The original opens Manager Status after a restore: every manager is Not Playing, the side bar has only Restart
  Game and Exit Game, and Finish is grey until all are taken back. While the hosted game waits there, Host a game says so above
  its steps, with how many managers are missing, and a message over the game says it once the window is closed; after a minute
  there, once more with the number (31 December 2026: a host whose friends had all connected and clicked nothing), or the first
  message again while the host's own manager is the missing one. Each message goes once its moment has passed (`ui.js` dropToast). A friend's page
  says to click their own name, and at the password box to click the box first: its field takes no typing until then, unlike the
  host's (`friendScreen`: the host's screen is in the friend's Display). The page reads the state from the engine's memory.
  No key of its own: it is part of `online-play`.
- **My games** (features.js `online-my-games`, Club Legends first; `onlineui.js` drawMine, `online.js` myGames;
  docs/specs/2026-12-16-online-my-games.md; a player asked how to play again after the first session): the careers this
  browser hosted and the games it joined, from the browser's storage (`cm0102-online-codes`, whose records also keep
  the game's name, database, human clubs, season, date and the time of the last heartbeat; `cm0102-online-joined`, the
  codes joined and the game as the lobby showed it at the join). Nothing beyond what the game sends the lobby: not the
  host computer's name, not the join's name (a computer key), never the host token. A hosted career: code and link
  with Copy and Share, C170's line when its code was in Open games, Host again (the original's Restore Network Game
  steps with the career's name, whether the code stays: `hostAgainCode`, the same rule as `lobbyHost`), Remove (the
  row is hidden; the code stays the career's, and hosting it again shows it again). A joined game: whether the host is
  online (the lobby's `relay-state`, asked once per game when the tab opens and on Refresh), Join again (as Join),
  Remove. Host again is one click (`reloadpause.js` `restoreNetworkGame`, the engine's Restore Network Game walk) for a
  career whose save file name the online save gave (`online.js` `keepCareer`, from `onlineSaved`): a game in play is
  closed first as Play does (asked, Restart Game, then the walk once the start screen is back: `cm0102-host-again` in
  sessionStorage), the window closes so the game's screens show, and the walk's refusals and ends are said in plain
  words (3 a game in play, 8 another save opening, 9 no save, the rest: do it by hand) with the steps where they help.
  Without the file name, or on an engine without the walk, Host again shows the steps as before.
- **Open games** (features.js `online-open-games`, Club Legends first; `onlineui.js`, `online.mjs`; the owner, 16
  December 2026, with a tester's feedback: most want one against one, and a career's places should stay its managers'):
  - **The host** (Host a game): "List my game in Open games" is on by default, and while the game is online a bold
    line at the top of its lines says so ("Listed in Open games: up to {max} players from there, you included …") with the tick
    beside it. The host's choice lasts until that game closes; the next hosted game decides anew. Not listed by default:
    a career with other human managers (more than one human club in the lobby entry), whose places stay its managers'
    (the original takes them back when they rejoin: `setup_assign_restored_network_managers` 0x8387e0 makes a manager
    with a password computer controlled until its owner returns, 0x83888d..0x8388a5, and a rejoin opens Manager
    Status, `setup_on_network_player_joined` 0x838a80; from docs/research/2026-10-27-network-code-reading.md, section
    7); its line says why, and the host may tick it. "Players from Open games, you included": 2 (one against one) to
    16, 2 by default; the original has no limit of its own but its 16 places (section 1). The limit is Open games'
    only (C169, the owner, 16 December 2026): friends with the link or code always join, up to 16. An optional nickname (kept in the browser,
    never an email: the lobby refuses one with `@` and filters it as names are); with none, the finder shows the clubs.
  - **The lobby**: `POST /v1/games/<code>/listing { nick?, max, listPass }` with the host token, `DELETE` to unlist. The
    list pass (`onlinepass.mjs`, `l1.…`, its own key) comes with the host pass when the account may list: a Club Legend
    while Open games is early (or has no day yet), then every host; the lobby lists a game only with a list pass of the
    game's own account. Players: the host and the human managers who joined from Open games (a finder row loads
    `?join=<code>&via=open`; the join says `via: "open"`, its ticket and relay channel are marked). Friends with the
    link or code, and the places a career keeps for its managers, do not count. Once Open games' places are taken,
    the game leaves the list at once, and the lobby and the relay refuse an Open games join (`game_full`: the game's
    "game full" box and a toast that a friend with the host's link can still join); a join by link or code is taken
    up to 16 as before. A stranger who reads a code in the list and joins with it as a code counts as a friend: the
    lobby cannot tell them apart. A listing shows for `LIST_SECONDS` (70) after the
    listing or the host's last heartbeat that says `listed: true`, while the host is connected to the relay; it goes
    with the game. A heartbeat with `listed: false` ends it, and one without `listed` keeps nothing. Listing and
    unlisting are the lobby's writes (20 a minute from one address).
  - **Unticking** (the owner's report of 16 December 2026: the page said off before the lobby did, and the heartbeats
    kept the game listed): the line says "Removing your game from Open games…" until the lobby confirms (the DELETE,
    or a heartbeat with `listed: false`, sent from the moment of the untick). A temporary failure (no answer, 503) is
    tried again after 1, 3 and 9 s (`online.js` `UNLIST_RETRY_MS`); a lasting one says "Still listed in Open games:
    removing it did not work. Try again." with Try again, never "Not listed". The listing ends at the next heartbeat
    the lobby takes, or 70 s after the last one that kept it.
  - **The finder** (`GET /v1/open-games`, every 20 s while in view): the listed games of the page's own version, newest
    first, at most 100, "1 of 2 players". A row joins as a code does (`?join=<code>`, asked first when a game runs).
  - **One code for a career** (`online.js`): the code and host token of each game name and database are kept in the
    browser (`cm0102-online-codes`, at most 20); hosting the same game name again registers with them, so a friend's
    old link or code works next time. A code another hosting holds now is refused (`code_in_use`) and the game gets
    a new one, as when the lobby does not know the token. A code that has been in Open games (C170) is kept only for
    a hosting that is listed too: an unlisted hosting of that career gets a new code, which becomes its code. Unticked
    during a hosting, the code stays that game's, and the line says that anyone who saw it can still join (a game
    password, or a new hosting, makes it private).
  - **Kick**: removing a joined player is the game's own Kick (Bosman Edition Options, Network tab), which Host a game
    names while a game is online.
- **Who** (Online, Host a game: `onlineui.js`): joining a friend's game is free for everyone, signed in or not. Hosting is
  features.js `online-play`, Club Legends first, and after its early days for members (Squad Player and higher) for good:
  the tab shows the locked line, then "Hosting is for members · joining is free", and the engine refuses the game's Start
  Network Game to anyone else (`host/net_web.c`, the bind on the tab's adapter); the server's host pass makes the same
  check. "Friends on the PC game may join" (`online-plain-pc`, the same rules) lets friends on the standard PC game join
  through CM01/02.app Link, and, where the relay names its PC address, with no download
  (`online-pc-address`, Club Legends first; below, "Joining from the PC game by address"). A friend's invite is `?join=<code>`: a card says how to join
  from the standard PC game instead (the app's download, and what Windows SmartScreen shows), and the game walks its own
  screens to the game (Network Play, Join Network Game, the game's row); the game list holds only that game. An invite
  is used once (`invitenote.js`; the owner, 17 December 2026: an old invite came back on every load of an app window,
  "Unable To Join"): the page takes `join` and `via` out of its address as it starts, a restart before the engine takes
  the invite (the memory reload, the reload for a newer release) finds it in a note in the tab's storage (10 minutes at
  most), and the hop and a new tab pass it on in their address. Once the engine took it, the note follows the joined
  game while it is live (renewed each second, 2 minutes without a sign of it and it goes). A reload in that time does
  not walk back: a card offers "Back to the online game (code)" or "Not now: my own games", once, with no countdown (the
  owner, 17 December 2026: "give ability to select not online"); Back joins as the code does. The game ending, the
  player leaving it, or the game no longer in the list takes the note off. A friend
  whose host switched apps sees "The host has paused the game". A host with an open game is asked before the page
  closes.
- **Joining from the PC game by address** (features.js `online-pc-address`; `onlinepc.mjs`;
  `docs/specs/2026-12-17-online-pc-by-address.md`): the relay app takes the standard 3.9.68 game's own TCP connection on
  port 6667 of its dedicated IPv4 and carries it to the host as a plain channel, as Link does on the friend's PC. The
  original sends nothing on a typed-address join but the connection (no code, no name), and its list question never
  leaves the friend's own network, so the friend first presses Join from the PC game on the invite card (on that PC):
  the page calls `POST /v1/games/<code>/pc` on `CM_PC_ARM_URL`, a host name with only an IPv4 record, which checks the
  game password as any join does and arms the friend's IPv4 for the relay's `CM_ONLINE_PC_ARM_SECONDS` (120 to 1800 s;
  600, ten minutes, by default: the owner's decision of 19 December 2026, it was 2 minutes; `onlinepc.mjs` `armSecondsOf`).
  The card's timer and its "within {n} minutes" texts follow the relay's `armSeconds`, so a change needs no code deploy
  (`web/deploy/README.md`). The first connection from that address
  uses it up; any other connection is closed at once, before anything is counted for its address (C192). The host's
  page sends `pcAddress` (register and heartbeat) only while "Friends on the PC game may join" is ticked and the
  feature is not locked for it, with the site's PC pass (`onlinepass.mjs`, `c1.…`, beside the host pass for a Club
  Legend while early, then every host); the relay turns it on only with a PC pass of the game's own account (C193); the friend's page then drops
  its own invite, so it does not join as a browser manager too. A PC Bosman Edition (0.7.0 and later) sends its join
  block first on a typed address (`BOSMAN HELLO 1`, net_core.c) and waits for `BOSMAN OK`: the bridge waits 500 ms
  (`HELLO_WAIT_MS`) for a first byte, answers a join block itself (the password was checked at the arming; a browser
  host's version is never a computer's) and carries the game as a plain one (the player report of 19 December 2026:
  the block was read as a malformed length and closed). A host page whose relay socket drops in that wait (it is back
  after 1 s) no longer costs the friend the arming: the bridge waits up to 2 s (`HOST_WAIT_MS`) for the host, the
  game's bytes held, and ends the connection if the game closed, changed its password or stopped taking PC friends. A
  game that closes drops its unused armings, so the address can arm another game at once. When the host ticks PC
  friends while hosting, the page asks the site for a new PC pass (beside the heartbeats, which never wait for it;
  one with no answer in 15 s, `PC_PASS_TIMEOUT_MS`, is asked again) (the one of the registration may have run out
  after 6 hours), and what a registration carried is what counts as sent (the external review of 20 December 2026,
  `docs/research/external/2026-12-20-pc-join/`). The relay's log has the stages, never an address, code or
  ticket: `online pc: arming <outcome>` for each arming (ok, unknown_game, plain_not_allowed, pc_busy, wrong_password,
  host_not_connected, …), `online pc: connection proxy …, arming ok, first silent|hello|data, upgrade ok|<refusal>|host_away|host_gone,
  screen none|screen sent after N ms, stage reserved|relay|reset|first_screen_sent, closed [by the game|the relay|idle]
  after N ms` for each armed connection, and one line a minute counting the others (no arming, a bad PROXY line, past
  the limits).
- **A stalled PC join** (P0 · B of the owner's external plan of 20 December 2026,
  `docs/research/external/2026-12-20-pc-join/implementation-plan.md` on `claude/pc-join-external-review`):
  - **The first screen, observed** (`onlinepc.mjs` `FirstScreen`): from the arming's use, the bridge reads the host's
    stream to the game (a few bytes of state, never a body) until a complete reset packet (opcode 0) and then a complete
    draw packet (opcode 3) went to the game, "first screen sent": the relay knows it sent it, only the game knows it drew
    it. Past `CM_ONLINE_PC_FIRST_SCREEN_SECONDS` (5 to 120, 15 by default; `firstScreenMsOf`) it writes `online pc:
    first screen not sent within N ms, stage <stage> (observed only)`, once; the timer goes with the first screen, a
    refusal, a close or an error. Observation only: nothing is closed or changed for it; enforcing it waits for the
    measured times.
  - **The friend's local states** (`onlineui.js` `pcGo`, Join a game's step 3 and the invite card): Requesting a place
    (the button off while it waits: a double click is one request), Ready for one PC attempt (the address, the
    same-connection line), Reservation expired (the same-PC advice and the button again), or the refusal with what to
    do (wait for the host; ask the host to tick Friends on the PC game may join; a wrong password; pc_too_many keeps
    the button off for the relay's Retry-After). A retry is one click, one fresh arming; an answer for an earlier
    attempt or another code is dropped. Not done yet: the plan's attempt receipt (live progress after the arming, "PC
    reached relay", "First screen sent") and the deadline's enforcement. Limits and deploy: `web/deploy/README.md`, "Joining from the
  PC game by address". Tried and tested with a real 3.9.68 game (the owner, 21 December 2026).
- **A PC friend's clicks** (`online.js` `createPlainClicks`; `docs/research/2026-12-18-pc-joiner-clicks.md`; report of
  18 December 2026, "double clicking an awful lot"): on a plain channel (Link or the PC address) the host's page holds
  back a click that comes within 200 ms (`PLAIN_HOLD_MS`) of that channel's last click with a new screen sent between
  (the very same click again on a page arrow passes: a quick second press, 28 December 2026):
  the standard game sends a press still down when the next screen arrives again, on that screen. It answers the click
  it held back with the host's own 5-byte answer (opcode 9), so the friend's game polls again. And for a second after
  a plain channel's click (`PLAIN_REPLY_MS`) the host's bytes to it go after 2 ms, not at the next 50 ms batch. Browser
  and Bosman joiners are untouched (their runtime has its own rule). Tests: `test/plainclicks.test.js` (an emulated
  3.9.68 client loop behind a slow link), and played with a real 3.9.68 game (the owner, 21 December 2026).
- **CM01/02.app Link's download** (`linkdownload.mjs`, `GET /download/link-windows`; the owner, 15 December 2026):
  the Windows installer of the newest `link-v<version>` release of this repository's GitHub releases
  (`.github/workflows/link-app.yml`), sent from the site's own address as an attachment with its own file name. The
  release `link-updates` (the app's `latest.json`), drafts, prereleases and other tags are never it. The release list is
  read at most every 10 minutes and the file once for each asset, kept in memory (a few MB). No release yet: 404 with
  a plain line, and the page (which asks with HEAD) shows no download. No sign-in; at most 10 downloads a minute from
  one address (429 past it); GitHub down: 502. Online, Host a game has "Download CM01/02.app Link for Windows" under
  "Friends on the PC game may join", and a friend's invite card links there too. Checks: `test/linkdownload.test.js`
  (a mocked GitHub), `test/online-check.mjs`. Run once against the real GitHub on 15 December 2026 (release
  `link-v0.1.0`): HEAD and GET 200, `CM0102.app.Link_0.1.0_x64-setup.exe` (GitHub writes the name's spaces as dots;
  the name is kept as GitHub gives it), 2,292,286 bytes, starting `MZ`; its `.sig` and `latest.json` were not taken.
- **The host's invite** (part of `online-play`, its gate; the owner, 15 December 2026; one window since 16 December 2026:
  "invite and online are separate buttons, it's the same region"): Online, Host a game says "Your game is online.
  Invite a friend" with the code and its copy icon, the link, Copy link and Share. Share hands the link to the browser's
  share sheet (`navigator.share`) and copies it where there is none; a sheet the player closes does nothing. The bar has
  no Invite button and the page no floating card. While the game is online the bar's Online button wears a dot and opens
  Host a game (one click); the window also opens there once for each hosted game (`online.js` `hostInfo().session`),
  not at a reconnect or a resume, and not over another open dialog. Where Open games is locked for the player, Online
  already opens on Host a game, so nobody loses the invite. (`test/onewindow.test.js`, invitecard-check.mjs.)
- **Starting to host**: only from the start screen, as in the original: Network Play, then Start Network Game (a new
  career) or Restore Network Game (a saved one). A career opened with Restore Saved Game is a single-player game: the
  tab says how to host it (Game Options, Save Game; Game Options, Restart Game; Network Play, Restore Network Game).
  Every outcome of hosting is in the tab and a toast (the owner's report of 15 December 2026: no link and no reason):
  the game open (where its link is), the host pass that did not come (a deploy, no answer: "not available right now",
  and the page asks again every minute, `online.js` `fetchHostPass`), a refusal (sign in, Club Legends or members
  only), and a game that hosts while the game's Online play option is off (`win/net_lobby.c` tells the page,
  `lobby_host_offline`).
- **A refused relay socket** (the owner's report of 15 December 2026, iPhone: "the relay does not answer" while
  joining): a browser cannot read why the relay refused a WebSocket, so after a socket that closes before it opens the
  joiner asks `GET /v1/games/<code>/relay-state` (`{ host: connected | away | not_connected, seats }`) and the game's box
  gives the real reason: the host not connected, the game full or gone, and "the relay does not answer" only when the
  relay is fine but this browser's socket still fails, or the relay does not answer at all. A host whose relay socket
  fails three times in a row sees "Your friends cannot reach your game now" in the tab and a toast. The page log names
  each step (`online: join …`, `online: host relay: …`), so a report shows where it stopped. A friend who joins while
  the host is away (the owner's test: host and friend on one iPhone, in two apps; switching apps pauses the host's page)
  gets the game's "The host of this network game is away" box and a toast in their language that says hosting and
  joining on one phone does not work. The join does not wait for the host: the game's screen waits at most 16 s in a
  join (`relay_web.c`), and on one phone the host cannot come back while the friend's app is in front.
- **A host's reload is a pause** (features.js `online-reload-pause`, Club Legends first; `reloadpause.js`;
  docs/specs/2026-12-16-online-reload-pause.md, the owner's decisions of 16 December 2026). Without it, a host's
  pagehide ends the game at once (C145). With it, while the game is open online: every 5 minutes (the first ask at
  once) the page asks the game for the online save, which the engine writes at the next human turn as
  `<career> (online).sav` beside the career's own save and never over it (`win/net_session.c` `save_online`; Save Game's
  name and Exit Game's "Save Game Before Exit" are kept as they were). After a save the engine draws the screen of the host
  and of every friend again, as the original does after its own saves: its box "Saving game data" otherwise stays until
  the next screen, and a friend's game takes no click under it (docs/investigations/online-save-screen-stall.md). Each
  save writes one line in the engine log (its number, result, time and how many friends' channels) and two in the page's
  (the time from the ask, and until the browser's storage has it); a save that failed is told to the page as failed.
  `tests/online/browser_online_save.mjs` checks it with the real engine. At pagehide (a reload or a closed tab: the
  browser does not say which) the page keeps a note (`cm0102-online-resume`) and closes the relay socket with 4005
  and no DELETE; the relay holds the game 5 minutes (`RELOAD_HOLD_SECONDS`), also with no friend, and friends get
  `{"t":"away"}` then `{"t":"reload"}` ("The host's page reloaded or closed"). The next page offers "Resume your
  online game": the engine restores the newer of the two saves on Network Play, Restore Network Game
  (`win/play.c` `rt_web_play_network`), the game registers with its stored code and token, and the relay ends the old
  friends' channels with 4006; their pages wait until `relay-state` says the host is connected and load the invite
  link again (`online.js` `takeRejoin`). Friends type the game password and their manager password again (no
  password is stored). An old relay with a new page: a reload is the host away as before, and the game gets a new
  code; an old page with a new relay: as before.
- **Hosting from a phone** (an experiment, features.js `online-phone-host`, Club Legends first; `phonehost.js`): a phone
  is an iPhone, an iPad or an Android device, from the user agent as `account.js` `deviceName` tells them (the same rule
  as the cloud's large saves in `loader.js`). A phone hosts only where that key is on for the player as well as
  `online-play`; the server cannot tell a phone, so the host pass does not check it. While a phone hosts, the page holds
  a Screen Wake Lock and asks for it again each time it is in view; with none (no API, or refused), the tab says to set
  Auto-Lock to Never (iPhone: Settings, Display & Brightness). The tab says "Keep this page open; switching apps pauses
  the game for your friends". When the host leaves the page (switches apps), the page asks the game to save, at most
  once in two minutes: the engine saves at its screen loop, as a host's quit does (`win/net_session.c`), and the page
  stores it at once. It saves only at the human turn (between days, review C154): during the day's work or a match
  day it answers that it could not, and the host is reminded to save often when back. Back on the page, the relay connection comes back at once (`online.js` `wake`,
  `resume=1` with the byte counts; a connection that died while the page was frozen and gives no pong in 5 s is let
  go). Untested on real phones; `test/phonehost-check.mjs` plays it with an emulated iPhone and Android phone.
- **Checks**: `test/online.test.js`, `test/onlinepage.test.js`, `test/opengames.test.js` (the lobby's Open games and the list pass), `test/opengamespage.test.js` (the page's listing and finder), `test/phonehost.test.js` and `test/onlinerunning.test.js` (the running-games count and the relay's deploy guard, `web/deploy/online/deploy.sh`) (in `npm test`); `test/online-check.mjs` (the tab and its gates); `test/phonehost-check.mjs` (a phone hosts, leaves the page for a minute and comes back); `tests/online/browser_two_pages.mjs`
  plays two pages of a real engine build through a local relay (it needs the game files and an engine build);
  `tests/online/browser_guest_presses.mjs`: a guest's quick presses of +, - and the page arrows all count, none is read in the middle of an answer, a double click on Continue Game is one click, also when the host's answer comes between the two (docs/research/2026-12-31-guest-continue-twice.md), and a second click on purpose takes it back (the real engine, by hand).
  `tests/online/browser_manager_list.mjs`: Manager Status with 16 managers and the host's Large text: the scroll bar, the wheel, the keys and two fingers move the list and take nobody, every row takes its own manager (the real engine, by hand, about 15 minutes).
  `tests/online/browser_restore_host.mjs` hosts a saved career (Restore Network Game) and checks the link and the toast.
  `tests/online/browser_match_2d.mjs`: the host and a friend play each other with the 2D match on (the real engine, by hand).
  `tests/online/browser_friend_password.mjs`: a friend's password box takes the typing at once (docs/research/2026-12-31-friend-field-focus.md).

## How it works

- Memory (`src/recomp_rt/host/web.c`, `src/recomp_rt/rt_layout.h`): WebAssembly has one memory of at most 4 GB, so a
  guest address is a memory address. The browser build has the compact layout: its own data starts at 0x01000000,
  between the game's image and its stack, and the static block, the player search's zone and the heap follow the
  stack (0x11000000, 0x13000000, 0x30000000). The memory starts at 896 MB and grows as the game's heap grows. Every
  block of the game sits where it sits on the desktop inside its region, so an address differs from the desktop's by
  one constant per region, and the game is the same ("The engine's memory").
- Time: the game's screen loop never returns. With JSPI the runtime's sleeps hand the time to the page: the idle
  sleep, and a short one at least every 12 ms while the game polls for input (`rt_web_yield`). Inside the game's long
  work, where it polls for nothing, the page gets a moment every 100 ms (`rt_web_breathe`) from two hooks: the
  random function (0x90cfc0, which a day's processing calls without end) and the steps of the game's sorts: the swap
  of the C library's qsort (0x9454d5) and the two comparators of `PlayerStats::PlayerStats` (0x7bfd50), which a new
  game runs for seconds while it sorts every player's history. It froze the page for 1.4 s and 0.7 s in Chromium;
  now 0.19 s at most (21 November 2026, `docs/superpowers/specs/2026-11-21-sort-breathe-design.md`). A third hook is
  the C library's fread and fwrite (0x945bfe, 0x945ce6, every 4th call): "Save Compressed" packs a save with the
  game's run-length packer zwrite (0x932e10) and unpacks it with zread (0x932c30), which call nothing else the page
  waits on. A 60 MB career froze the page 2.3 s while it was saved and 1.3 s while it was loaded, and a player saw
  Chrome's "Page Unresponsive" (22 November 2026); now 0.27 s and 0.16 s at most, the load as long as before.
  The AI's transfer work of a day (CONTRACT_MANAGER::daily_update 0x4c7ac0, the Shortlist_Manager filling every
  club's shortlist) also called the random function too seldom: a holiday of the same career had 10 to 21 tasks over
  0.3 s a minute, up to 1.3 s. Three more hooks count as sort steps: qsort itself (0x945333, any comparator),
  CONTRACT_MANAGER::get_contract (0x4cf5a0) and human_manager_is_human_club (0x600a50). The same holiday: none over
  0.3 s, the days as fast; a new game: none over 0.3 s.
- A hidden tab (another window in front, a minimised one): the game goes on. Emscripten's sleep waits with
  setTimeout, and Chrome runs a hidden tab's timers once a second, then after five minutes once a minute, so the
  game's days all but stopped until the player came back (22 November 2026). While the tab is hidden, the page's
  wrapper of the engine's sleep (`loader.js`, stoppableSleep) waits through a small dedicated worker's timer instead
  (`ui.js`, workerTimer), which the browser does not slow so; in view, the engine's own sleep runs. A run of the real
  engine with the tab hidden throughout (a new game and a holiday) took its usual time, and the game was the same
  (`-seed 7`). JSPI engine only; Safari on an iPhone or iPad stops a hidden tab whatever its timers do.
- A tab in view with a game that waits for the player: the engine sleeps 1 ms at each input poll, about 240 times a
  second, and Emscripten's sleep makes a new timer each time. Chrome frees a timer's objects only in a full collection,
  which an idle game does not cause: the tab grew 6 MB a minute, to about 230 MB more after 40 minutes
  (`docs/research/idle-memory-growth.md`). So in view the wrapper waits for a sleep of up to 16 ms on one repeating
  4 ms timer (`ui.js`, tickTimer; `test/ticktimer.test.js`); a longer sleep keeps the engine's own. Two more things rest
  while the game only waits (JSPI engine only): the busy sign's animation after 10 seconds in which nothing happened
  (`ui.js`, mountBusy; it goes again at the player's input and when the engine works more than 8 ms between two
  sleeps; `?busyrest=0`), and the sound's node, which is taken off its output after 3 seconds of silence while the
  page asks SDL for the blocks itself, and goes back on at the first block that sounds, which is kept and played
  (`ui.js`, restingSound; `?soundrest=0`). Never in a hidden tab: there the mixer is silent while its voices play, the
  game waits for a sound to end, and the page's timers are too slow to ask in its place. `test/idlerest.test.js`, and page-check.cjs's JSPI case with the browser's
  real sound nodes. `?ticksleep=0` in
  the address takes the engine's own sleep for every length, to compare. JSPI engine only.
- Files: the page puts the game files into Emscripten's file system before `main` starts; the runtime's POSIX host
  (`host/posix.c`) reads them as on Linux. The page keeps the game files in the browser's cache storage, each under
  its version (its SHA-256 in the manifest), so a later start downloads nothing. With a JSPI engine, the files larger
  than 64 KB are placeholders that the game reads from the cache in pieces (The game files out of memory). The user folder `/user` is kept in
  IndexedDB (a save at once, everything else every 15 seconds and when the tab is hidden or closed), and the page
  asks the browser to keep its storage.
- SDL2 is Emscripten's port: it draws on the canvas, takes the mouse and keys, and plays the sound.
- The canvas (`web/layout.js`): SDL takes the size of a canvas that CSS sizes, at each resize event of the window. The
  page gives the canvas whole multiples of the picture's shape (8 by 5, or 4 by 3), so SDL's window and the canvas's
  own pixels keep that shape exactly and the runtime's scaling fills them; the page sends a resize event when its
  layout changed the size.
- Touch (`web/touch.js`): SDL's own touch handling knows only the left button. The page takes the touches of the
  canvas before SDL and sends it mouse and wheel events, which SDL reads as from a real mouse.
- Typing (`web/keyboard.js`): a hidden text field of the page gets the device's keyboard; what is typed goes to the
  runtime, which hands it to the game one key at a time. The runtime tells the page which row of the picture a text
  entry is on.

## The year ledger

`yearledger.js` (its records, page and server), `yearbook.js` (the page's looks, its storage and sync); the owner's
design of 10 December 2026. A save holds only the game's dates, so the year card (`yearcard.js` `yearSummary`) counts
every season of the saves: a season finished in 2026 and one in 2024 look the same. So from December 2026 the page keeps
a small ledger, so that next December's story counts only what a player achieved that year. No feature of its own: it
shows nothing and takes nothing (no `features.js` key; the story that reads it will be one).

- **Two careers of one name:** the key is the manager and the first season's year and club, which two careers can share.
  `Career.mark` (8 hex digits, from the first finished season and its row in the final table) tells them apart: the career
  that has the key carries it in `m`, another gets the key `<key>~<mark>`. A page or a server from before the marks (22
  December 2026) keeps both and drops `m`, which the next look puts back. A ledger from before: the entry stays whole with
  the career whose first season ended in the place kept there, with matches that can hold the club's row in that final table
  (`keyIn`; when neither tells, the first read, and a whole read that shows it wrong gives the entry back); the other career
  gets its own entry with the days its seasons had (`takeOldDays`, at this browser's first look and first merge with the
  cloud), and a season both entries hold counts once (`careersOfYear`). A career with no finished season has no mark and
  goes by the key. The light read takes the clubs' league rows for it (`club history.dat`, `club league history.tmp`).
  A first season played again from an older save is another career, as in the Career diary. `o: 1` on a season: a save of
  that career has it, so it is its own; one without it may be the other career's (review C258). In a merge, a career with a mark
  goes to its own key when the entry it meets there has no mark and surely another first season; of two seasons that are
  surely two (`another`) the career's own whole one stays, never the earlier day's; and a whole read of a career takes the
  place of facts that another career has as its own (`isOthers`). `careersOfYear` leaves out what an entry holds of a
  career that has it itself.
- **A career that begins earlier than an older page kept it** (`Career.unwritten`): it has a new key, by its new first season,
  and `w`, the old one's key and mark (`Career.older`). It takes over the old entry's days and what that page had read; the old entry
  stays, as an older page would write it again, and a season both have counts once (`olderOf`). `test/unwritten.test.js`.
- **What it holds:** per career (manager and its first season's year and club: `yearSummary`'s key, so a copy of a
  career in another save counts once), each finished season (`<year>/<club>`) with the UTC day the page first saw it
  finished and its facts (club, league and place, trophies, record, biggest win and worst defeat, top scorer, player of
  the season, biggest signing and sale: `factsOf`, a few hundred bytes), and each running season with the day first
  seen. The facts are kept, not read again from the saves later: a finished season never changes, but its save can go
  (deleted, written over with an older copy, a career started again under the same name, a cloud save replaced), and
  December's story should still tell the season finished in March. Limits (`cleanLedger`): 200 careers, 1,500
  seasons, names of 60 characters; 1 MB in the cloud.
- **Light first, facts when the player opens** (review C96): the page's own looks never open a whole save beside the
  running game, on any device. A look records a new season with its day and what the light read has (year, club,
  league, place), marked `p: 1`. Its whole facts are filled (`fill`) when the player opens the year card (its careers,
  `mountYearCard` `onCareers`) or a Season review (its career, `mountReview` `onCareer`: only its seasons without facts
  are reviewed), which read the save anyway; the day stays the first seen. After a Season review it goes one season at a
  time and gives way to the page in between (`fillFrom`; the players of all the seasons in one pass, in slices of 12 ms,
  `Career.readPeople`): 30 seasons of a made-up save of 60,000 players held the page for 526 ms in one go before, 16 ms
  at most now. A change of account stops it; the seasons done stay in their account's ledger. A season whose save goes before that keeps
  only the light facts: `careersOfYear` gives it `partial: true` and `record: null`, `yearSummary` counts it as a season
  at its club (no trophies, signing or scorer of it). In a merge the earliest day wins, with whole facts from either
  side.
- **Cost:** the light read is `yearbook.js` `openLight`: `savepieces.js` `light()` reads the managers' finishes and jobs, the
  final tables of their leagues and the names a piece at a time in the Career diary's worker, and a `Career` without the
  save makes the seasons, places and marks of them, by the same code as Season review's (compared with a whole read,
  `openSeasons`, in lightread.test.js, and on 51 real saves with every manager of the game as a person: 31,122 seasons, no
  difference). A real save of 78 MB: 33 MB more memory at the most and 0.09 s, where the whole read took 63 MB and 0.18 s
  (Node; in the browser it is the worker's memory, given back when it ends). A reader that breaks off, or gives no answer
  in five minutes, says nothing of the save: the next look asks again. The Saved games row's check (`hasSeasonReview`)
  still reads those parts whole. The whole open (`openCareer`: also the player stats history, 10.8 MB compressed by 2011, and the
  fixtures) happens only when the player asks.
- **Facts read too early, or with a cup in the wrong season:** a season's whole facts are not the last word. A later whole
  read of the same season (same league and place, a record with at least as much in every column) adds what is new: the
  record, the trophies, a bigger win, defeat or fee; the players stay from the read that had them, and the day stays. A cup
  kept in the wrong season (read before `Career.trophies` was corrected, review C230) moves when the career is surely the
  same (its mark), every league match of the season is in the save (`review().full`), the records are equal, and the
  season before or after at the same club gains the cup by it (or the next one along seasons in a row that had it), one
  gain for one cup; else it stays. A cup kept twice (the season before or after has it by today's rule) goes from the season
  that did not have it, when besides that the save places every final of the club in that cup in those years by a match of its
  own (`Career.unplaced`; review C259). `v` on an entry: the cups moved away from it. `t` on an entry: 2, its trophies are placed by
  that rule; 1, read since, but not surely. A page or server from before drops `t` and `v`; the merge with it settles. `fillFrom`
  reads a kept season again only when it has no `t`, or the save now has more of its matches (`wantsRead`, `gamesOf`).
- **Two halves of a season** (Season review, "A league with two tables a season"): the first half keeps the key
  `<year>/<club>`, the second has `<year>/<club>/2` when the first is the manager's too (one who came in January keeps the
  plain key). A page from before 23 December 2026 has one entry, December's finish with all matches of that calendar year.
  A whole read of the half in full, in a career surely the same, puts `h: 1` or `2` on the entry and wins over one without
  (`halved`): the half's record and matches; the day and the players' facts stay; the cups move as above, or stay where no
  season gains them. A second half found later counts no later than the seasons after it (`dayFor`). A page or server
  from before keeps both entries and drops `h`; the merge with it settles. The year story counts both halves as one season.
- **When it looks** (`createYearLedger`): 20 seconds after the game starts (the saves are readable then), 30 seconds
  after the last save (`soon()`, from the saves' watcher in loader.js: a debounce, each save moves it, review C97), and
  when the year card opens. Every look first waits while the game writes a save (breadcrumb.js `crumbs.saving()`, the
  engine's `rt_web_saving`; checked every 2 s, for 5 minutes at most, then it waits for the next look). A look skips
  each save whose size and time it has seen (this browser's own list, never sent); a changed save is read light only.
  One look at a time.
- **Where:** in this browser, localStorage `cm0102-year-ledger` (with the page's other small records; it survives
  reloads; clearing the browser's data for the site, or a private window, starts it again from that day: the seasons
  then in the saves are seen that day, or the day the save was last written, below). For an account with Cloud Saves also in the cloud: `GET`/`PUT /api/yearledger`
  (cloud.mjs, `yearledger/<sub>.json`, `{ ledger }`, checked with `cleanLedger`), written by the store only over the
  version last read (`x-base-etag` passed on as If-Match, or If-None-Match: * for the first; a 412 is a 409 to the page,
  which reads and merges again, 3 rounds), so two devices writing at once cannot drop each other's seasons.
- **One ledger per account** (the owner's asks of 10 December 2026): in the browser under `cm0102-year-ledger:<id>`
  (`/api/me` `user.id`, the first 16 hex of SHA-256 of `cm0102-account:<sub>`: never the email), a guest's under
  `cm0102-year-ledger`. They are never merged: on a shared browser the first account to sign in may be someone else's,
  and an account's ledger records the saves it sees from its first look anyway (a guest's seasons then get the day of
  that look, at worst a later year). A change of account (`setAccount`, from `account.onAccountChange` and the cloud's
  start) begins a new epoch: a look, read or write on its way under the account before is dropped when it comes back.
  Every request names the account the page means (`x-cm-account`); the server answers GET with its `account` and
  refuses a PUT for another (403), so a switch in another tab, whose cookie this tab's requests carry at once, never
  sends one account's ledger to the next. Each sync merges both
  ways (`mergeLedgers`): per season the earliest day wins, with its facts. It syncs when the cloud starts (and at a
  sign-in), and after a look that recorded something or after a sync that failed. Without Cloud Saves (signed out, or
  a plan without them: 403) only the browser's. It goes with the cloud saves (`dropCloudFiles`: the account's
  deletion, the end of Cloud Saves); an account whose only cloud file is its ledger loses it at cloudend's second look,
  an hour after the first, with no email (review C95). The browser's stays.
- **The day of a season** that a look finds new is the day its save file was last written, when that is before the look
  (`seenDay`): a save of December looked at first in January is December's. Never later than the look; a date before 2026
  or ahead of the clock is no real one, and the look's day counts. An imported save has the time of the import, one from
  Cloud Saves the time it was saved at. A merge keeps the earliest day, so this can move a season from the later year's
  story to the earlier one.
- **Brazil: a state championship and the national league in one year** (seasonrules.js; `was`, `older`). Every season that the
  page of 22 December shows keeps the key it has there, and the career its key too (`seasonKeyOf`, `identityOf`): a state
  championship of May 2002 that it kept as `2001/<club>` stays there. So nothing kept moves, that page finds its own, and no
  career is there twice. Only the facts have the right year (2002; `placed` and `rightPlaces` put a kept one's right). A
  state championship which that page left out has the key `<year>/<club>/s1`, and counts no later than the seasons after it
  (`dayFor`, in a merge too). A whole read of either league has `h: 3` and wins over that page's whole facts, which have the
  matches and cups of both leagues (`halved`); the cups go to the season they belong to. A page or server from before keeps every
  entry and drops `h`. The story counts one season per year and club, with the titles of both leagues.
  **Needs the owner before the main site:** a career in Brazil that began with a state championship shows one season fewer in
  "Your year": a manager with the state championship of May 2002 and the national league of December 2002 has 2 seasons today and 1 then.
- **An autumn half whose table isn't in the save yet** (from December to the summer; Argentina, Turkey's third level): the page
  of 22 December kept January to December as one season, so the spring's matches and title would be there twice. The half's own
  days take that entry's place (`h: 1`, `t: 1`) when the save still has every match that the entry counted (`sinceJanuary`,
  career.js review); otherwise the entry stays until the table comes. The same for a national league of Brazil that the save has
  not whole (`h: 3`). A half or a league of Brazil without `h` is asked for again at each Season review (`wantsRead`). In
  a career with no mark yet (its only finish is that autumn) only when the matches are the very same.
- **A state title that the older page had twice**, in the state championship and in the national league of that calendar year,
  goes from the national league once the state championship was read whole (`stateTitles`, for good: `v`).
- **Two entries with the same matches, neither with `t`** keep the titles of both when they merge, a won one over the same one lost.
- **Another place an older page gave a season** (`q` on an entry; career.js `wasPos`): Poland's autumn group, or December's
  place for a manager who came to an Argentine club in January. That page keeps the same season with the other place, so
  `mergeLedgers` takes an entry with the place `q` for the same season, with this one's place and the earliest day
  (`placed`), and the career stays one (review C274). A page or server from before drops `q`; this page puts it back. An entry with
  running seasons only, all of them in a career of that name that began earlier, is not counted beside it (Croatia).
- **Years:** a day belongs to its UTC year: a season seen on 31 December 23:59 UTC is that year's, at 1 January 00:00
  the next. The ledger began in 2026, so 2026 takes everything seen before 2027 ("before"); by 1 January 2027 every
  season a player has is recorded as before 2027.
- **For the story** (`claude/year-story`): `yearLedger.summaryFor(year)` (loader.js; `summaryOf(ledger, year)` in
  yearbook.js) gives `yearSummary`'s shape over the seasons first seen finished in that year (careers, seasons, running,
  clubs, trophies, signing, scorer); `careersOfYear(ledger, year)` (yearledger.js) gives those seasons' facts. This
  year's card is unchanged: it still reads the saves.
- **Privacy:** only what the card already reads, on the player's device or in their own cloud saves (privacy.html,
  "Your year card").
- Checks: `test/ledger-brazil.test.js` (Brazil's two leagues a year, beside the page of 22 December), `test/halves.test.js` (a league with two tables a season, in the review and the ledger, with the module of
  before beside it), `test/yearledger.test.js` (first-seen days, a copy and a second look add nothing, no whole open at a look,
  the facts filled from the card and a Season review, a season left light, the debounce, the wait while saving,
  kept across reloads, 31 December and 1 January, 2027 without 2026, the two devices' merge, the checks of a ledger,
  the sync with a 409 and a failure, one look after saves), `test/cloud.test.js` (the route: 409, checks, 401, 403,
  the page's own sync against the server, two PUTs on one version at once, two devices at once, another account's
  PUT, the account's deletion), the accounts kept apart and a sync of A coming back after the switch to B
  (`test/yearledger.test.js`), `test/cloudend.test.js` (a ledger alone, after
  Cloud Saves end).

## Tests

- `cd web && npm test`: the server lists and serves only the clean files, the season tables and the page, and refuses
  the rest; brotli and versioned caching; the stage script and the staged server; the save logic; the layout's
  arithmetic; the sign-in (state, PKCE, a token for another app or with no verified email is refused), the cookies, the
  cloud saves API (conflicts, limits, checks, account deletion) and the sync plan; Buy Me a Coffee's signatures and
  membership events (join, by email in any case, before the sign-in, cancel for the period's end, pause, a retry, a
  level without Cloud Saves, a test event, the account deletion); the pricing, terms, refunds and privacy pages; the save editor's model (the run code, Date.cpp dates, the ratings of
  0x544380 and 0x5442f0 and the bytes for them, a saved game read and written with only its staff and player tables
  changed); the data set editor's model (names, clubs, a move that keeps the squad lists packed, a new player with the
  tables after him moved, refusals that leave nothing behind). The editors were also checked on the real 3.9.68 files:
  an unchanged save writes back the same bytes; a data set with an edit and a new player loads through the loader's
  port (`src/cm3/database.c`) and passes `check_squad_lists`. The request signatures of `s3.mjs`
  were also checked against the examples of AWS's Signature Version 4 documentation and the AWS SDK's signer.
  `test/online.test.js`: online play's lobby and relay (`online.mjs`, its own app, `web/deploy/README.md`, "Online
  play's relay") and the host pass (`onlinepass.mjs`, `POST /api/online/host-pass`: Club Legends while the feature
  online-play is early or has no day yet, then Squad Player and higher): a game registers only with a pass, two for an
  account, heartbeat, expiry, a register again after a restart, join (version, password, the limit of wrong ones), the
  relay's channels, tickets that work once, Kick, a host that stops hosting, CORS and the WebSocket Origin for the site
  only, no address kept, no list even with open games, plain tickets for the desktop app (only for a game that allows
  them, never past the password), host away and resume (a phone host that switched apps: the friends stay, nothing is
  lost or doubled, and they go after 10 minutes), and the word lists the same as the PC lobby's
  (`server/src/filter.ts`).
  `test/addleagues.test.js`: adding leagues to a career (`addleagues.js`;
  docs/research/2026-12-23-add-leagues-tool.md), on an invented career: which nations it takes and why not, the parts it
  writes, and that a refusal leaves the saved game as it was.
- `node web/test/app-build.mjs [--again]`: the built Angular screens, both builds (above, "Angular screens"): no module of the
  page and no sample screen inside, no request to Google, hashed names; `--again` builds twice and compares the bytes.
- `NODE_PATH=$(npm root -g) node web/test/app-check.mjs [screenshot folder]`, after `node web/build-app.mjs --check`: the sample
  Angular screen in the page: nothing of Angular before a screen is opened, the focus, its keys and the game's, a menu and
  a question, the language, the account and early access, its look beside the page's own, quick and repeated openings, a
  phone, a file that does not come, an old tab after a deploy, and the background copy and a start without a connection.
  `--only=<part>` runs one part. `test/appscreens.test.js` has the crossings of opening, loading and closing without a browser.
- `NODE_PATH=$(npm root -g) node web/test/page-check.cjs`: the page at full size (placeholder files with the sizes of
  the manifest, 460 MB) and an Emscripten stand-in in place of the engine (`test/fake-emscripten.js`): the browser
  check, the engine a browser with and without JSPI gets, the load, a large game file the browser's cache refuses (at
  once, or after the first try's body broke: read into memory, no unhandled rejection), the Saved games panel, a second
  start from the browser's cache. Needs Playwright.
- `NODE_PATH=$(npm root -g) node web/test/setsync-check.cjs`: the data sets' cloud sync over the browser's real storage: a tab
  closed before the files are stored, no room, half of the files stored, no connection; the newer one is never lost.
- `NODE_PATH=$(npm root -g) node web/test/vault-keep-check.cjs`: the version before of a save stays in the storage until the
  new one is whole there (The version before stays, above); `BROWSER=firefox` or `webkit` for another browser.
- `NODE_PATH=$(npm root -g) node web/test/keptread-check.mjs [seconds]`: a kept save read again and again by the page, a worker and the
  page before the game runs, and starts with reloads in the same tab, each as the browser collects the read before: the tab
  lives. A replaced and a removed save give their room back, also with a tab open that read them for the year story. A part's file gone
  or cut short, in both of Chromium's storage forms: named at the start, never read as whole.
- `NODE_PATH=$(npm root -g) node web/test/vault-check.cjs`: the vault alone in Chromium, with a real IndexedDB and a
  small file system (seconds): a save read in pieces, never more than 4 MB from the storage at once.
- `NODE_PATH=$(npm root -g) node web/test/gonesaves-check.mjs [folder]`: the saves that the browser deleted: the card at the next visit
  and in the open page, a full disk that keeps the storage shut, how to keep the saves behind the ⓘ of Saved games. In a folder: its pictures.
- `NODE_PATH=$(npm root -g) node web/test/info-check.mjs [folder] [language]`: the ⓘ with a mouse, the keyboard and a finger, on a computer, a small
  phone both ways up and with Cloud Saves, and what Saved games says behind it. In a folder: its pictures, in a language.
- `NODE_PATH=$(npm root -g) node web/test/lowdisk-check.cjs`: what Chromium itself deletes on a disk that runs low, with and without a
  bookmark, and what the next visit says. Linux, root or sudo; about 7 minutes; not in CI.
- `NODE_PATH=$(npm root -g) node web/test/notkept-check.mjs [folder]`: a save the browser does not keep, with Chromium's own
  setting that blocks a site's data (the whole Chromium, `channel: 'chromium'`: the headless shell ignores the setting) and
  with a full storage: the start box, the card and its download, Saved games, Restart Game, Cloud Saves, and the start of
  the old address; and without the vault, a write of the folder in the middle of the game's save, and an engine that stops in one.
- `NODE_PATH=$(npm root -g) node web/test/cloud-check.mjs`: the accounts and cloud saves in Chromium, with stand-ins of
  Google, the S3 store (`test/fakes.mjs`, which checks every request's signature as S3 does) and the
  engine: the plans in the start box, the sign-in from the start box and from a small window while the game runs, the
  saves of the cloud before the game starts, a save going up, Remove, a save changed on two devices, a second device,
  sign-out, a free account's plans on a server that sells nothing (no payment script loads), and one
  that joins as a Buy Me a Coffee member in another tab (webhook, Cloud Saves on by themselves, Your membership).
  Needs Playwright.
- `CM_VIDEO_SAVE=<a .sav> NODE_PATH=$(npm root -g) node web/test/make-videos.mjs <folder> [editor|app]`: the two
  how-to videos for players, `editor.mp4` (Saved games, Edit, a search, a change, Save; Play, and the player in
  the game's Find with his new Pace; the Editor button, a new data set, Databases, Use) and `app.mp4` (the start; the
  game's main menu; Saved games: Upload, Download, Download all, Play, and the game where it was left; Game Options,
  Save Game; the Tactics tab; the Databases tab: Get a database from the library, Use; Full screen, Cloud Saves, Help,
  Add to Home Screen), 1920x1080 H.264. The page is recorded in Chromium (1280x800) on a real site, `CM_VIDEO_SITE`
  (default `https://cm0102-web.fly.dev`; or a local server with the game's files), with the real engine, so the game's
  own screens are in them; each film starts in a new browser profile. The page's scripts (`web/*.js`) come from this
  checkout (the service worker off), so a change to the page is in the films before it is deployed. `CM_VIDEO_SAVE` is a save of the real game,
  Juventus in 2001/02 (a new game with Italy, Juventus taken, saved on its first day): the films upload it. The waits
  (the game files' download, the game starting and its Game Settings, a save loading) are recorded but cut out of the
  capture. The game's own buttons are pressed at places in its 1280x800 picture (`AT` in the script), held 150 ms as a
  hand would. Each step's words and the box it points at go into a log, and `test/videos-compose.mjs` makes a
  HyperFrames project of it (`<folder>/<name>-project/`, the skill in `.claude/skills/hyperframes`): a title card, the
  capture in a frame with a caption under it for each step and a zoom on a small target, an end card; then renders it
  with the HyperFrames CLI (npm, pinned, its telemetry off). The music is a take of "Matchday Manager", a Suno track made for the films, in
  `test/video-music/` (one take for each film; its README says what the files are): it plays under the film from its
  start, at 0.6 (about -18 LUFS for a track mastered at -13.5), faded out over the end card's last 4 s.
  `CM_VIDEO_MUSIC` (or `CM_VIDEO_MUSIC_APP`, `CM_VIDEO_MUSIC_EDITOR`) names another file, or `none`. `node
  web/test/videos-music.mjs <folder> [editor|app]` makes the films again from their projects with the music, without a
  new recording. Make them again after the page changes.
  The online films (online play, 15 December 2026: a player asked "What do I click? Or my mate? Does he have to use
  Bosman?"): `NODE_USE_ENV_PROXY=1 CM_VIDEO_SHOTS=<folder> NODE_PATH=$(npm root -g) node web/test/make-videos.mjs
  <folder> online` makes `online-host.mp4` (Network Play, Start Network Game, a new game; the Online window's Host a game
  with Copy link and Share; "Friends on the PC game may join"; keep the tab open),
  `online-join.mp4` (a friend in the browser: the invite link, Start the game, the game joins by itself) and
  `online-pc.mp4` (a friend on the standard PC game, 3.9.68: the download on the join page, "Windows protected your PC",
  CM01/02.app Link, the game's Network Play, Join Network Game), each 1 to 2 minutes, no CM_VIDEO_SAVE needed. They are recorded on `test/video-site.mjs`, a
  local mirror of the live site (`CM_VIDEO_UPSTREAM`, default `https://cm0102.app`): the page, the engine and the game
  files are the live site's (kept in `$TMPDIR/cm0102-video-mirror`, 490 MB, so a second run does not download them
  again), the lobby and relay are a local `online.mjs` and the host a Club Legend of its own: hosting needs a member's
  host pass, and the film maker has no account. So the game code is the film's own, and the game ends with the host's
  film (the friends' films are recorded while the host's game is open, and cut from it; the renders wait until the game
  has ended). The installer's pictures (`CM_VIDEO_SHOTS`: the artifact `link-installer-shots` of the workflow
  "CM01/02.app Link installer pictures", unzipped; `desktop/ci/installer-shots.ps1`) are real; CM01/02.app Link's window is the real
  `desktop/ui` in Chromium with its commands faked (as `tests/online/link_ui_check.mjs`); the 3.9.68 menus are drawn
  and marked "Drawn for this film: not a screenshot of 3.9.68". `online-host`, `online-join` or `online-pc` as the last
  argument make one film (`online-pc` alone plays no game and shows the glossary's example code). Each run takes about
  15 minutes (the renders most of it).
- `NODE_PATH=$(npm root -g) node web/test/screens.mjs <folder> [code]` (after `node web/build-app.mjs --check`): every screen of the page on a laptop
  (1280x800), a phone (an iPhone 13) and a phone held sideways, for a review of the look: the start, the tour, the bar
  over the game, Saved games and its three tabs, Squad Hub (a save, its Scout, a player, its start), the account, Help,
  Send to the developer, the legal pages and the admin page. With a language code, the page in it. It fails when a
  label, a tab, a dialog button or the tour card is cut or leaves the window, and when a button's text is off its
  middle or the items of a row (a flex or grid line: a label and its box) are not level.
- `NODE_PATH=$(npm root -g) node web/test/tour-check.mjs`: the first-visit tour on a laptop, a phone upright and
  sideways: its steps (no Membership step), the cards beside their buttons and over none, Escape.
  It also starts the page in browsers that refuse its data, where reading localStorage, indexedDB or
  navigator.serviceWorker itself throws.
- `NODE_PATH=$(npm root -g) node web/test/myreports-check.mjs [folder]`: Your reports in Help: locked signed out and below
  Club Legend, a Club Legend's list with each state, gone at sign-out, a browser's own once it is open to everyone.
- `NODE_PATH=$(npm root -g) node web/test/reportlimit-check.mjs [folder]`: the 21st sent report of a day: the message, and
  what the player wrote there after a reload and sent the next day.
- `NODE_PATH=$(npm root -g) node web/test/whatsnew-check.mjs [folder]`: What's new and the order at the start: a new
  player (no panel, the cards one at a time, then the tour), a returning player (the panel before the start box, then
  the cards), a release seen, signed in (the account's seen state), a Club Legend's New for you and Show me, Help's
  What's new, and a phone: never two cards at once, none before the game or over the panel or the tour.
- `NODE_PATH=$(npm root -g) node web/test/settings-check.mjs`: Settings: the gear and Account open their tabs, Language,
  Colours and Statistics in Options and not in Help, the game's rows from the engine and a change sent to it, and on a
  narrow phone Help, Colours landing on the choice, or on the access line for a player without early access.
- `NODE_PATH=$(npm root -g) node web/test/backgrounds-check.mjs`: Backgrounds: a set chosen and written at the start, a
  start that does not wait, a Club Legend's own picture to and from the cloud (two accounts, deletions on another
  device), the line for everyone else, the locked line while early.
- `NODE_PATH=$(npm root -g) node web/test/i18n-check.mjs`: the languages: `?lang=`, the browser's, Settings' choice with a
  dialog open, and the sweep (a stand-in table marks every text; any English left outside the marks in the start box,
  the bar, the tour, Saved games, Account, Settings, Help, the toasts, a refused upload and the Scout fails); a server with no
  library. The skill `web-checks` says which check to run for which change.
- `NODE_PATH=$(npm root -g) node web/test/editor-check.mjs`: the editors in Chromium, with a small saved game and a small
  data set in the game's formats (`test/fakes.mjs`). The save editor on a computer and a phone: Edit, search, change,
  a change that counts when its field is left, a rating out of reach, the colours, Save shown after a change, Save,
  the backup, a file that is not a full save. The data set editor: a name refused,
  New data set, an edit with a move to another club, Add a player, an unknown club refused, Save, Delete; the Data sets
  of Saved games: Use (through settings.txt and through the runtime call), Download, Upload of a zip and of the 20
  files, Delete. The cloud check adds a data set uploaded on one device that comes to the other.
- `NODE_PATH=$(npm root -g) node web/test/savesroom-check.mjs [screenshot folder] [--measure]`: the room of the list in Saved games on a
  phone, sideways and upright, under every message, in ten languages; the messages' folding.
- `NODE_PATH=$(npm root -g) node web/test/noroom-check.mjs [screenshot folder]`: a save of the cloud that finds no room in this browser: fetched
  once however often the player looks at another tab, its message, its line in Saved games (a phone, ten languages), Try again. The sync itself:
  `test/noroom.test.js`; on a disk that is really full: `ONLY=down` of `smalldisk-check.cjs`.
- `NODE_PATH=$(npm root -g) node web/test/userfiles-check.mjs [screenshot folder]`: the tabs Training, Searches and
  Printouts of Saved games (early access `user-files`): the seven tabs, Saves first; each list, Upload with its refusals and
  a search's password, Download, Delete; Download all's three folders; a zip's training/ through Upload a save; the
  locked line (signed in and signed out), the open tabs without the badge; a phone in English and French.
- `NODE_PATH=$(npm root -g) node web/test/install-check.mjs [screenshot folder]` (after `node web/build-app.mjs --check`): Install
  the game in Help and the browser tip on phones and computers, who sees the locked line, the browser's question, each
  browser's steps with the saves first, no English outside the tables and the sheet in four languages on a phone, and the
  icon's shortcuts (signed out, without a connection, beside a game in this or another tab). `test/install-site.mjs` is
  its page; `test/install-shots.mjs` makes the picture of `docs/shots/install-app`; units: `test/install.test.js`,
  `app/src/install/install.spec.ts`.
- `NODE_PATH=$(npm root -g) node web/test/progress-check.mjs` (after `node web/build-app.mjs --check`): the tab Progress on
  saves made in the game's layout: the pair, a player opened by the keyboard and by a tap, who joined and left, another club, two
  games told apart, one save only, the locked line, no save written, a phone in four languages and no English in another one.
- `node web/test/oldbrowsers-check.mjs --install <folder>` once, then `NODE_PATH=$(npm root -g) node
  web/test/oldbrowsers-check.mjs <folder>`: each Angular screen in Chrome 109 and Firefox 115, the oldest we hold to. A new
  screen gets a case there, or the check fails.
- `NODE_PATH=$(npm root -g) node web/test/screen-dump.mjs <review|hub> <file>`, and later the same with `--against`: all that a
  player sees and can press in a window, by level, early access, device and with or without a game, before and after it
  moves to Angular. Not in CI: it compares two versions.
- `NODE_PATH=$(npm root -g) node web/test/planner-check.mjs [screenshot folder]` (after `node web/build-app.mjs --check`): the
  Squad planner with a made-up squad: the badge, the signs, the gaps, a player's form and a change not saved yet, the
  reserves, the keyboard; the locked line, the invitation of Membership; Show attributes as: Hidden; a manager without a
  club; a phone; no English outside the tables, and four languages on a phone.
- `NODE_PATH=$(npm root -g) node web/test/tabs-check.mjs [screenshot folder]` (after `node web/build-app.mjs --check`): the rows of
  tabs of Squad Hub, a player's form, Saved games, Online and Settings: no tab moves when another is chosen, no name is cut or out of line, on a
  laptop and a phone, in every language, with a font whose bold is wider (`test/tabs.mjs`; careers-check.mjs asks the same of a career's
  two tabs, planner-check.mjs of the Planner's first opening). On a phone Squad Hub's row is wider than the window and scrolls: the side with
  more fades (editor.js moreTabs), and with each tab chosen the one beside it is in sight, at 390 and 360 px.
- `NODE_PATH=$(npm root -g) node web/test/hub-look-check.mjs [screenshot folder]` (after the same build; `LANGS=es,pt` for some languages): how Squad
  Hub fits its words in ten languages, on two phones and a laptop: the head in two lines at most and a data set's short name in one, a
  player's Fitness, the labels of Create player, and what is said beside a list with nobody chosen.
- `NODE_PATH=$(npm root -g) node web/test/unavailable-check.mjs [screenshot folder]` (after `node web/build-app.mjs --check`): the
  Planner's view Injuries and bans with a made-up save: the four states of its early access, both clubs' lists, two managers and the one chosen
  in the Scout, the arrow keys, an iPhone in English, German and French, a data set without the tab. Units:
  `test/unavailable.test.js` (the reader), `app/src/hub/hub-unavailable.spec.ts` (the screen).
- `NODE_PATH=$(npm root -g) node web/test/addleagues-check.mjs [screenshot folder]` (after `node web/build-app.mjs --check`): Add
  leagues to a career, with a small invented career (`test/addleagues-career.mjs`) and stand-ins for the engine's worker and
  the merge's: Squad Hub's part, who sees the locked line, the countries, the new save beside the old one (which stays the
  same to the byte), what was added and what waits, the new save opened in Squad Hub, a save that fails a check, one that the
  browser does not keep and its download, Stop and Close, a career that can take none, a browser it was not measured
  in. Units: `test/addleagues.test.js`, `test/leaguesmerge.test.js`, `test/leaguesrun.test.js`, `app/src/leagues/leagues.spec.ts`.
- `NODE_PATH=$(npm root -g) node web/test/loading-check.mjs` (after `node web/build-app.mjs --check`): the trophies' pictures two
  seconds late, in Careers, a career, its picture to share and Season review, on a laptop and a phone: no frame has the words,
  nothing moves when they come, one sign after 300 ms; with the file failing, the words, and at the next opening another try; with an answer
  that never ends, the words after eight seconds and a picture that can be saved; a career without a trophy waits for nothing;
  a press on Save picture meanwhile is kept.
  Then each screen's own files a second late (Careers, Season review, Install, Squad Hub, a save, a data set, a player, each tab): nothing for 300 ms,
  then the ring until the screen stands, no other words in its place, and no line of words that blinks or moves it.
- `NODE_PATH=$(npm root -g) node web/test/careers-check.mjs` (after `node web/build-app.mjs --check`): the tab Careers with
  made-up careers: the badge, the locked line with nothing asked of the server, a guest, the seasons and the hall of fame,
  a note kept through Escape and a reload, versions, removing; a save of three seasons read, its Season review, and the career
  after the save is deleted; two clubs in one season, and the two halves of one; a season still without its final table; an iPhone that asks before the heavy read, and what Delete of a save
  says before and after it; no room for a note, a save that can't be read brought back; Delete account at the start box, in a
  tab beside the game and after a failed start; forty careers and sixty seasons, in German too.
- `NODE_PATH=$(npm root -g) node web/test/timeline-check.mjs [folder]` (the same build): the timeline in Season review and in Careers, its
  Review and the way back, the PDF read back and the picture opened, Share, a slow file while the manager changes or the window closes, one season and forty with long names on a laptop and a phone both ways, the
  plain list before its day, and nothing of it while not released.
- `NODE_PATH=$(npm root -g) node web/test/careers-account-check.mjs` (the same build): the diary in the account, with the
  real server and the stand-ins of Google and the store: a career and its notes between a computer and a phone, Delete
  account with the phone still open and writing, and the same Google account made anew.
- `NODE_PATH=$(npm root -g) node web/test/review-check.mjs [screenshot folder]`: Season review on a laptop and a phone:
  a save's row (Play, Season review, Download, ⋯, one height on one line), the dimmed button of a save with no finished
  season and its line, the ⋯ menu and Escape, the seasons, a season's review, its picture (1200 x 675), the way back at the top from
  each of its three entries (on a computer, a narrow phone and a phone on its side), a picture still
  being made when the window closes or another account signs in (nothing is downloaded; `test/sharing-left.test.js` has
  every such case), Squad Hub's
  button; both halves of a league with two tables a season; the locked line for a player who has it not yet, and a Club
  Legend's badge.
- `NODE_PATH=$(npm root -g) node web/test/release-check.mjs [screenshot folder]`: every key of `features.js` in Chromium: with it not released and
  everything else open, nothing of it shows; released, it is there with no reload. Then all of them at once on a laptop and an iPhone, and an
  admin's Not released badges. After a build (`node web/build-app.mjs --check`).
- `NODE_PATH=$(npm root -g) node web/test/mainsite-check.mjs [folder]`: the day a new version comes to the main site. The real server over a store
  as the version before left it, with real accounts (signed out, free, Squad Player, Club Legend, admin, tester), in the Christmas week and after it. No window,
  text, hint, What's new, answer of the server or note in the browser names a feature that waits (every key not in `RELEASED_BEFORE`; how else a
  feature can be named is in its `WORDS`); an admin and a tester have all; the days of the others stay; then releases, a wave and taking back, each at the next load. After a build.
- `NODE_PATH=$(npm root -g) node web/test/tester-check.mjs [screenshot folder]`: the tester's role ("Testers"): given and taken back on the
  person's card, on a laptop and a phone; what the tester's page has, with and without a paid membership; Admin shut to them.
- `NODE_PATH=$(npm root -g) node web/test/adminearly-check.mjs [screenshot folder]`: the admin page's Early access tab against the server, on a laptop
  and a phone upright and on its side: release, days, a wave, half a feature, take back, two admins at once, the preview's page.
- `NODE_PATH=$(npm root -g) node web/test/early-check.mjs [screenshot folder]`: levels and early access in Chromium on
  the demo site: People's levels (paid, a gift and both), Give Club Legend and Take back, the level chips, Members'
  levels and an unknown one, the Early access tab and Open now, the library form's day, the Overview split; then a free
  player's locked database (its day, no Get), unlocked without a reload when the player becomes a Club Legend (the
  badge, Get), and the account dialog's level.
- `NODE_PATH=$(npm root -g) node web/test/previewplayers-check.mjs [screenshot folder]`: the preview for every signed-in
  player: signed out, a player and an admin; the box, signing in at it, the notice once and in Help and on a phone in ten
  languages, nothing of an admin's for the player, and shut again for admins only.
- `NODE_PATH=$(npm root -g) node web/test/packed-check.mjs [folder of the old browsers]`: a file packed as the game files are (a window of 16 MB)
  comes out to the byte, from the server and from the page's cache.
- `NODE_PATH=$(npm root -g) node web/test/end-check.mjs`: the end of the game after a save it refused (the runtime's
  box, then the original's "Setup..cpp 1044" of Restore Saved Game): the page says the save cannot be loaded and what
  to do (`endtext.js`), with Start again and no error report or Send to the developer (it is no error to look at:
`fail(…, { quiet })`); another error box before the end keeps "an error of its own", its report and that button. The stand-in engine ends with
  given log lines (`window.__fakeEnd`). As the Asyncify engine (`window.__asyncify`, which Firefox and every browser without JSPI
  gets): a stop and an abort say "The game stopped", with Send to the developer and one report; Exit Game says "The game
  ended", with none. `BROWSER=firefox` or `webkit` (the full run has all three).
- `NODE_PATH=$(npm root -g) node web/test/draw-check.mjs [screenshot folder]`: the monthly draw: the card signed out and
  in, Join (no Italy, both boxes needed), Account's line, the admin's Draw tab and Draw now, the winner's email, card
  (once) and level, Paused, the rules page.
- `NODE_PATH=$(npm root -g) node web/test/move-check.mjs [screenshot folder]`: the move to a new address, with one
  server at two addresses (127.0.0.1 the old, localhost the new): the card, Move my saves (saves, older copies, a save
  in three parts, a data set and its notes, tactics, the page's choices), the old copies kept and the move remembered,
  a second move that leaves what is the same and names a changed save "(moved)", ?move=1 with no old page, and four
  months on the old address with the card only.
- `NODE_PATH=$(npm root -g) node web/test/scout-check.mjs [screenshot folder]`: the Scout in Chromium on a saved game
  of ten players, with `/api/me` played by Playwright: a free player (3 matches, the rest held back and nowhere in the
  page, the invitation that opens the Account dialog), a filter, a match opened (and Back on a phone), a member (every
  match, and offline the kept answer), signed out (Sign in), and no Scout on a data set. `test/scout.test.js` has the
  filters, the access and the free cut, and a save of 60,000 players.
- `NODE_PATH=$(npm root -g) node web/test/typed-check.mjs [part of a form's name]`: what is typed in a form of Squad Hub is in the
  file, whatever is pressed next. A club's form, the staff's and a player's (of a saved game, on loan, of a data set, a new one),
  in each tab: a value typed into each kind of box, then at once each kind of other control, and what is around the form (another
  tab, another row, Enter, Undo changes, Save, Close); by click, by tap on a phone, and with the focus staying in the box. The
  tables of the written file are compared with what `savedit.js` or `dataset.js` makes of the same two changes. Create club too: its
  size and each detail, then another one, a step, Enter, another tab, Make the squad or Apply the details. After
  `node web/build-app.mjs --check`; about nine minutes.
- `NODE_PATH=$(npm root -g) node web/test/sdl-check.mjs <probe folder>`: the page against the real SDL browser
  backend. The probe (`test/sdlprobe.c`) opens its window and renderer as the runtime does and prints what SDL tells
  it. The check covers the layout (no bars, the screen's own pixels, a resized window, classic mode, full screen), the
  mouse, the wheel and the keys, every touch gesture, the on-screen keyboard with a text entry, the Working sign, the
  question before leaving, and a start without a connection. Build the probe first:
  `web/test/build-probe.sh <SDL2 source folder> <probe folder>` (an unpacked SDL2 release of libsdl.org, and `emcc`
  on the PATH). Needs Playwright.

- `NODE_PATH=$(npm root -g) node web/test/crashreport-check.mjs`: Chrome's crash reports reach this server. The real
  server behind a local https address (openssl makes a certificate of a day), the game's page in Playwright's full
  Chromium (`channel: 'chromium'`: the headless shell sends no reports; `--short-reporting-delay`), then its renderer
  crashed three ways: `Page.crash` (reason none), its own renderer processes killed with SIGKILL as a system does
  (reason none; only this browser's, from `SystemInfo.getProcessInfo`), and the JavaScript heap run out (reason `oom`).
  Each must arrive at `POST /api/crash` with its reason, visibility and engine. About a minute; in no CI. It passed on
  18 December 2026 (Chromium 158, Linux): so a missing crash report under a sudden stop is not this server's doing.
- `NODE_PATH=$(npm root -g) node web/test/lastclose-check.mjs [part of a case's name]`: how a visit ended, as the next
  visit tells it: a real Chromium with an Android phone's emulation and the stand-in engine, ended in eleven ways (a
  reload, the tab closed, killed on screen, in the background, frozen, back from it, back with the note's database closed
  by the browser, and the whole browser killed on screen,
  0.3 s and 15 s after it went to the background, and after the tab closed). About 30 s; in CI.
- `NODE_PATH=$(npm root -g) node web/test/stopsave-check.mjs [folder for pictures]`: the newest save after a stop: a tab that
  really dies, what the next start says and when it says nothing, early access, the keyboard, ten languages on a phone. About a minute; in CI.
- `NODE_PATH=$(npm root -g) node web/test/memory-check.mjs <build-web folder> <game folder> [--days n] [--changing-rules]
  [--all-leagues] [--asyncify] [--out <folder>]`: the engine's memory with the real engine ("The engine's memory"):
  the page's check in a Worker, 896 MB when the engine is made and in a new game, its own data below the game stack,
  then n game days on holiday (the game saves itself and ends), with the memory and what each region holds at each
  moment. `--host-full`: only that a block too large for the engine's own region stops the game with its message.
  `--desktop-layout`: the same run for an engine with the layout of 0.8.1 (its 1,920 MB), for the numbers before and
  for a save to compare (`tests/smoke/smoke_run.py` `moved_compare`). It needs the game files, so it runs in no CI.
  `--firefox`: in Playwright's Firefox (`PLAYWRIGHT_BROWSERS_PATH=<folder with firefox>`), with the times of the start,
  the new game and the holiday printed: the two builds' speed in Firefox.
- `PLAYWRIGHT_BROWSERS_PATH=<folder with webkit> NODE_PATH=$(npm root -g) node web/test/upload-memory-check.mjs [--mb n]
  [--chromium [--private]]`: in WebKit, the upload step of Saved games (sortUpload, storeUploadedSave, a vault) on a picked save of
  646 MB, as `.sav`, `.zip` and `.sav.gz`, each in a browser of its own; it passes when each is stored whole, the log
  says each step, and the tab's process (its peak in /proc) grows by less than 200 MB. Linux, about a minute and 2 GB of
  disk; WebKit needs its system libraries (`playwright install-deps webkit`). In no CI.
- `NODE_PATH=$(npm root -g) node web/test/visitend-real-check.mjs <build-web folder> <game folder> [--asyncify] [--all-leagues]`: what
  the page tells of a visit's end (leagues, season, data set) with the real engine, over a new game and a reload (a minute; every
  league five). After a change of `visitend.js`, of the build's link settings or of the engine's layout. In no CI.
- `PLAYWRIGHT_BROWSERS_PATH=<folder with webkit> NODE_PATH=$(npm root -g) node web/test/webkit-collect-check.mjs`: in
  WebKit with an iPhone's address space, a test page makes a memory of the engine's size and is loaded again 60 times:
  once with one try, as before (it is refused in most runs), once with the page's `makeEngine` (never). And
  `web/test/reload-memory-check.mjs <build-web folder> <game folder>`: the real page and engine over reloads, with
  WebKit's own count of memory (what the pages before left, and that a collection frees all of it). Both need
  Playwright's WebKit (`docs/web-port/ios-reload-memory.md`, Checks) and run in no CI.
- `web/test/webkit-process-check.mjs` (the same WebKit): which process a page lands in after `window.open`, a reload
  and the hop.
  Needs Playwright.

`node web/test/run-all.mjs` runs them: the unit tests, the Angular ones and every browser check that needs no game files,
with the native and the Link tests when a change touches those (the head of the file says how; the list with each check's time
is `test/checks.mjs`). GitHub runs none by itself: the workflows are started by hand, in an emergency.

`RECOMP_GUARD=1` is a test switch of the native game (macOS, Linux): the guest memory that the browser build keeps for
itself (`rt_layout.h` `RT_HOST_FROM` to `RT_HOST_TO`: 0x21000000 to 0x60000000 in a desktop build, the browser's
range up to 0.8.1; 0x01000000 to 0x10000000 in a build with `-DCM0102_COMPACT_LAYOUT=ON`, the browser's range now)
and the memory past the heap's top, which the browser does not have, fault there
too. A stray pointer that only breaks the browser game ("memory access out of bounds") then stops the native game at
the access, with `recomp: guard: an access to guest …` in the log and the stack under gdb. Run a season jump with it
(`docs/TESTING.md`, "Memory and big saves").

## Not yet

- The server hands out the base game, plus the databases the admin puts in the library (Saved games, Databases).
  The season databases of the desktop downloads (`Seasons/*.zip`) are not on it unless the admin adds them.
- The engine runs on the page's main thread. The concept design moves it to a Web Worker, with the new screens
  beside it.
- The touch and keyboard parts are checked in a desktop browser that plays a touch device, with the real SDL
  backend, not on an iPad itself: the device's own keyboard and Safari can still differ.
- The Asyncify engine (Other browsers) is checked with the stand-in engine only: a real build of it, its size and speed,
  and its memory on a real iPad are still to try.

## One area each (the owner, 16 December 2026, "all"; `test/uiarea.test.js`)

- **Settings and Account** are one dialog (`#account`) with two views: the bar's Account button opens the Account view
  (title Account, no tabs); the gear opens Settings (Options, Patches, Backgrounds; no Account tab). `data-view` on the
  dialog (settings.js `show`, account.js `selectTab`) decides; `account.open()` from anywhere opens the Account view.
- **Help's Membership** is one line with a link to Account and a Privacy link; Account holds the plans and the buying.
- Bar and Online: see "The host's invite"; Cloud and Databases: above.
