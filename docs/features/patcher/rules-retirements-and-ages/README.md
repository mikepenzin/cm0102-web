# Retirements and ages

Category: **Changes the game's rules**. Folder `rules-retirements-and-ages`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches on retirements and ages.

## What it does

Players never retire, or not before 34; managers (employed or not) retire later; the database may hold people
younger or older than the game's limits without the game changing their age.

## How it would work in the Bosman Edition

New-game settings (retirement age floors), or a fix for the data editor's people (the age limits: the Library and
the page's data set editor would want them). Read where the game decides a retirement first.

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

- `Misc Patches/NoMoreRetirements.patch`: 12 bytes changed, in 4 places.
  - `PLAYER_REGEN::PLAYER_REGEN` 0x7a5380 (player_regen.cpp): 0x7a5380..0x7a5385
  - not in a mapped function; the nearest mapped one before it is `PLAYER_REGEN::process_retirements` 0x7a59e0 (player_regen.cpp): 0x7a6430
  - `PLAYER_REGEN::add_retirement` 0x7a8510 (player_regen.cpp): 0x7a8510..0x7a8511, 0x7a8513..0x7a8515
- `Misc Patches/RetirePatchV4.patch`: 56 bytes changed, in 4 places.
  - not in a mapped function; the nearest mapped one before it is `PLAYER_REGEN::find_new_retirements` 0x7a5790 (player_regen.cpp): 0x7a5806..0x7a580b
  - not in a mapped function; the nearest mapped one before it is `PLAYER_REGEN::build_initial_retirement_list` 0x7a58f0 (player_regen.cpp): 0x7a5988..0x7a598b
  - past the last mapped function: data, or code the patcher adds in free space: 0xadd220..0xadd239, 0xadd240..0xadd253
- `Misc Patches/raise_retirement_of_employed_managers.patch`: 2 bytes changed, in 2 places.
  - `player_regen_check_retirement` 0x7a7310 (player_regen.cpp): 0x7a7435, 0x7a743f
- `Misc Patches/raise_retirement_of_unemployed_managers.patch`: 1 byte changed, in 1 place.
  - `player_regen_check_retirement` 0x7a7310 (player_regen.cpp): 0x7a7400
- `Misc Patches/AllowYoungAndOld.patch`: 2 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `database_player_initialisation` 0x535a80 (Database.cpp): 0x537c72, 0x537c76
- `Misc Patches/AllowVeryYoungPlayers.patch`: 2 bytes changed, in 2 places.
  - `database_player_initialisation` 0x535a80 (Database.cpp): 0x53684d, 0x53684f


## Open questions

- Max: are retirements of 30-year-olds a bug of the original worth fixing for everyone?
