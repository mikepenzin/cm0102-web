# Another look for the match scoreboard

Category: **A screen only (the kind of the earlier options)**. Folder `scoreboard-look`.

**State (22 December 2026):** done: option `middle_scores`. See docs/research/2026-12-22-patch-screens-2.md.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patch ScoreboardPatch (credit Gio or Fiestita; a picture on the forum thread t=11661).

## What it does

Changes how the scoreboard of the match screen looks (layout and colours of the score box).

## How it would work in the Bosman Edition

An option, off by default, say `scoreboard_style`. The Bosman Edition draws the match screen at other sizes
(widescreen, the browser's picture fill): the scoreboard must be checked at each size.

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

- `Misc Patches/ScoreboardPatch.patch`: 79 bytes changed, in 29 places.
  - `build_match_screen` 0x718e90 (match_screens.cpp): 0x7190cb, 0x7190d2, 0x71915e, 0x719160, 0x719165, 0x719167, 0x719207, 0x719215 and 5 more
  - not in a mapped function; the nearest mapped one before it is `build_match_details_screen` 0x71b630 (match_screens.cpp): 0x71b955..0x71b95f, 0x71b9e7, 0x71b9e9, 0x71b9ee, 0x71b9f0, 0x71ba45..0x71ba4d, 0x71ba4f, 0x71ba53 and 5 more
  - past the last mapped function: data, or code the patcher adds in free space: 0x966ae2..0x966aed, 0x966af0..0x966af4, 0x966af6..0x966b01


## Open questions

- Find the forum picture first: is the new look worth an option?
- Does it clash with the widescreen layout or the HD text (0.5.1)?
