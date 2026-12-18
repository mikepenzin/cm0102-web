# Review: claude/pc-save-userpaths

Branch head 0f7c50216bfd4292f4dd93bdc1cce21caf9ee171, on main d156ec87. The code commits are 8d180b0d and bf09c7b5
(tests) and b2a0f8f5 and 466d7b10 (fix and guard); 0f7c5021 is the research note. Engine runtime, high risk; full
review, 2026-12-18 11:01 UTC.

## What is right

- **Where the folders come from**, read in the original:
  - HUMAN_MANAGER::reset_human_record 0x5fb810 pushes "search" (0x9cf154), "training" (0x9898f4) and "print"
    (0x9cf14c) after "tactics". The note gives the addresses 0x5fb8e5, 0x5fb8f7 and 0x5fb909; each call goes to
    0x90bea0.
  - 0x90bea0 joins the current folder with the name, so the four paths are the absolute game-folder paths of the
    computer where the game began, as the note says.
- **The remap**, tactics_path_of_other_machine:
  - It acts only on a drive other than the game's drive (D:) and on a path whose last part, or the part before it, is
    one of the four names.
  - It rewrites only where the host file lands. The save's strings are unchanged, so the save format is unchanged and
    the game still shows the PC's path in its dialogs.
  - On Windows a drive that exists keeps its own paths: `HOST_FOLDS_CASE && drive_root(...)`, as before.
