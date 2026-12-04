# Magnifier on phones

Feature · The account and the app · size M (a week or two) · folder `magnifier-on-phones`

## What it gives

On a phone, a gesture (e.g. a two-finger hold) shows a magnifier: the game's picture under the finger, larger.

## Why

Small text on a phone; zooming the whole page moves the game.

## What it builds on

- Touch input (`web/touch.js`): a long press is the right button today, two fingers scroll.

## How it would work

A loupe drawn from the game's canvas (a second canvas, the area under the finger scaled 2x), shown while the gesture
lasts; it does not send clicks.

## Where to start

Read `web/touch.js` for the gestures already taken.

## Checks

- Browser check with touch emulation; the gesture must not clash with scroll or the right button.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Which gesture is free? Maybe a button in the bar that turns the next touch into the magnifier.
