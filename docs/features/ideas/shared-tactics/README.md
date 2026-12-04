# Shared tactics

Feature · Community · size M (a week or two) · folder `shared-tactics`

## What it gives

Share a tactic as a link (like a Season review share): the receiver opens it and adds the tactic to the game's
tactics.

## Why

Tactics are shared on forums as files; a link is easier, works on phones, and brings new players to the site.

## What it builds on

- Tactics in Cloud Saves (`web/tacticsync.js`, `web/tactics.js`), share links (`web/shares.mjs`).

## How it would work

"Share" on a tactic in the page's tactics list: the server keeps the tactic file with a picture of the formation; the
link page shows the picture and "Add to my game". Adding writes it where `tacticsync.js` puts tactics.

## Where to start

Read `web/tactics.js` (the tactic file and its name) and `web/shares.mjs`.

## Checks

- Server tests (size limit, file check), a browser check of add.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Draw the formation from the tactic file: where are the positions in it?
