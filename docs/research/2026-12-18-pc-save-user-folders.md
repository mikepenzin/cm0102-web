# A save begun on a PC: its training, search and print folders (18 December 2026)

Question (docs/specs/2026-12-18-tactic-import.md section 4, on `claude/tactic-import`): does a save begun on a Windows PC
keep that PC's folders for training schedules, searches and printouts, and do Save and Load fail with them in the browser?
Answer: yes, proven in a real run; fixed the way the tactics folder already is.

## Where the folders come from (cm0102.exe 3.9.68)

- `HUMAN_MANAGER::reset_human_record` 0x5fb810 makes each human manager's four folders at the start of a game:
  0x5fb8d3 `push 0x9cf15c` ("tactics"), 0x5fb8e5 `0x9cf154` ("search"), 0x5fb8f7 `0x9898f4` ("training"),
  0x5fb909 `0x9cf14c` ("print"), each followed by a call of 0x90bea0.
- 0x90bea0 (`utils_get_user_folder` in the function map) takes the current folder (call 0x946da0 at 0x90beb2), joins the
  name with 0x945b13 (0x90bed0) and creates the folder (0x90bed6, 0x90bef1); on failure "get_user_folder() : unable to
  create directory (%s)" (0x90bf10). So each folder is the absolute `<game folder>\<name>` of the computer where the game
  began.
- `HUMAN_MANAGER::get_folder_path` 0x5fc5b0 hands them out by kind (1: the slot's +0x18F1 at 0x5fc666; 3 at 0x5fc676 on).
- The record is saved in `human_manager.dat`. A new game of the Linux build (start.sav) holds 128 such paths:
  `C:\home\user\game\cm\tactics` five times per manager (the tactic slots) and `...\search`, `...\training`, `...\print`
  once, for 16 managers.

In the browser and the native Mac and Linux builds the game folder is `C:\<host path>` (`win_windows_path`), and C: is the
host root (`drive_root` in files.c), so a game begun there writes into its own folder. A save from a Bosman Edition PC
holds, for example, `E:\CM0102\training`; one from the original game `C:\Program Files (x86)\Championship Manager
01-02\training`.

## The run (native Linux build of main, the same path code as the browser: `HOST_FOLDS_CASE` off)

start.sav with the 128 paths rewritten (`tools/save/savfile.py`) to `E:\CM0102\<name>` and to `C:\Program Files
(x86)\Championship Manager 01-02\<name>`; then, by script steps: Training, General, Schedule > Save As; Player & Staff
Search, Search > Save As; Game Settings Print To File, Squad > Print > Squad, Save Printout.

| Save | Training schedule | Quick search | Printout |
|---|---|---|---|
| own (start.sav) | `training/Generalmysched.tsh` | `search/Player Searchmysearch.pls` | `print/squadtxt0.txt` |
| E: | "Unable To Save: The training schedule "E:\CM0102\training\Generalmysched.tsh" could not be saved." | "Unable To Save" (quick search) | error box "printouts..cpp 113", no file |
| C:\Program Files | `_outside/Program Files (x86)/Championship Manager 01-02/training/...` | `_outside/.../search/...` | `_outside/.../print/...` |

(Paths are in the user folder; in the browser that is `/user`, so the third row is kept in the browser's storage but
under `/user/_outside`, where no tab of the page looks.)

## The fix

`tactics_path_of_other_machine` (src/recomp_rt/win/tactics_path.h, called by `win_host_path`) now takes a folder named
tactics, search, training or print (any case) of a drive other than the game folder's to the game folder's folder of that
name. A path inside the game folder itself is left as it is (a Mac or Linux game folder such as `~/print/cm0102` would
otherwise have been taken for a print folder; the browser's game folder is fixed and could not meet this). So a save
begun here takes exactly the paths it took before. The save is not changed: the game keeps and shows its own strings (the Load dialog still says
"Directory: E:\CM0102\training"); only where the file lands on the host changes. After the fix, the same runs put all six
files in the user folder's `training`, `search` and `print`, and Load Training Schedule and Load Quick Search list and
load them.

## After the review (C199, C200)

- C199: a PC game folder on D: (`D:\CM0102\training`) was not remapped, because D: is this game folder too: main's
  build wrote such a schedule to `<user>/CM0102/training` (a real run), where the game finds it but no tab of the page
  looks. Now the game folder's drive is remapped as well; only `D:\<folder>[\<name>]` itself stays. With the D: save the
  schedule, the search and the printout now land in `training`, `search` and `print`.
- C200: files saved before the remap stay where the older version put them (`_outside/.../training`,
  `CM0102/training`), and the game would no longer list them. `old_folders_move` (src/recomp_rt/win/old_folders.c), called
  once at each start from main.c, moves every file directly in a folder of one of the four names below the user folder
  (not its own four, not Databases or backups) to `<user>/<folder>`, as "name (2).ext" and so on where the name is taken;
  the log gives counts only, never a name or a path (review C202).
  Real run: main's build saved a schedule from the D: save and from the Program Files save; the new build, started on
  those user folders, moved each to `training/` and Load Training Schedule listed it.

## Checks (native Linux build, game files 0.8.1 of the site, start.sav made with tests/fixtures/fixtures.py make)

- tests/tacticspath (ctest `tactics_path`): fails before each of the two fixes, passes after.
- Same-save against main's build (`--ref-build`): new game, `--save start.sav`, `--search`, `--options`: ref-build the same
  as normal in each. `options-tabs` differs from `options` in national_teams.dat (a layout part) with main's build alone
  too: not this change.
- Save Training Schedule, Save Quick Search and Save Printout (Print To File) on start.sav, then two days of holiday, with
  this build and main's: the same save, byte for byte. These are the calls whose paths the change looks at.
- After C199 and C200 (head after bc57c0e1): the same four same-save runs against main's build, the same results
  (ref-build equal in each, options-tabs as main). The three own runs again byte-identical with main's build, and a
  fourth: Save Training Schedule from the D: save, then two days, the same save as main's (main's build saves it too,
  in `CM0102/training`). ctest tactics_path and old_folders pass.
- Not run: `--match` and `same_save_views --check match-tactics` (prematch.sav is made by hand and is not here).
