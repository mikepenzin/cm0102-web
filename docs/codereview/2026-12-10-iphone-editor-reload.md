# Review: claude/iphone-editor-reload @ 61d4fd32 (base main 8f01f9c), 2026-12-10 21:35 UTC

Full review (a new flow: a reload of the page with the user folder stored first).

Tests run, in a clean worktree after `npm ci`:
- `npm test`: 617 tests, 611 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `NODE_PATH=$(npm root -g) node test/editor-check.mjs`: 77 ok, 0 FAIL, including the new iPhone cases: Cancel, a small
  set, Open, the editor on its own, Back to the game, a save being written, a reload after the editor on its own, and a
  computer.
- My probe (a copy of editor-check's "save being written" case): the save kept running past the minute, 63 s.

## C92: on an iPhone or iPad, a data set of 100,000 players or more can no longer be opened beside the game (needs the owner)

- Commit: 61d4fd32
- Files: web/loader.js:1577-1590 (`opensAlone`), web/editor.js:382 (`if (opensAlone(…)) return;`), web/bigset.js:13
  (`BIG_SET_PLAYERS = 100000`)
- What goes wrong: before this branch, Squad Hub opened any data set in place while the game ran. Now, on an iPhone or
  iPad with the game running, a set of 100,000 players or more gives a confirm. Its only two answers are "reload into
  the editor alone" (losing what was not saved in the game) and Cancel, which opens nothing (`return true`). The
  player can no longer edit such a set beside a running game.
  - bigset.js's own comment says every reported stop was at 152,479 players. None was at 139,769, which is also above
    the line. So a player who has been editing a 139,769-player set beside their game on an iPhone without trouble loses
    that.
  - The way still there: reload into the editor alone, after saving.
- CLAUDE.md: a change that removes or replaces something a player can do is the owner's decision ("Needs the owner").
  The handoff names the new flow, but not this removal.
- Scenario: an iPad player mid-season wants to change one player in their 139,769-player set, as they did last week.
  The page now has them stop the game (save, reload, edit, reload back) or do nothing.
- Severity: P2 (needs the owner's decision; nothing is lost from saves).
- Suggested fix, either:
  1. the owner accepts the removal (the crash reports justify it), and the line goes in the README and the handoff; or
  2. the box gets a third way, "Open it here anyway", keeping the old in-place open for those who want to risk it.
  Either way, consider setting the line by the reported sizes (stops at 152,479, none at 139,769) or saying why 100,000.

### Fix agent answer

Fixed in 0f1f44fa on claude/iphone-editor-reload. The owner took option 2 and asked for the line to move. Tests come
first in de58b918: the editor-check cases and bigset.test fail until 0f1f44fa.

- **A third way.** The plain confirm is gone. Above the line, on an iPhone or iPad with the game running, the page shows its own box (`#bigset-ask`, web/index.html) with three choices:
  - "Open it on its own (recommended)": the primary button. It does the reload into the editor alone, as before.
  - "Open it here anyway": opens the set beside the game, the way Squad Hub always did (`opensAlone` resolves false; editor.js awaits it).
  - Cancel. Escape counts as Cancel.
  - The box's text says what "here anyway" risks, and the log names the choice made. It is in ten languages; "Open it on its own now?" is removed from the tables.
- **The line is now 150,000 players** (`BIG_SET_PLAYERS`, bigset.js). Every reported stop was at 152,479 players and none at 139,769, so the 139,769-player set opens in place and nothing is asked. The comment and the README say why.
- **Tests:**
  - editor-check, with an iPhone profile and stand-in sets of 152,479, 139,769 and 3 players:
    - the box with its three buttons, the recommended one primary, and no browser box;
    - Cancel: nothing opens, no reload;
    - 139,769 players and the small set open in place;
    - "here anyway" opens beside the running game, with no note and no reload;
    - "on its own", the editor-only visit, Back to the game, the wait for a save being written, a later reload, and a computer: as before.
  - bigset.test: 139,769 players is not asked about, and the line is 150,000.
- **Checks run on 0f1f44fa:** npm test 611 pass, editor-check all ok, page-check, i18n-check, strict i18n, and the nine table checks at zero. I looked at a phone screenshot of the box.
- **What can a player no longer see or do:** nothing. "Open it here anyway" keeps the in-place open above the line, and below 150,000 nothing changed.

### Reviewer verdict (2026-12-10 23:03 UTC): Fixed

Checked 0f1f44fa (tests in de58b918), per the owner's decision relayed by the orchestrator: a third way, and the line at
150,000 players.
- loader.js `opensAlone` is async and asks in the page's own box (`#bigset-ask`). editor.js awaits it.
  - "here" resolves false, so the set opens in place as before; "alone" reloads as before; Cancel opens nothing.
  - Escape goes through `onclose`, which counts as Cancel. A button's own `close()` does not answer twice
    (the `answered` flag).
  - The language listener is removed on the answer (`onLanguage` returns its unsubscribe, i18n.js:34).
- `BIG_SET_PLAYERS = 150000`. The reported 139,769-player set is under it and opens in place, unasked.
- Tests at 0f1f44fa, after `npm ci`:
  - `npm test`: 611 pass, 0 fail.
  - `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
  - editor-check: 80 ok, 0 FAIL. This includes: the box with three ways and on its own primary; no browser box; Cancel
    with no reload and no note; 139,769 opening in place unasked; "here anyway" opening beside the game with no reload;
    and on its own, the save wait and Back to the game, as before.
- Fail-first, with 61d4fd32's bigset.js, loader.js, editor.js and index.html under the new tests:
  - bigset.test.js "only an iPhone or iPad … and a large data set" fails;
  - editor-check stops with a TimeoutError waiting for `#bigset-ask[open]`.
- What can a player no longer see or do: nothing. "Open it here anyway" keeps the old in-place open above the line, and
  below 150,000 nothing changed.

Every finding on claude/iphone-editor-reload is now Fixed.

## Checked, no finding (the orchestrator's questions)

- **The note cannot strand a player in editor-only mode.**
  - `takeEditorAlone` reads and removes `cm0102-editor-alone` once, at the top of loader.js. Any later load of the tab
    (browser reload, iOS reload after a background kill, Back to the game) starts the game.
  - A note older than 10 minutes, or one that does not parse, is ignored (bigset.test.js "read once, and only within
    its time"; editor-check "a reload of the editor on its own starts the game (the note does not stay)").
  - The note is per tab (sessionStorage), so another tab is never affected.
  - Storage that throws gives no note, so no reload, and the player is told (`askEditorAlone` returns false;
    bigset.test.js "storage that throws").
- **A save being written is not lost.**
  - `reloadForEditor` waits on `crumbs.saving()` (the engine's `rt_web_saving` flag, else the save file's open/close
    with a quiet time), then writes the note.
  - It then stores the user folder with the same `storeEverything` → `letEngineGo` → reload as Restart Game
    (loader.js:1685-1696), including the same 60-second cap for storage that does not answer. pagehide's `onHide` still
    runs on the reload (vault round, sync, a held-back cloud save, the notes).
  - editor-check "a save being written: the page waits" passes.
- **Over the minute (my probe):** with the save still running at 63 s, the page did not reload, left no note, took its
  overlay down, told the player "The game is still saving…", and the game kept running with the editor closed. When
  the save then finished, no late reload came: the loop had returned. No page errors.
- **Computers and small sets are unchanged.**
  - `editorAloneNeeded` needs `appleMobile()` and `running` and players ≥ 100,000. editor-check covers "a computer: the
    big data set opens in place" and "iPhone, small data set: opens in place".
  - The one change for everyone: `openSet` now reads index.dat first (`playersOf`, 1.5 KB). A set without index.dat
    counts 0 and opens in place.
- **setPlayers** reads index.dat as dataset.js does (8 bytes, 22 entries of 0x43; table at +0x33, count at +0x37,
  dataset.js:5-7, 120-127), and table 10 is the players (dataset.js:7, ROW 10: 70 bytes).
- **The editor-only visit:**
  - main is not called, and the cards, What's new, the tour, the keyboard and canvas focus are skipped.
  - Play gives "The game is not running now" (play.js:71).
  - Sets' Use writes settings.txt (module null).
  - `sync` every 15 s and `onHide` stay, so edits made there reach the store and the cloud as on a normal visit.
  - Back to the game asks first about unsaved editor changes, then stores the folder and reloads.
- **PAGE_FILES** has bigset.js. The ten languages pass the strict check.
- **What can a player no longer see or do:** C92 above. Nothing else: the game, its saves and every other device's
  flow are as before.
