# Match engine

Category: **Changes the game's rules**. Folder `rules-match-engine`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches on the match engine and the main window checkboxes "Restrict tactics" (`restricttactics`) and the super keepers fix (`fixsuperkeepers`).

## What it does

Fixes of the match engine found by the community: reflexes used for creativity above some values (UnlockYour
Creativity), marking and positioning not clamped (two clamps, 75 or 100), handling and reflexes too linked for
goalkeepers, keepers too strong; and a limit on which tactics the player may use.

## How it would work in the Bosman Edition

**Built** (22 December 2026): rule options `marking_limit` and `restricted_tactics`; 127 is `creativity_marking_fix`, there before. [How it works](../../../research/2026-12-22-patch-rules-small.md). `restricted_tactics` has a third value since 28 December 2026, `positions_only`: no With Ball and Without Ball positions for anyone, Load stays ([how](../../../research/2026-12-28-tactics-positions.md)).

Every one changes matches. A fix of a real bug of the original could be for everyone, but it changes every result:
Max's call for a release, with the match checks. Never a switch during a career.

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

- `Misc Patches/FixGoalieStatsV3.patch`: 28 bytes changed, in 4 places.
  - not in a mapped function; the nearest mapped one before it is `staff_normalise_player_attributes` 0x538bc0 (Database.cpp): 0x538e7b
  - not in a mapped function; the nearest mapped one before it is `staff_normalise_player_physical_attributes` 0x538ec0 (Database.cpp): 0x539404..0x53941c, 0x539420, 0x539430
- `Misc Patches/UnlockYourCreativity.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `MATCH_PLAYER::calc_match_attributes` 0x6ec010 (match_pl.cpp): 0x6eda3a
- `Misc Patches/MarkingAndPositionClampTo75.patch`: 47 bytes changed, in 10 places.
  - not in a mapped function; the nearest mapped one before it is `MATCH_PLAYER::calc_ratings` 0x6eecb0 (match_pl.cpp): 0x6ef644..0x6ef647, 0x6ef649, 0x6ef692..0x6ef695, 0x6ef697
  - past the last mapped function: data, or code the patcher adds in free space: 0xadc470..0xadc477, 0xadc47b, 0xadc47d..0xadc485, 0xadc488..0xadc48c, 0xadc48e..0xadc496, 0xadc499..0xadc49d
- `Misc Patches/MarkingAndPositionClampTo100.patch`: 47 bytes changed, in 10 places.
  - not in a mapped function; the nearest mapped one before it is `MATCH_PLAYER::calc_ratings` 0x6eecb0 (match_pl.cpp): 0x6ef644..0x6ef647, 0x6ef649, 0x6ef692..0x6ef695, 0x6ef697
  - past the last mapped function: data, or code the patcher adds in free space: 0xadc470..0xadc477, 0xadc47b, 0xadc47d..0xadc485, 0xadc488..0xadc48c, 0xadc48e..0xadc496, 0xadc499..0xadc49d
- main window patch `restricttactics` (Patcher.cs): 22 bytes changed, in 18 places.
  - `tactics_screen_build` 0x899ea0 (tactics_screens.cpp): 0x89a686, 0x89a688, 0x89a6a6, 0x89a6b3..0x89a6b4, 0x89a83f..0x89a840, 0x89abd9..0x89abdb, 0x89abde
  - not in a mapped function; the nearest mapped one before it is `tactics_screen_build` 0x899ea0 (tactics_screens.cpp): 0x89c6c1, 0x89c6c3, 0x89c6cb, 0x89c6d0, 0x89c6f6, 0x89c6fb, 0x89c6ff, 0x89c75f and 3 more
- main window patch `fixsuperkeepers` (Patcher.cs): 1 byte changed, in 1 place.
  - past the last mapped function: data, or code the patcher adds in free space: 0x96d80a


## Open questions

- Max: is the creativity bug (reflexes used for creativity) a fix the edition wants?

## Left out

- The super keepers fix: measured on 23 December 2026, [no keeper is unbeatable in the original](../../../research/2026-12-23-super-keepers.md).
