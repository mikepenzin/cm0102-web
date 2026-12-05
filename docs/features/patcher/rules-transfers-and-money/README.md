# Transfers, contracts and money

Category: **Changes the game's rules**. Folder `rules-transfers-and-money`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc and fairedinkum patches on transfers and money, and the main window checkbox "Disable unprotected contracts" (`disableunprotectedcontracts`).

## What it does

The board no longer cancels a transfer it finds unrealistic; players ask half the signing-on fee; every nation's
clubs get the same share of their balance as transfer funds; season ticket money comes in the first season too;
cash above about 2 billion no longer resets to zero; players under 18 no longer refuse every offer; players ask for
the wage they want; players signed in January may play in the Champions League; future transfers may be dated far
out; a squad status offer can be changed at once in contract talks; no unprotected contracts.

## How it would work in the Bosman Edition

DontRejectOffersV2 is done (asked for by a player, December 2026): the option `board_allows_any_fee`, off by default
(Transfers tab of the Options box; Settings, Patches on the page, features.js `board-allows-any-fee`), as the patch:
TRANSFER_MANAGER::check_board_veto 0x8cdb80 returns 0 at 0x8cdc55 with it on (src/recomp_rt/win/board_veto.c,
tools/recomp/board_veto.py; docs/research/2026-12-05-board-veto.md, tests/smoke/board_veto_run.py).
Of the others, some are fixes of the original that Max may want for everyone (season ticket money in the first season,
the cash reset, which the Bosman Edition may already handle with its own money code). The rest are rules: new-game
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

- `Misc Patches/DontRejectOffersV2.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::check_board_veto` 0x8cdb80 (transfer_manager.cpp): 0x8cdc56
- `Misc Patches/HalveSigningOnFees.patch`: 23 bytes changed, in 3 places.
  - not in a mapped function; the nearest mapped one before it is `STAFF_CONTRACT::set_to_desired_contract` 0x85fc50 (staff_contracts.cpp): 0x862682..0x862685, 0x862687
  - past the last mapped function: data, or code the patcher adds in free space: 0x966e70..0x966e81
- `Misc Patches/NoTransferFundCountryBiasV2.patch`: 21 bytes changed, in 4 places.
  - not in a mapped function; the nearest mapped one before it is `Finance::get_transfer_budget` 0x598800 (fin_prm.cpp): 0x599104..0x599108, 0x599119..0x59911a, 0x59932f..0x599334, 0x5993f7..0x5993fe
- `Misc Patches/EnableSeasonTicketMoneyOnFirstYear.patch`: 2 bytes changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `finance_get_days_to_season_start` 0x59b4c0 (fin_prm.cpp): 0x59b581..0x59b582
- `Misc Patches/EnsureCashDoesNotResetToZero.patch`: 29 bytes changed, in 2 places.
  - `Finance::get_wealth_band` 0x5986b0 (fin_prm.cpp): 0x5986e3..0x5986e7
  - `set_key_ids` 0x601a40 (index.cpp): 0x602f05..0x602f1c
- `Misc Patches/StopYoungstersAlwaysRejectingOffers.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `Shortlist_Manager::staff_interest_in_joining_club` 0x846920 (shortlist_manager.cpp): 0x847ef8
- `Misc Patches/PlayersAlwaysAskForWageTheyWant.patch`: 12 bytes changed, in 4 places.
  - not in a mapped function; the nearest mapped one before it is `contract_screens_build_basic_terms_tab` 0x4e06e0 (contract_screens.cpp): 0x4e0f19..0x4e0f1e, 0x4e0f2e..0x4e0f2f, 0x4e0f37..0x4e0f38, 0x4e0f42..0x4e0f43
- `Misc Patches/AllowJanuaryTransfersInChampionsLeague.patch`: 2 bytes changed, in 1 place.
  - `EUROPE_RULES::get_ineligibility_code` 0x5832e0 (european_awards.cpp): 0x58334a..0x58334b
- `Misc Patches/AllowFutureTransfersToBeFarOut.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `player_setup_apply_line` 0x7a3a10 (player_regen.cpp): 0x7a4cb7
- `fairedinkum Patches/AllowInstantSquadStatusBiddingReset.patch`: 2 bytes changed, in 2 places.
  - `contract_screens_offer_contract_to_staff` 0x4dd0f0 (contract_screens.cpp): 0x4dd265
  - not in a mapped function; the nearest mapped one before it is `contract_screens_build_set_role_screen` 0x4dd6c0 (contract_screens.cpp): 0x4dda31
- main window patch `disableunprotectedcontracts` (Patcher.cs): 5 bytes changed, in 1 place.
  - `init_transfer_rule_change_date` 0x524cd0 (Database.cpp): 0x524cd2..0x524cd6


## Open questions

- Max: which are bugs (for everyone) and which are a player's wish (a setting)?
- Cash above 2 billion: does the Bosman Edition overflow there? A save with a rich club tells.
