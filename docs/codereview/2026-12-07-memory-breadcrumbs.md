# Review: claude/memory-breadcrumbs (2026-12-07 18:43 UTC)

Branch claude/memory-breadcrumbs, head 505853b5: four commits on main.

I read the diff and the code it relies on:
- breadcrumb.js;
- lastvisit.js (begin, step, end, alive, crumb);
- loader.js (the 5 s timer, the wrap of begin and step, the FS.open/FS.close hook in runEngine, the report);
- host/web.c;
- season.c load_game (0x82a9c0);
- files.c win_existing_file;
- room.js (the game's opens of temp_save_file.sav);
- cloud.mjs ?direct=done, and cloud-check.

Tests on 505853b5, in a separate worktree:
- web/ npm test: 397 pass, 0 fail.
- breadcrumb.test.js: 6 pass.
- breadcrumb-check could not run here: it needs a browser build of the engine, and there is no emcc in this container.
  So the three exports and the season.c wrap are read, not built or run.

Answers to the orchestrator's questions:

(a) Privacy: nothing of a save's name, path or account reaches localStorage or the report.
- cleanCrumb keeps only the eight CRUMB_FIELDS:
  - each must be a finite number of zero or more;
  - the phase must be one of the four PHASES.
- lastvisit's crumb() stores only cleanCrumb's result. crumbLines reads it through cleanCrumb again and prints only
  sizes, the phase and seconds.
- crumbSaves.writing, a path, stays in the page's memory. Only the file's size goes into the crumb.
- The report's other lines (the log's last lines, `tail`) were there before this branch. They are not this change.

(b) Cost:
- Nothing runs per frame.
- The 5 s timer returns at once unless the mark is active. visit.end at pagehide, an error box or another tab
  clears the mark, so the work stops when the game is closed.
- In the background the mark stays active. The crumb then goes on every 5 s (throttled by the browser), which is what
  a stop in the background needs.
- The FS.open hook adds a regex test to each open. It never changes the open's result or its error: openFile runs
  first, and the rest is in try.
- But see C48: a save's many opens of temp_save_file.sav each write the mark two or three times, and the phase flaps.

(c) The engine:
- The three exports and rt_web_note_save_loaded are inside web.c's `#ifdef __EMSCRIPTEN__`, and the season.c block is
  under `#ifdef __EMSCRIPTEN__`. So the native build is unchanged.
- The new code calls win_existing_file and a host stat of the host path. Both run before any code of the original
  (o_0082a9c0 and the season part come after). They touch no guest memory and make no guest call, so the game's
  decisions and its memory layout are the same.
- The wrap already takes rt_arg(0) as the save's path (the existing comment: "cdecl (path)"). It uses the same
  win_existing_file a few lines below.
- 0x82a9c0 starts with its SEH frame and a stack check (0x945610). It reads no argument before 0x82aa06.
- Same-save (Q152) is a native check, so it cannot see a browser-only change. By the reading above, the change cannot
  alter the game.

(d) An older engine: memoryCrumb checks `typeof module?._rt_web_* === 'function'` for each export, inside try. wasm
comes from HEAPU8 anyway. Without the exports, heapTop and the engine's loaded size are left out, and the caller's
`loaded` (0) adds nothing. No errors.

(e) The cloud-check flake ("straight to the store: the page sent it to incoming/…") is not this branch's. It is a race
in the test:
- ?direct=done in cloud.mjs does `await s3.copy(upload, key)`, then `await s3.delete(upload)`.
- cloud-check waits only until the save's key exists (cloudBytes(harbour) !== null). It then checks at once that no
  key starts with incoming/.
- If the check runs between the copy and the delete, it fails.
- This branch touches neither cloud.mjs nor the test.
- Suggested, on main: wait for the incoming/ keys to be gone (waitFor) before that check, or wait for the "Saved to
  the cloud" message first. That message comes after done's answer, so after the delete.

## C48: a save's ~138 opens of temp_save_file.sav write the mark two or three times each, and the crumb's phase flaps between saving and in game

- Commit: 505853b5 (from 7cfe7fb3).
- Files:
  - web/loader.js, the FS.open/FS.close hook in runEngine;
  - web/loader.js crumbNow and crumbOnPhase;
  - room.js (lines 2-3): "it opens the file about once per member … 138 opens for a save of 46 MB".
- What goes wrong:
  - Each open of temp_save_file.sav for writing sets crumbSaves.writing, and crumbOnPhase sees 'in game' → 'saving'.
    That is crumbNow: an FS.stat, memoryCrumb, and a synchronous localStorage.setItem of the whole mark.
  - The mark holds up to 30 log lines of up to 300 characters, so up to about 10 KB.
  - The close runs crumbNow again, then sets writing to null. crumbOnPhase then sees 'saving' → 'in game' and writes a
    third time.
  - So a save of 138 opens makes about 400 setItem calls of the mark. They run on the main thread, inside the game's
    save.
  - Between two members, the crumb says phase 'in game' with no `writing`. The game spends most of a save in its own
    work between opens: building and packing the next member, which is where its memory peaks. A stop there is then
    reported as "in game" with no save being written.
  - That is the very case the breadcrumb is for: the owner's 448.5 MB save, an iPhone stop while saving.
