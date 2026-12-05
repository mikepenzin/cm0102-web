# No complaints about training a new position

Feature · Asked for by players (to build) · size S (days) · folder `no-complaints-new-position`

## What it gives

A player trained in a new position no longer comes to the manager to complain about it. The training goes on as
usual.

## Why

Asked for by a player (5 December 2026). Retraining a player is common (a full back made a winger), and the complaints
spoil it. The CM0102Patcher community has the patch ("No Complaining About Training New Positions").

## What it builds on

- The patch's notes: `docs/features/patcher/rules-fitness-and-training/README.md` (8 bytes in 4 places; the hints
  `STAFF_CONTRACT::apply_event_flags` 0x867700 and `TRAINING_MANAGER::update_player_training` 0x8b1750, names to be
  checked by reading the code).
- Nothing of the patcher is copied (no licence): the Bosman Edition makes the same change in its own code.

## How it would work

An option `no_position_complaints` = off (default) / on. On: the event that makes a player complain about his new
position is not raised; everything else of training stays as it is.

## Where to start

Find the function of the original that does the nearest thing (the function map, `docs/research/function-map/`: names
are hints) and read it; write the research note `docs/research/<date>-<slug>.md` with the addresses cited (CLAUDE.md).
Then the option: `src/recomp_rt/win/options.c` (a KIND_SWITCH, off by default, its settings.txt text), a runtime file
in `src/recomp_rt/win/`, its call sites in `tools/recomp/callsites.py`, `tests/options`.

Read the code at the patch's addresses first: what the 4 places decide, and whether one of them is shared with other
complaints (which must stay).

## Checks

- Same save with the option off. On: a player set to train in a new position goes a season without the complaint;
  other complaints (playing time, contract) still come.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Max: an option (off by default), or the way for everyone?
