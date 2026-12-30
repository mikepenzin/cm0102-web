# Squad planner

Feature · On the page: Squad Hub and the Scout · size M (a week or two) · folder `squad-planner`

**Built** (23 December 2026): web/README.md, "Squad planner (Planner)". What follows is the idea as it was written.

## What it gives

A view of the club's squad by position (goalkeepers, defenders by side, ...) and age, marking contracts that end this
season or next, players out on loan, and the gaps ("no left back under 30").

## Why

Planning a squad is the core of the game; the game's own squad screen is a list. A planner shows the shape at a glance,
and works on a phone.

## What it builds on

- Squad Hub's Players list and player details (`web/editor.js`, `web/savedit.js`: `positionText`).
- The save's contracts and loans.

## How it would work

A tab "Planner" in Squad Hub for the human manager's club: a column per position, a card per player (name, age,
rating, contract end), colours for ending contracts and loans; a line of gaps under it.

## Where to start

Read how Squad Hub lists a club's players and their positions (`positionText`), and where the contract end date is.

## Checks

- Unit test of the grouping (a player with two positions shows in both or in his best one: decide).
- Browser check at phone width.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Decided

- A player stands under his best position and is cover in the others.
- The gaps count the first team; the reserves show on request.
- With the game's option Show attributes as: Hidden the ability number stays away.
- After the days of Club Legends it is a part of Membership, as the Scout; the switch is one place (`plannerPart`, `web/loader.js`).
