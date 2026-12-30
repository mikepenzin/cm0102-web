# Hidden attributes column readable in Italian

Category: **A screen only (the kind of the earlier options)**. Folder `hidden-attributes-italian`.

**State (22 December 2026):** done as a fix of `hidden_attributes` in every language, no new option. See docs/research/2026-12-22-patch-screens-2.md.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patch "Secret Attributes Tighter Spacing For Italian Language" and the main window form `addadditionalcolumns_italy`.

## What it does

With the hidden attributes column on and the game in Italian, the attribute names are cut. The patch spaces the
column tighter so every name reads.

## How it would work in the Bosman Edition

Not an option: a fix of `hidden_attributes` for long names. Check `hidden_attributes` in Italian (and German,
Dutch, French, Spanish: the other long ones) and fix the layout for every language.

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

- `Misc Patches/Secret Attributes Tighter Spacing For Italian Language.patch`: 2 bytes changed, in 2 places.
  - `staff_screens_draw_profile_tab` 0x87a510 (staff_screens.cpp): 0x87a53b, 0x87a53d
- main window patch `addadditionalcolumns_italy` (Patcher.cs): 423 bytes changed, in 44 places.
  - `staff_screens_draw_profile_tab` 0x87a510 (staff_screens.cpp): 0x87a536, 0x87a538, 0x87a53b..0x87a543, 0x87a545..0x87a549, 0x87a6ef, 0x87a86a..0x87a86d, 0x87a86f, 0x87a8a5..0x87a8a6 and 4 more
  - past the last mapped function: data, or code the patcher adds in free space: 0xadc000..0xadc01e, 0xadc020..0xadc024, 0xadc026..0xadc02a, 0xadc02f..0xadc032, 0xadc034..0xadc047, 0xadc049..0xadc04a, 0xadc04c..0xadc05b, 0xadc05d..0xadc06c and 24 more


## Open questions

- Which languages cut names today? A picture of each with `hidden_attributes` on.
