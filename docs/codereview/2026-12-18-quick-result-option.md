# Review: claude/quick-result-option (option quick_result_button)

Reviewed 2026-12-18 17:40 UTC by the review agent. Branch claude/quick-result-option at 75c20496 (4bfff29f spec and tests, 75c20496
the option), on main. Game code, so a full review.

**No findings.**

## What changes in the game

- One test is added in quick_result.c `quick_result_widget_before`:
  `!options_bool(OPT_QUICK_RESULT_BUTTON)` returns before the button is created. It is the only place the button is
  made (display.c:140, in the widget_create wrap 0x55f990, for every screen size).
- With the option off, nothing of quick_result.c runs for the screen. The match screen is built by the original's
  0x718e90 without our row 6, and played with Kick Off.
- With the option on (the default), the code path is the same as main's.
- The holiday hooks of quick_result.c act only after a click (the quick_entry state), so they cannot act without the
  button.

## The orchestrator's points

- **Classic mode:** the hook sits in the widget_create wrap for every screen size, before the classic/wide branch. So
  on and off behave the same in both: off, no button.
- **Online games:** the button was never made for a network game (quick_result.c header, quick_entry). The option
  changes nothing there, whoever's option it is.
- **Keyboard shortcut:** there is none. `git grep -i "quick.result"` over src and web/*.js finds only quick_result.c,
  the option's own lines and unrelated "quick results" of the season code.
- **Locked players keep the button:** options_lock (options.c:603-619) stores the player's value and sets text_value
  to the definition's default while locked. The default is "on", so options_bool is 1. The page cannot change a
  locked option (options.c:575, :588). early-check shows the page locking and unlocking `quick_result_button` with the
  others.
- **What a player can no longer see or do:** nothing. The default keeps the button, and only a player who turns it off
  loses it, by their own choice. The options box row is the last of the Game tab, so no row above it moves.

## Web side

- features.js has the key `quick-result-button`. settings.js has its row with the fifth field `quick-result-button`,
  as CLAUDE.md asks of a new option. KEPT_OPTIONS and the fake engine's list are updated, and the ten languages are
  added.
- smoke_run.py has the option in PATCH_OPTIONS, the `off` run, the SAME_SAVE_RUNS pair and the MATCH_RUNS pair.

## Checks run here (75c20496)

- options_test (cmake/ninja Release): ok.
- npm test: 999 pass, 0 fail.
- I18N_STRICT=1 i18n.test: 11 pass.
- settings-check: all ok (61 ok).
- early-check: all ok.
- Not run here (no full game Data or prematch.sav): quick_result_option_run.py, same-save, the match runs, and the
  classic-mode screen smoke. Those are the author's. Their handoff names --match with Max's prematch.sav and the
  classic smoke as not run, so they are still open before the merge.
- CI: the Actions API listed no run for 75c20496 at this review.
