# Attributes as stars

Category: **A screen only (the kind of the earlier options)**. Folder `attributes-as-stars`.

**State (22 December 2026):** done: option `attribute_display`, value `stars`. See docs/research/2026-12-22-patch-screens-1.md.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patch JL_MakeAttributesShowAsStars (John Locke; champman0102.co.uk thread t=68, p=336099).

## What it does

The player screen shows each attribute as 1 to 5 stars instead of the number 1 to 20 (a vaguer, scout-like view).
Its author says the contract screen works but could not promise no crash elsewhere.

## How it would work in the Bosman Edition

An option, say `attribute_scheme` value or a new switch `attribute_stars`, off by default. Note the existing
`attribute_scheme` (the browser page's Help box sets it, columns.c): stars could be one more scheme of it. Every
screen that shows attributes needs a check (player, search, compare, training, Squad Hub stays numbers).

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

- `Misc Patches/JL_MakeAttributesShowAsStars.patch`: 102 bytes changed, in 6 places.
  - `AfricanNations::set_predicted_positions` 0x4027d0 (african_nations.cpp): 0x40282d..0x402852, 0x402854..0x402864, 0x402867..0x402869, 0x40286b..0x40286e, 0x402870..0x402892
  - `staff_screens_draw_profile_tab` 0x87a510 (staff_screens.cpp): 0x87abe2..0x87abe6


## Open questions

- One more value of `attribute_scheme`, or its own option? Likely the first.
- Which screens show stars: player screen only (as the patch), or every screen with attributes?
- How are 1-20 mapped to 5 stars (1-4, 5-8, ...)? Read the patch's code for its mapping, then decide.
- Most of its bytes land at 0x40282d..0x402892, inside a mapped function of another file: likely the patch's own
  code written over code it thinks unused. Check that function is really dead in the Bosman Edition; our version
  would be new runtime code anyway.
