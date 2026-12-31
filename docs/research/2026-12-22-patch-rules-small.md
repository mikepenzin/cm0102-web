# Six small rule options of 22 December 2026

Read in the disassembly of `cm0102.exe` 3.9.68. The ideas are in [the patcher's list](../features/patcher/README.md), section "Changes the game's rules"; nothing of the patches is copied. Each is off by default, is chosen for a new game and is kept by it. In an online game the host's rules hold for all.

## Basque clubs sign any player (`basque_clubs_any_player`, id 13)

`basque_clubs.c`. `database_is_basque_club` 0x53d7f0 has three callers. `TRANSFER_MANAGER::can_club_bid_for_player` 0x8ce990 (0x8ceba5) refuses a player who is foreign to the Basque Country (nation index 0x9cf424), with code 0x19. The option answers "no Basque club" there and nowhere else. The transfer budget (0x5975d2) and the Basque button of the player search (0x81489f) stay.

## No foreign limits in (`no_foreign_limits_in`, id 14)

`foreign_limits.c`, `season_kind_nation.c`. The option `no_foreign_limits` (id 3) lifts the limits everywhere, [as its own document says](2026-12-02-foreign-limits-0.8.0.md). This one does the same for one nation (England, Poland, Portugal, Turkey, USA) or for the nations of the EU (nation +0x7f of 2, the byte 0x53d7d0 reads). Both on: everywhere.

- Signings: the nation is argument 2 of `database_is_staff_foreign` 0x53d980.
- Matches: the nation is +0x5d of the competition of the fixture (+0x14), for the record of 0x8cf6b0. A European cup has no nation, so it keeps its limits.

**With changing rules on**, the option wins over the season's limits in its nations, as `no_foreign_limits` does; the news about a new limit there is not sent.

## Loans can be ended at any time (`loans_end_any_time`, id 26)

`loans_end.c`. `TRANSFER_MANAGER::can_end_loan` 0x8d0530 asks the rules of the nation when both clubs are of it. The base rules say yes (0x40a610). Five nations have their own: France 0x5c1ed0 and Ireland 0x63c530 (an open window), Finland 0x5a9ba0 and Italy 0x6618f0 (months), Germany 0x5e0210 (not before the end). The patches lift France's and Ireland's; the option answers yes for all five, one rule and not five.

## Restricted tactics (`restricted_tactics`, id 53)

`restricted_tactics.c`, `tools/recomp/restricted_tactics.py`. `tactics_screen_build` 0x899ea0 draws no Load (0x89a6a7), no Load Preset (0x89a6b3, 0x89a83f) and no saved tactics in the list (0x89abd9), and With Ball and Without Ball as text that cannot be clicked, on the original's own path for a tactic without them (0x89c6e2, 0x89c780). A tactic that was loaded before keeps its positions: a game has the rule from its start, so there is none. Its third value, `positions_only` (28 December 2026), takes With Ball and Without Ball from everybody and leaves Load: [its own note](2026-12-28-tactics-positions.md).

## Your manager's potential is 200 (`manager_potential_200`, id 54)

`manager_options.c`. A new manager's potential is drawn at 0x537fec to 0x538005. The option writes 200 at the first club (0x826f20). With `manager_potential_grows` on too, the ability still starts at 10 and grows with the matches; the potential is full from the start.

## Limit of marking and positioning (`marking_limit`, id 64)

`creativity_marking.c`. `MATCH_PLAYER::calc_ratings` 0x6eecb0 stores Positioning (0x6ef644) and Marking (0x6ef6d8) in a byte that 0x6f44a0 reads as signed, so a sum over 127 counts as a negative number. `creativity_marking_fix` (id 60) stops it at 127; this option at 100 or 75, and wins over 127 when both are on. It is for a new game only, never for the game in play.

## Fitness dates: not a new option

One patch moves the dates of the part of the year without training (`create_argentine_comps` 0x832100 and the other functions of Setup.cpp); the other takes that part away. `fitness_fix` (id 61) already takes it away, in every league, so the dates would be a weaker twin.

## Proof

`tests/smoke/patch_rules_run.py`: `signings` (the transfer manager's own answers at a new game, off and on, `RECOMP_TEST_PATCH_RULES=1`, and the first match of each nation without limits), `nations` (Poland, Portugal, Turkey and the USA, one at a time, and a signing by the Polish and the Turkish club with the most foreign players), `manager`, `marking` and `tactics`. `season` plays a season with every rule on, with changing rules off and on. `online` makes a network game with `manager_potential_200` at the host, then at the joiners alone: the host's rule holds for every manager, a joiner's for none. `RECOMP_PATCH_RULES_LOG=1` prints the lines.

Added on 23 December, in the same script:

- `signings` also asks `can_end_loan` for 24 dates of the year that follows. Off, France refuses on 9 of them, Italy on 15, Germany on all, Ireland and Finland on 6 each (their rules exist only when their leagues are loaded). On, none refuses.
- `old`: a save of four nations made with every rule off, 65 days on with every option set and with none: the same save.
- `match`: the manager's own match at Middlesbrough on 22.8.01, played on the match screen from a game with no rule, with `substitutes`, with `marking_limit` and with `restricted_tactics`, each twice, with five substitutions tried by hand at half time. `--before <main build>` plays the game with no rule in that build too.
- `online-rules`: a LAN game with `substitutes` and `restricted_tactics`, at the host and then at the joiner alone.

A trap: a save made on holiday goes on with the holiday as soon as it is loaded, at the speed of the machine. Two runs from such a save are two games. `match` first comes back from holiday and saves again.

## Found on the way, not changed

Assistant > Pick best team (`picker.c`) does not look at the foreign limit of the next match, so it can pick a squad that the original then refuses ("You have selected 4 non-EU players in the squad"). It is so without these rules; a bench of 9 makes it more likely. The pick of the computer's clubs, `MATCH_MAN::pick_team` 0x6dbc50, asks the check 0x8cf880 (at 0x6dd47b) and picks again.
