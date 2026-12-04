# Hall of fame

Feature · Season review and the career · size M (a week or two) · folder `hall-of-fame`

## What it gives

A Hall of fame for the club: most appearances, most goals, most trophies won with the club, across the career.

## Why

Club legends (the player's, not the membership) are part of a long career's story.

## What it builds on

- The save's player histories (the game shows them on the History tab), Season review's readers (`web/career.js`).

## How it would work

A tab in Season review: three short lists for the human manager's club, from the players' histories.

## Where to start

Read how a player's history is kept in the save (the research note on season review in the save:
`docs/research/2026-12-03-season-review-in-save.md`).

## Checks

- Unit test from faked histories; a player who left and came back counted once.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Only players of the human manager's time, or the club's whole history in the save?
