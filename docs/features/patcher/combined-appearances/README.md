# Appearances as one number

Category: **A screen only (the kind of the earlier options)**. Folder `combined-appearances`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patches CombineApps and CombineAppsLeagueOnly (hodgy; champman0102.net viewtopic.php?p=9891).

## What it does

A player's history shows appearances as starts(subs), e.g. "10(10)". The first patch shows one number, the sum
("20"). The second shows league appearances only, as the game keeps for old seasons; the full split stays in the
lower part of the screen.

## How it would work in the Bosman Edition

An option with three values, say `history_appearances` = `split` (the original, the default), `total`, `league`.
Only the text of the Player History column changes.

How a screen option comes in (the way of `any_club_finances` and `manager_attributes`, docs/research/2026-12-03-patch-options.md):

1. Research note `docs/research/<date>-<slug>.md`: read the game's code at each address below (the function map's
   names are hints), say what the original does there and what changes, and cite every address you rely on.
2. The option: skill `add-option`. A line in `settings.txt` (`src/recomp_rt/win/options.c`, KIND_SWITCH, off by
   default), its row in the game's Options box, `tests/options`.
3. The change in our own code, not the patch's bytes: a runtime wrap in `src/recomp_rt/win/<name>.c` and its call
   sites in `tools/recomp/callsites.py` (only the call sites of this screen; every other caller unchanged).
4. Early access (skill `early-access`): its key in `web/features.js` (`{ key: '<key>', name: 'Option: ...' }`) and its
   row in `web/settings.js` GROUPS with the key as the fifth field; the row's texts in ten languages (skill
   `web-languages`).
5. Checks (skill `same-save-check`): `tests/smoke/patch_options_run.py` shows the screen off and on; the same screens
   on and off give the same save after two game days; `smoke_run.py` SAME_SAVE_RUNS and MATCH_RUNS get an on/off pair.
   A screen opened in one run and not in the other is not compared (opening a screen can change the original's game).
6. `GLOSSARY.md` gets the option's name; `CHANGELOG.md` its line in the next release.

## Where it touches the game

Addresses of the clean 3.9.68 (patch file offset + 0x400000, the same for .text, .rdata and .data: docs/research/2026-10-16-foreign-and-tactics-positions.md) and the function of the function map (`docs/research/function-map/`) that holds each. The names are hints: read the code before you rely on one, and cite the address in the research note. The map names about 5,300 functions: an address in an unnamed one shows the nearest named function before it, a starting point only. Addresses past the last mapped function are data, or code the patcher writes into free space of its own.

- `hodgy Patches/CombineApps.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `staff_screens_draw_history_tab` 0x885820 (staff_screens.cpp): 0x886e0c
- `hodgy Patches/CombineAppsLeagueOnly.patch`: 19 bytes changed, in 3 places.
  - not in a mapped function; the nearest mapped one before it is `staff_screens_draw_history_tab` 0x885820 (staff_screens.cpp): 0x886e0c, 0x886e17..0x886e1b
  - past the last mapped function: data, or code the patcher adds in free space: 0x966c2c..0x966c38


## Open questions

- One option with three values, or two switches? One option reads better in the Options box. Built as one option
  (December 2026): docs/research/2026-12-07-history-appearances.md.
- Do other screens (club history, search columns) show the same split? The patch changes one place, and so does the
  option: the career list of Player History. Its `league` value changes the appearances only, where the patch put
  league figures in every column of the row.
