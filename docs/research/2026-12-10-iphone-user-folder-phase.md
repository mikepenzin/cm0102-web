# The iPhone loop in "user folder" (10 December 2026)

The evidence (orchestrator, from the owner's screen recording): Firefox for iOS (WebKit), the preview at f6278214,
`?engine=asyncify` (engine version mxhaetog). The tab reloads itself in a loop. Each new visit says the last one stopped
"while starting the engine", and gives its download breadcrumb: "phase user folder, 467.5 MB of 467.5 MB, 764 of 764
files, 2 connections, trial compile skipped", taken 2 s before the new visit read it. The game files are all in the
cache ("764 files in 0.5 s: 468 MB from this browser"). No report reaches the server: on the preview the statistics are
opt-in (stats.js `report` sends only once the player has answered the question), and a fresh profile has not answered it.

Findings only: no code is changed on this branch.

## What runs between "files install" and "engine main" (Asyncify engine, game files read from the cache)

The order is Emscripten's (the engine's script, `run()`): the wasm is instantiated first (phase "engine load"), then
`preRun`, then the page waits for its run dependencies, and then `onRuntimeInitialized` (phase "engine main"). Then the
page calls main, and the runtime's `rt_web_memory` (src/recomp_rt/host/web.c) grows the memory to 1,856 MB.

1. **Instantiate (phase "engine load", before preRun).** `vault.instantiate` (web/vault.js) compiles and instantiates
   the 58 MB engine. It is hooked only when the engine gives the page its `Asyncify` (web/web.cmake, since 906f24c of
   8 December 19:21). The engine's own 768 MB memory (`-sINITIAL_MEMORY`) is made here. Only the host's data and stack,
   from 0x21000000, are written into it.
2. **preRun, all in one go (web/loader.js `runEngine`):**
   - "files install": `install()`. When hooked, the large game files (over 64 KB) become placeholders that read from
     the cache when the game opens them; nothing big is read. When not hooked, `bringIn(files)` starts reading every
     large game file whole into memory (467 MB: language.ldb 204 MB and the rest). `bringIn` is asynchronous, and
     preRun goes straight on to the next step. So **a stop while those files come in is recorded as phase "user folder"
     too**: the breadcrumb cannot tell the two apart.
   - The user folder is mounted (IDBFS on /user). The breadcrumb then says "user folder".
3. **"user folder" (asynchronous, `prepareVault` → `FS.syncfs(true)` → `finishVault` → cloud → options):**
   - `prepareVault(hooked && !asyncify)` is always false on Asyncify. It opens the vault in restore mode (one IndexedDB
     open).
   - `FS.syncfs(true, …)` is Emscripten's IDBFS populate: **every file of the stored user folder is read whole from
     IndexedDB into memory** (MEMFS). The Asyncify engine has no saves vault (web/README.md, Other browsers), so every
     save, older copy and data set the folder holds comes in here. For the owner that can be several saves of about
     450 MB each.
   - `finishVault` (restore mode): `vault.materialize()` reads every file left in the vault (saves a JSPI visit of the
     same browser stored there) whole into memory as well. It then stores them in the user folder and empties the vault.
   - Cloud saves, for a signed-in member (the owner is signed in: the preview is for admins). The cloud list comes
     first; then each download starts with `onStep`, which changes the visit's step to "getting … from the cloud" and
     names the file (`cloudFile`). The loop's step is still "starting the engine", so **the stop came before any cloud
     download began**.
   - Then backups, options, sizes; `folderIn()`; the run dependency goes, and Emscripten calls `onRuntimeInitialized`.
4. "engine main": the game's main. Its first act is `rt_web_memory`, which grows the memory from 768 MB to 1,856 MB.
   The loop never gets there.

## Peak memory in the phase (estimate)

- The engine: 768 MB of WebAssembly memory, mostly never written (written: the host's data and its malloc heap, tens of
  MB); the compiled engine (58 MB of module bytes, which WebKit keeps, and its machine code: some hundreds of MB, not
  measurable here); the page's scripts and the small game files (1.8 MB). About 300 to 600 MB of what iOS counts.
- When not hooked: plus the 467 MB of game files (language.ldb briefly twice, as a Blob read into an ArrayBuffer).
- The user folder read by IDBFS: plus every stored save and data set, whole, and briefly a second copy (IndexedDB's
  answer before MEMFS keeps it).
- The vault's restore: plus every file left in the vault, whole.

An iPhone's tab is closed somewhere above 1.5 to 3 GB, depending on the model. Two of the owner's saves are enough
to get there.

## The most likely killer

The step that reads the user folder into memory (`FS.syncfs(true)`, or `vault.materialize()` before it) on the
Asyncify engine, if the owner's saves are already in this browser's storage. How they could be there in a profile whose
first visit was in this loop:

- the first visit of the profile got through "user folder" with an empty folder;
- its cloud sync brought saves down (into memory, then into IndexedDB) and the tab stopped during one of them;
- the next visit kept that one in the cloud (`keepInCloud`), but the saves that had come down were already stored;
- from then on each visit dies when it reads them.

That fits a loop that is always the same and comes within about 2 s of the breadcrumb.

The second candidate is the not-hooked fallback (`bringIn`, 467 MB). That would mean engine mxhaetog does not export
`Asyncify`. The production Asyncify engine mxehdqhs (built 8 December 09:12, before 906f24c) does not export it: its
script never assigns `Module["Asyncify"]`, so on production `vault.instantiate` says no and every game file comes into
memory there. The preview's mxhaetog was built 10 December 08:20 (its version is its build time in base 36), after
906f24c, so it should export it. The page could not fetch it from here to check: the preview answers 403 without an
admin sign-in.

What tells the two apart today without new code: the new visit's log should hold the last visit's tail ("the last visit
was last alive … its last log lines:"; the forced breadcrumb writes it since f6278214). The line "the engine's reads
could not be hooked" means the fallback; "N game files … stay in the browser's cache until the game opens them" means
hooked. The orchestrator's quoted lines do not include that block; the full log in the recording may.

## The smallest test on the preview

1. Without a change: open the preview in the same Firefox without `?engine=asyncify`. On iOS 27 that is the JSPI
   engine, whose vault leaves the saves on disk until the game opens them. If it starts, the saves read into memory by
   the Asyncify engine are the cause. If the owner wants to keep testing Asyncify: Settings, Saved games, Download all,
   and delete the saves in this browser (they stay in the cloud), then `?engine=asyncify` again. If the loop stops, it is
   proven.
2. With a change (for the owner's go): the breadcrumb's sub-steps inside "user folder", and the files that come into
   memory:
   - a phase "files into memory" while `bringIn` runs (the not-hooked fallback), with its bytes, and `hooked` (true or
     false) in the breadcrumb, so the two candidates cannot hide behind one phase;
   - inside "user folder": "vault open", "vault restore" (the files and bytes `materialize` reads), "user folder read"
     (IDBFS populate: before it, `navigator.storage.estimate()`'s usage less the game files' bytes, the stored saves'
     size at most; after it, the files and bytes read) and "cloud saves";
   - numbers and the phase only, as now. A page change only (loader.js, breadcrumb.js DL_PHASES), with page-check cases
     for the new phases.

If the saves turn out to be the cause, the fix is not small. It is a choice for the owner: an Asyncify engine has
nowhere to keep a large save but memory, so an iPhone on the Asyncify engine cannot hold the owner's saves. Options:
- the JSPI engine (iOS 27) for such players;
- keep large saves in the cloud on that device, as `keepInCloud` does for the one that was coming;
- a saves vault for the Asyncify engine (engine and page work).
