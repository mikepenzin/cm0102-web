# Fixes of the Windows exe and of patched exes

Category: **Fixes of the Windows exe (likely not needed)**. Folder `exe-fixes`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches for the exe, the Protection, 3.9.60 and 3.9.65 folders, and the main window patches for the exe.

## What it does

Changes to the Windows exe: run as admin or not, close the window cleanly, Android 11, network games, stack size,
CD and splash screen, registry location, another resolution, free space in the exe for the Tapani and Saturn
patches and fixes of their bugs, crash protections (null pointers, staff records, transfer offers, the World Cup),
idle sensitivity (the game's speed when no input comes), skip loading player histories, and the same for older
versions of the game.

## How it would work in the Bosman Edition

See below. Two to look at: the crash protections of the Protection folder (do the same crashes happen in the clean
3.9.68 the Bosman Edition plays?), and IgnorePlayerHistoriesOnLoad (faster new games; but the histories are data the
game shows, so not for everyone: the page's "new game stuck at Player histories" work already looked at this step).

How it would come in: mostly it would not. These patches fix or change the Windows exe (admin rights, window
closing, CD checks, stack size, crashes of patched exes, other resolutions). The Bosman Edition is rebuilt from the
clean 3.9.68 and runs in its own runtime (and in the browser), so each one is either not needed or done another way
already. A crash fix that applies to the clean 3.9.68 is the exception: check whether the crash happens in the
Bosman Edition (a save that shows it), and fix it in the runtime with a test, as any bug.

## Where it touches the game

Addresses of the clean 3.9.68 (patch file offset + 0x400000, the same for .text, .rdata and .data: docs/research/2026-10-16-foreign-and-tactics-positions.md) and the function of the function map (`docs/research/function-map/`) that holds each. The names are hints: read the code before you rely on one, and cite the address in the research note. The map names about 5,300 functions: an address in an unnamed one shows the nearest named function before it, a starting point only. Addresses past the last mapped function are data, or code the patcher writes into free space of its own.

- `Misc Patches/Android11Patch.patch`: 187 bytes changed, in 26 places.
  - not in a mapped function; the nearest mapped one before it is `ConmebolSeeding::load_from_temp_file` 0x4c6970 (conmebol_seeding.cpp): 0x4c6b4a..0x4c6b4e
  - `Cup::load_from_disk` 0x51fc00 (Cup.cpp): 0x52016a..0x52016e
  - not in a mapped function; the nearest mapped one before it is `FIXTURE_MANAGER::load_fixtures` 0x5ac3b0 (fix_man.cpp): 0x5ac5c7..0x5ac5cb
  - not in a mapped function; the nearest mapped one before it is `fix_man_load_club_dates` 0x5aee90 (fix_man.cpp): 0x5aef58
  - `Friendly::load_from_temp_file` 0x5c8a00 (friendly.cpp): 0x5c8d6c..0x5c8d70
  - not in a mapped function; the nearest mapped one before it is `HostCountry::load_temp_file` 0x5fb160 (host_country.cpp): 0x5fb249..0x5fb24d
  - `League::load_from_temp_file` 0x687b10 (league.cpp): 0x687c56..0x687c5a
  - not in a mapped function; the nearest mapped one before it is `Match_Events::save_event_log` 0x6d98b0 (match_events.cpp): 0x6d9a87..0x6d9a8b
  - `save_game_data` 0x82e430 (Setup.cpp): 0x82e47d, 0x82e58d, 0x82e64d
  - not in a mapped function; the nearest mapped one before it is `save_game_data` 0x82e430 (Setup.cpp): 0x82f5c4..0x82f5c6, 0x82f5c9
  - `Stadium::load_from_temp_file` 0x85ba40 (stadium.cpp): 0x85badd..0x85bae1
  - not in a mapped function; the nearest mapped one before it is `UefaSeeding::load_from_temp_file` 0x905230 (uefa_seeding.cpp): 0x9054d6..0x9054da
  - `zopen` 0x9326e0 (zipdir.cpp): 0x9327ba..0x9327c0
  - past the last mapped function: data, or code the patcher adds in free space: 0x945ba4..0x945bb1, 0x945bf7..0x945bf9, 0x945e11..0x945e1f, 0x94643a..0x946456, 0x9664ad..0x9664b2, 0x9664b4..0x9664bc, 0x9664be..0x9664d1, 0x9664d3..0x9664e1 and 2 more
- `Misc Patches/CleanUpOnCloseWindow.patch`: 17 bytes changed, in 2 places.
  - `main_window_proc` 0x68d630 (main.cpp): 0x68d748..0x68d752, 0x68d754..0x68d759
- `Misc Patches/FixNetworkGames.patch`: 7 bytes changed, in 1 place.
  - `WorldClubChamp::update_for_date` 0x92a6b0 (world_club_champ.cpp): 0x92a6b0..0x92a6b6
- `Misc Patches/MakeExeRequireAdmin.patch`: 5813 bytes changed, in 750 places.
  - not in a mapped function: 0x400119..0x40011a, 0x400150..0x400152, 0x400184..0x400185, 0x400270..0x400271
  - past the last mapped function: data, or code the patcher adds in free space: 0xada008, 0xada00e, 0xada014, 0xada01c, 0xada024, 0xada02c, 0xada030, 0xada034 and 738 more
- `Misc Patches/TurnOffForcedAdminRequirement.patch`: 144 bytes changed, in 5 places.
  - past the last mapped function: data, or code the patcher adds in free space: 0xadb309..0xadb31f, 0xadb330..0xadb347, 0xadb349..0xadb364, 0xadb366..0xadb392, 0xadb39f..0xadb3b6
- `Misc Patches/Stack Increase.patch`: 5 bytes changed, in 2 places.
  - not in a mapped function: 0x400150..0x400152, 0x40015a..0x40015b
- `Misc Patches/TapaniSpacePatch.patch`: 47 bytes changed, in 5 places.
  - not in a mapped function; the nearest mapped one before it is `load_database` 0x528540 (Database.cpp): 0x52d8fb..0x52d8fc
  - `set_key_ids` 0x601a40 (index.cpp): 0x603834..0x603838, 0x60383a..0x60384a, 0x60384c..0x60385c, 0x60385e..0x603863
- `Misc Patches/SaturnSpacePatch.patch`: 15 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `credits_screen_build` 0x513180 (contract_screens.cpp): 0x51331d..0x513321, 0x513341..0x51334a
- `Misc Patches/FixSaturnFrenchJokerWindowPatch.patch`: 21 bytes changed, in 16 places.
  - `FRANCE_RULES::init_transfer_windows` 0x5c15e0 (france_rules.cpp): 0x5c15eb, 0x5c15ef
  - not in a mapped function; the nearest mapped one before it is `FRANCE_RULES::init_transfer_windows` 0x5c15e0 (france_rules.cpp): 0x5c16ac, 0x5c16c7
  - not in a mapped function; the nearest mapped one before it is `FRANCE_RULES::can_make_offer` 0x5c1930 (france_rules.cpp): 0x5c19c8, 0x5c19e8..0x5c19ea, 0x5c19ed
  - `FRANCE_RULES::post_deadline_news` 0x5c1a70 (france_rules.cpp): 0x5c1a99
  - `FRANCE_RULES::write_deadline_news_text` 0x5c1b90 (france_rules.cpp): 0x5c1bef, 0x5c1c5b..0x5c1c5d, 0x5c1c6f, 0x5c1c9d
  - not in a mapped function; the nearest mapped one before it is `FRANCE_RULES::write_deadline_news_text` 0x5c1b90 (france_rules.cpp): 0x5c1d3a, 0x5c1d68..0x5c1d69, 0x5c1e04, 0x5c1e31
- `Misc Patches/GoldCupCrashFixV2.patch`: 10 bytes changed, in 4 places.
  - `WorldClubChamp::update_for_date` 0x92a6b0 (world_club_champ.cpp): 0x92a718..0x92a71b, 0x92a71d
  - not in a mapped function; the nearest mapped one before it is `WorldClubChamp::update_for_date` 0x92a6b0 (world_club_champ.cpp): 0x92a746..0x92a749, 0x92a74b
- `Misc Patches/Possible Argentinian Aug 1st Points Issue.patch`: 1 byte changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `ArgSecond::update_relegation_averages` 0x409c20 (arg_second.cpp): 0x409d7e
- `Misc Patches/Disable virtual_staff.cpp 195 error.patch`: 5 bytes changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `VIRTUAL_STAFF::fill_fixture_squads` 0x90d2f0 (virtual_staff.cpp): 0x90d4bc..0x90d4c0
- `Misc Patches/match_eng_1225_error_turn_off.patch`: 5 bytes changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `MATCH_MAN::pick_team` 0x6dbc50 (match_man.cpp): 0x6dd41c..0x6dd420
- `Misc Patches/IgnorePlayerHistoriesOnLoad.patch`: 5 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `PlayerStats::PlayerStats` 0x7bfd50 (player_stats.cpp): 0x7c02a1..0x7c02a4, 0x7c02a6
- `Misc Patches/All Tested 2020 + Saturn Patches.patch`: 63 bytes changed, in 8 places.
  - not in a mapped function; the nearest mapped one before it is `Cup::process_fixture` 0x51a150 (Cup.cpp): 0x51abd9..0x51abdd
  - not in a mapped function; the nearest mapped one before it is `database_load_language_names` 0x5339a0 (Database.cpp): 0x5358b7..0x5358bb
  - `club_get_linked_b_team` 0x540a50 (Database.cpp): 0x540aaf..0x540ab3
  - `set_key_ids` 0x601a40 (index.cpp): 0x602480..0x602497
  - not in a mapped function; the nearest mapped one before it is `IreMunsterCup::collect_entrants` 0x638e30 (ire_munster_cup.cpp): 0x6390c7
  - not in a mapped function; the nearest mapped one before it is `League::process_promotion_relegation_chain` 0x689c20 (league.cpp): 0x689c6e..0x689c79
  - not in a mapped function; the nearest mapped one before it is `MANAGER_MANAGER::get_departure_reason` 0x69b350 (manager_manager.cpp): 0x69b477..0x69b47c
  - not in a mapped function; the nearest mapped one before it is `CM3_MATCH_ENGINE::init_match` 0x6b7f20 (match_eng.cpp): 0x6b8ac5..0x6b8ac9
- main window patch `idlesensitivity` (Patcher.cs): 395 bytes changed, in 33 places.
  - `contract_screens_handle_basic_terms_action` 0x4e2280 (contract_screens.cpp): 0x4e243a..0x4e2456
  - past the last mapped function: data, or code the patcher adds in free space: 0x9472d5..0x9472d7, 0x966120..0x966124, 0x966126..0x96612a, 0x96612c..0x966133, 0x966135..0x96613a, 0x96613c..0x966149, 0x96614b..0x966150, 0x966152..0x966156 and 24 more
- main window patch `idlesensitivitytransferscreen` (Patcher.cs): 22 bytes changed, in 2 places.
  - `transfer_screens_handle_bid_screen_action` 0x8ec420 (transfer_screens.cpp): 0x8ec743..0x8ec748
  - past the last mapped function: data, or code the patcher adds in free space: 0x96647b..0x96648a
- main window patch `idlesensitivitytransferstatusscreen` (Patcher.cs): 28 bytes changed, in 4 places.
  - `transfer_screens_handle_transfer_status_screen` 0x8f7640 (transfer_screens.cpp): 0x8f76fe..0x8f7702
  - not in a mapped function; the nearest mapped one before it is `transfer_screens_handle_transfer_status_screen` 0x8f7640 (transfer_screens.cpp): 0x8f7b94..0x8f7b97, 0x8f7d42..0x8f7d45
  - past the last mapped function: data, or code the patcher adds in free space: 0xadd170..0xadd17e
- main window patch `idlesensitivitydisciplinescreen` (Patcher.cs): 20 bytes changed, in 2 places.
  - `discipline_player_screen_input` 0x5a8990 (Fine.cpp): 0x5a8a10..0x5a8a14
  - past the last mapped function: data, or code the patcher adds in free space: 0xadd180..0xadd18e
- main window patch `disablecdremove` (Patcher.cs): 10 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `create_game` 0x828110 (Setup.cpp): 0x82a98b..0x82a98f
  - not in a mapped function; the nearest mapped one before it is `load_game_data` 0x82a9c0 (Setup.cpp): 0x82e400..0x82e404
- main window patch `disablesplashscreen` (Patcher.cs): 6 bytes changed, in 1 place.
  - `game_main_day_loop` 0x5cccd0 (game.cpp): 0x5ccd3c..0x5ccd41
- main window patch `allowclosewindow` (Patcher.cs): 7 bytes changed, in 1 place.
  - `main_window_proc` 0x68d630 (main.cpp): 0x68d748..0x68d74e
- main window patch `forceloadallplayers` (Patcher.cs): 22 bytes changed, in 3 places.
  - `database_trim_staff_tables_fragment_524f50` 0x524f50 (Database.cpp): 0x5255ff..0x525607, 0x525637..0x52563f
  - `database_trim_club_table` 0x5267c0 (Database.cpp): 0x5269f1..0x5269f4
- main window patch `to1280x800` (Patcher.cs): 903 bytes changed, in 192 places.
  - not in a mapped function; the nearest mapped one before it is `Area::init` 0x402ac0 (Area.cpp): 0x402b7e..0x402b7f, 0x402b85..0x402b86, 0x402b8e..0x402b8f
  - not in a mapped function; the nearest mapped one before it is `Area::get_popup_position` 0x403760 (Area.cpp): 0x40384d..0x40384e, 0x403924..0x403925, 0x4039b7..0x4039b8
  - `Area::move_to` 0x403a70 (Area.cpp): 0x403b02..0x403b03
  - not in a mapped function; the nearest mapped one before it is `Area::move_to` 0x403a70 (Area.cpp): 0x403b65..0x403b66, 0x403bde..0x403bdf, 0x403c41..0x403c42
  - not in a mapped function; the nearest mapped one before it is `club_screen_draw_squad_tab` 0x456900 (club_screens.cpp): 0x459a22..0x459a25, 0x459a27..0x459a28, 0x459a3b, 0x45c018
  - not in a mapped function; the nearest mapped one before it is `club_screen_draw_fixtures_tab` 0x45f380 (club_screens.cpp): 0x46041c..0x46041d, 0x460421..0x460422
  - not in a mapped function; the nearest mapped one before it is `arrange_friendly_dates_screen_build` 0x470400 (club_screens.cpp): 0x470fae..0x470faf, 0x470fb3..0x470fb4
  - `configure_tournament_screen_build` 0x472a00 (club_screens.cpp): 0x472ad7..0x472ad8, 0x472adc..0x472add
  - not in a mapped function; the nearest mapped one before it is `Text::draw_wrapped` 0x4aeaf0 (comp_text.cpp): 0x4af58c..0x4af58e, 0x4af670..0x4af672
  - `Display::clear_screen_once` 0x55f2c0 (display.cpp): 0x55f2cb..0x55f2cc
  - not in a mapped function; the nearest mapped one before it is `Display::clear_screen_once` 0x55f2c0 (display.cpp): 0x55f2d0..0x55f2d1, 0x55f2e8..0x55f2e9, 0x55f2ed..0x55f2ee
  - `Display::draw_screen` 0x55f300 (display.cpp): 0x55f38e..0x55f38f, 0x55f393..0x55f394
  - not in a mapped function; the nearest mapped one before it is `Display::draw_screen` 0x55f300 (display.cpp): 0x55f56c..0x55f56d, 0x55f571..0x55f572, 0x55f58e..0x55f58f, 0x55f593..0x55f594, 0x55f5ec..0x55f5ed, 0x55f5f1..0x55f5f2
  - `Display::add_item` 0x55f990 (display.cpp): 0x55f990..0x55f993, 0x55f995..0x55f99f
  - `Display::add_area` 0x55fba0 (network.h): 0x55fba0..0x55fba3
  - `Display::drag_widget` 0x561210 (display.cpp): 0x5612a2..0x5612a3, 0x5612a9..0x5612aa, 0x5612cb..0x5612cc, 0x5612d2..0x5612d3
  - `create_save_file_summary_screen` 0x590c00 (file_screens.cpp): 0x590f23..0x590f24, 0x590f2b..0x590f2c
  - not in a mapped function; the nearest mapped one before it is `draw_find_nations_results` 0x5a30f0 (find_screens.cpp): 0x5a32c4..0x5a32ca, 0x5a32cf..0x5a32d5, 0x5a33f5
  - not in a mapped function; the nearest mapped one before it is `draw_find_clubs_results` 0x5a35b0 (find_screens.cpp): 0x5a3774..0x5a377a, 0x5a377e, 0x5a3783..0x5a3789, 0x5a38ab
  - not in a mapped function; the nearest mapped one before it is `draw_find_non_players_results` 0x5a3af0 (find_screens.cpp): 0x5a3cce..0x5a3cd4, 0x5a3cdb..0x5a3ce1, 0x5a3e06
  - not in a mapped function; the nearest mapped one before it is `draw_find_players_results` 0x5a4060 (find_screens.cpp): 0x5a4240..0x5a4246, 0x5a424b..0x5a4251, 0x5a4376
  - `find_screen_input` 0x5a45c0 (find_screens.cpp): 0x5a46a4, 0x5a46ae..0x5a46b2, 0x5a46d4
  - not in a mapped function; the nearest mapped one before it is `find_screen_input` 0x5a45c0 (find_screens.cpp): 0x5a46f8, 0x5a472a, 0x5a4733..0x5a4739, 0x5a47ff, 0x5a4809..0x5a480c, 0x5a482c, 0x5a482f..0x5a4832, 0x5a4850 and 3 more
  - not in a mapped function; the nearest mapped one before it is `find_screen_non_players_input` 0x5a4950 (find_screens.cpp): 0x5a4a66, 0x5a4a6c..0x5a4a6f, 0x5a4ad2, 0x5a4ad5..0x5a4ad8, 0x5a4b3f, 0x5a4b48..0x5a4b49, 0x5a4bb4, 0x5a4bc0..0x5a4bc6
  - not in a mapped function; the nearest mapped one before it is `find_screen_players_input` 0x5a4c00 (find_screens.cpp): 0x5a4d16, 0x5a4d1c..0x5a4d1f, 0x5a4d82, 0x5a4def, 0x5a4df8..0x5a4df9, 0x5a4e64, 0x5a4e70..0x5a4e75
  - not in a mapped function; the nearest mapped one before it is `Config::Config` 0x5d72c0 (game_config.cpp): 0x5d79ee..0x5d79ef, 0x5d79f3..0x5d79f4
  - `Config::apply_and_save` 0x5d8480 (game_config.cpp): 0x5d8646..0x5d8647, 0x5d864b..0x5d864c, 0x5d8686..0x5d8687
  - not in a mapped function; the nearest mapped one before it is `Config::apply_and_save` 0x5d8480 (game_config.cpp): 0x5d868b..0x5d868c
  - `gui_init_palette_colours` 0x5e4560 (goldcup.cpp): 0x5e4588
  - not in a mapped function; the nearest mapped one before it is `gui_init_palette_colours` 0x5e4560 (goldcup.cpp): 0x5e4712, 0x5e4714
  - `font_get_height` 0x5e5cd0 (goldcup.cpp): 0x5e5cea, 0x5e5cec..0x5e5cee
  - not in a mapped function; the nearest mapped one before it is `font_get_height` 0x5e5cd0 (goldcup.cpp): 0x5e5cf0, 0x5e5cf2..0x5e5cf4, 0x5e5cf6, 0x5e5cf8..0x5e5cfa, 0x5e5cfc, 0x5e5cfe..0x5e5d00, 0x5e5d02, 0x5e5d04..0x5e5d06 and 5 more
  - `gui_draw_progress_box` 0x5e76f0 (goldcup.cpp): 0x5e774f..0x5e7752
  - not in a mapped function; the nearest mapped one before it is `gui_draw_progress_box` 0x5e76f0 (goldcup.cpp): 0x5e778b..0x5e778e, 0x5e77af..0x5e77b2, 0x5e77e3..0x5e77e6, 0x5e780d..0x5e7810, 0x5e7826..0x5e7829
  - `gui_draw_circle` 0x5e7840 (goldcup.cpp): 0x5e78bc..0x5e78bd, 0x5e78e6..0x5e78e7, 0x5e78ee..0x5e78ef
  - `circle_plot_points` 0x5e7aa0 (goldcup.cpp): 0x5e7b72..0x5e7b77, 0x5e7b7d..0x5e7b7f, 0x5e7bda..0x5e7bdf, 0x5e7be5..0x5e7be7
  - not in a mapped function; the nearest mapped one before it is `circle_plot_points` 0x5e7aa0 (goldcup.cpp): 0x5e7c37..0x5e7c3c, 0x5e7c42..0x5e7c44, 0x5e7ca9..0x5e7cb2, 0x5e7cb8..0x5e7cba, 0x5e7d69..0x5e7d6e, 0x5e7d73..0x5e7d75, 0x5e7dd8..0x5e7ddd, 0x5e7de2..0x5e7de4 and 4 more
  - `gui_show_message_box` 0x5e8290 (goldcup.cpp): 0x5e82f5..0x5e82f6, 0x5e8305..0x5e8306, 0x5e830a..0x5e830b
  - `gui_add_tab_bar` 0x5ed780 (gui_utils.cpp): 0x5ed7ab, 0x5ed7ad
  - `Guio::init` 0x5ee150 (Guio.cpp): 0x5ee1f6..0x5ee1f7, 0x5ee20b..0x5ee20c
  - `history_screen_draw` 0x5f1360 (History.cpp): 0x5f14c8..0x5f14c9, 0x5f14d0..0x5f14d1
  - `set_key_ids` 0x601a40 (index.cpp): 0x601e49..0x601e59, 0x601e5b..0x601ee6, 0x601eeb..0x601f61, 0x601f63..0x601f7f, 0x602173..0x60218b, 0x60218d..0x60218f, 0x602192..0x6021ad, 0x6021af..0x6021b3 and 1 more
  - not in a mapped function; the nearest mapped one before it is `main_window_proc` 0x68d630 (main.cpp): 0x68d8d5..0x68d8d6, 0x68d8e0..0x68d8e1
  - `build_match_screen` 0x718e90 (match_screens.cpp): 0x719346..0x719347
  - `menubar_build` 0x75db00 (Menubar.cpp): 0x75dc11..0x75dc12, 0x75e16c
  - not in a mapped function; the nearest mapped one before it is `news_screens_build_news_screen` 0x7881e0 (news_screens.cpp): 0x788a33, 0x788a86, 0x78900f..0x789010
  - `ScreenManager::set_widget_rect` 0x800890 (scrman.cpp): 0x800898..0x80089f
  - `search_screens_build_player_search_screen_fragment_808800` 0x808800 (search_screens.cpp): 0x808e77..0x808e78, 0x808e7c..0x808e7d
  - not in a mapped function; the nearest mapped one before it is `setup_build_setup_game_screen` 0x81bab0 (Setup.cpp): 0x81bd12..0x81bd13, 0x81bd17..0x81bd18
  - not in a mapped function; the nearest mapped one before it is `setup_build_select_leagues_screen` 0x81d010 (Setup.cpp): 0x81d6dd
  - not in a mapped function; the nearest mapped one before it is `setup_build_select_nationality_screen` 0x821900 (Setup.cpp): 0x821d1d..0x821d2a, 0x821d33, 0x821f62
  - not in a mapped function; the nearest mapped one before it is `setup_build_select_team_screen` 0x822260 (Setup.cpp): 0x82259d..0x8225a4, 0x8225a9, 0x8225b3, 0x82283e
  - `staff_screens_build_profile_screen` 0x870700 (staff_screens.cpp): 0x870cce, 0x870f57
  - not in a mapped function; the nearest mapped one before it is `staff_screens_build_profile_screen` 0x870700 (staff_screens.cpp): 0x8750e2
  - not in a mapped function; the nearest mapped one before it is `tactics_screen_build` 0x899ea0 (tactics_screens.cpp): 0x89c626, 0x89c69e, 0x89c73c
  - `tcpip_scan_adapter_addresses` 0x8aee20 (tcpip.cpp): 0x8aeed4..0x8aeed5, 0x8aeed9..0x8aeeda, 0x8aeefc..0x8aeefd, 0x8aef01..0x8aef02
  - `training_screens_draw_schedule_editor` 0x8b9940 (training_screens.cpp): 0x8b9a74..0x8b9a75, 0x8b9a7c..0x8b9a7d
  - `training_screens_draw_coaches_panel` 0x8ba940 (training_screens.cpp): 0x8baa58..0x8baa59, 0x8baa60..0x8baa61
  - past the last mapped function: data, or code the patcher adds in free space: 0x9c3720..0x9c3726, 0x9c3728..0x9c372a, 0x9c372c..0x9c372e, 0xa16449..0xa16450, 0xa5a7cd..0xa5a7cf
- main window patch `tapanispacemaker` (Patcher.cs): 47 bytes changed, in 5 places.
  - not in a mapped function; the nearest mapped one before it is `load_database` 0x528540 (Database.cpp): 0x52d8fb..0x52d8fc
  - `set_key_ids` 0x601a40 (index.cpp): 0x603834..0x603838, 0x60383a..0x60384a, 0x60384c..0x60385c, 0x60385e..0x603863
- main window patch `changegeneraldat` (Patcher.cs): 6 bytes changed, in 2 places.
  - past the last mapped function: data, or code the patcher adds in free space: 0x9c7b84..0x9c7b88, 0x9c7b8a
- main window patch `changenamecolour` (Patcher.cs): 4 bytes changed, in 1 place.
  - `menubar_build` 0x75db00 (Menubar.cpp): 0x75e695..0x75e698
- main window patch `changeregistrylocation` (Patcher.cs): 1 byte changed, in 1 place.
  - past the last mapped function: data, or code the patcher adds in free space: 0x9f17a0
- main window patch `memorycheckfix` (Patcher.cs): 14 bytes changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `os_get_free_memory_mb` 0x7a1710 (os.cpp): 0x7a1737..0x7a1744
- main window patch `removemutexcheck` (Patcher.cs): 1 byte changed, in 1 place.
  - `win_main` 0x68d370 (main.cpp): 0x68d3b6
- main window patch `datecalcpatch` (Patcher.cs): 173 bytes changed, in 10 places.
  - past the last mapped function: data, or code the patcher adds in free space: 0x9662b4..0x9662bd, 0x9662bf..0x9662c5, 0x9662c7..0x9662ce, 0x9662d2..0x96631f, 0x966321..0x966343, 0x966346..0x96634b, 0x96634d..0x966351, 0x966353..0x966356 and 2 more
- main window patch `datecalcpatchjumps` (Patcher.cs): 51 bytes changed, in 9 places.
  - not in a mapped function; the nearest mapped one before it is `load_database` 0x528540 (Database.cpp): 0x52c2b0..0x52c2b4, 0x52c61f..0x52c625
  - `player_setup_apply_line` 0x7a3a10 (player_regen.cpp): 0x7a3cfa..0x7a3cfe, 0x7a3f77..0x7a3f7b
  - not in a mapped function; the nearest mapped one before it is `player_setup_apply_line` 0x7a3a10 (player_regen.cpp): 0x7a41ba..0x7a41be, 0x7a47d0..0x7a47d4, 0x7a4803, 0x7a4c8c..0x7a4c93, 0x7a4ee5..0x7a4eee
- main window patch `comphistory_datecalcpatch` (Patcher.cs): 71 bytes changed, in 5 places.
  - `database_prune_comp_history_table` 0x539ae0 (Database.cpp): 0x539ae9..0x539aee
  - past the last mapped function: data, or code the patcher adds in free space: 0x966f00..0x966f0c, 0x966f0e..0x966f2c, 0x966f2e, 0x966f30..0x966f43
- main window patch `addextraspaceheader` (Patcher.cs): 26 bytes changed, in 12 places.
  - not in a mapped function: 0x4000fe, 0x40014a, 0x4001f8..0x4001f9, 0x400220..0x400222, 0x400248..0x400249, 0x400270..0x400271, 0x400290..0x400294, 0x40029a and 4 more
- main window patch `bugfixes` (Patcher.cs): 77 bytes changed, in 13 places.
  - `Finance::get_wealth_band` 0x5986b0 (fin_prm.cpp): 0x5986e3..0x5986e7
  - `set_key_ids` 0x601a40 (index.cpp): 0x602f05..0x602f1c
  - not in a mapped function; the nearest mapped one before it is `MATCH_PLAYER::calc_match_attributes` 0x6ec010 (match_pl.cpp): 0x6eda3a
  - not in a mapped function; the nearest mapped one before it is `MATCH_PLAYER::calc_ratings` 0x6eecb0 (match_pl.cpp): 0x6ef644..0x6ef647, 0x6ef649, 0x6ef692..0x6ef695, 0x6ef697
  - past the last mapped function: data, or code the patcher adds in free space: 0xadc470..0xadc477, 0xadc47b, 0xadc47d..0xadc485, 0xadc488..0xadc48c, 0xadc48e..0xadc496, 0xadc499..0xadc49d
- folder `Protection Patches`: 13 patches (ArgentinaFixes, NoNorthernLeagueJumpPatch, NullNewsItemProtection, StupidNULLPointerCrash, Teebo78_ProtectionPatch, Transfer_Offer_Protection_Patch, WorldCup_NULL_Crash_Protection, danny_bhoy67_crash_squad_manager_protection_patch, luke_transfer_offer_protection_patch, protect_against_virtual_staff_195_error, transfer_manager_protection, vascobenny_staff_records_protection_patch ...). Each restructures competitions for a patched exe.
- folder `3.9.60 Patches`: 2 patches (ColoredAttributes_3_9_60, HidePrivateBids_DisableUnprotectedContracts_3_9_60). Each restructures competitions for a patched exe.
- folder `3.9.65 Patches`: 7 patches (3_9_65_AllowClosingGameWindow, 3_9_65_ColorAttribs, 3_9_65_ForceLoadAllPlayers, 3_9_65_HidePrivateBids, 3_9_65_IdleSensitivity, 3_9_65_SpeedHack_x4, 3_9_65_UnprotectedContracts). Each restructures competitions for a patched exe.


## Open questions

- Protection patches: which crash of the clean 3.9.68 does each guard? A crash report of the page that matches one is
  the reason to look.
