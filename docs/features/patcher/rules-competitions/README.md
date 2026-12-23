# League and cup changes, renames

Category: **Changes the game's rules**. Folder `rules-competitions`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc and fairedinkum patches on competitions, the Saturn and yearly folders of the zip, and the main window patches for English leagues, China, transfer windows and the euro.

## What it does

Restructures of leagues and cups (promotion places, relegation where there was none, two-legged rounds, nations moved
between confederations, who is added to a World Cup or Asian Cup), renames (Yugoslavia to Serbia), fixture lists and
hosts, and the big yearly and Saturn sets that bring the game's competitions closer to a later season.

## How it would work in the Bosman Edition

This is the Bosman Edition's own work: the rules table changes leagues and cups season by season (0.6.0 to 0.7.3),
with the skill `league-research` for each competition. These patches are a list of what the community wanted: a
source of ideas for the next leagues to research, never code to take.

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

## Done

All only with changing rules on, made from the original's code and the rules table, nothing of the patcher copied:

- Euro qualifying: every European nation enters ([note](../../../research/2026-12-22-euro-qualifying-pool.md)).
- The Polish Cup's rounds season by season ([note](../../../research/2026-12-22-polish-cup.md)).
- Wembley stays closed until 17 March 2007 ([note](../../../research/2026-12-22-wembley-closed.md)).
- The ground that promotion in Scotland asks for follows the season
  ([note](../../../research/2026-12-22-scottish-ground-demand.md)).

## Where it touches the game

Addresses of the clean 3.9.68 (patch file offset + 0x400000, the same for .text, .rdata and .data: docs/research/2026-10-16-foreign-and-tactics-positions.md) and the function of the function map (`docs/research/function-map/`) that holds each. The names are hints: read the code before you rely on one, and cite the address in the research note. The map names about 5,300 functions: an address in an unnamed one shows the nearest named function before it, a starting point only. Addresses past the last mapped function are data, or code the patcher writes into free space of its own.

- `Misc Patches/IncreasePromotionToDivision3To2Places.patch`: 61 bytes changed, in 6 places.
  - not in a mapped function; the nearest mapped one before it is `EngConf::set_up_rules` 0x56ede0 (eng_conf.cpp): 0x56ee1d..0x56ee1e, 0x56ee23..0x56ee34
  - not in a mapped function; the nearest mapped one before it is `EngThird::set_up_rules` 0x5780c0 (eng_third.cpp): 0x5780fe, 0x578104..0x57810c, 0x57810e..0x57811b, 0x57811d..0x57812d
- `Misc Patches/Tapani_Relegation_Patch.patch`: 1177 bytes changed, in 38 places.
  - `set_key_ids` 0x601a40 (index.cpp): 0x601a58..0x601a81, 0x601b44..0x601b89, 0x601b8b..0x601bc6, 0x601bc8..0x601c37, 0x601c39..0x601c3d, 0x601c3f..0x601c43, 0x601c45..0x601ce0, 0x601ce2..0x601ce6 and 15 more
  - not in a mapped function; the nearest mapped one before it is `JapJ2::set_up_rules` 0x665140 (jap_j2.cpp): 0x6651a3
  - not in a mapped function; the nearest mapped one before it is `League::process_promotion_relegation_chain` 0x689c20 (league.cpp): 0x689c6e..0x689c79
  - not in a mapped function; the nearest mapped one before it is `NirFirst::set_up_rules` 0x78bd70 (nir_first.cpp): 0x78bdc3
  - `rus_prm_exchange_first_and_second_division_clubs` 0x7ebe20 (rus_prm.cpp): 0x7ebe20..0x7ebedc, 0x7ebede..0x7ebeff, 0x7ebf01..0x7ebf0c
  - not in a mapped function; the nearest mapped one before it is `rus_prm_exchange_first_and_second_division_clubs` 0x7ebe20 (rus_prm.cpp): 0x7ec139..0x7ec13b
  - not in a mapped function; the nearest mapped one before it is `ScoThird::set_up_rules` 0x7f4f20 (sco_third.cpp): 0x7f4f47..0x7f4f49, 0x7f4f4d..0x7f4f50, 0x7f4f53..0x7f4f61, 0x7f4f64, 0x7f4f66..0x7f4f67, 0x7f4f71
  - not in a mapped function; the nearest mapped one before it is `WelFirst::set_up_rules` 0x925c50 (wel_first.cpp): 0x925ce8..0x925cf6
  - past the last mapped function: data, or code the patcher adds in free space: 0x970f88
- `Misc Patches/WalesPatch.patch`: 999 bytes changed, in 42 places.
  - not in a mapped function; the nearest mapped one before it is `load_database` 0x528540 (Database.cpp): 0x52d8fb..0x52d8fc
  - not in a mapped function; the nearest mapped one before it is `compare_int_keys` 0x601a10 (human_manager.cpp): 0x601a38..0x601a43
  - `set_key_ids` 0x601a40 (index.cpp): 0x601a45..0x601a82, 0x601b43..0x601b89, 0x601b8b..0x601bc6, 0x601bc8..0x601c37, 0x601c39..0x601c3d, 0x601c3f..0x601c43, 0x601c45..0x601ce0, 0x601ce2..0x601ce7 and 19 more
  - not in a mapped function; the nearest mapped one before it is `IRELAND_RULES::fill_squad_restrictions` 0x63c330 (ireland_rules.cpp): 0x63c341..0x63c34c
  - not in a mapped function; the nearest mapped one before it is `League::process_promotion_relegation_chain` 0x689c20 (league.cpp): 0x689c6e..0x689c79
  - not in a mapped function; the nearest mapped one before it is `create_welsh_comps` 0x8383b0 (Setup.cpp): 0x838672
  - not in a mapped function; the nearest mapped one before it is `WALES_RULES::WALES_RULES` 0x90f080 (wales_rules.cpp): 0x90f15d
  - not in a mapped function; the nearest mapped one before it is `WelCup::collect_entrants` 0x924ab0 (wel_cup.cpp): 0x924be5..0x924be6
  - `WelFirst::WelFirst` 0x924e30 (wel_first.cpp): 0x924e84
  - not in a mapped function; the nearest mapped one before it is `WelFirst::create_table` 0x925b30 (wel_first.cpp): 0x925c29..0x925c2a
  - not in a mapped function; the nearest mapped one before it is `WelFirst::set_up_rules` 0x925c50 (wel_first.cpp): 0x925c80, 0x925cde..0x925ce6, 0x925ce8..0x925cf6
  - not in a mapped function; the nearest mapped one before it is `WelFirst::start_new_season` 0x925cf0 (wel_first.cpp): 0x925e7e..0x925e83, 0x925e85..0x925e8d
  - past the last mapped function: data, or code the patcher adds in free space: 0x970f88
- `Misc Patches/PolishFACupRemove2ndLegs.patch`: 20 bytes changed, in 12 places.
  - not in a mapped function; the nearest mapped one before it is `PolCup::create_round_table` 0x7c8040 (pol_cup.cpp): 0x7c82ef, 0x7c832e..0x7c8330, 0x7c8335, 0x7c8395, 0x7c83d1..0x7c83d3, 0x7c83d8, 0x7c8433, 0x7c8472..0x7c8474 and 4 more
