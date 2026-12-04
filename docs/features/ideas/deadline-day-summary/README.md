# Deadline day summary

Feature · In the game (options, off by default) · size M (a week or two) · folder `deadline-day-summary`

## What it gives

On the last day of each transfer window, one news item lists every transfer of the window in the player's leagues:
player, from, to, fee.

## Why

Transfers between other clubs come as single news items (or not at all, by the player's news settings) and are easy
to miss; a summary is what fans read on deadline day.

## What it builds on

- The transfer windows per nation (`docs/research/2026-10-16-sweep-rulebooks.md`, section 3.1: 12-byte records in the
  rules constructors).
- The game's transfer history (the save's transfers; Season review reads the biggest signing and sale:
  `web/career.js`).
- The news item code of the original (the function map: news).

## How it would work

An option `deadline_summary`, off by default. On the last day of a window of a nation whose league the player plays
in, the runtime builds a news item from the window's transfers in that nation's leagues, sorted by fee.

## Where to start

Find the function of the original that does the nearest thing (the function map, `docs/research/function-map/`: names
are hints) and read it; write the research note `docs/research/<date>-<slug>.md` with the addresses cited (CLAUDE.md).
Then the option: `src/recomp_rt/win/options.c` (a KIND_SWITCH, off by default, its settings.txt text), a runtime file
in `src/recomp_rt/win/`, its call sites in `tools/recomp/callsites.py`, `tests/options`.

Find how the game adds a news item (its type, its text lines) and where the window's last day is known.

## Checks

- Same save with the option off; with it on, the item appears on the last day only, once per window and nation.
- A window with no transfers: no item (or "no transfers").

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- One item per nation, or one for all the player's leagues?
- Long lists: the news screen's room. Cut at the top 20 by fee?
