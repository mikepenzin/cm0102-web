# Progress between two saves

Feature · On the page: Squad Hub and the Scout · size M (a week or two) · folder `progress-between-saves`

## What it gives

In Squad Hub, pick two saves of one career (or a save and an older copy): each player of the club, and the Scout's
players, with ability and attributes then and now, the biggest risers first. "Who grew this season?"

## Why

The game shows a player as he is now only; how he developed is hard to see. Players keep older copies already (the
vault's older copies, Cloud Saves).

## What it builds on

- The save reader: `web/savedit.js` (`rating`, `shown`), the Scout's rows (`web/scout.js` `scoutIndex`).
- Older copies of a save in the vault (`web/vault.js`) and Cloud Saves.
- Squad Hub's lists (`web/editor.js`).

## How it would work

A tab "Progress" in Squad Hub when a save is open: choose the other save (same career: the same human manager and
start date). The page reads both and matches players by id; a table with then, now and the change, sorted by the
change of ability or of one attribute. Read only.

## Where to start

Read `web/scout.js` (`scoutIndex`) and `web/savedit.js` (`read`, `rating`); check that player ids stay the same
across saves of one game. The Scout's tests (`web/test/scout.test.js`) show how a save is faked in a test.

## Checks

- Unit test with two faked saves: changes computed, players only in one save shown as joined or left.
- `web/test/editor-check.mjs`-style browser check of the tab.
- Memory: two big saves open at once (the 690 MB measurements: `web/README.md`).

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Hidden values: show the change of current ability (hidden) or only of the attributes the game shows? Mike (the same
  exception as hidden attributes).
- Squad Player and up (like the full Scout), or free?
