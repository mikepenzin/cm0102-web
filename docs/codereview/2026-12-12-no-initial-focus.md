# Review: claude/no-initial-focus (head 036f389f, from main b61ec231) — 2026-12-12 17:43 UTC

Commits f6a8c295, 226ecedf, 036f389f. Full review, as asked: the page's own screens, with no game code touched. **No findings.**

## What was checked

- **Every dialog uses `openModal`.** `web/modal.js:6-10` opens the dialog, sets `tabIndex = -1` and focuses the
  dialog. There is no `showModal` left in web/ outside modal.js (git grep), and `index.html` has no `autofocus`.
  - The early return on an open dialog matches the old `if (!dialog.open)` guards.
  - `modal.js` is in `PAGE_FILES` (`web/server.mjs:54`), which also drives the deploy staging (`web/deploy/stage.mjs:137`)
    and the offline shell (`server.mjs:64`), so the new import is shipped and cached.
- **The game takes the keys without a click, and again after a dialog closes.** No game code is touched.
  `canvas.focus` at the start (`web/loader.js:2016`), on a click (`:618`), on a dialog's close (`:624`) and at the
  tour's end (`:1012`) are all unchanged. focus-check checks the canvas after start and after Escape in Help, Settings,
  Saved games and Squad Hub.
- **Escape and Enter.**
  - Escape is the dialog's own cancel, which still works with the dialog focused. My probe closed every dialog with
    Escape, and the canvas had the keys afterwards.
  - Enter in What's new still closes it, through the `onPageKey` handler (`web/whatsnew.js:93`). `guardKeys` is
    always installed (`web/loader.js:576`), and What's new only shows while the game runs.
  - Enter in the tour still goes to the next step (`web/tour.js:118-122`). `#tour` is in `pageOwns`
    (`web/keyboard.js:24`), so the key reaches no game.
- **Keyboard access.** The focused dialog takes Tab to its first control. `dialog:focus { outline: none }` only hides the
  ring on the dialog itself, not on its controls.
