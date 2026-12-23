# The count: which patches of the rules groups the game has

23 December 2026. Every patch of the groups `rules-*` (without `rules-competitions`) and "Close, but it changes what happens", against the code of main (`src/recomp_rt/win/rules_list.h`, `options.c`). A row says which option does the same for the player. The behaviour was not compared patch by patch in a patched exe: our options are written from the original's code.

**65 of 71 are in the game, 6 are left out with a reason, 0 are still to do.**

| Folder | Patches | Already there | Built 22 December | Left out | Still to do |
|---|---|---|---|---|---|
| [rules-fitness-and-training](rules-fitness-and-training/README.md) | 3 | 3 | 0 | 0 | 0 |
| [rules-foreign-players](rules-foreign-players/README.md) | 10 | 2 | 8 | 0 | 0 |
| [rules-loans](rules-loans/README.md) | 7 | 4 | 2 | 1 | 0 |
| [rules-managers-and-board](rules-managers-and-board/README.md) | 3 | 3 | 0 | 0 | 0 |
| [rules-match-engine](rules-match-engine/README.md) | 6 | 2 | 3 | 1 | 0 |
| [rules-regens](rules-regens/README.md) | 9 | 6 | 1 | 2 | 0 |
| [rules-retirements-and-ages](rules-retirements-and-ages/README.md) | 6 | 6 | 0 | 0 | 0 |
| [rules-squads-and-registration](rules-squads-and-registration/README.md) | 3 | 1 | 2 | 0 | 0 |
| [rules-substitutes](rules-substitutes/README.md) | 8 | 0 | 8 | 0 | 0 |
| [rules-transfers-and-money](rules-transfers-and-money/README.md) | 11 | 10 | 0 | 1 | 0 |
| [pause-on-minor-injury](pause-on-minor-injury/README.md) | 1 | 1 | 0 | 0 | 0 |
| [private-bids](private-bids/README.md) | 2 | 1 | 0 | 1 | 0 |
| [first-name-only](first-name-only/README.md) | 1 | 1 | 0 | 0 | 0 |
| [attribute-masking-off](attribute-masking-off/README.md) | 1 | 1 | 0 | 0 | 0 |
| **Total** | **71** | **41** | **24** | **6** | **0** |

