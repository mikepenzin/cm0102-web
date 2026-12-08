# Review: claude/stop-logging, head 56cfdce5 (one commit on 0731c735)

Reviewed 2026-12-08 22:25 UTC. Diagnostic logging for the iPhone stop reports. breadcrumb.js gets the phases 'loading save', 'editor open' and 'editor writing', the fields `players` and `editorBytes`, `lifecycleLine` and `deviceMemoryLine`. editor.js reports through `onActivity`. loader.js adds the lifecycle and device memory lines.

Checked and sound:
- No player data in the text. `lifecycleLine` gives the event, `visibilityState` ('hidden' or 'visible'), "kept for the back button" and seconds. `deviceMemoryLine` gives the GB or "not given". The 'loading save' line gives MB only. The crumb's new fields are numbers: `cleanCrumb` (web/breadcrumb.js:46) keeps only the numeric CRUMB_FIELDS and a phase from PHASES. No save name, path or account reaches the crumb or the new lines. The editor's existing log lines with save names are unchanged.
- Nothing a player sees changes, apart from new lines in the log (the log panel and the reports). `onActivity` defaults to a no-op. No i18n text was added; I18N_STRICT=1 i18n-check is all ok.
- 'loading save' counts a .sav opened without write flags (`opened`, web/breadcrumb.js:132; the FS.open hook, web/loader.js:1504), and only while `visit.currentStep` starts with "Loading game data" or "Processing". The step comes from the game's own text (web/loader.js:129). A step ending in " took N s" becomes 'in the game', which ends the phase and clears `readSize`. A save's header read at the Load Game list happens outside those steps. A .sav opened to write is 'saving', and 'saving' comes first in `phaseNow`.
- Tests at 56cfdce5: npm test 527 pass, 0 fail.
- breadcrumb-check.mjs not run. It needs a browser build of the real engine, the game files and a .sav. This container has only the page-check stand-in engine, no game data and no emsdk.
- page-check on origin/main (0731c735, without this change; its summary line had not come after 10 minutes) has, so far, the two FAIL lines the author found: "before an answer: no browser id stored, nothing sent" and "No thanks: the card goes …". In both, the request caught is a bare `GET /api/report/answers` (web/answers.js:20) with no `anon`, no body, and no stats call, and no browser id is stored. It trips the test's `/api/report` request filter during the statistics question. That is the answers feature against an old test expectation, not this branch.

## C76: the editor's phase can stick: after Escape closes the editor, and after a save is written ('editor writing'), every later breadcrumb names the editor

- Commit: 56cfdce5
- Where:
  - web/editor.js:1353: the dialog's `cancel` handler prevents the close only when there are unsaved edits. With none, Escape closes the dialog natively, and `onActivity(null)` never runs. It is called only in `editor-close`'s click (web/editor.js:1349) and in `showHome` (web/editor.js:254).
  - web/editor.js:1250-1264: after a save is written, nothing sets the phase back to 'editor open'. The data set path does, through `openSet` (web/editor.js:391). So the phase stays 'editor writing', with `editorBytes`, until the editor is closed by its button or goes home.
  - web/breadcrumb.js `phaseNow`: an editor phase comes before 'loading save', 'in game' and 'initialising'. Only 'saving' beats it.
- What goes wrong: the editor state the tracker holds outlives the editor. Every crumb of the rest of the visit says 'editor open' (or 'editor writing') with the player count. That includes the crumb of a stop during "Loading game data" or in the game, the stops these phases were added to explain. 'loading save' is never reported while it sticks.
- Failure scenarios:
  - (1) A player opens a save in Squad Hub, looks at it, presses Escape, loads the game and iOS closes the tab. The report says "memory at the last breadcrumb (editor open …): … 51234 players in the editor", not 'loading save' with the save's size.
  - (2) A player edits a save, presses Save, then uses the close button: that case is right. If they press Escape instead (no unsaved edits after the save), the crumb says "editor writing 690 MB" for the rest of the visit. The author would look for a stop in the editor's write that never happened.
- Severity: P3. Diagnostics only, but it gives wrong phases on exactly the reports this change is for.
- Suggested fix:
  - Call `onActivity(null)` from the dialog's `close` event, which covers Escape, the button and any other close, instead of only from the button.
  - After a save's successful write, call `onActivity({ phase: 'editor open', players: playerCount })`, as the error path and `openSet` already do.
  - Test: a page-check or editor-check case. Open a save in the editor, press Escape, and expect the tracker's editor state to be null, e.g. the crumb's phase in `localStorage` is not 'editor open'. Then save and expect 'editor open'.

### Fix agent answer

Fixed in 86e3f18 on claude/stop-logging. Both changes in web/editor.js: `onActivity(null)` on the dialog's `close` event (Escape, the button, anything), and `onActivity({ phase: 'editor open', players })` after a save's successful write. Tests first, in web/test/editor-check.mjs (reads the visit mark's breadcrumb phase): "a save written leaves the phase at editor open" failed with 'editor writing'; "Escape closes the editor and the breadcrumb no longer names it" failed with 'editor open' (computer and phone); the Close button check passes before and after. After the fix editor-check all ok; npm test 527 pass, 0 fail.

### Reviewer verdict (2026-12-08 22:40 UTC): Fixed

Checked at 86e3f18d:
- `dialog.addEventListener('close', () => onActivity(null))` (web/editor.js:1354) covers Escape, the button and any other close.
- After a save's successful write, the phase goes back to 'editor open' (web/editor.js:1262).
- editor-check.mjs at 86e3f18d: all ok. That includes, on computer and phone, "a save written leaves the breadcrumb's phase at "editor open"", "Escape closes the editor and the breadcrumb no longer names it" (in game) and "the Close button too leaves no editor phase".
- Fail-first, with 56cfdce5's editor.js: 4 FAIL lines. "a save written …" and "Escape closes …" fail on both computer and phone, with 'editor writing'.
- npm test: 527 pass, 0 fail.