- `Misc Patches/Australia to Asia V2.patch`: 32 bytes changed, in 16 places.
  - `AsiaClubChamp::select_qualified_clubs` 0x40b950 (asia_club_champ.cpp): 0x40ba85..0x40ba86
  - `AsiaCupWinner::select_qualified_clubs` 0x40d830 (asia_cup_winner.cpp): 0x40d968..0x40d969
  - not in a mapped function; the nearest mapped one before it is `Discipline::create_rule_sets` 0x55d420 (discipline.cpp): 0x55de95
  - `Friendly::is_banned_nation_pair` 0x5cc3e0 (friendly.cpp): 0x5cc436..0x5cc437
  - not in a mapped function; the nearest mapped one before it is `HostCountry::init_default_table` 0x5f9970 (host_country.cpp): 0x5fa3b3..0x5fa3b4, 0x5fa3f9..0x5fa3fa
  - not in a mapped function; the nearest mapped one before it is `HostCountry::redraw_world_club_and_confed_hosts` 0x5fab70 (host_country.cpp): 0x5fac99..0x5fac9a
  - not in a mapped function; the nearest mapped one before it is `HostCountry::alternate_oceania_club_champ_host` 0x5face0 (host_country.cpp): 0x5facfa..0x5facfb
  - `NationalTeams::select_squad` 0x76c120 (national_teams.cpp): 0x76c189..0x76c18a
  - `OceaniaClubChamp::select_qualified_clubs` 0x798220 (oceania_club_champ.cpp): 0x7982d0, 0x7982ea..0x7982ee
  - not in a mapped function; the nearest mapped one before it is `OceaniaClubChamp::select_qualified_clubs` 0x798220 (oceania_club_champ.cpp): 0x798367..0x798368
  - `OceaniaNations::select_and_draw_teams` 0x799e30 (oceania_nations.cpp): 0x799f03..0x799f04
  - not in a mapped function; the nearest mapped one before it is `OceaniaNations::select_and_draw_teams` 0x799e30 (oceania_nations.cpp): 0x799f9d..0x799f9e
  - not in a mapped function; the nearest mapped one before it is `RbAustralia::RbAustralia` 0x7db5b0 (rb_australia.cpp): 0x7db5dc
  - not in a mapped function; the nearest mapped one before it is `WcOceaniaLeague::build_entrant_pool` 0x91fa80 (wc_oceania_league.cpp): 0x91fc91..0x91fc92
- `Misc Patches/Asia Cup add only reputable teams.patch`: 33 bytes changed, in 3 places.
  - not in a mapped function; the nearest mapped one before it is `AsiaNations::select_and_draw_teams` 0x40fdf0 (asia_nations.cpp): 0x40ff24..0x40ff29
  - past the last mapped function: data, or code the patcher adds in free space: 0xadc4c4..0xadc4d1, 0xadc4d5..0xadc4e1
- `Misc Patches/World Cup first year add reputable teams.patch`: 34 bytes changed, in 2 places.
  - `set_key_ids` 0x601a40 (index.cpp): 0x601a83..0x601aa0
  - `WorldCup::seed_teams` 0x92f230 (world_cup.cpp): 0x92f308..0x92f30b
- `Misc Patches/Include SanMarino in Euro Qualifiers (Tapani).patch`: 231 bytes changed, in 25 places.
  - `EuroChampQual::get_group_team_count` 0x57d9d0 (euro_champ_qual.cpp): 0x57d9d0..0x57d9d3, 0x57d9d6..0x57d9da, 0x57d9dc..0x57d9e6
  - not in a mapped function; the nearest mapped one before it is `EuroChampQual::get_group_team_count` 0x57d9d0 (euro_champ_qual.cpp): 0x57da3d..0x57da44, 0x57da47..0x57da51, 0x57da53..0x57da55, 0x57da57..0x57da90, 0x57da92..0x57daa7
  - not in a mapped function; the nearest mapped one before it is `EuroChampQual::set_up_rules` 0x57e8f0 (euro_champ_qual.cpp): 0x57e979
  - not in a mapped function; the nearest mapped one before it is `EuroChampQual::create_playoff_stage` 0x57ef50 (euro_champ_qual.cpp): 0x57f340, 0x57f35f..0x57f360, 0x57f3bc..0x57f3bd, 0x57f5fa..0x57f614
  - `EuroChampQual::collect_entrants` 0x57f600 (euro_champ_qual.cpp): 0x57f617..0x57f61a, 0x57f61d
  - not in a mapped function; the nearest mapped one before it is `EuroChampQual::collect_entrants` 0x57f600 (euro_champ_qual.cpp): 0x57f76f..0x57f771, 0x57f774..0x57f77a, 0x57f77d..0x57f782, 0x57f784..0x57f785
  - not in a mapped function; the nearest mapped one before it is `EuroChampQual::update_for_date` 0x57fd60 (euro_champ_qual.cpp): 0x57fe36
  - not in a mapped function; the nearest mapped one before it is `EuroChampQual::create_groups_and_results` 0x580bd0 (euro_champ_qual.cpp): 0x582919
  - `EUROPE_RULES::get_ineligibility_code` 0x5832e0 (european_awards.cpp): 0x5832fc
  - `set_key_ids` 0x601a40 (index.cpp): 0x602320..0x602345, 0x602347..0x602351, 0x602353
