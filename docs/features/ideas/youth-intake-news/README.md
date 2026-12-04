# Youth intake news

Feature · In the game (options, off by default) · size M (a week or two) · folder `youth-intake-news`

## What it gives

When the club's new youth players come in, one news item lists them: name, age, position and the youth coach's view
(a star rating from the coach's judgement, not the hidden potential).

## Why

New youngsters arrive silently; players find them by chance in the squad. Every modern football game makes this a
moment of the season.

## What it builds on

- Regens are made at a known point of the season (`patcher/rules-regens`, the regen code; the function map).
- The coach's judgement of a player (the game's scouting reports).

## How it would work

An option `youth_news`, off by default. After the game makes the human club's new youth players, the runtime adds one
news item with them. The view uses what the game's coach would say, never the hidden potential itself (the rule that
no option shows a hidden value, unless Mike makes an exception).

## Where to start

Find the function of the original that does the nearest thing (the function map, `docs/research/function-map/`: names
are hints) and read it; write the research note `docs/research/<date>-<slug>.md` with the addresses cited (CLAUDE.md).
Then the option: `src/recomp_rt/win/options.c` (a KIND_SWITCH, off by default, its settings.txt text), a runtime file
in `src/recomp_rt/win/`, its call sites in `tools/recomp/callsites.py`, `tests/options`.

Find where regens of a club are created and how the game's scouting report words a player.

## Checks

- Same save with the option off; on: one item per intake, with the same players the squad gets.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Mike: may the item hint at potential (stars), or only age and position?