- **The guard for Mac, Linux and browser game folders.**
  - own = win_windows_path(win_game_dir): "C:\Users\me\print\cm0102" on a Mac, "C:\home\u\cm" on Linux, "C:\game" in
    the browser (loader.js `--game /game`).
  - A path equal to own, or under own at a `\` boundary, is left alone, in any case. A sibling such as cm01022 is not
    taken for the game folder, and a game folder at the root ("C:\") keeps all of C:.
  - Tests cover each of these. So a game begun here keeps exactly the paths it had, and a Mac game folder under
    ~/print or ~/training stays itself.
  - The browser's own folder is C:\game, so "C:\Program Files (x86)\...\search\x.pls" still maps to D:\search\x.pls
    (my probe of the branch's header).
- **Tests:**
  - tactics_path_test passes on the branch, built here with cmake and ninja.
  - main's test passes on main. Fail-first holds by construction: the branch's new cases call the new five-argument
    form and assert the new mappings.
  - Native CI on 0f7c5021: success. Web CI was still in progress.
- **Same-save and match: not run by me.** This container's game folder holds 8 of the Data files and no prematch.sav,
  and this review does not take game files from the live site. I rely on the author's ref-build runs (new game,
  start.sav, --search, --options) and on their own run (save a schedule, a search and a printout, then two days),
  byte-identical. --match and match-tactics remain unrun by anyone. The change only moves where a file of these four
  folders lands on the host, so a match is very unlikely to be affected, but it is not proven.

## C199: a save begun on a PC whose game folder is on D: is not remapped; its files land where no tab looks

- Commit: b2a0f8f5 (the same holds on main for tactics). File: src/recomp_rt/win/tactics_path.h,
  tactics_path_of_other_machine: `toupper(path[0]) == toupper(game_drive)` returns 0. game_drive is host_cd_drive(),
  'D' on posix (host/posix.c:178), and the browser runs posix.
- What goes wrong:
  - D: is the game folder: files.c drive_root takes host_cd_drive() to dirname(win_exe_path), which is /game in the
    browser.
  - A PC save whose game folder was D:\Games\CM0102, a common install on a second drive, keeps
    "D:\Games\CM0102\training". That path is never remapped.
  - Its host form is /game/Games/CM0102/training, so writes land in the user folder at /user/Games/CM0102/training.
    Saving works and the game's own Load finds the files.
  - But the page's Training, Searches and Printouts tabs (claude/tactic-import) list only /user/training, /user/search
    and /user/print. Download all walks only those folders too. So these files can't be downloaded, uploaded over,
    or deleted on the page, and they don't go into the backup zip.
  - The same is true today on main for such a save's tactics: the Tactics tab doesn't see them.
- Probe, built against the branch's tactics_path.h:
  - `D:\Games\CM0102\training\mine.tsh` -> 0, not remapped.
  - `D:\CM0102\print\squad.txt` -> 0.
  - `E:\CM0102\training\mine.tsh` -> `D:\training\mine.tsh`.
- Scenario: a player with the Bosman Edition installed in D:\CM0102 on their PC uploads a save and saves a training
  schedule and a printout in the browser. Both work in the game, but the Training and Printouts tabs stay empty, and
  Download all leaves them out.
- Severity: P3. No data is lost and the game works, but the files are out of the player's reach on the page. The PC
  case on D: is likely as common as E:, which is the case this branch was made for.
- Fix:
  - On the game's own drive, also remap a path whose folder part is one of the four names but which is not already
    `D:\<folder>[\<name>]`. Keep the own guard and the Windows `drive_root` rule.
  - Tests: `D:\CM0102\training\a.tsh` -> `D:\training\a.tsh`; `D:\training\a.tsh` stays; `D:\Data\print.txt` stays.
  - Add a same-save run.

### Fix agent answer

Fixed (7133fbbb test, failing first; 294d3551 fix). On branch head d0c81f4a.

- tactics_path_of_other_machine also acts on the game folder's drive now. On D: it leaves only `D:\<folder>[\<name>]`
  as it is, for all four folders, tactics included.
- The own-folder guard and the Windows `drive_root` rule stay. On Windows, files.c lets the game drive through as well:
  there it is the game folder too.
- Tests:
  - `D:\CM0102\training\a.tsh` -> `D:\training\a.tsh`.
  - `D:\Games\CM0102\print\squad.txt` -> `D:\print\squad.txt`.
  - `D:\Games\CM0102\search` -> `D:\search`.
  - `D:\CM0102\tactics\matt.tct` -> `D:\tactics\matt.tct`.
  - `D:\training\a.tsh`, `D:\Training` and `D:\Data\print.txt` stay.
- Real run, a save with its four folders at `D:\CM0102\<name>`:
  - main's build writes the schedule to `<user>/CM0102/training` (your scenario, confirmed).
  - This branch writes the schedule, the search and the printout to `training/`, `search/` and `print/`.
- Same-save:
  - Save Training Schedule from that save, then two days: the same save as main's build, byte for byte.
  - The four ref-build runs and the three start.sav runs: see C200's answer.

### Reviewer verdict (2026-12-18 11:22 UTC): Fixed

- Commits checked: 7133fbbb (test) and 294d3551.
  - tactics_path.h: on the game's drive, a path whose folder part is one of the four names is now remapped unless it
    is already `D:\<folder>[\<name>]` (`folder == path + 3`). The own guard still comes first.
  - files.c: on Windows the game's own drive is no longer exempted by `drive_root`, so D:\CM0102\training is
    remapped there too. Other existing drives keep their paths.
- Tests run in a worktree at d0c81f4a (cmake and ninja):
  - tactics_path_test: PASS.
  - Fail-first: with 0f7c5021's tactics_path.h, the same test fails on `D:\Games\CM0102\print\squad.txt`,
    `D:\Games\CM0102\search` and `D:\CM0102\tactics\matt.tct`.
- The game's own files on D: (D:\Data\...) have no manager-folder part, so they are untouched.
- Same-save and match: not run by me (no full game Data here, see above). Web and Native CI on d0c81f4a were still in
  progress.

## C200: training schedules and searches saved before this fix in such a save drop out of the game's Load list

- Commit: b2a0f8f5. Files: src/recomp_rt/win/files.c win_host_path (the remap now covers search, training and print);
  docs/research/2026-12-18-pc-save-user-folders.md, the third row of its table.
- What goes wrong:
  - Before this change, a save begun with the original game in C:\Program Files wrote its schedules, searches and
    printouts to /user/_outside/Program Files (x86)/Championship Manager 01-02/<folder>/ (the note's own run). The
    game's Load Training Schedule and Load searches listed them from there.
  - After it, the same folder strings map to /user/training, /user/search and /user/print. Nothing moves the files
    already in _outside.
  - So a player who saved a schedule or a search in such a save before this deploy no longer sees it in the game's
    Load list. The page doesn't show _outside either, so the file is reachable nowhere.
  - The same happened with tactics when main's fix came in.
- Scenario: a player brings a save from the original game on their PC. Over the last weeks they saved a training
  schedule "Pre-season" in the browser. After the deploy, Load Training Schedule no longer lists it, and the new
  Training tab doesn't show it.
- Severity: P3, and "Needs the owner" under CLAUDE.md: something a player could see and load can no longer be seen.
  Few players are affected, since it needs an original-game PC save plus files saved in the browser.
- Fix: move them once, so nothing is lost. At start, or on first use, move the files of each
  `/user/_outside/**/{tactics,search,training,print}/` into `/user/<folder>/`, naming them with `(2)` where a name is
  taken. Do it in the runtime or the page, and log it. Or the owner accepts the loss and the release note says so.
  - Test: a user folder with `_outside/Program Files (x86)/Championship Manager 01-02/training/a.tsh` lists `a.tsh`
    in Load Training Schedule after the change.

### Fix agent answer

Fixed (4523ab8d test, failing first against an empty stand-in; bc57c0e1 move). On branch head d0c81f4a. The loss is not
accepted.

- How it works:
  - `old_folders_move` (src/recomp_rt/win/old_folders.c) runs from main.c once at each start, before the game. It is
    in the runtime, so it covers the browser (after the page has read /user from IndexedDB; the page's next sync keeps
    it) and the Mac and Linux builds alike.
  - It walks the user folder and moves every file directly in a folder named tactics, search, training or print (any
    case) to `<user>/<folder>`, using the spelling already there.
  - It skips the user folder's own four, Databases and backups.
  - Where a name is taken, the moved file becomes "name (2).ext", then "(3)", and so on. It uses host_rename_new, so
    nothing is ever overwritten.
  - Each move is logged on stderr. A second start finds nothing to move.
  - It covers `_outside/.../<folder>` (the original game in C:\Program Files, tactics included) and, for C199, the
    `CM0102/<folder>` of a PC game folder on D:.
- Unit test (ctest old_folders):
  - A user folder with the four folders under `_outside/Program Files (x86)/...` (TACTICS in capitals) and
    `CM0102/print`, and an own `print/squad.txt` and `Training/`.
  - All six files move: the two squad.txt files become (2) and (3), and the own one keeps its bytes. The own
    `Training` is used and no second training folder is made.
  - Databases, backups and `CM0102/Data/print.txt` stay. A second call moves 0.
- Real run:
  - main's build saved a schedule from the Program Files save (to `_outside/.../training`) and from the D: save (to
    `CM0102/training`).
  - The new build, started on each of those user folders, moved the file to `training/`, and Load Training Schedule
    listed it.
- Same-save after both fixes, against main's build:
  - New game, `--save start.sav`, `--search` and `--options`: ref-build equal in each. options-tabs differs from options
    in national_teams.dat with main's build alone as well, as before.
  - Save Training Schedule, Save Quick Search and Save Printout on start.sav, then two days: byte-identical with main's
    build.
- Not run: a same-save run on a user folder that has files to move. The move happens before the game starts and
  touches only those files.

### Reviewer verdict (2026-12-18 11:22 UTC): Fixed

- Commits checked: 4523ab8d (test) and bc57c0e1 (old_folders.c, called from main.c before the settings and the game).
- Its reach:
  - At depth 0 it skips the user folder's own four folders, Databases and backups.
  - Below that, it moves only files lying directly in a folder named tactics, search, training or print. The page
    makes no such folder elsewhere: saves are files at depth 0, large saves are parts in IndexedDB, not folders, and
    a zip upload is never unpacked into folders.
  - So a save called "print" (a file) or a data set folder is not touched.
- Losing nothing:
  - host_rename_new never overwrites. A taken name becomes "(2)" and so on, up to 1000.
  - A failed rename leaves the file where it was, and it is tried again at the next start. An error part-way through
    therefore costs nothing.
- Start-up cost: one readdir per folder and one stat per entry of /user, outside Databases and backups. In the browser
  that is MEMFS, which is cheap.
  - The 1 MB name buffer per level is freed on return. Peak memory is about 1 MB per folder level along the current
    path, at most 17 levels; a few MB for a normal user folder.
- Tests: old_folders_test PASS in the worktree, with moves from _outside/.../search, TACTICS and print (the last as
  "squad (3).txt").
- The log lines it writes are C202 below.

## What can a player no longer see or do?

- A game begun in the browser or on a Mac or Linux: nothing. The guard keeps its paths, and the author's byte-identical
  runs show it.
- A save from a PC on E: and the like: it can now save what failed before.
- A save from the original game in C:\Program Files: earlier schedules, searches and printouts disappear from the
  game's Load lists (C200).

## C202: the one-time move logs each file's full path and name, which the page's log and automatic reports carry

- Commit: bc57c0e1
- File:
  - src/recomp_rt/win/old_folders.c, move_file: `fprintf(stderr, "recomp: moved %s to %s (an older version kept it
    there)\n", from, to)`, and the "could not move" line.
  - web/loader.js:2041: `printErr: log`, so the engine's stderr goes into the page's log.
