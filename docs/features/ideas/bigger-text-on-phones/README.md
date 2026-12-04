# Bigger text on phones

Feature · In the game (options, off by default) · size M (a week or two) · folder `bigger-text-on-phones`

## What it gives

On a phone, the game's text is drawn one size bigger, so it reads without zooming.

## Why

The game is 800 by 600 drawn onto a phone's width: its text is small. Players on phones are a large share (the
statistics' devices).

## What it builds on

- HD text (0.5.1, `docs/specs/2026-10-16-hd-text-0.5.1-spec.md`, `docs/specs/2026-10-13-text-and-fonts-spec.md`).
- The picture fill and display scale (`src/recomp_rt/win/display_scale.c`, `web/layout.js`).
- The patch idea `../patcher/bigger-fonts`.

## How it would work

A display option `text_size` = normal (default) or bigger; the page sets it on a phone the first time (the player can
change it). Text that no longer fits its box is cut by the game's own drawing, so each screen needs a look.

## Where to start

Read how HD text picks its font size; try one size up on the main screens (inbox, squad, player, tactics, match) at a
phone's width and list the screens that cut text.

## Checks

- Pictures of the main screens at 360 px width, normal and bigger, in English and German (long words).
- Same save: a display option changes no game state.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Is it worth it, or is pinch zoom enough? The statistics' phone share decides.
