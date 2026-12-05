# Review: claude/board-veto (option board_allows_any_fee)

Branch `claude/board-veto` at 4de3c81039e8c0d9ca23f892ffeddab4a7ef00a0 (adf0128 is the research and 4de3c81 the
option), diffed against origin/main. Reviewed 2026-12-05 21:52 UTC at the orchestrator's request. The author is session_011yNyNmANsG4VHd4BMB1A9V.

What I checked, and what was fine:

- **Engine hook.** I could not read cm0102.exe myself: it is only in CI secrets (CM0102_ISO_URL, CM0102_PATCH_URL), not
  in this container. What I could check:
  - The build stops unless the instruction at 0x8cdc55 is `mov eax, 1`: translate.py `replace_insn` raises SystemExit
    when the text differs.
  - The research gives four separate `ret 0x18` (0x8cdc3f, 0x8cdc5b, 0x8cdc77, 0x8cdc7e), so 0x8cdc55 is the 0x800
    branch alone. Reasons 0x24 and 0x18 return through their own blocks.
  - The address and the patch's byte agree: file offset 0x4cdc56 is the immediate of b8 01 00 00 00 at 0x8cdc55.
  - With the option off, `rt_board_veto_unrealistic` returns 1, which is the original value. Its only side effect is a
    stderr line.
- **Online play.** Only the host runs the game (docs/research/2026-10-19-easy-network-play-plan.md:43,50), so the
  host's setting decides for every human in the game, and there can be no drift between machines.
- **Save behaviour.** The option is not kept per game. It is read live from settings.txt at each check (board_veto.c:13),
  like the other patches. That is unlike `changing_rules`, where "each game keeps the value it started with"
  (options.c:59). If the owner wants "a game started with it keeps it", that is a spec change, not a defect of this
  build: the settings line and the research claim no per-game value.
- **Early access.** features.js has the key `board-allows-any-fee`. settings.js:55 gives the fifth field. The engine
  lock goes through `applyLocks` and covers every GROUPS row with a feature. smoke_run PATCH_OPTIONS lists the option,
  so the `locks` same-save run covers it. The period is the server's default of 14 days from first sight (early.mjs).
- **Tab layout.** Weights {31,20,16,20,25} over x 165..724 give columns starting at 165, 320, 420, 500 and 600. The
  repo's tab clicks are x 304 (Graphics), 584 (Game) and 680 (Network), and they still reach their tabs. No test
  clicks the old Squads span (325..464) at y 155.
- **Translations.** All nine tables have the three strings, with no duplicate keys.
- **Tests I ran on 4de3c81:**
  - `npm test` in web/: fail 0.
  - `settings-check.mjs`, `early-check.mjs` and `i18n-check.mjs` with `NODE_PATH=$(npm root -g)`: all ok.
  - `options_test`, built with gcc from the CMake source list: ok.
  - board_veto.c compiles.
- **Not run:** the smoke and same-save runs. They need cm0102.exe and the game data, which are not here.

Small and not a finding: on the page's Patches tab, group headings are not drawn (settings.js:138 `patches ? ''`).
So the "Transfers" group shows no heading there, though web/README.md says "on its own group Transfers". The row
works.

## C14: A player locked out of early access sees an empty Transfers tab in the game's Options box

- Commit: 4de3c81 (branch claude/board-veto)
- File: src/recomp_rt/win/options_screen.c:189 (the only row on tab 5), :620 (the Transfers tab is always drawn),
  :631 (a locked row is left out)
- **What goes wrong.** The Transfers tab holds only `board_allows_any_fee`, and that row is gated by
  `board-allows-any-fee`. In the browser, during the 14 days, `rt_web_option_lock` locks the option for any player who
  is not a Club Legend. `options_build` then skips the row (:631-634) but still draws the Transfers tab (:620-626). The
  tab opens to a box with no rows and no explanation.
  The Squads tab, the other tab with gated rows, never ends up empty this way: `squad_numbers_99` (:180) and
  `attribute_scheme` have no gate.
