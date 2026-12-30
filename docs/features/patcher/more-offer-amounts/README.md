# More amounts in the transfer offer list

Category: **A screen only (the kind of the earlier options)**. Folder `more-offer-amounts`.

**State (22 December 2026):** done: option `more_offer_amounts`. See docs/research/2026-12-22-patch-screens-1.md.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patches GiveMoreOptionsInOfferDropDownV2 (and the older GiveMoreOptionsInOfferDropDown).

## What it does

The amount list of a transfer offer gets more steps, so a large amount is quick to pick. V2 goes from 0 up to 175m
(0, 100k, 500k, 1m, 5m, 15m, 30m, 50m, 75m, 100m, 125m, 150m, 175m); the first version stops at 75m.

## How it would work in the Bosman Edition

An option, off by default, say `more_offer_amounts`. With it on, the drop-down lists the longer set of amounts. The
player still picks the amount; nothing about the offer's handling changes.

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

- `Misc Patches/GiveMoreOptionsInOfferDropDownV2.patch`: 133 bytes changed, in 14 places.
  - `transfer_screens_build_bid_screen` 0x8e9760 (transfer_screens.cpp): 0x8e981e..0x8e9821, 0x8e9824..0x8e982a, 0x8e982c..0x8e982e, 0x8e9830..0x8e985a, 0x8e985c..0x8e988e
  - not in a mapped function; the nearest mapped one before it is `transfer_screens_build_bid_screen` 0x8e9760 (transfer_screens.cpp): 0x8ec2b8..0x8ec2bb, 0x8ec2bd..0x8ec2be, 0x8ec2c0, 0x8ec342
  - not in a mapped function; the nearest mapped one before it is `transfer_screens_build_transfer_status_screen` 0x8f6a10 (transfer_screens.cpp): 0x8f7570..0x8f7575, 0x8f7577..0x8f757e, 0x8f7580, 0x8f7603, 0x8f7606
- `Misc Patches/GiveMoreOptionsInOfferDropDown.patch`: 133 bytes changed, in 14 places.
  - `transfer_screens_build_bid_screen` 0x8e9760 (transfer_screens.cpp): 0x8e981e..0x8e9821, 0x8e9824..0x8e982a, 0x8e982c..0x8e982e, 0x8e9830..0x8e985a, 0x8e985c..0x8e988e
  - not in a mapped function; the nearest mapped one before it is `transfer_screens_build_bid_screen` 0x8e9760 (transfer_screens.cpp): 0x8ec2b8..0x8ec2bb, 0x8ec2bd..0x8ec2be, 0x8ec2c0, 0x8ec342
  - not in a mapped function; the nearest mapped one before it is `transfer_screens_build_transfer_status_screen` 0x8f6a10 (transfer_screens.cpp): 0x8f7570..0x8f7575, 0x8f7577..0x8f757e, 0x8f7580, 0x8f7603, 0x8f7606


## Open questions

- Which set (V2's)? Amounts in the game's currency setting (pounds, euros): check how the list's values are shown.
- The page's own offer screen (Squad Hub) has its own amounts: keep them as they are.