- **Focus back to the opener.** The year card's return (`web/yearcard.js:266-270`) is kept; christmas-check covers it
  (Help's button), and its one changed assertion is the new "the dialog has the focus".
- **Phone.** No field is focused when a dialog opens. The editor's two `search.focus()` calls are gone
  (`web/editor.js:353`, `:415` on main). The focus calls that remain all follow a player's action: menus, tab-row
  arrow keys, Settings' Colours link, the Keyboard button, return-of-focus.

## What a player can no longer do (for the owner, not defects)

All four follow from the owner's "remove initial focus". I list them so they can be said plainly before the merge.
Before the change, a dialog opened with its first control focused, so a key acted on that control at once. (My probe
on main: Help focused "Open Settings", Settings the Account tab, Saved games the Saves tab, the report its Privacy
link. On main, Enter in Help therefore opened Settings, which was an accident rather than a feature.)

1. **The large data set box** (`web/loader.js:1710`, the `bigset-alone` focus removed). Enter no longer picks the
   first choice; the player clicks or tabs to a choice. Escape still cancels. The author chose this ("no Enter
   default").
2. **Squad Hub.** After a save or data set opens, typing no longer goes straight into the search field: a click or a
   Tab comes first. The author removed this because it opened the keyboard on a phone.
3. **Tab rows (Saved games, Settings, Squad Hub).** The arrow keys switch tabs only after the player has tabbed onto
   the row, no longer straight after the dialog opens.
4. **The year card.** Enter no longer closes it (the X had the focus). Escape, the X and a swipe down still do.

## Evidence

- On 036f389f:
  - `npm test`: 710 tests, 704 pass, 0 fail.
  - `focus-check.mjs`, `tour-check.mjs`, `whatsnew-check.mjs`, `christmas-check.mjs` and `editor-check.mjs`: all ok.
- Fail-first: on main b61ec231 with the branch's `focus-check.mjs`, 8 checks fail. They are What's new, Help,
  Settings, Saved games, the tour, the report, and Help and Saved games on a phone. Each names the control that had the
  focus. The Enter checks pass on main too, because the focused OK and Next buttons took Enter there.
- Probe (Playwright, demo site, main versus branch): the focus after each dialog opens, Enter, then Escape. On the
  branch, the dialog itself has the focus; after Escape, the canvas does.
- CI run 49004088437 on 036f389f: success. focus-check runs in the "vault, editor…" group.
- Not run: page-check (CI ran it) and same-save (no game code changed).

## Follow-up review of b0f5a602 (the four keys back) — 2026-12-12 18:38 UTC

Commits 7ab9e530 and b0f5a602, 036f389f..b0f5a602. The owner wants only the visible focus gone, so the four keys I
listed above are back, and the dialog itself keeps the focus. **No findings.** Items 1–4 of "What a player can no longer
do" above are therefore no longer lost.

### The orchestrator's questions

- **No keys taken from the game or from fields inside the dialogs.** Each new handler acts only when `e.target` is
  the dialog itself or its tab row:
  - `web/loader.js:564-566`: Saved games.
  - `web/loader.js:1707`: the large data set box.
  - `web/editor.js:1315`, `:1328` and `:1334`: Squad Hub.
  - `web/settings.js:106-107` and `:116`: Settings.
  - `web/yearcard.js:535`: the year card. It acts on the dialog itself, or on `document.body` after Skip has removed
    the focused button. It runs only while `dialog[open]` is the card.

  The game gets no key while a dialog is open anyway (`pageOwns`, `web/keyboard.js:23`). With no dialog open, none of
  these targets can be focused, because a closed dialog is not rendered. A select, input or button inside a dialog is
  its own target, so these handlers pass its keys by.
- **Handlers end with their dialog.** Only the large data set box adds a handler per opening. Its `offKey` is removed
  in `answer`, which runs on every way out: the three buttons, and Escape through `onclose`
  (`web/loader.js:1707-1713`). The handlers of Squad Hub, Settings, Saved games and the year card are added once at
  mount, as the earlier tab-row and year-card handlers were. They can do nothing while their dialog is closed, for the
  reason above.
- **No letter taken from a focused input.** `typeKey` returns unless `e.target === dialog`
  (`web/editor.js:1328`). It also returns:
  - when a modifier key is held;
  - for keys that are not a single character;
  - on any pane but Players, with no save or data set open, or with the search hidden;
  - on a coarse pointer, i.e. a phone.

  focus-check and editor-check type into the search field and find exactly what was typed ("del").
- **editor-check no longer clicks #bigset-alone at line 250.** That is fine. That case now presses Enter (the new
  path), and the click is still used at `web/test/editor-check.mjs:284`, so both ways in are tested.

### Remarks (not findings)

- **R14:** the new `dialog.addEventListener('keydown', …)` listeners never fire on the page. They are in
  `web/editor.js:1333` and `web/settings.js:115`, and the existing `#settings-tabs` listener is the same.
  `guardKeys` stops every key of an open dialog at the window in the capture phase, and only the `onPageKey` copies
  run. They are harmless fallbacks.
- **R15:** with the Squad Hub dialog focused on Players, Space moves the focus to the search field and types a space
  there. On main the search had the focus, so this matches main.

### Evidence

- On b0f5a602:
  - `npm test`: 710 tests, 704 pass, 0 fail.
  - `focus-check.mjs`, `editor-check.mjs` and `christmas-check.mjs`: all ok.
- Fail-first: on the branch's tests with 036f389f's `loader.js`, `editor.js`, `settings.js` and `yearcard.js`:
  - focus-check fails "Right switches the tab" for Settings and for Saved games.
  - editor-check fails "Right switches the tab" and "a letter typed … goes into the search".
  - christmas-check fails "Enter closes it with the dialog itself focused".
  - With only the old `loader.js`, editor-check stops with a TimeoutError at the large data set box's Enter, which is
    the line after "the box opens with no button focused".
- CI run 49009988602 on b0f5a602: success.
