# Loans

Category: **Changes the game's rules**. Folder `rules-loans`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches on loans.

## What it does

More loans per season (2 to 9 for England, Scotland, France, Ireland), loans of players over 18 longer than four
months, loaned players registered in Europe, non-EU players on loan, and loaned players that can be bought (a
Saturn rule undone).

## How it would work in the Bosman Edition

**Built** (22 December 2026): rule option `loans_end_any_time`. [How it works](../../../research/2026-12-22-patch-rules-small.md).

Loan protection, the rule that `RemoveLoanProtection` takes out of a Saturn exe, is not in 3.9.68. **Built the other way
round** (30 December 2026): option `no_bids_on_loan`, code of our own. [How it works](../../../research/2026-12-30-no-bids-on-loan.md).

Loan rules are in each nation's TRANSFER_RULES (docs/research/2026-10-16-sweep-rulebooks.md). The Bosman Edition
also has its own loan code (loan_release.c). A setting per rule, chosen at Start new game, or rules table columns.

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

- `Misc Patches/IncreaseLoans.patch`: 16 bytes changed, in 12 places.
  - not in a mapped function; the nearest mapped one before it is `ENGLAND_RULES::can_loan_player` 0x579d60 (england_rules.cpp): 0x579e5b, 0x579f17
  - `FRANCE_RULES::can_end_loan` 0x5c1ed0 (france_rules.cpp): 0x5c1eea..0x5c1eec, 0x5c1eef
  - `IRELAND_RULES::can_loan_player` 0x63c3d0 (ireland_rules.cpp): 0x63c3ed
  - `IRELAND_RULES::can_end_loan` 0x63c530 (ireland_rules.cpp): 0x63c54a..0x63c54c, 0x63c54f
  - not in a mapped function; the nearest mapped one before it is `SCOTLAND_RULES::get_loan_period` 0x7f6530 (scotland_rules.cpp): 0x7f6581
  - past the last mapped function: data, or code the patcher adds in free space: 0x9c4575, 0x9c4577, 0xa9cac6, 0xa9cac8
- `Misc Patches/LoansUpdate.patch`: 43 bytes changed, in 11 places.
  - not in a mapped function; the nearest mapped one before it is `ENGLAND_RULES::get_loan_period` 0x579c70 (england_rules.cpp): 0x579cbb
  - not in a mapped function; the nearest mapped one before it is `ENGLAND_RULES::can_loan_player` 0x579d60 (england_rules.cpp): 0x579e5a, 0x579f17
  - `FRANCE_RULES::can_end_loan` 0x5c1ed0 (france_rules.cpp): 0x5c1eea..0x5c1eec, 0x5c1eef
  - `IRELAND_RULES::can_end_loan` 0x63c530 (ireland_rules.cpp): 0x63c54a..0x63c54c, 0x63c54f
  - not in a mapped function; the nearest mapped one before it is `SCOTLAND_RULES::get_loan_period` 0x7f6530 (scotland_rules.cpp): 0x7f6581
  - past the last mapped function: data, or code the patcher adds in free space: 0x9c4515..0x9c4531, 0x9c4575, 0x9c4577
- `Misc Patches/Remove4MonthLoanLimit.patch`: 5 bytes changed, in 3 places.
  - `ENGLAND_RULES::get_loan_period` 0x579c70 (england_rules.cpp): 0x579cb2..0x579cb3
  - not in a mapped function; the nearest mapped one before it is `ENGLAND_RULES::get_loan_period` 0x579c70 (england_rules.cpp): 0x579cbc..0x579cbd
  - not in a mapped function; the nearest mapped one before it is `SCOTLAND_RULES::get_loan_period` 0x7f6530 (scotland_rules.cpp): 0x7f6581
- `Misc Patches/AllowLoansToPlayInEurope.patch`: 1 byte changed, in 1 place.
  - `squad_numbers_screen_build` 0x475520 (club_screens.cpp): 0x4758e5
- `Misc Patches/AllowNonEULoans.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `staff_screens_handle_profile_action` 0x888260 (staff_screens.cpp): 0x8893a1
- `Misc Patches/RemoveEUOnlyLoanRestriction.patch`: 5 bytes changed, in 4 places.
  - not in a mapped function; the nearest mapped one before it is `is_player_available_for_match` 0x45cbe0 (club_screens.cpp): 0x45ccd9..0x45ccda
  - `get_player_status_code` 0x4849f0 (club_screens.cpp): 0x484bf3
  - `match_screens_draw_team_selection` 0x7260f0 (match_screens.cpp): 0x7263a6
  - not in a mapped function; the nearest mapped one before it is `staff_screens_handle_profile_action` 0x888260 (staff_screens.cpp): 0x8893a1
- `Misc Patches/RemoveLoanProtection.patch`: 119 bytes changed, in 6 places.
  - not in a mapped function; the nearest mapped one before it is `credits_add_additional_research_rows_fragment_503a50` 0x503a50 (contract_screens.cpp): 0x50debc..0x50dec4, 0x50dec6..0x50df0a, 0x50df0c..0x50df22
  - `Shortlist_Manager::staff_interest_in_joining_club` 0x846920 (shortlist_manager.cpp): 0x8469cb..0x8469d0
  - not in a mapped function; the nearest mapped one before it is `staff_screens_build_profile_screen` 0x870700 (staff_screens.cpp): 0x872756..0x87275b, 0x872a36..0x872a3b


## Open questions

- Max: which loan rules are wrong for the seasons the edition plays, and which are a player's wish?
