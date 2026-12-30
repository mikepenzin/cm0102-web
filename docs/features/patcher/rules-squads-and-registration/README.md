# Squads and registration

Category: **Changes the game's rules**. Folder `rules-squads-and-registration`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches on squads.

## What it does

A club with a B team loads 48 players from the database where a club with a reserve team loads 50: the patch gives
it 50. European competitions allow 30 registered players; national squads get bigger.

## How it would work in the Bosman Edition

**Built** (22 December 2026): rule options `european_squad_30` and `bigger_national_squads` (B teams of 50 players: `b_team_clubs_50`, there before). [How it works](../../../research/2026-12-22-patch-rules-squads.md).

The 48 for B teams may be a bug worth fixing for everyone (it changes which players a new game loads). The others
are rules of competitions: the rules table.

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

- `Misc Patches/BTeamsIncreaseTo50Players.patch`: 2 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `database_trim_senior_and_b_team_squads` 0x541e60 (Database.cpp): 0x541f08, 0x541f16
- `Misc Patches/Xeno Register 30 Players for Euro Comps.patch`: 2 bytes changed, in 2 places.
  - `SQUAD_MANAGER::send_euro_registration_news` 0x85b020 (squad_manager.cpp): 0x85b05a
  - not in a mapped function; the nearest mapped one before it is `SQUAD_MANAGER::send_euro_registration_news` 0x85b020 (squad_manager.cpp): 0x85b0be
- `Misc Patches/Xeno National Squad Increase.patch`: 6 bytes changed, in 6 places.
  - not in a mapped function; the nearest mapped one before it is `national_teams_get_squad_size_limits` 0x76d430 (national_teams.cpp): 0x76d4b2, 0x76d4b5, 0x76d4d1, 0x76d4d4, 0x76d4e1, 0x76d4e4


## Open questions

- Max: the B team 48 as a bug fix for every new game?
