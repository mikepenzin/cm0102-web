# Club finances over seasons

Feature · On the page: Squad Hub and the Scout · size M (a week or two) · folder `club-finances-over-seasons`

## What it gives

A chart of the club's balance, income and wage bill across the seasons, from the saves and older copies the player
kept.

## Why

The game shows this season only. A chart shows whether the club grows or slides.

## What it builds on

- `club-finances` in Squad Hub (`web/savedit.js` `clubFinances`).
- Older copies (`web/vault.js`), Cloud Saves.
- The page draws charts nowhere yet: a small SVG, no library.

## How it would work

The page reads each kept save of the career (one value per save: its game date and the finances), and draws one
point per save. Only saves the player kept; a hint says so.

## Where to start

Read `clubFinances()`; decide how saves of one career are found (as in `progress-between-saves`).

## Checks

- Unit test of the points from faked saves; one save only shows a single point and a hint.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Does the save keep last season's finances itself? Then even one save gives two points.
