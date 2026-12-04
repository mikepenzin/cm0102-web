# Value for money

Feature · On the page: Squad Hub and the Scout · size S (days) · folder `value-for-money`

## What it gives

The Scout gets a sort "value for money": players with the most ability (or attributes the player chose) for their
value and wage come first, so a bargain shows at the top.

## Why

The Scout finds good players; the question after is "which can my club afford". Today the player compares by hand.

## What it builds on

- The Scout (`web/scout.js`: `scout`, its filters and order), its columns in `web/editor.js`.
- A player's value and contract in the save (`web/savedit.js`).

## How it would work

A sort choice in the Scout: rating divided by value (with a floor so free players do not all come first), and a filter
"value up to". The value is the game's own (what the game shows on the player screen).

## Where to start

Read `scout()` and its order; find where the value and wage of a player are in the save (Squad Hub's player details
already read the contract).

## Checks

- `web/test/scout.test.js`: the order for a few faked players; a free player and a 0 value.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- The formula: ability per million, or a mix with age? Try a few on a real save and pick with Mike.