- `Misc Patches/hodgy Replace Northern Ireland With Austria.patch`: 294 bytes changed, in 63 places.
  - not in a mapped function; the nearest mapped one before it is `AWARD_MANAGER::create_nation_awards` 0x4135b0 (award_manager.cpp): 0x413e41..0x413e42
  - not in a mapped function; the nearest mapped one before it is `Discipline::create_rule_sets` 0x55d420 (discipline.cpp): 0x55def1..0x55def2
  - not in a mapped function; the nearest mapped one before it is `HallOfFame::add_league_entry` 0x5ef330 (hall_of_fame.cpp): 0x5ef485..0x5ef486
  - not in a mapped function; the nearest mapped one before it is `key_nation_build_table` 0x667150 (key_nation.cpp): 0x66861a..0x66861b, 0x6686e9..0x6686ec
  - `NirCharity::select_teams` 0x78a1e0 (nir_charity.cpp): 0x78a26e..0x78a271
  - not in a mapped function; the nearest mapped one before it is `NirCharity::select_teams` 0x78a1e0 (nir_charity.cpp): 0x78a2d5..0x78a2d8, 0x78a345..0x78a348
  - not in a mapped function; the nearest mapped one before it is `NirCup::collect_entrants` 0x78ac90 (nir_cup.cpp): 0x78ad61..0x78ad65, 0x78ad81..0x78ad86, 0x78ad8b..0x78ad8f
  - not in a mapped function; the nearest mapped one before it is `NirFirst::create_table` 0x78bc50 (nir_first.cpp): 0x78bcfd..0x78bd00
  - not in a mapped function; the nearest mapped one before it is `NirFirst::set_up_rules` 0x78bd70 (nir_first.cpp): 0x78bdc8..0x78bdcd
  - not in a mapped function; the nearest mapped one before it is `NirFirst::advance_stage` 0x78bfd0 (nir_first.cpp): 0x78c055..0x78c058, 0x78c06f..0x78c074
  - not in a mapped function; the nearest mapped one before it is `NirFirst::create_playoff_stage` 0x78c0a0 (nir_first.cpp): 0x78c19d..0x78c1a0
  - `NirFirst::update_staff_records_for_status` 0x78c300 (nir_first.cpp): 0x78c30b..0x78c310
  - not in a mapped function; the nearest mapped one before it is `NirFirst::update_staff_records_for_status` 0x78c300 (nir_first.cpp): 0x78c3bc..0x78c3c1, 0x78c42c..0x78c42f, 0x78c44a..0x78c44d, 0x78c498..0x78c49b, 0x78c4e7..0x78c4ea
  - `NirFirst::build_fate_news_text` 0x78c4f0 (nir_first.cpp): 0x78c54c..0x78c551
  - not in a mapped function; the nearest mapped one before it is `NirFirst::build_fate_news_text` 0x78c4f0 (nir_first.cpp): 0x78c5da..0x78c5df
  - `NirFirst::set_club_progress` 0x78c670 (nir_first.cpp): 0x78c6bf..0x78c6c4
  - not in a mapped function; the nearest mapped one before it is `NirLgeCup::collect_entrants` 0x78d800 (nir_lge_cup.cpp): 0x78d8b8..0x78d8b9, 0x78d960..0x78d961
  - not in a mapped function; the nearest mapped one before it is `NirPrm::create_table` 0x78ec60 (nir_prm.cpp): 0x78ed0d..0x78ed10
  - not in a mapped function; the nearest mapped one before it is `NirPrm::set_up_rules` 0x78ed80 (nir_prm.cpp): 0x78eded..0x78edf2
  - not in a mapped function; the nearest mapped one before it is `NirPrm::start_new_season` 0x78ee30 (nir_prm.cpp): 0x78efa9..0x78efae
  - `NorthernIrelandAwards::NorthernIrelandAwards` 0x792d80 (northern_ireland_awards.cpp): 0x792daf..0x792db0
  - `NorthernIrelandAwards::init_awards` 0x792ec0 (northern_ireland_awards.cpp): 0x792fe3..0x792fe8, 0x793040..0x793045
  - not in a mapped function; the nearest mapped one before it is `NorthernIrelandAwards::init_awards` 0x792ec0 (northern_ireland_awards.cpp): 0x79309f..0x7930a4, 0x7930fe..0x793103, 0x79315d..0x793162, 0x7931d2..0x7931d7, 0x79322a..0x79322f, 0x793287..0x79328c, 0x7932e6..0x7932eb, 0x793345..0x79334a and 2 more
  - `NorthernIrelandAwards::daily_update` 0x793460 (northern_ireland_awards.cpp): 0x7934a5..0x7934a6, 0x7934d1..0x7934d6, 0x7934f5..0x7934fa
  - not in a mapped function; the nearest mapped one before it is `NorthernIrelandAwards::daily_update` 0x793460 (northern_ireland_awards.cpp): 0x793519..0x79351e, 0x79353d..0x793542, 0x793566..0x79356b, 0x793577..0x79357c, 0x79359b..0x7935a0, 0x7935bf..0x7935c4
  - `NorthernIrelandAwards::on_month_change` 0x793630 (northern_ireland_awards.cpp): 0x793630..0x793633
  - not in a mapped function; the nearest mapped one before it is `NorthernIrelandAwards::on_month_change` 0x793630 (northern_ireland_awards.cpp): 0x79366b..0x793670
  - not in a mapped function; the nearest mapped one before it is `RbNorthernIreland::RbNorthernIreland` 0x7e0af0 (rb_northern_ireland.cpp): 0x7e0b13..0x7e0b14
  - not in a mapped function; the nearest mapped one before it is `RbNorthernIreland::get_name` 0x7e0d60 (rb_northern_ireland.cpp): 0x7e0dec..0x7e0ded
  - not in a mapped function; the nearest mapped one before it is `create_northern_irish_comps` 0x835c90 (Setup.cpp): 0x835e51..0x835e56, 0x835ea6..0x835eab, 0x835ef9..0x835efe, 0x835f4a, 0x835f9d, 0x836018..0x83601b
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::setup_transfer_rules` 0x8d26b0 (transfer_manager.cpp): 0x8d2b65..0x8d2b66
- `Misc Patches/SwapNationalLeagueNorthForSouthernPremierOnSaturn.patch`: 36 bytes changed, in 15 places.
  - not in a mapped function; the nearest mapped one before it is `EngConf::create_schedule` 0x56de60 (eng_conf.cpp): 0x56ec36
  - not in a mapped function; the nearest mapped one before it is `EngConf::set_up_rules` 0x56ede0 (eng_conf.cpp): 0x56ee56
  - `EngFaCup::collect_entrants` 0x56fab0 (eng_fa_cup.cpp): 0x56fafd
  - not in a mapped function; the nearest mapped one before it is `EngFaTrophy::select_teams` 0x5712b0 (eng_fa_trophy.cpp): 0x57139a
  - not in a mapped function; the nearest mapped one before it is `EngPrm::exchange_conference_feeder_clubs` 0x5750a0 (eng_prm.cpp): 0x5751ff
  - `rus_prm_exchange_first_and_second_division_clubs` 0x7ebe20 (rus_prm.cpp): 0x7ebeda
  - `WalesAwards::init_awards` 0x90ec10 (wales_awards.cpp): 0x90ecda
  - not in a mapped function; the nearest mapped one before it is `WalesAwards::init_awards` 0x90ec10 (wales_awards.cpp): 0x90ed37, 0x90ed96, 0x90edf5, 0x90ee54, 0x90eec3
  - past the last mapped function: data, or code the patcher adds in free space: 0xad56c0..0xad56c7, 0xad56d0..0xad56d6, 0xad56d8..0xad56e0
- `Misc Patches/Saturn_v8_2019_PointsDeduction.patch`: 68 bytes changed, in 4 places.
  - not in a mapped function; the nearest mapped one before it is `EngSecond::EngSecond` 0x5754a0 (eng_second.cpp): 0x5756b9..0x5756bd
  - `set_key_ids` 0x601a40 (index.cpp): 0x6020b9..0x6020e1, 0x6020e3..0x6020f3, 0x6020f5..0x6020f9
- `Misc Patches/[HIDDEN} 3.9.68 to Saturn 9 - FA Cup Changes.patch`: 273 bytes changed, in 51 places.
  - `EngFaCup::create_round_table` 0x56f320 (eng_fa_cup.cpp): 0x56f3fb, 0x56f416, 0x56f426, 0x56f44d..0x56f44e, 0x56f462, 0x56f479, 0x56f4b3, 0x56f4c3 and 1 more
  - not in a mapped function; the nearest mapped one before it is `EngFaCup::create_round_table` 0x56f320 (eng_fa_cup.cpp): 0x56f4fe, 0x56f515, 0x56f55d..0x56f55e, 0x56f56f, 0x56f5e8..0x56f5e9, 0x56f5fd, 0x56f658..0x56f659, 0x56f673 and 32 more
  - `EngFaCup::collect_entrants` 0x56fab0 (eng_fa_cup.cpp): 0x56fab0..0x56fafe, 0x56fb00..0x56fb38
- `Misc Patches/Yugoslavia_To_Serbia.patch`: 20 bytes changed, in 2 places.
  - past the last mapped function: data, or code the patcher adds in free space: 0x9b12a4..0x9b12ad, 0x9d8940..0x9d8949
- `Misc Patches/Northern Ireland and Interamerican Renaming Fix.patch`: 137 bytes changed, in 15 places.
  - not in a mapped function; the nearest mapped one before it is `match_club_comp_key_id` 0x60efd0 (index.cpp): 0x610c66..0x610c68
  - past the last mapped function: data, or code the patcher adds in free space: 0x9da398..0x9da39f, 0x9da3a2..0x9da3a6, 0x9da3a8..0x9da3aa, 0x9da448..0x9da451, 0x9da453..0x9da45a, 0x9da77c..0x9da785, 0x9da7d0..0x9da7d8, 0x9da7da..0x9da7e3 and 6 more
- `fairedinkum Patches/EPLFixtureFixes.patch`: 196 bytes changed, in 196 places.
  - not in a mapped function; the nearest mapped one before it is `EngFaCup::create_round_table` 0x56f320 (eng_fa_cup.cpp): 0x56f634, 0x56f63b, 0x56f6ed, 0x56f758, 0x56f79e, 0x56f7b6, 0x56f7fc, 0x56f7fe and 5 more
  - `EngPrm::create_schedule` 0x573660 (eng_prm.cpp): 0x573767, 0x5737aa, 0x5737ac, 0x5737bc, 0x5737be, 0x5737ce, 0x5737d0, 0x573811 and 82 more
  - not in a mapped function; the nearest mapped one before it is `EngPrm::create_schedule` 0x573660 (eng_prm.cpp): 0x574447, 0x574449, 0x57445c, 0x57445e, 0x57446e, 0x574470, 0x5744ae, 0x5744b0 and 84 more
  - not in a mapped function; the nearest mapped one before it is `EngThird::create_schedule` 0x5770e0 (eng_third.cpp): 0x577ed4
- `fairedinkum Patches/SaturnPatchUpdateEuroBidsHostsFor2019.patch`: 26 bytes changed, in 15 places.
  - `HostCountry::init_default_table` 0x5f9970 (host_country.cpp): 0x5f9c56..0x5f9c57, 0x5f9c7a..0x5f9c7b, 0x5f9c98, 0x5f9ca6..0x5f9ca7, 0x5f9cb4, 0x5f9cca
  - not in a mapped function; the nearest mapped one before it is `HostCountry::init_default_table` 0x5f9970 (host_country.cpp): 0x5f9d19..0x5f9d1a, 0x5f9d63..0x5f9d64, 0x5f9d81..0x5f9d82, 0x5f9d97..0x5f9d98, 0x5f9dd4..0x5f9dd5, 0x5f9e1c..0x5f9e1d, 0x5f9e48, 0x5f9e66..0x5f9e67 and 1 more
- `fairedinkum Patches/SaturnPatchUpdateWCHostsFor2019.patch`: 33 bytes changed, in 21 places.
  - `HostCountry::init_default_table` 0x5f9970 (host_country.cpp): 0x5f99eb, 0x5f9a23, 0x5f9a2e, 0x5f9a38..0x5f9a39, 0x5f9a47..0x5f9a48, 0x5f9a6d, 0x5f9a93, 0x5f9ab3 and 13 more
- main window patch `chinapatch` (Patcher.cs): 538 bytes changed, in 199 places.
  - not in a mapped function; the nearest mapped one before it is `AsiaClubChamp::select_qualified_clubs` 0x40b950 (asia_club_champ.cpp): 0x40bc42..0x40bc43, 0x40bc5f..0x40bc62, 0x40bc91..0x40bc94, 0x40bcc1..0x40bcc2, 0x40bcdf..0x40bce0, 0x40bd10..0x40bd11
  - not in a mapped function; the nearest mapped one before it is `AWARD_MANAGER::create_nation_awards` 0x4135b0 (award_manager.cpp): 0x413f75..0x413f76
  - not in a mapped function; the nearest mapped one before it is `Discipline::create_rule_sets` 0x55d420 (discipline.cpp): 0x55e110..0x55e111
  - not in a mapped function; the nearest mapped one before it is `FraSecond::set_up_rules` 0x5bf0a0 (fra_second.cpp): 0x5bf154..0x5bf15f
  - not in a mapped function; the nearest mapped one before it is `HallOfFame::add_league_entry` 0x5ef330 (hall_of_fame.cpp): 0x5ef533..0x5ef534
  - not in a mapped function; the nearest mapped one before it is `key_nation_build_table` 0x667150 (key_nation.cpp): 0x668bb6..0x668bb7, 0x668be8, 0x668bea, 0x668c80..0x668c83
  - `KorFaCup::KorFaCup` 0x66a460 (kor_fa_cup.cpp): 0x66a4bb..0x66a4be, 0x66a4c0..0x66a4c1
  - `KorFaCup::create_round_table` 0x66a720 (kor_fa_cup.cpp): 0x66a7e2, 0x66a7e4, 0x66a7f8, 0x66a7fa, 0x66a806
  - not in a mapped function; the nearest mapped one before it is `KorFaCup::create_round_table` 0x66a720 (kor_fa_cup.cpp): 0x66a85c, 0x66a85e, 0x66a86e, 0x66a870, 0x66a873, 0x66a875, 0x66a882, 0x66a8ed and 21 more
  - not in a mapped function; the nearest mapped one before it is `KorFaCup::collect_entrants` 0x66aaf0 (kor_fa_cup.cpp): 0x66abb2..0x66abb3, 0x66abb5..0x66abb7, 0x66abef, 0x66abff, 0x66ac4d, 0x66ac5a..0x66ac5e
  - `KorLeague::create_schedule` 0x66b130 (kor_league.cpp): 0x66b166..0x66b167, 0x66b16d, 0x66b1f5..0x66b1f8, 0x66b1fa, 0x66b263, 0x66b265, 0x66b267, 0x66b279 and 11 more
  - not in a mapped function; the nearest mapped one before it is `KorLeague::create_schedule` 0x66b130 (kor_league.cpp): 0x66b6b9, 0x66b6bb, 0x66b6e1, 0x66b6e3, 0x66b6e7, 0x66b6e9, 0x66b715, 0x66b717 and 68 more
  - `KorLeague::create_table` 0x66bba0 (kor_league.cpp): 0x66bbac..0x66bbad, 0x66bbb6
  - not in a mapped function; the nearest mapped one before it is `KorLeague::set_up_rules` 0x66bcc0 (kor_league.cpp): 0x66bcf2..0x66bcf3, 0x66bcf5..0x66bcf9, 0x66bcfb..0x66bd01, 0x66bd03..0x66bd0d, 0x66bd0f..0x66bd13, 0x66bd15..0x66bd19, 0x66bd1b..0x66bd2a, 0x66bd2c..0x66bd35 and 5 more
  - `KorSuperCup::KorSuperCup` 0x66d820 (kor_super_cup.cpp): 0x66d888
  - not in a mapped function; the nearest mapped one before it is `KorSuperCup::create_round_table` 0x66dad0 (kor_super_cup.cpp): 0x66db91, 0x66db9d..0x66dc02, 0x66dc04..0x66dc07
  - `KorSuperCup::create_table` 0x66dc10 (kor_super_cup.cpp): 0x66dca3..0x66dca6
  - not in a mapped function; the nearest mapped one before it is `KorSuperCup::create_table` 0x66dc10 (kor_super_cup.cpp): 0x66dd16..0x66dd19, 0x66ddac..0x66ddaf
  - `KoreaAwards::KoreaAwards` 0x66e030 (korea_awards.cpp): 0x66e05f..0x66e060
  - `KoreaAwards::daily_update` 0x66e4d0 (korea_awards.cpp): 0x66e517..0x66e51a, 0x66e52d..0x66e52e
  - not in a mapped function; the nearest mapped one before it is `KoreaAwards::daily_update` 0x66e4d0 (korea_awards.cpp): 0x66e54e..0x66e54f, 0x66e56f..0x66e570, 0x66e590..0x66e591, 0x66e5b0..0x66e5b1, 0x66e5b3..0x66e5b5
  - not in a mapped function; the nearest mapped one before it is `KOREA_RULES::KOREA_RULES` 0x66e630 (korea_rules.cpp): 0x66e685, 0x66e696, 0x66e701..0x66e721, 0x66e723..0x66e730, 0x66e73b
  - `League::process_promotion_relegation_chain` 0x689c20 (league.cpp): 0x689c2a, 0x689c3b
  - not in a mapped function; the nearest mapped one before it is `RbKorea::RbKorea` 0x7e0730 (rb_korea.cpp): 0x7e0753..0x7e0754
  - not in a mapped function; the nearest mapped one before it is `RbKorea::get_name` 0x7e09e0 (rb_korea.cpp): 0x7e0a6c..0x7e0a6d
  - not in a mapped function; the nearest mapped one before it is `select_default_league_by_language` 0x827d50 (Setup.cpp): 0x827ff5..0x827ff6, 0x828016..0x828017
  - not in a mapped function; the nearest mapped one before it is `create_south_korean_comps` 0x837200 (Setup.cpp): 0x8373c3..0x8373c4, 0x8373c6..0x8373c8, 0x837418..0x83741d, 0x837469, 0x8374be..0x8374c3, 0x83751a..0x83751d
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::setup_transfer_rules` 0x8d26b0 (transfer_manager.cpp): 0x8d2e03..0x8d2e04
- main window patch `englishleaguenorthpatch` (Patcher.cs): 415 bytes changed, in 31 places.
  - `database_prune_comp_history_table` 0x539ae0 (Database.cpp): 0x539b09, 0x539b13..0x539b19
  - not in a mapped function; the nearest mapped one before it is `database_prune_comp_history_table` 0x539ae0 (Database.cpp): 0x539b1b..0x539b1c, 0x539b82..0x539b88
  - not in a mapped function; the nearest mapped one before it is `EngFaTrophy::select_teams` 0x5712b0 (eng_fa_trophy.cpp): 0x57139b..0x57139c
  - not in a mapped function; the nearest mapped one before it is `EngPrm::exchange_conference_feeder_clubs` 0x5750a0 (eng_prm.cpp): 0x5751f8..0x57526b, 0x57526d..0x57527a, 0x57527d..0x575294, 0x575296..0x5752df
  - not in a mapped function; the nearest mapped one before it is `match_club_comp_key_id` 0x60efd0 (index.cpp): 0x6110dc..0x6110de
  - not in a mapped function; the nearest mapped one before it is `menubar_build` 0x75db00 (Menubar.cpp): 0x75f864..0x75f868, 0x75fa67
  - `RulingBody::find_or_add_discipline_entry` 0x7e82e0 (ruling_body.cpp): 0x7e833c
  - not in a mapped function; the nearest mapped one before it is `setup_build_select_leagues_screen` 0x81d010 (Setup.cpp): 0x81db81
  - not in a mapped function; the nearest mapped one before it is `create_welsh_comps` 0x8383b0 (Setup.cpp): 0x8385cc, 0x83861f, 0x838672
  - `WelFirst::WelFirst` 0x924e30 (wel_first.cpp): 0x924e84
  - `WelFirst::create_table` 0x925b30 (wel_first.cpp): 0x925b3c..0x925b3d, 0x925b46
  - `WelFirst::set_up_rules` 0x925c50 (wel_first.cpp): 0x925c6e
  - not in a mapped function; the nearest mapped one before it is `WelFirst::set_up_rules` 0x925c50 (wel_first.cpp): 0x925c80, 0x925cd4
  - past the last mapped function: data, or code the patcher adds in free space: 0x953472..0x95347f, 0x9534a3..0x9534af, 0x9534c2..0x9534cf, 0x9534e2..0x9534ef, 0x953508..0x95350f, 0x9eb08b..0x9eb093, 0x9eb095..0x9eb0ad, 0xad56b8..0xad56e9
