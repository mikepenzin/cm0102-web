# Career review

Feature · Season review and the career · size M (a week or two) · folder `career-review`

## What it gives

A Career review next to the Season review: every season of the save in one view (club, league finish, trophies, top
scorer), totals (trophies, wins), and one picture to share for the whole career.

## Why

Season review shows one season; long careers (20 seasons) are what players are proudest of.

## What it builds on

- Season review (`web/review.js`, `web/career.js`: `openCareer` reads every season already), share links
  (`web/shares.mjs`).

## How it would work

A "Whole career" choice at the top of Season review's season list. The picture: 1200 by 675 as Season review, with a
row per season (or the best ones when there are many).

## Where to start

Read `openCareer` and `drawPicture`; see what each season's record holds.

## Checks

- `web/test/career.test.js`, `review-check.mjs` with a career of many seasons (and a manager who changed clubs).

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- How many seasons fit the picture? The best ten, or a strip of finishes?
