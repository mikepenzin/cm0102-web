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

## What can a player no longer see or do?

- A game begun in the browser or on a Mac or Linux: nothing. The guard keeps its paths, and the author's byte-identical
  runs show it.
- A save from a PC on E: and the like: it can now save what failed before.
- A save from the original game in C:\Program Files: earlier schedules, searches and printouts disappear from the
  game's Load lists (C200).