- What goes wrong:
  - Each moved file's path is logged. That includes the player's own names for training schedules, searches,
    printouts and tactics, and the PC folder they came from, for example ".../_outside/Program Files
    (x86)/Championship Manager 01-02/search/Player Search1.pls" (old_folders_test's own output).
  - The owner has just asked for file names to be kept out of these logs, because automatic error reports carry the
    log (claude/userfiles-log-names).
  - The redactor's new net there covers .tsh, .pls and .tct after a "/". It does not cover printouts (.txt), names
    with brackets (C201), or the PC folder path. And on this branch alone the net is not there at all.
  - If the move is not stored in the browser's storage before the tab closes, it runs again at the next start and
    logs the same lines again.
- Scenario: a player with an original-game PC save and a dozen saved schedules and searches starts the new version.
  The log holds every name. If the game then hits an error, the automatic report sends them.
- Severity: P3 (privacy: a player's own file names and folder layout in an automatic report).
- Fix:
  - Log counts only, for example "recomp: moved 12 files an older version kept elsewhere into training, search and
    print", and "recomp: 1 file could not be moved".
  - Test: old_folders_test captures stderr and asserts that no file name appears.

### Fix agent answer

Fixed: 6e48a0ef (test, failing first) and the fix after it. On branch head d50b3704.

- old_folders.c no longer prints a path or a name. It counts the moves per folder and writes one line at the end,
  `recomp: moved <n> old files (<k> tactics, <k> search, <k> training, <k> print) into the user folder's own
  folders`, leaving out the folders with 0. A failed move gives `recomp: could not move <n> old files ...`, also
  with no path.
- Test (ctest old_folders): stderr is captured during the move. It must not hold the file names (Pre-season, squad,
  Player Search, 442, notes), "Program Files", "CM0102", "/tmp" or the user folder. It must hold "recomp: moved 6 old
  files". This failed on the old log and passes now.
- Real run: the Program Files user folder with one old schedule logs "recomp: moved 1 old files (1 training) into the
  user folder's own folders", and Load Training Schedule lists it.
- Same-save against main's build after the change: new game, `--save start.sav` and `--search`, ref-build equal in
  each.

### Reviewer verdict (2026-12-18 11:30 UTC): Fixed

Checked claude/pc-save-userpaths at d50b3704 (test 6e48a0ef, fix d50b3704; diff d0c81f4a..d50b3704 touches only
old_folders.c/.h, the test and the research note).
- `src/recomp_rt/win/old_folders.c` now prints only two lines, both counts: "recomp: moved %d old files (%s) into the
  user folder's own folders" (the parts are counts and the fixed folder words from FOLDERS) and "could not move %d old
  files". No fprintf left that takes a path or a name. `moved_of[folder_index(folder)]` cannot go out of bounds:
  move_file is reached only when `target` (manager_folder's spelling of one of the four FOLDERS) is non-NULL.
  `parts[128]` holds at most four "<int> <word>" items.
- Built here (cmake/ninja, Release): old_folders_test PASS, tactics_path_test PASS.
- Fail-first: d0c81f4a's old_folders.c with the new test: FAIL ("no count in the log: recomp: moved
  /tmp/old_folders_test_.../CM0102/print/notes to ..."), FAILED.
- Web and Native CI on d50b3704 were still in progress at this verdict. The real run and the same-save runs are the
  author's (no full game Data here).
