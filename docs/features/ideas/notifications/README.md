# Notifications

Feature · The account and the app · size M (a week or two) · folder `notifications`

## What it gives

Notifications on the phone or computer, each kind turned on by the player: "your Cloud Save is in", "a new database in
the Library", "Club Legends: a new feature".

## Why

Brings players back; the installed app can show them.

## What it builds on

- The installed app and its service worker (`web/sw.js`), the server's mails (`web/mail.mjs`) as the model of what is
  sent.

## How it would work

Web Push: the page asks permission only after the player turns one on; the server keeps the subscription per account
and sends with VAPID keys. Safari on iPhone needs the app installed to the home screen.

## Where to start

Read `web/sw.js`; check the Web Push support of each browser the page supports (`web/README.md` Browser requirements).

## Checks

- Server tests of subscribe and send; a browser check with a faked push.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Which notifications first? The privacy page needs a sentence: Mike approves.