- main window patch `englishleaguenorthpatchrelegation` (Patcher.cs): 944 bytes changed, in 35 places.
  - not in a mapped function; the nearest mapped one before it is `load_database` 0x528540 (Database.cpp): 0x52d8fb..0x52d8fc
  - not in a mapped function; the nearest mapped one before it is `compare_int_keys` 0x601a10 (human_manager.cpp): 0x601a38..0x601a43
  - `set_key_ids` 0x601a40 (index.cpp): 0x601a45..0x601a82, 0x601b43..0x601b89, 0x601b8b..0x601bc6, 0x601bc8..0x601c37, 0x601c39..0x601c3d, 0x601c3f..0x601c43, 0x601c45..0x601ce0, 0x601ce2..0x601ce7 and 15 more
  - not in a mapped function; the nearest mapped one before it is `League::process_promotion_relegation_chain` 0x689c20 (league.cpp): 0x689c6e..0x689c79
  - not in a mapped function; the nearest mapped one before it is `WelCup::collect_entrants` 0x924ab0 (wel_cup.cpp): 0x924be5..0x924be6
  - `WelFirst::WelFirst` 0x924e30 (wel_first.cpp): 0x924e84
  - not in a mapped function; the nearest mapped one before it is `WelFirst::create_table` 0x925b30 (wel_first.cpp): 0x925c29..0x925c2a
  - not in a mapped function; the nearest mapped one before it is `WelFirst::set_up_rules` 0x925c50 (wel_first.cpp): 0x925c80, 0x925cde..0x925ce6, 0x925ce8..0x925cf6
  - not in a mapped function; the nearest mapped one before it is `WelFirst::start_new_season` 0x925cf0 (wel_first.cpp): 0x925e7e..0x925e83, 0x925e85..0x925e8d
  - past the last mapped function: data, or code the patcher adds in free space: 0x970f88
