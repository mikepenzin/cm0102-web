# Tactic file import (research, 18 December 2026)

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

## 4. Where a change would go

Inside the Saved games window, Tactics tab (one area, one button and one window): no new bar button, no new tab.

## 5. Needs the owner (before anything is built)

- The request was to build import (and export) as a new early-access feature. Both exist and are open to every player
  today. Putting them behind a new key, Club Legends first, would take them away from everyone else for 14 days:
  not done.
- Should the Tactics tab take a tactic by its content whatever its name (and a zip), as Upload a save already does?
  That widens an open feature (proposed: a fix to everyone, no key) rather than adding one. Or is the answer for the
  player simply "Saved games, Tactics, Upload a tactic…", with a forum `.tct`?
- A `.tac` file (Football Manager) cannot be used by CM 01/02 at all; the game refuses it and so does the page.
