# Monthly challenge

Feature · Community · size L (more) · folder `monthly-challenge`

## What it gives

One challenge a month ("promote a club from the lowest English league in three seasons"). Players send their save; the
page checks it and lists those who made it.

## Why

A reason to come back each month, and a community moment.

## What it builds on

- The save reader (`web/savedit.js`), Season review's readers (`web/career.js`), the monthly draw's page and mails
  (`web/draw.mjs`).
- `challenge-modes` for rules the game enforces.

## How it would work

Each challenge is a check function over the save (club, seasons, results). The player sends the save; the browser runs
the check (the save never leaves the browser) and sends only the result with a few facts; the server lists it.

## Where to start

Read Season review's readers; write the first challenge's check as a pure function with tests.

## Checks

- Unit tests per check; an edited save (the save editor exists) must not pass: compare with the save's own history.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Cheating: a save edited with Squad Hub. Accept it as a game of honour, or check the history?
