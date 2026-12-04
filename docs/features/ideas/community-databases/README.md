# Community databases

Feature · Community · size M (a week or two) · folder `community-databases`

## What it gives

A player can send a database (an edited data set) to the Library; the admin page approves it before others see it.

## Why

The forum makes many databases; bringing them to the Library makes the site the place to find them.

## What it builds on

- The Library (`web/library.mjs`, its admin section), data sets (`web/dataset.js`, `web/datasets.js`).

## How it would work

"Send to the Library" on a data set (Squad Player and up): the zip goes to a waiting area; the admin page lists it with
its sender, Approve (with name, picture, description) or Refuse. The sender is told.

## Where to start

Read `web/library.mjs` (how a database is added by the admin today) and `inspectSetZip` (`web/cloud.mjs`).

## Checks

- Server tests: send, size limit, approve, refuse, the sender's account deleted.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Rights: the sender must own or be allowed to share the data. A sentence in the terms: Mike approves.
