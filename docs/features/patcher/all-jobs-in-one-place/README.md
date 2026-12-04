# All open jobs on one list

Category: **Asked for by a player, in progress**. Folder `all-jobs-in-one-place`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patch AllAvailableJobsInOnePlace (by John Locke; champman0102.net viewtopic.php?p=77352).

## What it does

The original's list of open jobs is split by division. With the patch, choosing a nation lists every open club job of
that nation on one list, and choosing International lists every open national team job.

## How it would work in the Bosman Edition

An option, off by default, say `all_jobs_list` ("All open jobs on one list"). With it on, the jobs screen gathers the
jobs of every division of the chosen nation (and every national team for International) into one list. Only what the
screen lists changes: the jobs, the board's choice and the applications are the original's.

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

- `Misc Patches/AllAvailableJobsInOnePlace.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `job_information_screen_build` 0x6b0b10 (manager_screens.cpp): 0x6b1030


## Where to start

Read the function(s) below: find where the jobs screen picks the division's jobs and what the patch's jump or limit
change does; check that applying from the merged list calls the same code as from the original list. A new session
already has a prompt for this one (with ChairmanAttributes).


## Open questions

- Does the merged list keep the original's order (by reputation, by division)? Mike decides the order if not.
- A very long list: does the screen scroll (the original's list widget) or cut it?
