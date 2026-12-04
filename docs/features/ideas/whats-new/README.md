# What's new

Feature · The account and the app · size S (days) · folder `whats-new`

## What it gives

After a new version loads, a short card lists what changed for players (two to five lines), in their language.

## Why

The reload prompt (`web/release.js`) says only that a version is new; players do not see what they got, and Club
Legends miss early features.

## What it builds on

- `web/release.js` (the version), `/version.json`, `CHANGELOG.md`, the i18n tables.

## How it would work

A short list of player lines per release in a file the server serves with the version; the page shows the card once
after loading a new version (remembered in the browser).

## Where to start

Read `web/release.js` and how `/version.json` is made (`web/deploy/release.sh`).

## Checks

- Unit test: the card once per version; no card on the first visit.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Who writes the lines? Part of each release (skill `release-posts` writes the forum posts already).
