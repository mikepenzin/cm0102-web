# A chairman's attributes on his profile

Category: **Asked for by a player, in progress**. Folder `chairman-attributes`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Not in the patcher: a patch posted on champman0102.net (ChairmanAttributes); find the post first.

## What it does

A chairman's profile shows his attributes (the original keeps them hidden). The Squad Hub of the page already shows
them (Managers tab, "As a chairman"); this would show them in the game's own profile screen.

## How it would work in the Bosman Edition

An option, off by default (a hidden value: the same exception as `manager_attributes`, Mike's call), say
`chairman_attributes`. Likely the same kind of change as `manager_attributes`: the staff profile builder 0x870650 and
the Profile tab 0x87a510 decide which staff get a Profile tab; a chairman is a staff record of another type.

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

- No patch in the patcher: start from the game code (see above).


## Where to start

Read `src/recomp_rt/win/manager_attributes.c` and the note docs/research/2026-12-03-patch-options.md (section
manager_attributes); in 0x870650 and 0x87a510 find the test that leaves a chairman without the Profile tab. Ask the
player for the forum post if one exists, to compare the places it changes.


## Open questions

- Which attributes does a chairman have in the data (the Squad Hub reads them: web/editor.js)?
- Does the profile screen have room for them, or do they need their own tab?
