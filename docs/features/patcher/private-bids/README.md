# Which bids you are told about

Category: **Close, but it changes what happens**. Folder `private-bids`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Main window checkbox "Hide non-public bids" (`hideprivatebids`) and patch ShowPrivateBids (its undo).

## What it does

The original tells you about bids between other clubs that were meant to be private. The hide patch stops those news
items; the show patch puts back the original for patched exes.

## How it would work in the Bosman Edition

An option, off by default (the original), say `hide_private_bids`. Only the news you get changes, but news items can
be part of the game's state (the news list in the save): the same-save runs decide whether it is an option or a rule.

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

- main window patch `hideprivatebids` (Patcher.cs): 6 bytes changed, in 1 place.
  - `TRANSFER_MANAGER::collect_offer_news_recipients` 0x8d1130 (transfer_manager.cpp): 0x8d1493..0x8d1498
- `Misc Patches/ShowPrivateBids.patch`: 5 bytes changed, in 2 places.
  - `TRANSFER_MANAGER::collect_offer_news_recipients` 0x8d1130 (transfer_manager.cpp): 0x8d1493..0x8d1496, 0x8d1498


## Open questions

- Are the news items saved? If so, a save with it on differs from one with it off: then a new-game setting, not a
  switch.
