# Change the squad status of a refused offer

Feature · On the page: the contract offer (the game's negotiation screen) · size M (a week or more, game code) · folder `change-offer-status`

## What it gives

When a player refuses an offer, the manager can press back and offer a different squad status (for example Key
Player instead of Rotation) without starting the talk again.

## Why

A Club Legend asked twice, 8 December 2026. Players report that a refused offer makes the player cool off or ends the talk (not read in the original yet), and tell of a community patch that
lets the manager go back and change the status (its refusal transitions are Unknown in
`07-original-negotiation-evidence.md`).

## What it builds on

- The negotiation code of the original (`docs/web-port/07-original-negotiation-evidence.md`): the offer's stored
  fields and the talks status per person.
- The game's box for options (`web/settings.js` GROUPS) if it is an option.

## How it would work

Not decided. Read first what the community patch does (which function it hooks, what it writes) and what the original
stores when an offer is refused. Then decide: an option (off by default) that keeps the offer screen open after a
refusal with the status choice live, or a change of the refusal path.

## Where to start

Read the refusal path of the original's contract offer and cite its address in the doc (CLAUDE.md: function map names
are hints). Ask the player which patch they mean.

## Checks

- Game code: skill `same-save-check`; the option off changes nothing (Q152).
- A real-data test: refuse an offer, press back, change the status, offer again.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Which patch is it, and does it change the player's mood or only the screen?
- Should a refusal still cost something (the talk gets harder), or is the second offer free?
