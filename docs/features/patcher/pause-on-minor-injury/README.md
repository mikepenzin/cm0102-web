# Stop the match for every injury

Category: **Close, but it changes what happens**. Folder `pause-on-minor-injury`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patch PauseOnMinorInjury.

## What it does

The match stops for a substitution when one of your players is injured, but not for a minor knock. With the patch it
stops for every injury.

## How it would work in the Bosman Edition

An option, off by default, say `pause_on_any_injury`. The stop is a screen; what the player does then (a
substitution) changes the match, as any substitution would. Prove with the same-save runs that the option on, with no
substitution made, gives the same match as off.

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

- `Misc Patches/PauseOnMinorInjury.patch`: 28 bytes changed, in 4 places.
  - `handle_match_screen_input` 0x71a240 (match_screens.cpp): 0x71a604..0x71a607, 0x71a609
  - past the last mapped function: data, or code the patcher adds in free space: 0x953fb3..0x953fbe, 0x953fd2..0x953fdc


## Open questions

- Does the stop itself change anything (a random draw at the stop)? The same-save and match runs tell.
