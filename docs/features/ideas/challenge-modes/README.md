# Challenge modes

Feature · In the game (options, off by default) · size M (a week or two) · folder `challenge-modes`

## What it gives

At Start new game the player can pick one or more challenges: no signing above a fee, youth only (no signings over
21), blind mode (no attributes on the player screen), no scouting reports. The game keeps them; the Season review
names them.

## Why

Long-time players set themselves such rules by hand (forum challenges). Built in, the game enforces them and the
review can show "won the league with youth only".

## What it builds on

- New-game settings kept by the game: `changing_rules` ("each game keeps the value it started with").
- `../patcher/blind-mode`.
- The transfer offer code (the bid screen: `transfer_screens_build_bid_screen` 0x8e9760, a hint).
- Season review (`web/review.js`, `web/career.js`).

## How it would work

Settings chosen at Start new game, stored with the save, never changed later. Each challenge blocks one action with a
message ("Youth only: you cannot sign a player over 21"). The review reads them from the save and shows a badge.

## Where to start

Find the function of the original that does the nearest thing (the function map, `docs/research/function-map/`: names
are hints) and read it; write the research note `docs/research/<date>-<slug>.md` with the addresses cited (CLAUDE.md).
Then the option: `src/recomp_rt/win/options.c` (a KIND_SWITCH, off by default, its settings.txt text), a runtime file
in `src/recomp_rt/win/`, its call sites in `tools/recomp/callsites.py`, `tests/options`.

Start with one challenge (the fee cap: one check in the bid screen) to settle where the setting lives in the save.

## Checks

- Same save with no challenge chosen.
- Each challenge: the blocked action shows the message; everything else plays as before.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Which challenges first? Mike.
- Where in the save do the settings live, so an older Bosman Edition can still load the save?
