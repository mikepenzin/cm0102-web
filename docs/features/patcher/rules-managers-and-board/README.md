# Managers, jobs and the FA

Category: **Changes the game's rules**. Folder `rules-managers-and-board`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Main window checkboxes "Manage any team" (`manageanyteam`) and "Jobs abroad boost" (`jobsabroadboost`), and patch ReduceFAAppealTime.

## What it does

Start a game at any club (also ones the game does not offer), get offered jobs abroad more often, and an FA appeal
answered in two days or less.

## How it would work in the Bosman Edition

Manage any team would be a Start new game choice. The jobs abroad boost and the appeal time are rules: new-game
settings.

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

- main window patch `manageanyteam` (Patcher.cs): 34 bytes changed, in 5 places.
  - `club_history_screen_build` 0x46a1e0 (club_screens.cpp): 0x46a357..0x46a35b
  - `add_club_screen_action_button` 0x482a40 (club_screens.cpp): 0x482a74..0x482a79
  - not in a mapped function; the nearest mapped one before it is `add_club_screen_action_button` 0x482a40 (club_screens.cpp): 0x482c9e..0x482cb0, 0x482cb6..0x482cb7
  - not in a mapped function; the nearest mapped one before it is `club_can_be_managed` 0x544820 (Database.cpp): 0x5448aa..0x5448ab
- main window patch `jobsabroadboost` (Patcher.cs): 5 bytes changed, in 5 places.
  - `score_staff_for_job` 0x69d1b0 (manager_manager.cpp): 0x69d315, 0x69d665, 0x69d6e4
  - not in a mapped function; the nearest mapped one before it is `score_staff_for_job` 0x69d1b0 (manager_manager.cpp): 0x69ea36, 0x69ea7e
- `Misc Patches/ReduceFAAppealTime.patch`: 3 bytes changed, in 3 places.
  - `DISPUTE::file_complaint` 0x56a100 (dispute.cpp): 0x56a1a2
  - not in a mapped function; the nearest mapped one before it is `DISPUTE::file_complaint` 0x56a100 (dispute.cpp): 0x56a1d7, 0x56a20c


## Open questions

- Max: is "manage any team" wanted (clubs of leagues that are not chosen)?