- main window patch `englishleaguenorthawards` (Patcher.cs): 88 bytes changed, in 27 places.
  - `EuropeanAwards::daily_update` 0x5836a0 (european_awards.cpp): 0x5836c6
  - not in a mapped function; the nearest mapped one before it is `match_staff_comp_key_id` 0x6115e0 (index.cpp): 0x613d00..0x613d03, 0x613d08..0x613d0a, 0x613d0c, 0x613d1d..0x613d20, 0x613d25..0x613d27, 0x613d29, 0x613d3a..0x613d3d, 0x613d42..0x613d44 and 10 more
  - `InternationalAwards::daily_update` 0x632e20 (international_awards.cpp): 0x632e32
  - `WalesAwards::WalesAwards` 0x90ead0 (wales_awards.cpp): 0x90eaff..0x90eb00
  - `WalesAwards::init_awards` 0x90ec10 (wales_awards.cpp): 0x90ecd9..0x90ecde
  - not in a mapped function; the nearest mapped one before it is `WalesAwards::init_awards` 0x90ec10 (wales_awards.cpp): 0x90ed36..0x90ed3b, 0x90ed95..0x90ed9a, 0x90edf4..0x90edf9, 0x90ee53..0x90ee58, 0x90eec2..0x90eec7
- main window patch `englishleaguesouthawards` (Patcher.cs): 88 bytes changed, in 27 places.
  - `EuropeanAwards::daily_update` 0x5836a0 (european_awards.cpp): 0x5836c6
  - not in a mapped function; the nearest mapped one before it is `match_staff_comp_key_id` 0x6115e0 (index.cpp): 0x613d00..0x613d03, 0x613d08..0x613d0a, 0x613d0c, 0x613d1d..0x613d20, 0x613d25..0x613d27, 0x613d29, 0x613d3a..0x613d3d, 0x613d42..0x613d44 and 10 more
  - `InternationalAwards::daily_update` 0x632e20 (international_awards.cpp): 0x632e32
  - `WalesAwards::WalesAwards` 0x90ead0 (wales_awards.cpp): 0x90eaff..0x90eb00
  - `WalesAwards::init_awards` 0x90ec10 (wales_awards.cpp): 0x90ecd9..0x90ecde
  - not in a mapped function; the nearest mapped one before it is `WalesAwards::init_awards` 0x90ec10 (wales_awards.cpp): 0x90ed36..0x90ed3b, 0x90ed95..0x90ed9a, 0x90edf4..0x90edf9, 0x90ee53..0x90ee58, 0x90eec2..0x90eec7
