# Shortlist to Squad Hub and back

Feature · On the page: Squad Hub and the Scout · size S (days) · folder `shortlist-both-ways`

## What it gives

Squad Hub shows the manager's Short List from the save, and a player removed or added there is changed in the save
as well (adding exists: Scout to shortlist).

## Why

Scout to shortlist adds players; the player cannot see or tidy the list without the game.

## What it builds on

- `web/shortlist.js` (Scout to shortlist, `shortlist` in `web/features.js`), its tests.

## How it would work

A Short List tab in Squad Hub: the list from the save, with remove; changes written as Scout to shortlist writes them.

## Where to start

Read `web/shortlist.js` and how it writes the save.

## Checks

- `web/test/shortlist.test.js`: read, add, remove, a full list.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Also the game's other lists (Scouting assignments)?
