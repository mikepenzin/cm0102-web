# Export to a spreadsheet

Feature · On the page: Squad Hub and the Scout · size S (days) · folder `export-to-spreadsheet`

## What it gives

A button "Download as CSV" under the Scout's results and the Players list: the rows with their columns, for a
spreadsheet.

## Why

Players who plan in spreadsheets copy numbers by hand today.

## What it builds on

- The Scout's and Players list's rows (`web/scout.js`, `web/editor.js`).
- The page already saves files (Season review's picture, Download all).

## How it would work

The page builds the CSV from the rows on screen (with the same columns and the shown values), in UTF-8 with a BOM so
Excel reads accents, and saves it.

## Where to start

Read how the Scout builds its rows and how the page saves a file (`web/review.js` Save picture).

## Checks

- Unit test: quoting of names with commas and quotes, accents.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Free, or Squad Player like the full Scout? The free Scout is cut (`freeCut`): export only what is shown.
