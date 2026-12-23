# Regens and pregens

Category: **Changes the game's rules**. Folder `rules-regens`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches on regens and pregens, and the main window checkboxes "Regen fixes" (`regenfixes`), "New regen code" (`tapaninewregencode`), "Make your potential 200" (`makeyourpotential200`).

## What it does

More made-up young players at the start (pregens); a regen of high potential gets a strong football nation; Brazil
regens get short (common) names; the regen fixes and Tapani's regen code; your own manager's potential set to 200.

## How it would work in the Bosman Edition

**Built** (22 December 2026): `makeyourpotential200` as the rule option `manager_potential_200`. [How it works](../../../research/2026-12-22-patch-rules-small.md).

New-game settings (the pregen count is read at Start new game). The name fix for Brazil could be for everyone
(long names cut on screens). `makeyourpotential200` is a cheat for the player's own manager: Max's call.

How a rules change would come in (not as a screen option; the Bosman Edition's own rules work):

- A rule of a league or cup (bench, substitutes used, foreign players, promotion and relegation) belongs in the
  rules table (GLOSSARY: rules table, bench, subs used), season by season (`changing_rules`); research it with the
  skill `league-research`.
- A rule of the whole game (loans, retirements, regens, fitness, money) would be a game setting chosen at Start new
  game and kept by that game, as `changing_rules` is ("each game keeps the value it started with"), never switched in
  the middle of a career: it changes the game's decisions, so a save played with it is a different game.
- Every one changes the game: the same-save runs (skill `same-save-check`) prove only that the setting off changes
  nothing; with it on, the saves differ by design. Max decides each rule for the Bosman Edition (its spec, its
  release); Club Legends get it first as any feature (skill `early-access`).
- Read the code at each address below first: several of these patches were written for patched exes (Tapani, Saturn)
  and may not match the clean 3.9.68 the Bosman Edition is built from.

## Where it touches the game

Addresses of the clean 3.9.68 (patch file offset + 0x400000, the same for .text, .rdata and .data: docs/research/2026-10-16-foreign-and-tactics-positions.md) and the function of the function map (`docs/research/function-map/`) that holds each. The names are hints: read the code before you rely on one, and cite the address in the research note. The map names about 5,300 functions: an address in an unnamed one shows the nearest named function before it, a starting point only. Addresses past the last mapped function are data, or code the patcher writes into free space of its own.

- `Misc Patches/AlwaysRegenToNewGoodCountry.patch`: 35 bytes changed, in 3 places.
  - `PLAYER_REGEN::regenerate_as_youth_player` 0x7abac0 (player_regen.cpp): 0x7abcd7..0x7abcec, 0x7abd0e..0x7abd17, 0x7abd1a..0x7abd1c
- `Misc Patches/IncreasePregensMultiplierTo1.30.patch`: 3 bytes changed, in 1 place.
  - `database_trim_staff_tables` 0x524d70 (Database.cpp): 0x524ded..0x524def
- `Misc Patches/IncreasePregensMultiplierTo1.50.patch`: 3 bytes changed, in 1 place.
  - `database_trim_staff_tables` 0x524d70 (Database.cpp): 0x524ded..0x524def
- `Misc Patches/IncreasePregensMultiplierTo1.90.patch`: 3 bytes changed, in 1 place.
  - `database_trim_staff_tables` 0x524d70 (Database.cpp): 0x524ded..0x524def
- `Misc Patches/UseCommonNamesForBrazilRegens.patch`: 70 bytes changed, in 8 places.
  - `database_get_empty_common_name` 0x53a5b0 (Database.cpp): 0x53a5b0..0x53a5b3
  - past the last mapped function: data, or code the patcher adds in free space: 0xadc700..0xadc705, 0xadc707..0xadc70b, 0xadc70d..0xadc712, 0xadc714..0xadc71d, 0xadc71f..0xadc72c, 0xadc72e..0xadc740, 0xadc742..0xadc747
- `Misc Patches/TurnOffTapaniRegens.patch`: 19 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `PLAYER_REGEN::regenerate_as_youth_player` 0x7abac0 (player_regen.cpp): 0x7acfa0..0x7acfaf, 0x7acfb2..0x7acfb4
- main window patch `regenfixes` (Patcher.cs): 8 bytes changed, in 5 places.
  - `PLAYER_REGEN::regenerate_as_youth_player` 0x7abac0 (player_regen.cpp): 0x7abeab..0x7abeae, 0x7abeb0
  - not in a mapped function; the nearest mapped one before it is `PLAYER_REGEN::build_nation_club_lists` 0x7acfc0 (player_regen.cpp): 0x7ad089, 0x7ad090
  - not in a mapped function; the nearest mapped one before it is `PLAYER_REGEN::pick_best_club_for_player` 0x7ad0e0 (player_regen.cpp): 0x7ad1bf
- main window patch `tapaninewregencode` (Patcher.cs): 1587 bytes changed, in 19 places.
  - `set_key_ids` 0x601a40 (index.cpp): 0x602120..0x602147, 0x60249c..0x6024aa, 0x6024b8..0x6024e9, 0x6024eb..0x6024f5, 0x6024f7..0x60250d, 0x60250f..0x602543, 0x602545..0x602568, 0x602581..0x6025c0 and 9 more
  - not in a mapped function; the nearest mapped one before it is `PLAYER_REGEN::regenerate_as_youth_player` 0x7abac0 (player_regen.cpp): 0x7acfa0..0x7acfaf, 0x7acfb2..0x7acfb4
- main window patch `makeyourpotential200` (Patcher.cs): 150 bytes changed, in 6 places.
  - not in a mapped function; the nearest mapped one before it is `HUMAN_MANAGER::reset_human_record` 0x5fb810 (human_manager.cpp): 0x5fbafe..0x5fbb29
  - `set_key_ids` 0x601a40 (index.cpp): 0x602c88..0x602c93, 0x602c95..0x602cca, 0x602ccc..0x602cd4, 0x602d3a..0x602d52
  - not in a mapped function; the nearest mapped one before it is `MATCH_DAY::start_next_background_match` 0x6b5a70 (match_day.cpp): 0x6b5cd7..0x6b5cdc


## Open questions

- Max: more pregens as a setting? The Brazil names for everyone?