- main window patch `transferwindowpatch` (Patcher.cs): 1159 bytes changed, in 175 places.
  - not in a mapped function; the nearest mapped one before it is `ARGENTINA_RULES::init_transfer_windows` 0x40a620 (argentina_rules.cpp): 0x40a6aa..0x40a6b0, 0x40a6b4, 0x40a6c5..0x40a6cb, 0x40a6cf, 0x40a6df..0x40a6e7, 0x40a6e9, 0x40a6fc..0x40a702, 0x40a706
  - not in a mapped function; the nearest mapped one before it is `ARGENTINA_RULES::can_make_offer` 0x40a900 (argentina_rules.cpp): 0x40a9bf
  - not in a mapped function; the nearest mapped one before it is `ARGENTINA_RULES::write_deadline_news_text` 0x40aa30 (argentina_rules.cpp): 0x40aa9d..0x40aa9e
  - not in a mapped function; the nearest mapped one before it is `AUSTRALIA_RULES::Australia_rules` 0x412c80 (australia_rules.cpp): 0x412cd5, 0x412ce6, 0x412d55..0x412d5b, 0x412d5d..0x412d74, 0x412d76..0x412d7a, 0x412d7c, 0x412d7e..0x412d8b
  - `BELGIUM_RULES::init_transfer_windows` 0x424c00 (belgium_rules.cpp): 0x424c0b, 0x424c0f
  - not in a mapped function; the nearest mapped one before it is `BELGIUM_RULES::init_transfer_windows` 0x424c00 (belgium_rules.cpp): 0x424c83..0x424c96, 0x424c98..0x424ca0, 0x424ca2..0x424cc0, 0x424cc2..0x424cc3, 0x424cc5..0x424cde, 0x424ce1..0x424ce2, 0x424ce5..0x424cf0, 0x424cf2..0x424d27
  - `BELGIUM_RULES::can_sign_player` 0x424d30 (belgium_rules.cpp): 0x424db8
  - `BELGIUM_RULES::write_deadline_news_text` 0x4250b0 (belgium_rules.cpp): 0x42516d..0x425171
  - not in a mapped function; the nearest mapped one before it is `BELGIUM_RULES::write_deadline_news_text` 0x4250b0 (belgium_rules.cpp): 0x4251c3, 0x425243, 0x42527d, 0x4252fd
  - not in a mapped function; the nearest mapped one before it is `BRAZIL_RULES::BRAZIL_RULES` 0x43f0e0 (brazil_rules.cpp): 0x43f135, 0x43f146, 0x43f1b5..0x43f1e0, 0x43f1e2..0x43f1ea
  - not in a mapped function; the nearest mapped one before it is `CROATIA_RULES::CROATIA_RULES` 0x518500 (croatia_rules.cpp): 0x518555, 0x518566, 0x5185d1..0x5185e7, 0x5185e9..0x518602
  - not in a mapped function; the nearest mapped one before it is `ENGLAND_RULES::ENGLAND_RULES` 0x579b30 (england_rules.cpp): 0x579b85, 0x579b96, 0x579c01..0x579c0b, 0x579c0d, 0x579c0f..0x579c10, 0x579c12..0x579c31
  - not in a mapped function; the nearest mapped one before it is `FINLAND_RULES::FINLAND_RULES` 0x5a9950 (finland_rules.cpp): 0x5a99a5, 0x5a99b6, 0x5a9a21..0x5a9a37, 0x5a9a39..0x5a9a52
  - not in a mapped function; the nearest mapped one before it is `FRANCE_RULES::init_transfer_windows` 0x5c15e0 (france_rules.cpp): 0x5c1670, 0x5c1674..0x5c167a, 0x5c168b, 0x5c168f, 0x5c1693, 0x5c16a3..0x5c16a8, 0x5c16bd..0x5c16c3, 0x5c16db and 4 more
  - not in a mapped function; the nearest mapped one before it is `GERMANY_RULES::init_transfer_windows` 0x5dffe0 (germany_rules.cpp): 0x5e008e, 0x5e0092, 0x5e00a8..0x5e00a9, 0x5e00ab, 0x5e00c5..0x5e00cd, 0x5e00cf..0x5e00d2
  - not in a mapped function; the nearest mapped one before it is `GERMANY_RULES::can_sign_player` 0x5e00e0 (germany_rules.cpp): 0x5e0172, 0x5e01a2
  - `GERMANY_RULES::write_deadline_news_text` 0x5e0420 (germany_rules.cpp): 0x5e04dd..0x5e04e0
  - not in a mapped function; the nearest mapped one before it is `GERMANY_RULES::write_deadline_news_text` 0x5e0420 (germany_rules.cpp): 0x5e0537..0x5e0539, 0x5e0575..0x5e0577, 0x5e05b3..0x5e05b5, 0x5e05f2
  - not in a mapped function; the nearest mapped one before it is `GREECE_RULES::init_transfer_windows` 0x5ecf20 (greece_rules.cpp): 0x5ecfab..0x5ecfb1, 0x5ecfb5, 0x5ecfcb, 0x5ecfcf, 0x5ecfd3, 0x5ecff8, 0x5ed009
  - not in a mapped function; the nearest mapped one before it is `HOLLAND_RULES::HOLLAND_RULES` 0x5f9690 (holland_rules.cpp): 0x5f96e5, 0x5f96f6, 0x5f9761..0x5f9791
  - not in a mapped function; the nearest mapped one before it is `IRELAND_RULES::IRELAND_RULES` 0x63c210 (ireland_rules.cpp): 0x63c265, 0x63c276, 0x63c2e1..0x63c2f7, 0x63c2f9..0x63c311
  - not in a mapped function; the nearest mapped one before it is `ITALY_RULES::init_transfer_windows` 0x6613f0 (italy_rules.cpp): 0x66149b, 0x66149f, 0x6614a3, 0x6614b9, 0x6614d3, 0x6614d5, 0x66150c, 0x661510
  - not in a mapped function; the nearest mapped one before it is `JAPAN_RULES::init_transfer_windows` 0x666c40 (japan_rules.cpp): 0x666cce, 0x666cd2..0x666cd4, 0x666cd6, 0x666cec..0x666cf1, 0x666d05..0x666d0c, 0x666d27, 0x666d2b
  - not in a mapped function; the nearest mapped one before it is `KOREA_RULES::KOREA_RULES` 0x66e630 (korea_rules.cpp): 0x66e685, 0x66e696, 0x66e701..0x66e721, 0x66e723..0x66e730
  - not in a mapped function; the nearest mapped one before it is `NORTHERN_IRELAND_RULES::NORTHERN_IRELAND_RULES` 0x7936d0 (northern_ireland_rules.cpp): 0x793725, 0x793736, 0x7937a1..0x7937d3
  - not in a mapped function; the nearest mapped one before it is `NORWAY_RULES::NORWAY_RULES` 0x7944f0 (norway_rules.cpp): 0x794545, 0x794556, 0x7945c1..0x7945d7, 0x7945d9..0x7945f2
  - `NORWAY_RULES::get_ineligibility_code` 0x794610 (norway_rules.cpp): 0x794647..0x794649, 0x79464c
  - `NORWAY_RULES::write_deadline_news_text` 0x7948e0 (norway_rules.cpp): 0x794952..0x794954
  - not in a mapped function; the nearest mapped one before it is `NORWAY_RULES::write_deadline_news_text` 0x7948e0 (norway_rules.cpp): 0x7949d6..0x7949d8
  - not in a mapped function; the nearest mapped one before it is `POLAND_RULES::POLAND_RULES` 0x7cd830 (poland_rules.cpp): 0x7cd885, 0x7cd896, 0x7cd901..0x7cd917, 0x7cd919..0x7cd932
  - not in a mapped function; the nearest mapped one before it is `PORTUGAL_RULES::init_transfer_windows` 0x7d3df0 (portugal_rules.cpp): 0x7d3e87, 0x7d3e9b..0x7d3ea1, 0x7d3eb7..0x7d3eb9, 0x7d3ebb, 0x7d3ed5..0x7d3ed6, 0x7d3ed8..0x7d3edd, 0x7d3edf..0x7d3ee2
  - not in a mapped function; the nearest mapped one before it is `RUSSIA_RULES::init_transfer_windows` 0x7ec7e0 (russia_rules.cpp): 0x7ec872, 0x7ec876, 0x7ec888..0x7ec88e, 0x7ec892, 0x7ec8a6, 0x7ec8aa, 0x7ec8ae, 0x7ec8c6..0x7ec8cc
  - not in a mapped function; the nearest mapped one before it is `SCOTLAND_RULES::SCOTLAND_RULES` 0x7f6390 (scotland_rules.cpp): 0x7f63e5, 0x7f63f6, 0x7f6461..0x7f6469, 0x7f646b..0x7f6477, 0x7f6479..0x7f647c, 0x7f647e..0x7f6492
  - not in a mapped function; the nearest mapped one before it is `SPAIN_RULES::init_transfer_windows` 0x859470 (spain_rules.cpp): 0x8594fe, 0x859502, 0x859506, 0x85951c, 0x859520, 0x859524, 0x85953b, 0x85953f and 2 more
  - `TRANSFER_MANAGER::setup_transfer_rules` 0x8d26b0 (transfer_manager.cpp): 0x8d2893..0x8d2895
  - not in a mapped function; the nearest mapped one before it is `TRANSFER_MANAGER::setup_transfer_rules` 0x8d26b0 (transfer_manager.cpp): 0x8d2d06..0x8d2d08
  - not in a mapped function; the nearest mapped one before it is `TURKEY_RULES::TURKEY_RULES` 0x9020a0 (turkey_rules.cpp): 0x9020f5, 0x902106, 0x902171..0x902187, 0x902189..0x9021a1
  - `uefa_check_registration_deadlines` 0x9058e0 (uefa_seeding.cpp): 0x905916, 0x90591b
  - not in a mapped function; the nearest mapped one before it is `uefa_check_registration_deadlines` 0x9058e0 (uefa_seeding.cpp): 0x905935, 0x90593a
  - not in a mapped function; the nearest mapped one before it is `USA_RULES::USA_RULES` 0x90b940 (usa_rules.cpp): 0x90b995, 0x90b9a6, 0x90ba11..0x90ba1d, 0x90ba1f..0x90ba31, 0x90ba33..0x90ba40
  - not in a mapped function; the nearest mapped one before it is `WALES_RULES::WALES_RULES` 0x90f080 (wales_rules.cpp): 0x90f0d5, 0x90f0e6, 0x90f151..0x90f171, 0x90f173..0x90f181
  - past the last mapped function: data, or code the patcher adds in free space: 0x9ccf56..0x9ccf5e
