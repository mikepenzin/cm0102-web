# A player's position in the tactics view

Category: **A screen only (the kind of the earlier options)**. Folder `position-in-tactics-view`.

**State (22 December 2026):** done: option `tactics_positions`. See docs/research/2026-12-22-patch-screens-2.md.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Main window checkbox "Position in tactics view" (Patcher.cs, `positionintacticsview`).

## What it does

The tactics view shows each player's position (e.g. "D C", "AM RC") next to his name.

## How it would work in the Bosman Edition

An option, off by default, say `tactics_positions`. Check the tactics screen's columns first: the Bosman Edition
already changed positions on tactics (docs/research/2026-10-16-foreign-and-tactics-positions.md), and the browser
page shows the tactics screen at other sizes.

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

- main window patch `positionintacticsview` (Patcher.cs): 73 bytes changed, in 14 places.
  - `tactics_screen_build` 0x899ea0 (tactics_screens.cpp): 0x899ff8, 0x89a002, 0x89a007, 0x89a00c, 0x89a011, 0x89a016, 0x89a01b, 0x89a020
  - not in a mapped function; the nearest mapped one before it is `tactics_screen_build` 0x899ea0 (tactics_screens.cpp): 0x89cc35, 0x89d005..0x89d006, 0x89d047..0x89d059, 0x89d05b..0x89d075, 0x89e03c
  - past the last mapped function: data, or code the patcher adds in free space: 0xa8bdcc..0xa8bdda


## Open questions

- Does the Bosman Edition's tactics view already show positions somewhere (a column, a tooltip)?
- Room on the row at 800 by 600 and in widescreen.