`rules-competitions` is not in the count above: its 25 single patches and the 273 of the Saturn and year folders have [their own part](#rules-competitions) below.

## Each patch

| Folder | Patch | State | Option, or why not |
|---|---|---|---|
| rules-fitness-and-training | FitnessPatch | already there | `fitness_fix` takes the whole slack part away; moved dates would be a weaker twin |
| rules-fitness-and-training | NicksFitnessPatchV3 | already there | `fitness_fix` |
| rules-fitness-and-training | No Complaining About Training New Positions | already there | `no_position_complaints` |
| rules-foreign-players | NoForeignRestrictionsForAll | already there | `no_foreign_limits` |
| rules-foreign-players | NoForeignRestrictionsForEU | built 22 December 2026 | `no_foreign_limits_in` = eu |
| rules-foreign-players | NoWorkPermits | already there | `no_work_permits` |
| rules-foreign-players | No MLS Foreign Restrictions | built 22 December 2026 | `no_foreign_limits_in` = usa |
| rules-foreign-players | Portugal_No_Restrictions | built 22 December 2026 | `no_foreign_limits_in` = portugal |
| rules-foreign-players | RemoveBasqueRestrictions | built 22 December 2026 | `basque_clubs_any_player` |
| rules-foreign-players | RemoveEnglandForeignPlayerRestrictions | built 22 December 2026 | `no_foreign_limits_in` = england |
| rules-foreign-players | Xeno Polish Foreign Restrictions Change | built 22 December 2026 | `no_foreign_limits_in` = poland |
| rules-foreign-players | TurkishSubsForeignRestrictionsPatch | built 22 December 2026 | `no_foreign_limits_in` = turkey (its substitutes: `substitutes`) |
| rules-foreign-players | remove3playerlimit | built 22 December 2026 | `no_foreign_limits_in` = england (the same byte as the England patch) |
| rules-loans | IncreaseLoans | built 22 December 2026 | `more_loans` (there before) and `loans_end_any_time` |
| rules-loans | LoansUpdate | built 22 December 2026 | `more_loans`, `no_loan_4_month_limit` (there before) and `loans_end_any_time` |
| rules-loans | Remove4MonthLoanLimit | already there | `no_loan_4_month_limit` |
| rules-loans | AllowLoansToPlayInEurope | already there | `loans_in_europe` |
| rules-loans | AllowNonEULoans | already there | `non_eu_loans` |
| rules-loans | RemoveEUOnlyLoanRestriction | already there | `no_eu_loan_rule` |
| rules-loans | RemoveLoanProtection | left out | the original has no loan protection (docs/research/2026-12-02-transfer-loan-rules-0.8.0.md) |
| rules-managers-and-board | manageanyteam | already there | `manage_any_team` |
| rules-managers-and-board | jobsabroadboost | already there | `easier_jobs_abroad` |
| rules-managers-and-board | ReduceFAAppealTime | already there | `short_fa_appeals` |
| rules-match-engine | FixGoalieStatsV3 | already there | `goalkeeper_fix` |
| rules-match-engine | UnlockYourCreativity | already there | `creativity_marking_fix` |
| rules-match-engine | MarkingAndPositionClampTo75 | built 22 December 2026 | `marking_limit` = 75 |
| rules-match-engine | MarkingAndPositionClampTo100 | built 22 December 2026 | `marking_limit` = 100 |
| rules-match-engine | restricttactics | built 22 December 2026 | `restricted_tactics` |
| rules-match-engine | fixsuperkeepers | left out | measured: no keeper is unbeatable in the original, and every lower number makes too many goals ([note](../../research/2026-12-23-super-keepers.md)) |
| rules-regens | AlwaysRegenToNewGoodCountry | already there | `regens_strong_nations` |
| rules-regens | IncreasePregensMultiplierTo1.30 | already there | `more_regens` = 1.3 |
| rules-regens | IncreasePregensMultiplierTo1.50 | already there | `more_regens` = 1.5 |
| rules-regens | IncreasePregensMultiplierTo1.90 | already there | `more_regens` = 1.9 |
| rules-regens | UseCommonNamesForBrazilRegens | already there | `brazil_common_names` |
| rules-regens | TurnOffTapaniRegens | left out | takes back the patch below, which the game does not have |
| rules-regens | regenfixes | already there | `regen_fixes` |
| rules-regens | tapaninewregencode | left out | replaces the whole choice of a new player by the code of Tapani (1,587 bytes, with no description of what it changes); `regen_fixes` repairs the faults that we found |
| rules-regens | makeyourpotential200 | built 22 December 2026 | `manager_potential_200` |
| rules-retirements-and-ages | NoMoreRetirements | already there | `retirements` = none |
| rules-retirements-and-ages | RetirePatchV4 | already there | `retirements` = fewer |
| rules-retirements-and-ages | raise_retirement_of_employed_managers | already there | `managers_retire_later` |
| rules-retirements-and-ages | raise_retirement_of_unemployed_managers | already there | `managers_retire_later` |
| rules-retirements-and-ages | AllowYoungAndOld | already there | `players_of_any_age` |
| rules-retirements-and-ages | AllowVeryYoungPlayers | already there | `players_of_any_age` |
| rules-squads-and-registration | BTeamsIncreaseTo50Players | already there | `b_team_clubs_50` |
| rules-squads-and-registration | Xeno Register 30 Players for Euro Comps | built 22 December 2026 | `european_squad_30` |
| rules-squads-and-registration | Xeno National Squad Increase | built 22 December 2026 | `bigger_national_squads` |
| rules-substitutes | 9and5SubsForEverything | built 22 December 2026 | `substitutes` = 9_5 |
| rules-substitutes | 95SubsForAllApartFromEngland | built 22 December 2026 | `substitutes` = 9_5_not_england |
| rules-substitutes | BrazilSubsTo9 | built 22 December 2026 | `substitutes` = brazil |
| rules-substitutes | CopaLibertadores9Subs | built 22 December 2026 | `substitutes` = libertadores |
| rules-substitutes | Coup de France and Trophee des Champions Finals 95 Subs | built 22 December 2026 | `substitutes` = french_finals |
| rules-substitutes | English Subs to 9 Named 5 Used | built 22 December 2026 | `substitutes` = england |
| rules-substitutes | Italy Subs to 9 Named 5 Used | built 22 December 2026 | `substitutes` = italy |
| rules-substitutes | sevensubs | built 22 December 2026 | `substitutes` = 7 |
| rules-transfers-and-money | DontRejectOffersV2 | already there | `board_allows_any_fee` |
| rules-transfers-and-money | HalveSigningOnFees | already there | `half_signing_fees` |
| rules-transfers-and-money | NoTransferFundCountryBiasV2 | already there | `no_budget_nation_bias` |
| rules-transfers-and-money | EnableSeasonTicketMoneyOnFirstYear | already there | `first_season_tickets` |
| rules-transfers-and-money | EnsureCashDoesNotResetToZero | left out | not needed: 3.9.68 compares the cash in 64 bits (0x5986e3, 0x5986e8), and budgets above 2,147 million are repaired for everyone (original_faults.c) |
| rules-transfers-and-money | StopYoungstersAlwaysRejectingOffers | already there | `young_players_accept` |
| rules-transfers-and-money | PlayersAlwaysAskForWageTheyWant | already there | `players_ask_wanted_wage` |
| rules-transfers-and-money | AllowJanuaryTransfersInChampionsLeague | already there | `january_transfers_cl` |
| rules-transfers-and-money | AllowFutureTransfersToBeFarOut | already there | `far_future_transfers` |
| rules-transfers-and-money | AllowInstantSquadStatusBiddingReset | already there | part of `contract_back` |
| rules-transfers-and-money | disableunprotectedcontracts | already there | `no_unprotected_contracts` |
| pause-on-minor-injury | PauseOnMinorInjury | already there | `pause_minor_injury` = every_knock |
| private-bids | hideprivatebids | already there | `hide_private_bids` |
| private-bids | ShowPrivateBids | left out | the original itself: `hide_private_bids` off |
| first-name-only | RemoveSecondNameRequirement | already there | for everyone, no option (first_name.c) |
| attribute-masking-off | AttributeMaskingOffByDefault | already there | `no_attribute_masking` |

## rules-competitions

23 December 2026. **Of the 25 single patches 14 are in the game, 11 are left out with a reason.** Compared by the addresses or bytes of each patch against our code and the rules table; no patched exe was played. "In the game" mostly means in a game with a later start season or with `changing_rules` on; the Asian Cup's sides and the Euro's filled places hold in every game.

| Patch | State | Where, or why not |
|---|---|---|
| IncreasePromotionToDivision3To2Places | already there | the rows of `eng_conf` and `eng_third`: 2 up and down from 2002/03, the second by the play-off; 1 in 2001/02, as in real life |
| Tapani_Relegation_Patch | in the game | Northern Ireland, Japan, Wales and Russia go down by the rules row of the season (`season_sizes.c`, `season_sizes_nir.c`, `season_rus_second.c`). Scotland since 23 December 2026: the 10th of League Two plays the winner of two clubs with no division, from 2014/15, in a new game with changing rules on (`season_sco_pyramid.c`, spec Q284, Q337, [note](../../research/2026-12-23-scottish-pyramid-play-off.md)). The patch sends the last club down every year (0x7f4f71) |
| WalesPatch | already there | relegation from the Welsh Premier by the row (`lone_exchange`); the Welsh Premier Cup stops in the seasons it was not held (`season_kind_cup_breaks.c`); no foreign limit, as the rows of Wales say (`season_nation_table.c`) |
| PolishFACupRemove2ndLegs | built 22 December 2026 | [note](../../research/2026-12-22-polish-cup.md) |
| Australia to Asia V2 | already there | from 1 January 2006 (`season_intl.c`) |
| Asia Cup add only reputable teams | already there | the best sides by reputation, in every game (`rt_intl_cup_asian_pick`, `season_intl_cups.c`) |
| World Cup first year add reputable teams | already there | free places go to the default nations, then by reputation (`season_intl.c`, the wrap of 0x92f230) |
| Include SanMarino in Euro Qualifiers (Tapani) | built 22 December 2026 | [note](../../research/2026-12-22-euro-qualifying-pool.md) |
| Replace Northern Ireland With Austria | left out | takes a nation away; only if the owner asks |
| SwapNationalLeagueNorthForSouthernPremierOnSaturn | left out | for the Saturn exe with the Conference North only |
| Saturn_v8_2019_PointsDeduction | left out | outcomes of one season, not rules (Q272) |
| 3.9.68 to Saturn 9 - FA Cup Changes | already there | replays by season (`season_cups_table.c`) and the Conference clubs of the season (`season_cup_sizes_uk.c`); its round dates and prize money are those of Saturn 9 and are not taken |
| Yugoslavia_To_Serbia | already there | nations are renamed by date (`season_intl.c`) |
| Northern Ireland and Interamerican Renaming Fix | left out | repairs what the renaming of the patcher itself breaks |
| EPLFixtureFixes | left out | television dates for the Saturn v9 exe only |
| SaturnPatchUpdateEuroBidsHostsFor2019 | already there | the hosts of each finals, 2004 to 2028 (`season_intl_table.c`) |
| SaturnPatchUpdateWCHostsFor2019 | already there | the hosts of each finals, 2002 to 2030 (`season_intl_table.c`) |
| chinapatch | left out | takes South Korea away; only if the owner asks |
| englishleaguenorthpatch | left out | takes Wales away and adds a tier (Q331) |
| englishleaguenorthpatchrelegation | left out | needs the patch above |
| englishleaguenorthawards | left out | needs the Conference North |
| englishleaguesouthawards | left out | needs a Conference South |
| transferwindowpatch | already there | windows by season for the nations with dates in the research (`season_kind_nation.c`, `season_nation_table.c`); the others keep the original's |
| tapanieurofix | already there | takes out doubles and fills the 16 places before the seeding (`euro_finals.c`), as the patch does |
| fixworldcuppre2000 | left out | for data before 2000; the first season here is 2001/02 |

The 273 patches of the Saturn and year folders were not compared one by one. As a group they turn the exe of 2001/02 step by step into one fixed later season (Saturn v1 to v9, about 2017 to 2019, then 2020 to 2026): league sizes, cup formats, hosts, substitutes, transfer windows, fixture dates, awards and club names, most of them on top of an exe that is already patched. The rules table does that work season by season.
