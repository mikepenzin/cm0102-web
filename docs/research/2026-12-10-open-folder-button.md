# The Open folder button in the browser (10 December 2026)

A player on a Chrome tablet had his saves as zip files. In the game's Load Game screen he pressed **Open folder**, and
nothing happened. This note says what the button is, what the browser does with it, and how the page now answers it.

## What the button is

It is not the 2001 original's. The Bosman Edition added it in 0.6.1 (item 5: players could not find their saves), in
two places, both in the runtime's C (`src/recomp_rt/win/options_screen.c`, read for this note):

- **Load Game.** The wrap of the file dialog's build, `RT_WRAP(0058f7c0, file_dialog_build)` (options_screen.c, "The
  Open folder button of Load Game"), runs the original build at **0x58f7c0** and then, when the dialog is Load Game,
  adds a button with the id `LOAD_OPEN_ID` 0x7d3d under the list of saves. Load Game is recognised by the dialog's
  slots: mode 0 (slot 2) and the Ok routine **0x838e10** (slot 5), as Restore Saved Game opens it. The wrap of the input,
  `RT_WRAP(0058ff80, file_dialog_input)`, takes a press of that id itself (once per press, `win_press_count`) and calls
  `open_save_folder(win_save_folder())`; any other widget goes to the original input at **0x58ff80**.
- **The options box, Game tab, Save folder row** (`build_row`, `ROW_PATH`): Change and Open folder. Open folder calls
  `open_save_folder` too; when it fails, the row's note says "The folder could not be opened".

`open_save_folder` (options_screen.c) calls `host_open_folder(dir)` and logs one line:
`recomp: open folder <dir>: started` or `…: failed`.

The addresses come from the wrap's own comments and the function map (`file_screens.cpp.md`, `Setup.cpp.md`); I did
not disassemble them here (no clean `cm0102.exe` in this session). Nothing below relies on what those functions do:
the change reads only the runtime's log line, not the original's code.

## What the browser does with it today

The browser build links the POSIX host (`CMakeLists.txt`: `posix.c`, `web.c`, `net_posix.c`). `host_open_folder`
(`src/recomp_rt/host/posix.c`) looks for `xdg-open` on `PATH` (`find_program`), finds none in the engine's file system,
and returns 0. So each press logs `recomp: open folder /user…: failed`, and the player sees nothing: Load Game has no
note, and the options box shows "The folder could not be opened". The same is true on both engines (JSPI and
Asyncify): it is the same C.

## How the page learns of the press

Three ways were weighed:

1. **The log line (chosen).** Every engine line goes to the page's `log` (`loader.js`, `printErr: log`). The page
   matches `^recomp: open folder .+: (started|failed)$` and opens Saved games on its Saves tab. No engine code changes,
   so no rebuild and no same-save run: nothing of the game's decisions moves (Q152). The weak point is that the page
   depends on the wording of a log line; `web/test/openfolder.test.js` pins the C's `fprintf` and the page's pattern
   together, so a change of either fails `npm test`.
2. **A page call from `host_open_folder` under `__EMSCRIPTEN__`** (as `host_restart` calls `Module.rtRestart`). Cleaner,
   but it is engine code: an engine rebuild, both engines, and the engine guard. Worth it only if the log route
   proves fragile.
3. **Watching canvas clicks at the button's place.** Rejected: the place depends on screen size and layout, and the
   page cannot tell the Load Game dialog from another screen.

## What the page does

`loader.js` `OPEN_FOLDER` and `openFolderPressed`: on the line, after the engine's turn (`setTimeout`), it presses the
bar's Saved games button for the player, so every listener of that button runs as usual (Saves tab, the list drawn,
the data sets, the cloud warnings). It does nothing when Saved games is open already (a second press) or when the
bar's button is hidden (the panel is not mounted yet, or the game moved to another tab). The game is not paused; it
waits on its own screen, as when the player opens Saved games from the bar. The desktop builds are untouched: the
page's code runs only in the browser, and the desktop's `host_open_folder` still starts the file manager.

New text for players: none. Saved games, its tabs and Upload a save… are translated already.

## Left as they are (for the owner)

- The options box's note "The folder could not be opened" still shows in the browser after the press, under the
  Saved games dialog. Changing it is engine text (a rebuild); this change leaves it.
- The button keeps its label "Open folder". In the browser it now opens Saved games, not a folder.
