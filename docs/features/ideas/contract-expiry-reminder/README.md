# Contract expiry reminder

Feature · In the game (options, off by default) · size S (days) · folder `contract-expiry-reminder`

## What it gives

A news item when a player of the squad reaches a chosen time before his contract ends (e.g. 9 months), so no one
leaves on a free by surprise.

## Why

Under the Bosman ruling (the edition's name) a player can sign elsewhere six months before his contract ends; the
original warns late or not at all (check this first).

## What it builds on

- The save's contracts (Squad Hub's player details, `web/savedit.js`; the game's contract records).
- The news item code of the original.

## How it would work

An option `contract_reminder` = off (default) or a number of months (6, 9, 12). Once a month the runtime looks at the
human manager's squad and adds one news item listing the players whose contracts end within that time and were not
listed before.

## Where to start

Find the function of the original that does the nearest thing (the function map, `docs/research/function-map/`: names
are hints) and read it; write the research note `docs/research/<date>-<slug>.md` with the addresses cited (CLAUDE.md).
Then the option: `src/recomp_rt/win/options.c` (a KIND_SWITCH, off by default, its settings.txt text), a runtime file
in `src/recomp_rt/win/`, its call sites in `tools/recomp/callsites.py`, `tests/options`.

Check first whether the original already warns (the assistant's news): read its news types.

## Checks

- Same save with the option off. On: each player listed once, not again after a renewal unless the new date comes
  near.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Does the original already warn? Then this may be only a matter of timing.
