# Online leagues over weeks

Feature · Community · size L (more) · folder `online-leagues`

## What it gives

A long online game: friends each manage a club in one save; each plays their turn when they can, the game moves on
when all are done (or after a day).

## Why

Online play (0.7.0) runs one game with everyone present at once; friends rarely are.

## What it builds on

- Online play (`docs/specs/2026-10-27-online-play-0.7.0-spec.md`, `docs/specs/2026-11-13-online-games-page-spec.md`,
  `src/recomp_rt/win/lobby.c`), Cloud Saves.

## How it would work

The save lives on the server; each turn (a game week) a player downloads it, makes their club's decisions and sends
it back; the server merges or runs turns in order. This is design work first: the original's network game is the
model.

## Where to start

Read the online play spec and how a network game hands turns over; write a design note.

## Checks

- Design first; same-save rules for the turn order.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Merge decisions of several players, or one player at a time? A design question for Max and Mike.
