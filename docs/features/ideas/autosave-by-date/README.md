# Autosave by date

Feature · In the game (options, off by default) · size M (a week or two) · folder `autosave-by-date`

**Read first (23 December 2026):** the original has an Auto Save by date already (Game Settings, off by default), which writes over the
player's save. The design that follows from it: `docs/superpowers/specs/2026-12-23-autosave-by-date-design.md`.

## What it gives

The game saves itself on the first day of each month (or each week) of game time, to a slot of its own
("<save> autosave"), besides the saves the player makes.

## Why

A browser tab can close, a phone can kill it, a crash can come (the error reports show sudden stops): the player loses
everything since the last save. `save_backups` keeps copies of saves the player makes, but makes none itself.

## What it builds on

- `save_backups` (`src/recomp_rt/win/options.c`): copies on each save, the folder `backups`.
- The page's vault (`web/vault.js`) and Cloud Saves (`web/cloud.mjs`) take any file in the saves folder: an autosave
  goes to the cloud like any save.
- The original's save code (the function map: saving the game) and the day loop (`src/recomp_rt/win/hot_loops.c`,
  `faster_days`).

## How it would work

An option `autosave` = off (default), `monthly`, `weekly`. On the first game day of the period, after the day's
matches and before the next day, the runtime calls the game's own save to the autosave slot. One autosave per career
(it is replaced each time), never over a save the player made. A message in the news or the status line says it
saved.

## Where to start

Find the function of the original that does the nearest thing (the function map, `docs/research/function-map/`: names
are hints) and read it; write the research note `docs/research/<date>-<slug>.md` with the addresses cited (CLAUDE.md).
Then the option: `src/recomp_rt/win/options.c` (a KIND_SWITCH, off by default, its settings.txt text), a runtime file
in `src/recomp_rt/win/`, its call sites in `tools/recomp/callsites.py`, `tests/options`.

Find where the game's Save does its work and whether it can be called from the day loop without a screen.

## Checks

- Same save: the option off gives the same game; on, the autosave file loads and plays on to the same game as the
  save made by hand on that day.
- The page: the autosave shows in Saved games and syncs to Cloud Saves; a big save (600 MB) does not stall the day.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Monthly only, or weekly too? Mike.
- Does saving change the game in the original (a save writes and re-reads state)? The same-save runs tell.
- Should the page keep autosaves out of Cloud Saves' space count?
