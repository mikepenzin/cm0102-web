# Tactic and other user file import (research, 18 December 2026)

The request: a player picks a tactic file on their device and finds it in the game's own Tactics, Load list, and can
download their own tactics to share. The request named the files ".tac".

**What the research found: this is already on the site, open to every player.** Nothing was built. The open questions
are at the end, for the owner.

## 1. The game's own tactic files (cm0102.exe 3.9.68, sha256 0c78e7da…, read from the code)

- **Load** on the tactics screen: `tactics_screen_handle_event` (0x89f710) at 0x89f877–0x89f8d4 asks
  `HUMAN_MANAGER::get_folder_path` (0x5fc5b0, kind 1 = tactics) for the manager's tactics folder and opens the file
  dialog `open_file_dialog` (0x58f500) with that folder, the extension `.tct` (string at 0xa8c3b0) and the password
  check `formation_check_file_password` (0x5b87e0) as its callback.
- **The list in that dialog:** `file_dialog_build` (0x58f7c0) at 0x58faf1–0x58fb1b builds the mask with `_makepath`
  (0x945b13) from the folder, the name `*` (0x989ad8) and the extension, and searches it with `file_find_first`
  (0x4c0aa0). So Load lists **`<tactics folder>\*.tct` and nothing else**. The runtime's FindFirstFileA matches the mask
  without regard to case (`src/recomp_rt/win/files.c`, "Finds").
- **The folder:** the manager's default folder is built in `HUMAN_MANAGER::reset_human_record` (0x5fb810) from the
  string `tactics` (0x9cf15c, at 0x5fb8d3) under the user folder (`utils_get_user_folder`, 0x90bea0). In the browser that
  is `/user/tactics` (`web/tactics.js` `TACTICS_DIR`); a save begun on a PC keeps its own path, which the runtime maps to
  the same folder (`src/recomp_rt/win/tactics_path.h`).
- **The checks the game makes when it reads one:** `Formation::load_from_disk` (0x5b5d10,
  docs/research/2026-10-16-tactics-inventory.md section 2): a version word at offset 0 between 0x98EC54 and 0x98EC5E
  (0x5b5ee7), big-endian when the last 4 bytes are 0xF1FFFFF1 (0x5b5e2b); a preset (`Data/*.pct`) stores the version
  plus 0x075BCD15, which Load refuses ("Unable To Load"). A file outside the range is refused by the game itself, not
  read further.
- **".tac" is not a CM 01/02 format.** The program holds no ".tac" extension; `.tac` is a Football Manager tactic
  (FM Scout threads on .tac files). A CM 01/02 tactic shared on the forums is a `.tct` (or a zip with one in it).

## 2. What the site has today (open to everyone, no features.js key)

- **Saved games, Tactics tab** (`web/tactics.js`, `index.html` `#tactics`; README "Saved games", Tactics): every tactic
  of `/user/tactics` with **Download** (the `.tct` as the game wrote it, to share or use on a PC), **Delete**, and
  **Upload a tactic…** (several at once, `.tct` or a preset's `.pct`). After an upload the note says "On the tactics
  screen use Tactics, Load to use it."
- **The checks on an upload** (`readyTactic`): 1 KB to 64 KB (the shipped ones are 1,428 to 1,476 bytes), the version
  word in range in either byte order, a preset's obfuscated version made plain so Load takes it. Anything else is
  refused with its reason; nothing reaches the folder. A name that is taken gets " (2)".
- **Saves tab, Upload a save** (`web/upload.js`): a lone file is judged by its content, so a CM tactic under any name
  (e.g. `Narrow.tac`) goes to Tactics; a zip's `.tct`/`.pct` files go to Tactics too.
- **Download all** puts the tactics in `tactics/` of the zip.
- **Storage and sync:** the folder lives in the browser's storage with the rest of the user folder; with Cloud Saves it
  goes to every device of the account (`web/tacticsync.js`, `/api/tactics`: up to 200 tactics per account, per name the
  newest wins).
- **Proof on the real game** (README, Tactics; runs of 12 November 2026): Save As wrote `user/tactics/4-4-2X.tct`,
  1,476 bytes, and Load Formation listed it; `442_diamond_default.pct` uploaded through the tab loaded as "Diamond
  Converted". Checks: `web/test/tactics.test.js` (6 tests), page-check.cjs (the Tactics tab's upload of a .tct, a .pct
  and two files that are not tactics; a zip's tactic going to Tactics).
- **The Bosman Edition** has nothing of its own for this: on a PC the player copies the `.tct` into the tactics folder.

## 3. The small gaps found

1. The Tactics tab's own upload judges the **name first**: a real CM tactic named `Narrow.tac` (or `Narrow.tct.txt`
   after a browser download) is refused there ("only .tct files…"), although Upload a save on the Saves tab takes it.
   The file picker also offers only `.tct,.pct`, so such a file is greyed out.
