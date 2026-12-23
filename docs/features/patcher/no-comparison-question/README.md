# No question when a player is set for comparison

Category: **A screen only (the kind of the earlier options)**. Folder `no-comparison-question`.

**State (22 December 2026):** done: option `compare_without_asking`. See docs/research/2026-12-22-patch-screens-1.md.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patch DontAskAboutPlayerComparison.

## What it does

Setting a player as the first or second player of the comparison asks for a confirmation each time. The patch
skips the question and sets the player.

## How it would work in the Bosman Edition

An option, off by default, say `compare_without_asking`. With it on, the confirmation box is answered yes without
being shown. Check first whether the Bosman Edition's own comparison screen (compare.c, compare_screen.c) already
changed this path.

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

- `Misc Patches/DontAskAboutPlayerComparison.patch`: 29 bytes changed, in 4 places.
  - `transfer_screens_build_comparison_prompt` 0x8f4210 (transfer_screens.cpp): 0x8f4210..0x8f4215
  - not in a mapped function; the nearest mapped one before it is `transfer_screens_handle_comparison_prompt_action` 0x8f44d0 (transfer_screens.cpp): 0x8f4598, 0x8f45af..0x8f45b0, 0x8f45d1..0x8f45e4


## Open questions

- The Bosman Edition already has its own comparison screen: is the question still there in it?
