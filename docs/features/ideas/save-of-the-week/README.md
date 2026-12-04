# Save of the week

Feature · Season review and the career · size M (a week or two) · folder `save-of-the-week`

## What it gives

A player may enter a shared Season review for "Save of the week". The admin page lists the entries; Mike picks one,
and the site's start page shows it for a week.

## Why

Community and a reason to share; the site gets a fresh story each week.

## What it builds on

- Share links (`web/shares.mjs`: the picture and text are on the server already), the admin page (`web/admin.html`).

## How it would work

An "Enter Save of the week" button on a share; entries kept on the server (one per account per week); the admin page
has a list with Pick; the start page shows the picked one with its link.

## Where to start

Read `web/shares.mjs` (what a share keeps, its owner, its limits) and the admin page's sections.

## Checks

- Server tests: enter, one per week, pick, delete with the account.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Privacy: the entry shows the manager's name? Only what the share shows (the player chose to share it).
- Legal pages: does a new use of shared content need a sentence? Mike approves each changed sentence.
