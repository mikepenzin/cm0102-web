# Give a membership

Feature · The account and the app · size M (a week or two) · folder `give-a-membership`

## What it gives

Buy a Squad Player month (or more) for a friend by email; the friend gets a mail and the level when they sign in.

## Why

Players recommend the game to friends; a gift is an easy way in.

## What it builds on

- The admin page's gifts (`grants/<id>.json`, levels: `web/levels.mjs`), Buy Me a Coffee (`web/billing.mjs`, its webhook in `web/cloud.mjs`), mails.

## How it would work

A gift paid on Buy Me a Coffee (Paddle was removed on 7 December 2026); its webhook makes a gift for the email given; the server mails the
friend; signing in with that email gives the level for the time paid.

## Where to start

Read how gifts are kept and how `levelOf` reads them, and the Buy Me a Coffee webhook in `web/cloud.mjs`.

## Checks

- Server tests: the webhook makes the gift, the level shows, it ends on time; a refund takes it back.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Terms and refunds pages: new sentences, Mike approves.