- main window patch `tapanieurofix` (Patcher.cs): 466 bytes changed, in 12 places.
  - not in a mapped function; the nearest mapped one before it is `EuroChamp::update_for_date` 0x57c620 (euro_champ.cpp): 0x57c699..0x57c69b
  - `EuroChamp::seed_teams` 0x57c710 (euro_champ.cpp): 0x57c724
  - not in a mapped function; the nearest mapped one before it is `EuroChamp::seed_teams` 0x57c710 (euro_champ.cpp): 0x57c9a9, 0x57c9d7
  - `set_key_ids` 0x601a40 (index.cpp): 0x6021ed..0x602207, 0x602ad0..0x602b31, 0x602b33..0x602b3d, 0x602b3f..0x602b6e, 0x602b70..0x602b9f, 0x602ba1..0x602c64, 0x602c66..0x602c82, 0x602c84..0x602c86
- main window patch `fixworldcuppre2000` (Patcher.cs): 583 bytes changed, in 53 places.
  - not in a mapped function; the nearest mapped one before it is `load_database` 0x528540 (Database.cpp): 0x52d8fb..0x52d8fc
  - not in a mapped function; the nearest mapped one before it is `database_is_staff_foreign` 0x53d980 (Database.cpp): 0x53dae2
  - not in a mapped function; the nearest mapped one before it is `EuroChamp::update_for_date` 0x57c620 (euro_champ.cpp): 0x57c699..0x57c69b
  - `EuroChamp::seed_teams` 0x57c710 (euro_champ.cpp): 0x57c724
  - not in a mapped function; the nearest mapped one before it is `EuroChamp::seed_teams` 0x57c710 (euro_champ.cpp): 0x57c9a9, 0x57c9d7
  - not in a mapped function; the nearest mapped one before it is `EuroChampQual::create_groups_and_results` 0x580bd0 (euro_champ_qual.cpp): 0x58284b, 0x58284e, 0x582892, 0x582895
  - not in a mapped function; the nearest mapped one before it is `EuroChampQual::add_historic_fixture` 0x582ef0 (euro_champ_qual.cpp): 0x58315b..0x58315d
  - `HostCountry::init_default_table` 0x5f9970 (host_country.cpp): 0x5f99a1, 0x5f99bc, 0x5f9cb4..0x5f9cb5
  - `set_key_ids` 0x601a40 (index.cpp): 0x6021ed..0x602207, 0x602ad0..0x602b31, 0x602b33..0x602b3d, 0x602b3f..0x602b6e, 0x602b70..0x602b9f, 0x602ba1..0x602c64, 0x602c66..0x602c82, 0x602c84..0x602c86 and 4 more
  - `WcAsiaLeague::WcAsiaLeague` 0x911bf0 (wc_asia_league.cpp): 0x911c4d
  - not in a mapped function; the nearest mapped one before it is `WcAsiaLeague::WcAsiaLeague` 0x911bf0 (wc_asia_league.cpp): 0x911c88, 0x911ca4, 0x911cb8
  - `WcConcacafCup::create_round_table` 0x914de0 (wc_concacaf_cup.cpp): 0x914ea6, 0x914f54, 0x915015
  - `WcConcacafCup::select_entrants` 0x916250 (wc_concacaf_cup.cpp): 0x91647e
  - not in a mapped function; the nearest mapped one before it is `WcEuropeLeague::WcEuropeLeague` 0x918200 (wc_europe_league.cpp): 0x9182dc
  - `WcEuropeLeague::add_fixed_result` 0x91db60 (wc_europe_league.cpp): 0x91dbbe..0x91dbc1, 0x91dbc3
  - not in a mapped function; the nearest mapped one before it is `WcOceaniaLeague::update_for_date` 0x91f3d0 (wc_oceania_league.cpp): 0x91f48c..0x91f48f, 0x91f491
  - not in a mapped function; the nearest mapped one before it is `WcSouthAmericanLeague::WcSouthAmericanLeague` 0x9202b0 (wc_south_american_league.cpp): 0x92036e
  - `WcSouthAmericanLeague::add_fixed_fixture` 0x922350 (wc_south_american_league.cpp): 0x9223a5..0x9223a8, 0x9223aa
  - `WorldClubChamp::pick_entrant` 0x92ae60 (world_club_champ.cpp): 0x92b00d..0x92b00e
  - not in a mapped function; the nearest mapped one before it is `WorldCup::set_up_team_list` 0x92da40 (world_cup.cpp): 0x92dfca..0x92dfcd, 0x92dfcf
  - not in a mapped function; the nearest mapped one before it is `WorldCup::add_qualified_team` 0x92e740 (world_cup.cpp): 0x92e7a1..0x92e7a5
  - not in a mapped function; the nearest mapped one before it is `WorldCup::draw_groups` 0x92e940 (world_cup.cpp): 0x92eb4c..0x92eb4f, 0x92eb51
  - `WorldCup::seed_teams` 0x92f230 (world_cup.cpp): 0x92f246..0x92f24b, 0x92f2ac..0x92f2b0
  - `YEAR_RATINGS::collect_best_players` 0x931ae0 (year_ratings.cpp): 0x931b00
  - `t2k_render_glyph_internal` 0x93e970 (library_without_asserts): 0x93e9b2..0x93e9b3, 0x93e9b9..0x93e9ba
