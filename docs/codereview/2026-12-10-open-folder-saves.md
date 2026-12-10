# Review: claude/open-folder-saves @ 7e354d39 (one commit on main f627821)

Reviewed 2026-12-10 09:47 UTC. Page code only: web/loader.js `OPEN_FOLDER`, `openFolderPressed` and `log()`; also the
tests and docs/research/2026-12-10-open-folder-button.md. No findings.

## What I checked

- **The line and the pattern:**
  - src/recomp_rt/win/options_screen.c:430-435 `open_save_folder` prints
    `recomp: open folder <dir>: started|failed` and is the only caller of `host_open_folder`.
  - Its callers are the options box's Save folder row (`apply`, :987) and the Load Game button (`file_dialog_input`,
    :1142, once per press through `win_press_count`).
  - The page's `^recomp: open folder .+: (started|failed)$` matches only that line. openfolder.test.js pins the two
    together.
- **Spoofing:**
  - The pattern is anchored at `recomp: open folder `.
  - The page's own lines start `page:`.
  - The other engine lines that carry a player's name (a save, a data set folder, the save folder) start with other
    words, such as `recomp: option save_folder = …`.
  - A name could match only if it carried a newline into a line of its own. Even then the result is the same as the
    player pressing the bar's Saved games button, which nothing guards. Not actionable.
- **The click, on JSPI and Asyncify:**
  - `log` is the engine's `printErr`. `setTimeout(openFolderPressed)` runs after the engine's turn, on both engines
    (Asyncify yields to the event loop on its own; JSPI suspends), and `$('saves-open').click()` runs the bar button's
    listeners as a player's click does.
  - It does nothing when the dialog is open or the button is hidden.
  - The press reaches the game on the mouse-down (press_count, user32.c:157), so the release comes after the modal
    opens. SDL takes mouse-ups on the document (touch.js:26, :332), and a mouse-up on the dialog bubbles there. Touch
    sends its up to the canvas itself. So the game never keeps a held button.
- **The research doc's addresses, read in the original exe (CLAUDE.md):**
  - At 0x58f537 and 0x58f53c, `open_file_dialog` 0x58f500 pushes the input 0x58ff80 and the build 0x58f7c0.
  - The node slot calls at 0x58f606 (slot 2, the mode) and 0x58f647 (slot 5, the Ok routine) go through 0x7ff270.
  - Restore Saved Game: the block at 0x81ca77-0x81caa6 pushes 0x838e10, with mode `ebx` (0), and jumps to the call of
    0x58f500 at 0x81ca02.
  - Restore Network Game: 0x81f814 pushes 0x838e10, then calls 0x58f500 at 0x81f84d.
  - All of these match the doc and the wrap's comment. The change relies on none of them: it reads only the runtime's
    log line.
- **Checks at 7e354d39:**
  - npm test: 561 pass.
  - page-check, stopped by my 580 s limit: 139 ok, 0 FAIL. That includes "the game's Open folder opens Saved games on
    its Saves tab" and "only the Open folder line opens Saved games". I did not run the remaining cases; the author
    reports 169 ok.

## What can a player no longer see or do?

Nothing. Before this change, the button did nothing in the browser; now it opens Saved games, where Upload a save… and
Download are. The desktop builds do not run this page code. The author's "Needs the owner" points stay with the owner:
- no features.js key, as this fixes a dead button;
- "The folder could not be opened" still shows in the options box, under the dialog;
- the label "Open folder".
