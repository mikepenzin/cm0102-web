# Page Down key (PageDownPatch)

Category: **A screen only (the kind of the earlier options)**. Folder `page-down-key`.

**State (22 December 2026):** left: Page Down already scrolls, and Space continues. See docs/research/2026-12-22-patch-screens-1.md.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patch PageDownPatch (no description file in the zip).

## What it does

No description. From its name, likely Page Up and Page Down scroll a list a page at a time. Read the code at the
addresses below to find out.

## How it would work in the Bosman Edition

If it is a key for scrolling lists: likely for everyone, not an option (the Bosman Edition already has `shortcuts`).
Check the keys the Bosman Edition already handles (keys.c) first.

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

- `Misc Patches/PageDownPatch.patch`: 40 bytes changed, in 6 places.
  - `main_window_proc` 0x68d630 (main.cpp): 0x68d6af
  - not in a mapped function; the nearest mapped one before it is `ScreenManager::monitor` 0x7fc7e0 (scrman.cpp): 0x7fd5e0..0x7fd5e4
  - not in a mapped function; the nearest mapped one before it is `ScreenManager::get_area_scroll_row` 0x803320 (scrman.cpp): 0x803389..0x80338f
  - past the last mapped function: data, or code the patcher adds in free space: 0x95f162..0x95f16c, 0x95f192..0x95f197, 0x95f1b2..0x95f1bb


## Open questions

- What does it do? Read the code first.