- folder `Saturn v1`: 32 patches (2015 International Reschedule, Argentinian money, Argentinian squad restrictions, Australia restructure, Background Hires, CONCACAF Competitions Reactivation, Continental auto load, Disable defunct competitions, Display Your Star Players, English Loans, French Leagues Restructure, German Super Cup ...). Each restructures competitions for a patched exe.
- folder `Saturn v2`: 17 patches (B teams, Champions League Fixtures, Copa Am‚rica tiebreaks, Copa Argentina, Currency, English FA Cup Quarter Final, Europa League Fixtures, French loans, International Reschedule, Irish loans, Other, Round Name Changes ...). Each restructures competitions for a patched exe.
- folder `Saturn v3`: 14 patches (Bosman countries, Competition changes, Dutch Eerste Divisie relegation place removal, English National League North suspensions, English Third Division relegations, English suspensions minor edit, Golden goals tweak (normal), Job application nudge, MLS clubs name changes, Real Sociedad Spanish signings, Scottish playoffs, Squad numbers ...). Each restructures competitions for a patched exe.
- folder `Saturn v4`: 33 patches (2017 International competitions, African Cup of Nations reschedule, Australia to Asia, B Teams, Canadian Green Card, England restructure, English National League North rename, English National League North substitutes named, English loan limit ASCII, European competitions' round names, Eurox2, FAI Cup fixes ...). Each restructures competitions for a patched exe.
- folder `Saturn v5`: 20 patches (2018 World Cup Group Stage, AI Loan Players Register, Awards fix, B Teams, CONCACAF Gold Cup, Copa Am‚rica entrants, English FA Trophy team selection, English National League North awards, English National League North relegations, FAI Cup restructure, FIFA World Club Cup, Irish Leinster Senior Cup fix ...). Each restructures competitions for a patched exe.
- folder `Saturn v6`: 26 patches (Argentina foreign players allowed, Brazilian Champions Cup disable, Champions League Saturday final, Confederations Cup fixes, Copa Libertadores tiebreaks, EFL Cup tiebreaks, French fixtures reschedule, French joker window removal, German DFB-Pokal player restriction, Girona FC B Team, Greek Cup fixtures reschedule, International call-ups edit ...). Each restructures competitions for a patched exe.
- folder `Saturn v7`: 17 patches (Atlanta United nation edit, Awards fix update, EFL Cup fix, English FA Cup Fifth Round, English transfer window update, Goalkeeper training boost, Italian transfer window update, MLS clubs update, North American friendlies edit, Norwegian 1. Divisjon changes, Norwegian Eliteserien restructure, Republic Of Ireland contracts ...). Each restructures competitions for a patched exe.
- folder `Saturn v8`: 38 patches (Asian Cup fixture reschedule, Awards fix update, B Teams update, China & South Korea swap, Confederations Cup disable, Copa Am‚rica changes, Coupe de Belgique replays removal, Croatian league play-offs disable, Danish transfer window, English competitions fixtures reschedule, European Championship Qualifying Playoff nations, European competitions fixture reschedule ...). Each restructures competitions for a patched exe.
- folder `Saturn v9`: 4 patches (Irish Munster Senior Cup fix, MLS clubs update, Toronto FC nation edit, Version name update). Each restructures competitions for a patched exe.
- folder `2020 Patches`: 20 patches (All Tested 2020 + Saturn Patches, Champions League Subs Increase, Copa America, English Fixtures Update, FIFA World Club Cup, France Restructure, French Subs Increase, German Subs Increase, German Super Cup, Greek Subs Increase, International Tournament Hosts Update, Italy Restructure ...). Each restructures competitions for a patched exe.
- folder `2021 Patches`: 28 patches (African Cup of Nations - 2021, All Tested 2021 + Saturn Patches, Allow Italian loans + January loans until the end of the season, Allow Uefa Super Cup at major stadiums, Allow loans between Premier League teams, Australian League Bug Fix, Baseline, CONCACAF Gold Cup, CONCACAF Tapani Parts, Copa America 2024 Start, Derby County Minus 21 Points - Reading Minus 6 points, DontLoadCPUInf32 ...). Each restructures competitions for a patched exe.
- folder `2022 Patches`: 10 patches (All Tested 2022 + Saturn Patches, France Restructure 2022, French Ligue 1 to 4 Relegations, Italy Restructure 2022, Leinster Cup Add Aditional Leinster League Team, Move World Cup to 2023, Reverse FA Cup Changes, Set Euro Host 2024 To Germany, World Cup 2022, wc_south_american_league_744_crash). Each restructures competitions for a patched exe.
- folder `2023 Patches`: 8 patches (All Tested 2023 + Saturn Patches, Freeze France To 18 Teams, Italy Restructure 2023, October 2023 Update Patch, Set Euro Host 2024 To Germany, Set World Cup Host 2026 to Mexico, Swedish League Restructure, Tapani_Euro_Patch). Each restructures competitions for a patched exe.
- folder `2024 Patches`: 1 patches (All Tested 2024 + Saturn Patches). Each restructures competitions for a patched exe.
- folder `2025 Patches`: 3 patches (2025 Italy Restructure, All Tested 2025 + Saturn Patches, davdav World Cup Winners). Each restructures competitions for a patched exe.
- folder `2026 Patches`: 2 patches (2026 Italy Restructure, All Tested 2026 + Saturn Patches). Each restructures competitions for a patched exe.


## Open questions

- Which of these does the rules table already cover? Compare with the table before researching one.
