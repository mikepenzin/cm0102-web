# Fitness and training

Category: **Changes the game's rules**. Folder `rules-fitness-and-training`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches on fitness and training.

## What it does

Players have a slack part of the year and a training part; the first patch moves its dates, the second removes the
slack part (and keeps clubs outside the chosen leagues at normal fitness). The third stops players complaining
about training a new position.

## How it would work in the Bosman Edition

**Built** (22 December 2026): covered by `fitness_fix`, there before. [How it works](../../../research/2026-12-22-patch-rules-small.md).

New-game settings, or fixes for everyone if Max finds the original wrong for the seasons the edition plays (e.g.
leagues whose seasons run in another part of the year).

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

- `Misc Patches/FitnessPatch.patch`: 190 bytes changed, in 68 places.
  - `create_argentine_comps` 0x832100 (Setup.cpp): 0x832198
  - not in a mapped function; the nearest mapped one before it is `create_argentine_comps` 0x832100 (Setup.cpp): 0x8321b6
  - `create_belgian_comps` 0x8325d0 (Setup.cpp): 0x832678, 0x832681
  - not in a mapped function; the nearest mapped one before it is `create_brazilian_comps` 0x832980 (Setup.cpp): 0x8330a1..0x8330af
  - `create_croatian_comps` 0x8330b0 (Setup.cpp): 0x833158, 0x833161, 0x83316d..0x833177, 0x833179..0x83317e
  - not in a mapped function; the nearest mapped one before it is `create_croatian_comps` 0x8330b0 (Setup.cpp): 0x8333f3..0x8333ff
  - `create_danish_comps` 0x833400 (Setup.cpp): 0x8334a8, 0x8334aa..0x8334b0, 0x8334c4
  - not in a mapped function; the nearest mapped one before it is `create_danish_comps` 0x833400 (Setup.cpp): 0x833741..0x83374f
  - `create_english_comps` 0x833750 (Setup.cpp): 0x8337fd..0x833804, 0x833818, 0x83381d
  - not in a mapped function; the nearest mapped one before it is `create_english_comps` 0x833750 (Setup.cpp): 0x833ce3..0x833ced
  - `create_finnish_comps` 0x833cf0 (Setup.cpp): 0x833d9a..0x833da2
  - not in a mapped function; the nearest mapped one before it is `create_finnish_comps` 0x833cf0 (Setup.cpp): 0x833db8, 0x833dbd
  - `create_french_comps` 0x833ff0 (Setup.cpp): 0x834094, 0x83409d, 0x8340b1, 0x8340b6
  - `create_german_comps` 0x8343f0 (Setup.cpp): 0x834498, 0x8344a1, 0x8344b5
  - `create_greek_comps` 0x8347c0 (Setup.cpp): 0x834868, 0x834871, 0x83488a
  - `create_dutch_comps` 0x834b10 (Setup.cpp): 0x834bc1, 0x834bc4
  - not in a mapped function; the nearest mapped one before it is `create_dutch_comps` 0x834b10 (Setup.cpp): 0x834e53..0x834e5d
  - `create_irish_comps` 0x834e60 (Setup.cpp): 0x834f08, 0x834f11, 0x834f25, 0x834f2a
  - `create_italian_comps` 0x835320 (Setup.cpp): 0x8353c4..0x8353cb, 0x8353cf
  - `create_northern_irish_comps` 0x835c90 (Setup.cpp): 0x835d38, 0x835d41, 0x835d58
  - `create_norwegian_comps` 0x836050 (Setup.cpp): 0x8360fd..0x836105
  - not in a mapped function; the nearest mapped one before it is `create_norwegian_comps` 0x836050 (Setup.cpp): 0x836119, 0x83611e
  - `create_polish_comps` 0x836350 (Setup.cpp): 0x8363f4, 0x8363fd, 0x836411, 0x836416
  - `create_portuguese_comps` 0x8366e0 (Setup.cpp): 0x836788, 0x836791
  - `create_russian_comps` 0x836ac0 (Setup.cpp): 0x836b6a, 0x836b80
  - not in a mapped function; the nearest mapped one before it is `create_russian_comps` 0x836ac0 (Setup.cpp): 0x836b85
  - `create_scottish_comps` 0x836dc0 (Setup.cpp): 0x836e71, 0x836e74, 0x836e89, 0x836e8e
  - `create_spanish_comps` 0x837560 (Setup.cpp): 0x837609, 0x83760e, 0x837627
  - `create_swedish_comps` 0x8379f0 (Setup.cpp): 0x837a94..0x837a9f, 0x837ab3, 0x837ab8
  - `create_turkish_comps` 0x837d70 (Setup.cpp): 0x837e18, 0x837e21, 0x837e3a
- `Misc Patches/NicksFitnessPatchV3.patch`: 6 bytes changed, in 1 place.
  - `key_nation_club_in_season` 0x669bd0 (key_nation.cpp): 0x669c97..0x669c9c
- `Misc Patches/No Complaining About Training New Positions.patch`: 8 bytes changed, in 4 places.
  - `STAFF_CONTRACT::apply_event_flags` 0x867700 (staff_contracts.cpp): 0x86774d..0x86774f
  - not in a mapped function; the nearest mapped one before it is `TRAINING_MANAGER::update_player_training` 0x8b1750 (training_manager.cpp): 0x8b20b7..0x8b20b9, 0x8b20bc, 0x8b20e8


## Open questions

- Max: is the slack part a bug for leagues with summer seasons (Scandinavia, Americas)?
