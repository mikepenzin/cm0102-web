# Milestones

Feature · Season review and the career · size S (days) · folder `milestones`

## What it gives

Season review marks milestones: the 100th win, the first title, ten seasons at one club, a promotion in each of three
seasons. Each is a line in the review and can be shared.

## Why

Small moments to share between the big ones; they bring players back to the review.

## What it builds on

- Season review's facts (`web/review.js`), share text (`shareText`).

## How it would work

The page computes milestones from the seasons it reads; a list of rules (count of wins, titles, seasons at a club). A
milestone shows in the season it was passed.

## Where to start

Read Season review's data; write the milestone rules as a pure function with tests.

## Checks

- Unit tests per rule; a season that passes two milestones.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Which milestones? A first list of ten, Mike picks.