2. The Tactics tab takes no zip; a forum tactic in a zip goes in only through Upload a save.
3. Players do not find it: the owner and the player who asked did not know it was there.

## 4. Every user file the game writes (the owner's widening: "Similar to saves. Same for other save files like Training.")

Every file dialog of the game is a call of `open_file_dialog` (0x58f500); the list holds `<folder>\*<extension>`
(`file_dialog_build` 0x58f7c0, mask built at 0x58faf1–0x58fb1b). Its calls, with the strings they pass, and the folders:
`reset_human_record` (0x5fb810) builds each human manager's four folders under the user folder (0x5fb8d3–0x5fb909:
`tactics` 0x9cf15c, `search` 0x9cf154, `training` 0x9898f4, `print` 0x9cf14c); `get_folder_path` (0x5fc5b0) hands
them out by kind (1 tactics at 0x89f898, 3 training at 0x8b8532).

| Kind | Folder | Ext. | Load / Save (call of 0x58f500) | The game's check of a file | Safe to take from another player? |
|---|---|---|---|---|---|
| Saved game | user folder | `.sav` | Save Game 0x763fb3; Restore 0x81f84d | archive header (upload.js) | yes (today's Saves tab) |
| Tactic | `tactics` | `.tct` | Load Formation 0x89f8d4, Save Formation 0x8a01a3 | 0x5b5d10: version 0x98EC54–0x98EC5E | yes (today's Tactics tab) |
| Training schedule | `training` | `.tsh` | Load Training Schedule 0x8b856b; Save at 0x8b87c0 and 0x8b8c40 (`training_screens_handle_event` 0x8b83f0) | `training_schedule_check_file` 0x8b57e0 → `training_schedule_read_file_header` 0x8b5820: a 0x6a-byte header, dword 0x200CB at 0 (0x8b5907), byte 1 at +4 (0x8b591f); `load_from_file` 0x8b5220 checks the same (0x8b5281, 0x8b529f) | yes: `save_to_file` 0x8b53d0 writes 0x6a + 5 + 12 + 1 + 2 + 17 = 143 bytes of names and intensities, no people of the database |
| Player, staff and scout searches, short lists | `search` | `.pls` | Save Scout / Staff Search 0x813052 and the other calls in `search_screens_handle_player_search_input` 0x80eb00; Load / Save Short List | `player_search_read_file_header` 0x7bcee0: a 0x16B-byte header, dword 0x24A9E at 0 (0x7bcfcb), byte 1 at +4 (0x7bcfde), its kind at +5 (0x7bcff0; 1 short list at 0x7bd01f, 2 quick search at 0x7bd0df, 3 staff search at 0x7bd19f, 4 the search screens' player search at 0x7bd25f, written by `PLAYER_SEARCH::PLAYER_SEARCH` at 0x7ae432; review C197). The Load list's filters (0x7bd010, 0x7bd0d0, 0x7bd190) compare the string at +0x134 with `HUMAN_MANAGER::get_password` 0x5fde40 (0x7bd04d–0x7bd083): the manager's optional password from Enter Name (research 2026-10-14, 0x82165c), not an owner name (corrected 18 December). Empty: status 1; equal: 9; else 5 | yes, with care: the game handles the password itself; `load_from_file` 0x7b2bf0 reads the search's results, people of the game it was made in, and drops the invalid ones (`purge_invalid_results` 0x7b1520, at 0x7b361b), so a search from another game lists other people or fewer, without a crash |
| Printouts, Hall of Fame | `print` | `.txt` | Save Printout 0x4676bc, 0x496937; Save Hall Of Fame 0x826992 | none (the game only writes them) | nothing to upload: the game never reads them; Download is the use |
| Quick start | the game's `CM3_QSTART` folder (`utils_get_folder_for_key` 0x90bc50) | `.qst` | Quick Start Game 0x81ca02, Network 0x81f84d; written by `create_game_from_setup_file` 0x827110 from a setup file | as a save | left out: not in the user folder, made only from a setup file, as large as a save |
| History | `History` (game files) | `.his` | `verify_history_files` 0x5f2840 | | left out: game data, not a player's file |

No other extension is opened through a dialog (the program's strings hold `.bat .bin .cmd .com .exe .his .pct .pls
.qst .sav .tct .tsh .ttc .ttf .txt`; the rest are fonts and program files).

### In the browser today

- The whole user folder `/user` is the engine's IDBFS mount (loader.js 2077–2080), so `training/`, `search/` and
  `print/` are already kept in the browser's storage.
- **Download all** takes the saves, `backups/`, `tactics/` and `Databases/` only (saves.js `allFiles`): a player's
  training schedules, searches and printouts are not in it, and are lost on a move to another device or address.
- **Cloud Saves** carries saves and tactics only (`tacticsync.js`, `/api/tactics`).
- **A save begun on a PC** keeps that PC's folders. The engine maps only `tactics` to the game folder
  (`src/recomp_rt/win/tactics_path.h`). From the code (`win_host_path`, `src/recomp_rt/win/files.c`): in the browser
  (`HOST_FOLDS_CASE` off) `drive_root` gives a folder only for C: and the game's drive; `tactics_path_of_other_machine`
  rewrites only a path whose folder (or the one above the file) is `tactics`. So `E:\training\x.tsh` of a Bosman
  Edition PC has no host path (`win_host_path` returns 0) and the open fails: Save Training Schedule says "Schedule Not
  Saved" (string in cm0102.exe), and the same for a search and a printout. `C:\Program Files (x86)\Championship
  Manager 01-02\training` of the original maps under the host root, outside `/user`: written, but not kept in the
  browser's storage nor shown in Saved games. **Not proven in a run:** this container has no save begun on a PC and no
  Emscripten for the browser engine. The run: a Bosman Edition PC save with a training schedule and a search saved,
  uploaded, then Save Training Schedule and Save Short List in the browser. A separate engine change (the
  orchestrator's decision, 18 December).

## 5. Proposed layout (the owner: "Tab for each type, otherwise it will be too long")

Inside the Saved games window (one area, one window). Tabs: **Saves** (first, opens by default, unchanged),
**Tactics** (as today, open to everyone: it shipped open, so it stays open), **Training**, **Searches**, **Printouts**,
then **Databases** as today. The three new tabs are one feature, key `user-files` in `web/features.js`, Club Legends
first; for everyone else each new tab shows the locked line. Each new tab follows the Tactics tab: a list (name, size,
saved), Download, Delete, and:

- Training: Upload (several at once; by content: 0x200CB at 0, 1 at +4, exactly 143 bytes; `.tsh` name, a taken name
  gets " (2)").
- Searches: Upload of any search the game's header check takes; a search with a manager's password is noted (the game
  asks for it). The owner's decision 4 ("refuse a search whose owner name does not match") rested on a misread: the
  string is a password, and the page knows neither the manager nor the password. Corrected and agreed (18 December).
- Printouts: Download and Delete only.
- Upload a save (Saves tab) and a zip: a `.tsh` goes to Training as a tactic goes to Tactics today.

Tab names in ten languages (web-languages): Training, Searches, Printouts.

## 6. Needs the owner (before anything is built)

- The request was to build import (and export) as a new early-access feature. Both exist for tactics and are open to
  every player today. Tactics stays open: putting it behind the new key would take it away from everyone else for 14 days.
- Should the Tactics tab take a tactic by its content whatever its name (and a zip), as Upload a save already does? A
  fix to everyone, no key. A `.tac` file (Football Manager) cannot be used by CM 01/02 at all.
- **Sync (decided, 18 December):** no cloud sync for these in this change; cloud sync for training, searches and
  printouts is a later decision. Was: should training schedules and searches go to Cloud Saves as tactics do? That is a new cloud record and API
  (sync). Proposed: not in this change; Download all takes `training/`, `search/` and `print/` (Upload a save brings
  `training/` back), which changes what Download all's zip holds.
- **Engine:** mapping a PC-begun save's `training`, `search` and `print` folders as `tactics` is mapped is game code (a
  same-save run). Proposed as its own change.
- Searches from another player (decided, 18 December): the first decision ("refuse one whose owner name does not
  match") rested on a misread; the string is the manager's password (section 4). Agreed instead: take any search the
  game's header check takes, note a password (the game asks for it itself) and say that a search of another game can
  list other people (the game drops the invalid ones, so no crash).

## 7. Built (18 December 2026)

1. **Tactics by what they hold** (everyone, no key; its own commit): the Tactics tab takes a tactic under any name
   (`.tac`, `.tct.txt`, none) and a zip's tactics (`tacticsOfUpload`, `tacticName`); Upload a save takes a zip's tactics
   by what they hold too. Tests: `test/tactics.test.js`, `test/upload.test.js` (fail first), page-check.
2. **Training, Searches, Printouts** (features.js `user-files`, Club Legends first): `web/userfiles.js`, the three tabs
   between Tactics and Databases; Download all adds `training/`, `search/`, `print/` (every player); Upload a save
   brings a zip's `training/` and `search/` back (players with the tabs; review note of 18 December: a restore of one's
   own Download all should give the searches back too), with a note for anyone else (review C198); `print/` stays in
   the zip. Tests: `test/userfiles.test.js`, `test/userfiles-check.mjs`.
