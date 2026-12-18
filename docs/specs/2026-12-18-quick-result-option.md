# Option: Quick Result button (quick_result_button)

A player's request (via the owner, 18 December 2026): "Is there any way you can take off that Quick Result? I press it
by accident sometimes. Can you make it an option, on or off?"

## What it does

`quick_result_button = on` (the default): the match screen has the Quick Result button of Bosman Edition 0.8.0
(slice 14, #80) before kick off, as today. `off`: the button is not there; the match is played with Kick Off as in the
original. Nothing else changes: the Faster commentary step, the match engine and the rest of the screen are the same.

On is the default, so nobody loses the button unless they turn it off (CLAUDE.md: nothing players have is taken away).

## Hide the button, or leave it and make it do nothing

Hide it. The code allows it without moving anything:

- The original's match screen build 0x718e90 creates the left bar's buttons with an explicit column and row in the
  widget create 0x55f990 (its seventh argument). Its creates in 0x718e90 are at 0x7193aa (the clock, row 0), 0x719586
  (Kick Off, row 2) and 0x719775 (Commentary Speed, row 5); none of them asks for row 6.
- The button is ours: `quick_result_widget_before` (src/recomp_rt/win/quick_result.c), called from the widget create
  wrapper (display.c) at the Commentary Speed create (return address `rt_site_speed_button`, 0x71977a), creates it with
  the arguments of Kick Off and row 6. It is the last row of the bar, so not creating it moves no other button.
- The click (match screen input 0x71a240, wrapped in quick_result.c) acts only on a widget whose id is the button's
  (0x7d51). Without the widget no click can reach it, so the input needs no change.

A row that does nothing would be a button that looks live and is dead; a hidden one is the original's screen.

## Where it is read

At each build of the match screen, in `quick_result_widget_before`, before anything else is read or called for the
button (after the test of the call site, a read of the stack). Off then calls nothing the original does not call: the
screen is the original's. A change applies when the match screen is built next: its note says so. A button already on
the screen when the option goes off stays until the screen builds again, and still works if clicked; the screen builds
again at each state change (Kick Off, half time).

## Where it lives

A Bosman Edition option of the Game tab (Max's options; it acts on a game screen, not a squad or profile one):

- `src/recomp_rt/win/options.h` / `options.c`: `OPT_QUICK_RESULT_BUTTON`, switch, `on`, with its comment line in
  settings.txt. It goes before the rule options (they must stay last).
- The game's options box (`options_screen.c`): the last row of the Game tab, "Quick Result", note "When the match screen
  opens next". Last, so no row above it moves (tests click the box's rows by their place).
- The page: `web/settings.js` GROUPS, group Game, with the feature key `quick-result-button` (`web/features.js`, Club
  Legends first). Its row is the last of the group, on Settings, Patches as every row with a key. While it is locked for a player, the engine
  runs it at its default, on: the button stays, as today. `web/gameoptions.js` keeps the player's choice with the account.

## Checks

- `tests/options/test_options.c`: the default is on and the file gets the line with its comment.
- `tests/smoke/quick_result_option_run.py`: from start.sav to the first match screen, before kick off; with the option on
  the left bar has a button labelled Quick (it is there), off it has none. A screenshot of each.
- Same save (`smoke_run.py`): `quick-result-on` and `quick-result-off` in `SAME_SAVE_RUNS` and `MATCH_RUNS`, and the
  option off in the `off` run. A match played with Kick Off is the same with the button there or not.
- `web/test/settings-check.mjs`: the Patches row is there.
