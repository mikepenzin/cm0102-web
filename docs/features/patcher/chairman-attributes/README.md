# A chairman's attributes on his profile

Category: **Asked for by a player, done (off by default; Club Legends first)**. Folder `chairman-attributes`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Not in the patcher: ChairmanAttributes of the CM0102 Starter Kit's Misc Patches (a forum patch). Its bytes were not reached; the change is read from the game's code.

## What it does

A chairman's Profile tab shows his Business Acumen, Discipline, Interference, Man Handling, Patience, Resources and
Ambition, each a number and words; the original draws them only with a developers' bit that no normal game sets.
Other non-players such as Managing Directors show nothing new. The Squad Hub of the page shows them too (Managers
tab, "As a chairman").

## How it would work in the Bosman Edition

Done: the option `chairman_attributes`, off by default (Squads tab of the Options box; Settings, Patches on the page,
features.js `chairman-attributes`). The je 0x87b11c of the Profile tab 0x87a510 does not jump with it on
(src/recomp_rt/win/chairman_attributes.c, tools/recomp/chairman_attributes.py). Research, what the profile shows off
and on, and the checks: docs/research/2026-12-04-jobs-and-chairman-options.md.

## Where it touches the game

Addresses of the clean 3.9.68 (patch file offset + 0x400000, the same for .text, .rdata and .data: docs/research/2026-10-16-foreign-and-tactics-positions.md) and the function of the function map (`docs/research/function-map/`) that holds each. The names are hints: read the code before you rely on one, and cite the address in the research note. The map names about 5,300 functions: an address in an unnamed one shows the nearest named function before it, a starting point only. Addresses past the last mapped function are data, or code the patcher writes into free space of its own.

- No patch in the patcher: start from the game code (see above).


## Open questions

- The patch's own lines, if a player has them: compare them with the one jump the option changes.