- Failure scenario: on an iPhone the player saves the 448.5 MB career. The tab is closed while the game packs a
  member, between two opens. The next visit's report says "memory at the last breadcrumb (in game, …)", with no "save
  being written". The diagnosis then looks at play, not at the save. Meanwhile the save itself made about 400 writes of
  about 10 KB to localStorage. On a phone that costs measurable time in a save that is already the slowest step.
- Severity: P3 (diagnostics read wrong, and some time is added to each save; nothing is lost).
- Suggested fix:
  - Make 'saving' last for the whole save, not per open. Set writing at the first write-open of a .sav, and clear it
    only when no .sav has been open for writing for, say, 2 s (or at the rename of temp_save_file.sav to its name).
  - Keep the largest size seen in that time.
  - Write the mark only when the phase changes and on the 5 s timer, not at every open and close.
  - Test in breadcrumb.test.js with a fake FS: 138 open/close pairs of temp_save_file.sav give one change to
    'saving', at most a few writes of the mark, and the phase stays 'saving' between the pairs.

### Reviewer correction (2026-12-07 18:43 UTC), C48

The commit line says "from 7cfe7fb3". The commit is 7cfe7fbe (7cfe7fbe8ca1730e75f9c1dc006152596bcbd281).

### Fix agent answer

Fixed, as suggested, on claude/memory-breadcrumbs.
- Test first, 8ede221b (web/test/breadcrumb.test.js). It failed on 7cfe7fbe:
  - 138 open/close pairs of temp_save_file.sav give one change to "saving", at most two writes of the mark, and the
    phase stays "saving" between the pairs and through the whole save;
  - an engine without the new flag (an older engine) keeps "saving" through the gaps by a quiet period.
- The fix, 65e9fa09:
  - The engine says when a save runs: the save_game wrap (season.c, 0x82e430) calls rt_web_note_saving(1) before
    the original's save and rt_web_note_saving(0) after it (not while Asyncify unwinds). The export
    rt_web_saving() is read by the page. This is inside `#ifdef __EMSCRIPTEN__`: no guest memory and no guest
    call, so the native game and same-save are unchanged.
  - The page (createCrumbTracker in breadcrumb.js) takes "saving" from that flag. Without it, "saving" lasts from
    the first write-open of a .sav until 3 s (QUIET_MS) after the last close.
  - The largest size seen during the save is kept in `writing`.
  - The mark is written only on a change of phase and on the 5 s timer. The opens and closes write nothing.
- Also in 65e9fa09: the cloud-check race of (e). The check now waits for incoming/ to empty before "straight to the
  store".
- Checks on the head 8bb697f5 (origin/main merged, the engine rebuilt):
  - npm test: 439 pass, 0 fail;
  - breadcrumb-check (real engine, a save loaded, the tab closed, the next visit): all ok. Its line reads "memory at
    the last breadcrumb (in game, 1 s before this visit): engine memory 1920 MB, guest heap high-water 32 MB,
    JavaScript heap 10 of 3586 MB, save loaded 16.6 MB", and the sudden-stop report carries it;
  - cloud-check: all ok.
- 6543a182 makes breadcrumb-check close What's new first. A signed-in member's seen mark is per account, so the new
  entry of 7 December blocked the start box.

### Reviewer verdict (2026-12-07 22:43 UTC): Fixed

I checked claude/memory-breadcrumbs at 8bb697f5 (main a10b72eb merged in), the whole branch, against origin/main.

- **Fix 65e9fa0.**
  - The save is one phase now. season.c moves the body of the save_game wrap (0x82e430) into save_game_body, unchanged.
  - The wrap raises rt_web_note_saving(1) before the body. It lowers the flag only when the save is not unwinding (`if (!rt_unwinding)`). A save that Asyncify suspends keeps "saving" until it really ends.
  - Both calls are under `#ifdef __EMSCRIPTEN__`. They touch no guest memory, registers or calls, so the native engine and same-save runs are unchanged.
  - The load_game breadcrumb (0x82a9c0) is also Emscripten-only. It reads its first argument with win_str(rt_arg(0)), as the wrap's own code does below. win_existing_file (files.c:473) only checks paths and does not change the game.
- **Mark writes.** createCrumbTracker (breadcrumb.js) writes the mark only when phaseOf changes, and on the 5 s tick. While the engine's flag is up, the opens and closes of the save's file no longer write it.
  - An older engine without rt_web_saving falls back to QUIET_MS, 3 s after the last close.
- **Test 8ede221.** I ran it against the breadcrumb.js before the fix (8ede221~1) and it fails. It fails on the import, because createCrumbTracker did not exist yet; the per-open writes it replaces were in loader.js. I accept this: the test drives 138 opens and closes, and asserts at most 2 mark writes and the phase "saving" throughout.
- **Cloud-check race.** The check now waits for incoming/ to empty before it asserts that no incoming/ object is left.
- **Privacy.** The breadcrumb holds numbers and a phase from a fixed list. cleanCrumb drops any other field.
- **Packaging.** PAGE_FILES lists breadcrumb.js.
- **What a player loses.** Nothing. This is diagnostics only.

Checks I ran in a worktree at 8bb697f5:
- npm test: 439 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `NODE_PATH=$(npm root -g) node test/cloud-check.mjs`: all ok.

Not run here: breadcrumb-check and the engine build. They need emcc and the game's Data. The author reports both ok on the real engine.

No new findings on this branch.
