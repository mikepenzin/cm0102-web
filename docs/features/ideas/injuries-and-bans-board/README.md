# Injuries and bans board

Feature · On the page: Squad Hub and the Scout · size S (days) · folder `injuries-and-bans-board`

## What it gives

One list of the club's injured and banned players, with the injury, the days left and the matches of the ban.

## Why

The game spreads this over the squad screen and the news; before a match the player wants it in one place.

## What it builds on

- The save's injuries (`src/recomp_rt/win/injury_init.c` touches them) and bans (`discipline_ban.c`).
- Squad Hub (`web/editor.js`).

## How it would work

A box in Squad Hub's club view: injured and banned players, sorted by return date.

## Where to start

Find where a player's injury and ban are in the save (the research notes on injuries and discipline).

## Checks

- Unit test from a faked save; a save with no injuries shows "none".

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Also the other clubs (an opponent's injuries before a match)?
