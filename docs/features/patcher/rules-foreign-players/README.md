# Foreign players and work permits

Category: **Changes the game's rules**. Folder `rules-foreign-players`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches on foreign players and work permits, and the main window checkbox "Remove 3 non-EU limit" (`remove3playerlimit`).

## What it does

Removes or loosens the limits on foreign and non-EU players: in the match squad, when signing, and the work permit.

## How it would work in the Bosman Edition

**Built** (22 December 2026): rule options `no_foreign_limits_in` (one nation, or the EU) and `basque_clubs_any_player`; everywhere: `no_foreign_limits`, there before. [How it works](../../../research/2026-12-22-patch-rules-small.md).

The match squad limit and the signing caps are rules of each nation (docs/research/2026-10-16-sweep-rulebooks.md:
the restriction record byte +5, TRANSFER_RULES +0x13 and +0x14; src/recomp_rt/win/foreign.c). Where the game decides
a work permit was not traced yet. A "no foreign limits" setting would be a new-game setting that writes those values.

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

- `Misc Patches/NoForeignRestrictionsForAll.patch`: 29 bytes changed, in 5 places.
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::get_ineligibility_code` 0x8cf5e0 (transfer_manager.cpp): 0x8cf6a3..0x8cf6ad
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::fill_squad_restrictions` 0x8cf6b0 (transfer_manager.cpp): 0x8cf75c..0x8cf75d, 0x8cf76c..0x8cf770
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_RULES::~TRANSFER_RULES` 0x8e8540 (transfer_offer.cpp): 0x8e8555..0x8e855c
  - `TRANSFER_RULES::can_sign_player` 0x8e8560 (transfer_offer.cpp): 0x8e857b..0x8e857d
- `Misc Patches/NoForeignRestrictionsForEU.patch`: 16 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::get_ineligibility_code` 0x8cf5e0 (transfer_manager.cpp): 0x8cf6a3..0x8cf6ad
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::fill_squad_restrictions` 0x8cf6b0 (transfer_manager.cpp): 0x8cf76c..0x8cf770
- `Misc Patches/NoWorkPermits.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::player_needs_work_permit` 0x8c7560 (transfer_manager.cpp): 0x8c75f1
- `Misc Patches/No MLS Foreign Restrictions.patch`: 3 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `USA_RULES::USA_RULES` 0x90b940 (usa_rules.cpp): 0x90ba4b
  - not in a mapped function; the nearest mapped one before it is `USA_RULES::fill_squad_restrictions` 0x90ba60 (usa_rules.cpp): 0x90ba8a..0x90ba8b
- `Misc Patches/Portugal_No_Restrictions.patch`: 5 bytes changed, in 5 places.
  - not in a mapped function; the nearest mapped one before it is `PORTUGAL_RULES::can_make_offer` 0x7d4040 (portugal_rules.cpp): 0x7d41ae, 0x7d41c2, 0x7d41c9
  - not in a mapped function; the nearest mapped one before it is `PORTUGAL_RULES::fill_squad_restrictions` 0x7d43c0 (portugal_rules.cpp): 0x7d43ec, 0x7d43f3
- `Misc Patches/RemoveBasqueRestrictions.patch`: 4 bytes changed, in 2 places.
  - `database_is_basque_club` 0x53d7f0 (Database.cpp): 0x53d7f6..0x53d7f8, 0x53d7fb
- `Misc Patches/RemoveEnglandForeignPlayerRestrictions.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `ENGLAND_RULES::fill_squad_restrictions` 0x579c50 (england_rules.cpp): 0x579c65
- `Misc Patches/Xeno Polish Foreign Restrictions Change.patch`: 7 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `POLAND_RULES::POLAND_RULES` 0x7cd830 (poland_rules.cpp): 0x7cd93c..0x7cd941
  - not in a mapped function; the nearest mapped one before it is `POLAND_RULES::fill_squad_restrictions` 0x7cd960 (poland_rules.cpp): 0x7cd976
- `Misc Patches/TurkishSubsForeignRestrictionsPatch.patch`: 29 bytes changed, in 14 places.
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::can_club_bid_for_player` 0x8ce990 (transfer_manager.cpp): 0x8cec6f, 0x8cec75
  - `TRANSFER_RULES::can_make_offer` 0x8e8800 (transfer_offer.cpp): 0x8e8844
  - `TurCup::TurCup` 0x8fc3b0 (tur_cup.cpp): 0x8fc41c
  - not in a mapped function; the nearest mapped one before it is `TurFirst::set_up_rules` 0x8fdf90 (tur_first.cpp): 0x8fe023
  - not in a mapped function; the nearest mapped one before it is `TurSecond::set_up_rules` 0x8ff280 (tur_second.cpp): 0x8ff315
  - not in a mapped function; the nearest mapped one before it is `TurSecondB::set_up_rules` 0x900460 (tur_second_b.cpp): 0x9004e2
  - not in a mapped function; the nearest mapped one before it is `TURKEY_RULES::TURKEY_RULES` 0x9020a0 (turkey_rules.cpp): 0x9021a9..0x9021b0
  - not in a mapped function; the nearest mapped one before it is `TURKEY_RULES::fill_squad_restrictions` 0x9021d0 (turkey_rules.cpp): 0x9021fd, 0x902201..0x902202, 0x902206, 0x902218, 0x902230, 0x902235..0x90223c
- main window patch `remove3playerlimit` (Patcher.cs): 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `ENGLAND_RULES::fill_squad_restrictions` 0x579c50 (england_rules.cpp): 0x579c65


## Open questions

- Max: which of these make sense next to real rules per season (the Bosman ruling of 1995 is the edition's name)?
- Work permits: trace where the game decides them first.
