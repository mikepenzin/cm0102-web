# All open jobs on one list

Category: **Asked for by a player, done (off by default; Club Legends first)**. Folder `all-jobs-in-one-place`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Patch AllAvailableJobsInOnePlace (by John Locke; champman0102.net viewtopic.php?p=77352).

## What it does

Job Information (the manager's menu) lists the clubs whose manager's job is open or insecure, for one nation at a
time, and the national sides on International. With the patch every nation's page lists the clubs of every nation
chosen at the start, and International lists them as well as the national sides.

## How it would work in the Bosman Edition

Done: the option `all_jobs_together`, off by default (Squads tab of the Options box; Settings, Patches on the page,
features.js `all-jobs-together`). The jump 0x6b1030 of Job Information's build 0x6b0b10 always jumps with it on
(src/recomp_rt/win/all_jobs.c, tools/recomp/all_jobs.py). Research, what the screen shows off and on, and the checks:
docs/research/2026-12-04-jobs-and-chairman-options.md.

## Where it touches the game

Addresses of the clean 3.9.68 (patch file offset + 0x400000, the same for .text, .rdata and .data: docs/research/2026-10-16-foreign-and-tactics-positions.md) and the function of the function map (`docs/research/function-map/`) that holds each. The names are hints: read the code before you rely on one, and cite the address in the research note. The map names about 5,300 functions: an address in an unnamed one shows the nearest named function before it, a starting point only. Addresses past the last mapped function are data, or code the patcher writes into free space of its own.

- `Misc Patches/AllAvailableJobsInOnePlace.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `job_information_screen_build` 0x6b0b10 (manager_screens.cpp): 0x6b1030


## Open questions

- None open. The list keeps the original's order (by job security) and pages above 100 rows, as the original.