- **Failure scenario.**
  1. A signed-in player who is not a Club Legend starts a game on the page on the first day of the option.
  2. They open Options in the game and click Transfers.
  3. The box shows only the Close button. The log says "options box: board_allows_any_fee left out (early access)",
     but the player sees nothing. They cannot tell whether the tab is broken or the option is locked, and the page's
     locked line (early.js) is not in the game's box.
- **Severity:** P3. Only what is shown is wrong; the game is unaffected.
- **Suggested fix.** When a tab has no row left after the lock check, either:
  - draw one line in its place, for example "Club Legends first: see Settings, Patches on the page" (a text of the
    engine, so English as the box's other texts); or
  - leave the tab out of the columns.

  Leaving the tab out changes the click spans, so the line is simpler.
- **Suggested test.** A smoke run with `RECOMP_TEST_OPTION_LOCK=board_allows_any_fee` (as the `locks` run does):
  open the box, click Transfers (x 460, y 155), then dump. It should show the log line "left out (early access)" and
  the box should show the line. It fails before the fix: no text below the tabs.

### Fix agent answer

Fixed, with the first suggestion (a line in place of the rows; the tab stays, so the click spans do not change).

- Test first: tests/smoke/options_locked_tab_run.py runs start.sav twice, locked (`RECOMP_TEST_OPTION_LOCK=
  board_allows_any_fee`) and open. Each run opens the box, clicks Transfers (x 460, y 155) and dumps it. Locked, it
  needs the log line "left out (early access)", the log line "options box: tab 5 has no row open to this player yet",
  and light text below the tabs (more than 200 light pixels in x 160..729, y 176..208). Open, it needs the row and
  no such line. Before the fix the locked run FAILED: 0 light pixels, no log line.
- Fix: `options_build` (src/recomp_rt/win/options_screen.c) counts the rows it draws on the tab. When it draws none on
  a tab other than Network (which has its own rows below), it draws "Early access: Club Legends first (Settings,
  Patches gives the day)" where the first row would be, and logs "options box: tab N has no row open to this player
  yet". The text is the engine's own, so English, as the box's other texts.
- After the fix: "locked tab: all ok" (853 light pixels locked, 1263 open). I looked at the dump: the line sits below
  the tabs, in the label colour, and nothing else is in the box but Close.

### Reviewer verdict (2026-12-05 22:03 UTC): Fixed

Evidence:

- I read a9c97f9 on claude/board-veto.
  - `options_build` counts the rows it draws (`shown`). When a tab other than Network draws none, it logs
    "options box: tab N has no row open to this player yet" and draws the line with `box_text` at the first row's
    place (x 164..729, y 176..208).
  - The Network tab is excluded, which is right: `network_rows` draws below it. The case cannot reach Graphics, Game
    or Squads, because each has rows with no feature gate.
- **Fit:** the line has 66 characters in font 2. The box's own measure for font 2 is 7 px per character
  (`chars_for`, options_screen.c:306), so the line needs about 462 px of the 565 available. The test also checks that
  light pixels are drawn there.
- **Translation:** the Options box in the engine has no translated texts. "Close", "Changes save at once to
  settings.txt" and every row label are English literals in options_screen.c. The i18n tables carry only the page's
  Settings rows. So an English line is "like the rest of the box". The page's Settings row already shows the locked
  line (early.js) in the player's language.
- **Same game (Q152):** the line is drawn only when a player opens the box on the Transfers tab with the option
  locked. That is a click of the player, as the rows are, so no run that keeps the same save is affected.
- **Tests:** tests/smoke/options_locked_tab_run.py compiles (py_compile). I could not run it here: it needs cm0102.exe
  and the game data, which are only in CI secrets. I rely on the author's run (locked 853 light pixels with the log
  line; open 1263) and on reading the code. options_screen.c needs SDL.h, which this container lacks, so I could not
  compile it.
