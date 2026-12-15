# Nick's Patcher, the 2023 chain: every patch file and what it writes

Date 2026-12-15. Appendix of `2026-12-15-nick-patcher-study.md`. Generated from CM0102Patcher v2.33 (commit e50f073),
`MiscPatches.zip`, by expanding `2023 Patches/All Tested 2023 + Saturn Patches.patch` with the patcher's parser rules,
in the order it applies them (a file named twice is listed twice). Bytes: the byte writes of the file itself, not of
the files it applies. Functions: the function of the function map that holds each written byte, with the first
address written; names are hints of the function map, not read code (the study cites the code it read). `?` is a
byte outside a mapped function; `.data`/`.rdata` are data of the exe; "new code section" is the `.nick` section at
0xDE7000. Commands: the patcher commands of the file (section 2.1 of the study).

`Misc Patches/RetirePatchV3.patch`, named by `2021 Patches/Baseline.patch`, is not in the zip.

| Patch file | Bytes | Source files | Functions (first address written) | Commands |
|---|---|---|---|---|
| 2023 Patches/All Tested 2023 + Saturn Patches.patch | 34 | ?, Setup.cpp, asia_club_champ.cpp, asia_cup_winner.cpp, gre_cup.cpp, host_country.cpp, oceania_club_champ.cpp, oceania_nations.cpp, wc_asia_league.cpp, wc_south_american_league.cpp | OceaniaClubChamp::create_schedule (0x797477); AsiaClubChamp::create_round_table (0x40aee1); AsiaCupWinner::create_round_table (0x40cfd1); OceaniaNations::start_new_season (0x799944) and 6 more | - |
| 2021 Patches/Baseline.patch | 90 | Cup.cpp, Database.cpp, index.cpp, ire_munster_cup.cpp, manager_manager.cpp, match_eng.cpp, oceania_club_champ.cpp, sco_second.cpp, sco_third.cpp | IreMunsterCup::collect_entrants (0x6390c7); CM3_MATCH_ENGINE::init_match (0x6b8ac5); database_load_language_names (0x5358b7); club_get_linked_b_team (0x540aaf) and 6 more | EXPANDEXE, TAPANISPACEPATCH |
| fairedinkum Patches/AllowInstantSquadStatusBiddingReset.patch | 2 | contract_screens.cpp | contract_screens_offer_contract_to_staff (0x4dd265); contract_screens_build_set_role_screen (0x4dda31) | - |
| Misc Patches/AllowLoansToPlayInEurope.patch | 1 | club_screens.cpp | squad_numbers_screen_build (0x4758e5) | - |
| Misc Patches/AllowNonEULoans.patch | 1 | staff_screens.cpp | staff_screens_handle_profile_action (0x8893a1) | - |
| Misc Patches/AllowYoungAndOld.patch | 2 | Database.cpp | database_player_initialisation (0x537c72) | - |
| Misc Patches/AttributeMaskingOffByDefault.patch | 3 | .data, fog_of_war.cpp | FOG_OF_WAR::FOG_OF_WAR (0x5af646) | - |
| Misc Patches/CleanUpOnCloseWindow.patch | 17 | main.cpp | main_window_proc (0x68d748) | - |
| Misc Patches/DontRejectOffersV2.patch | 1 | transfer_manager.cpp | TRANSFER_MANAGER::check_board_veto (0x8cdc56) | - |
| Misc Patches/EnsureCashDoesNotResetToZero.patch | 29 | fin_prm.cpp, index.cpp | Finance::get_wealth_band (0x5986e3); set_key_ids (0x602f05) | - |
| Misc Patches/GiveMoreOptionsInOfferDropDownV2.patch | 133 | transfer_screens.cpp | transfer_screens_build_bid_screen (0x8e981e); transfer_screens_build_transfer_status_screen (0x8f7570) | - |
| Misc Patches/HalveSigningOnFees.patch | 23 | ?, staff_contracts.cpp | STAFF_CONTRACT::set_to_desired_contract (0x862682) | - |
| Misc Patches/IncreaseLoans.patch | 16 | .data, england_rules.cpp, france_rules.cpp, ireland_rules.cpp, scotland_rules.cpp | ENGLAND_RULES::can_loan_player (0x579e5b); SCOTLAND_RULES::get_loan_period (0x7f6581); IRELAND_RULES::can_loan_player (0x63c3ed); IRELAND_RULES::can_end_loan (0x63c54a) and 1 more | - |
| Misc Patches/IncreasePromotionToDivision3To2Places.patch | 61 | eng_conf.cpp, eng_third.cpp | EngConf::set_up_rules (0x56ee1d); EngThird::set_up_rules (0x5780fe) | - |
| Misc Patches/MakeFutureLineProperlyTransparent.patch | 6 | staff_screens.cpp | staff_screens_draw_transfer_tab (0x87f79e) | - |
| Misc Patches/NicksFitnessPatchV3.patch | 6 | key_nation.cpp | key_nation_club_in_season (0x669c97) | - |
| Misc Patches/NoTransferFundCountryBiasV2.patch | 21 | fin_prm.cpp | Finance::get_transfer_budget (0x599104) | - |
| Misc Patches/Remove4MonthLoanLimit.patch | 5 | england_rules.cpp, scotland_rules.cpp | ENGLAND_RULES::get_loan_period (0x579cbc); SCOTLAND_RULES::get_loan_period (0x7f6581) | - |
| Misc Patches/RemoveEnglandForeignPlayerRestrictions.patch | 1 | MISSING, england_rules.cpp | ENGLAND_RULES::fill_squad_restrictions (0x579c65); Misc (0xPatches/RetirePatchV3.patch) | - |
| Misc Patches/Possible Argentinian Aug 1st Points Issue.patch | 1 | arg_second.cpp | ArgSecond::update_relegation_averages (0x409d7e) | - |
| Saturn v1/Argentinian money.patch | 134 | arg_prm.cpp, arg_second.cpp | ArgPrm::create_table (0x40563d); ArgSecond::fill_league_table (0x407dc0) | - |
| Saturn v1/Argentinian squad restrictions.patch | 1 | argentina_rules.cpp | ARGENTINA_RULES::Argentina_rules (0x40a5d9) | - |
| Saturn v1/Background Hires.patch | 2 | Database.cpp | club_can_be_managed (0x5448aa) | - |
| Saturn v1/Continental auto load.patch | 24 | Setup.cpp | create_north_american_club_comps (0x83172f); create_south_american_club_comps (0x8319c4); create_asian_club_comps (0x831c75); create_oceania_club_comps (0x831f84) | - |
| Saturn v1/Disable defunct competitions.patch | 7 | Setup.cpp | create_north_american_club_comps (0x831856); create_greek_comps (0x834a80); create_irish_comps (0x835171); create_polish_comps (0x83660e) and 1 more | - |
| Saturn v1/Second nationalities in non-European leagues.patch | 3 | transfer_manager.cpp | TRANSFER_MANAGER::daily_update (0x8c5c12) | - |
| Saturn v1/World Club Cup hosting.patch | 20 | host_country.cpp | HostCountry::init_default_table (0x5fa343) | - |
| Saturn v2/English FA Cup Quarter Final.patch | 3 | eng_fa_cup.cpp | EngFaCup::create_round_table (0x56f8e8) | - |
| Saturn v2/Round Name Changes.patch | 668 | .data, asia_club_champ.cpp, asia_cup_winner.cpp, bra_cup.cpp, con_champ.cpp, conmebol_liber.cpp, fra_lge_cup.cpp, ger_cup.cpp, gre_cup.cpp, intertoto_cup.cpp, ire_leinster_cup.cpp, ita_cup.cpp, kor_fa_cup.cpp, pol_cup.cpp, por_cup.cpp, rus_cup.cpp, sco_fa_cup.cpp, spa_cup.cpp, tur_cup.cpp, uefa_cup.cpp, usa_open_cup.cpp, world_cup.cpp | AsiaClubChamp::create_round_table (0x40b37d); AsiaCupWinner::create_round_table (0x40d2d5); BraCup::create_round_table (0x4279a2); ConChamp::create_round_table (0x4c0ff8) and 17 more | - |
| Saturn v3/Bosman countries.patch | 4 | Database.cpp | nation_allows_free_transfers (0x544692) | - |
| Saturn v3/Competition changes.patch | 269 | bel_fa_cup.cpp, bra_cup.cpp, conmebol_merc.cpp, cro_cup.cpp, eng_auto_cup.cpp, eng_fa_trophy.cpp, gre_cup.cpp, ire_lge_cup.cpp, ita_c_cup.cpp, ita_cup.cpp, nir_charity.cpp, nir_cup.cpp, nir_lge_cup.cpp, nor_cup.cpp, pol_cup.cpp, por_cup.cpp, por_super.cpp, sco_fa_cup.cpp, swe_cup.cpp, tur_cup.cpp, usa_mls.cpp, wel_lge_cup.cpp | BelFaCup::create_round_table (0x41d858); BraCup::create_round_table (0x427bcc); ConmebolMerc::create_schedule_fragment_4c4b40 (0x4c4bae); CroCup::create_round_table (0x5179f0) and 19 more | - |
| Saturn v3/English suspensions minor edit.patch | 1 | rb_england.cpp | RbEngland::process_match_cards (0x7dd213) | - |
| Saturn v3/Real Sociedad Spanish signings.patch | 12 | transfer_manager.cpp | TRANSFER_MANAGER::can_club_bid_for_player (0x8cecac) | - |
| Saturn v3/Scottish playoffs.patch | 16 | sco_first.cpp, sco_prm.cpp | ScoFirst::ScoFirst (0x7ee028); ScoFirst::set_up_rules (0x7eee96); ScoFirst::start_new_season (0x7eef7c); ScoFirst::set_club_progress (0x7ef106) and 2 more | - |
| Saturn v4/English loan limit ASCII.patch | 29 | .data |  | - |
| Saturn v4/European competitions' round names.patch | 9 | european_cup.cpp, intertoto_cup.cpp | EuropeanCup::create_round_table (0x583d17); IntertotoCup::create_round_table (0x633461) | - |
| Saturn v4/FAI Cup fixes.patch | 33 | ire_chal_cup.cpp | IreChalCup::create_round_table (0x634445) | - |
| Saturn v4/Fixture fixes.patch | 40 | bra_reg_northeast.cpp, bra_reg_parana.cpp, cro_a1.cpp, cro_a2a.cpp, cro_a2b.cpp, den_prm.cpp, ger_regional.cpp, hol_first.cpp, hol_prm.cpp, nor_first.cpp, spa_lower.cpp, spa_second.cpp | BraRegNortheast::create_schedule (0x436a81); BraRegParana::create_schedule (0x437a5f); CroA1::create_schedule (0x514467); CroA2a::create_schedule (0x515967) and 8 more | - |
| Saturn v4/Loans boost.patch | 21 | shortlist_manager.cpp | Shortlist_Manager::value_player_for_club (0x841f79); Shortlist_Manager::staff_interest_in_joining_club (0x846dbe) | - |
| Saturn v4/Obscene gesture suspensions.patch | 2 | printouts.cpp | apply_obscene_gesture_ban (0x7db01a) | - |
| Saturn v4/S.D. Éibar Basque removal.patch | 2 | Database.cpp | database_is_basque_club (0x53d83b) | - |
| Saturn v4/Scottish loans.patch | 1 | scotland_rules.cpp | SCOTLAND_RULES::get_loan_period (0x7f6581) | - |
| Saturn v4/Spelling fixes.patch | 607 | .data |  | - |
| Saturn v4/International B Teams removal.patch | 1 | Database.cpp | database_club_has_reserve_squad (0x542819) | - |
| Saturn v5/AI Loan Players Register.patch | 2 | squad_manager.cpp | SQUAD_MANAGER::select_euro_registered_players (0x85ab9f) | - |
| Saturn v5/Polish match restrictions.patch | 1 | poland_rules.cpp | POLAND_RULES::fill_squad_restrictions (0x7cd976) | - |
| Saturn v5/Regen tweak.patch | 1 | player_regen.cpp | player_regen_sign_for_club (0x7a6f48) | - |
| Saturn v5/Register for Europe age increase.patch | 2 | club_screens.cpp, european_awards.cpp | build_filtered_sorted_squad_list (0x4844a4); EUROPE_RULES::get_ineligibility_code (0x5832fc) | - |
| Saturn v6/Argentina foreign players allowed.patch | 2 | argentina_rules.cpp | ARGENTINA_RULES::Argentina_rules (0x40a5d9); ARGENTINA_RULES::fill_squad_restrictions (0x40aa26) | - |
| Saturn v6/Brazilian Champions Cup disable.patch | 36 | Setup.cpp, bra_reg_gaucho.cpp, bra_reg_minas_gerais.cpp, bra_reg_parana.cpp, bra_reg_rio.cpp | BraRegGaucho::record_season_honours (0x43297a); BraRegMinasGerais::record_season_honours (0x434ee4); BraRegParana::record_season_honours (0x4384f4); BraRegRio::record_season_honours (0x43ad34) and 1 more | - |
| Saturn v6/Champions League Saturday final.patch | 2 | european_cup.cpp | EuropeanCup::create_round_table (0x5844a5) | - |
| Saturn v6/Copa Libertadores tiebreaks.patch | 21 | conmebol_liber.cpp | ConmebolLiber::create_schedule (0x4c3440) | - |
| Saturn v6/EFL Cup tiebreaks.patch | 6 | eng_cc_cup.cpp | EngCcCup::create_round_table (0x56c665) | - |
| Saturn v6/French joker window removal.patch | 21 | france_rules.cpp | FRANCE_RULES::init_transfer_windows (0x5c15eb); FRANCE_RULES::can_make_offer (0x5c19c8); FRANCE_RULES::post_deadline_news (0x5c1a99); FRANCE_RULES::write_deadline_news_text (0x5c1bef) | - |
| Saturn v6/German DFB-Pokal player restriction.patch | 1 | germany_rules.cpp | GERMANY_RULES::fill_squad_restrictions (0x5e02f6) | - |
| Saturn v6/Greek Cup fixtures reschedule.patch | 4 | gre_cup.cpp | GreCup::create_schedule (0x5e900a) | - |
| Saturn v6/International call-ups edit.patch | 1 | Database.cpp | database_player_initialisation (0x536792) | - |
| Saturn v6/International friendlies.patch | 589 | friendly.cpp | Friendly::build_international_date_table (0x5ca599) | - |
| Saturn v6/Italian Serie A & B playoffs disable.patch | 26 | ita_ser_a.cpp, ita_ser_b.cpp | ItaSerA::ItaSerA (0x640740); ItaSerA::create_schedule (0x6409c3); ItaSerA::set_up_rules (0x64167b); ItaSerA::start_new_season (0x64179f) and 5 more | - |
| Saturn v6/Japanese Emperors Cup fixture reschedule.patch | 43 | jap_emp_cup.cpp, jap_j1.cpp | JapEmpCup::create_round_table (0x6620b0); JapJ1::create_schedule (0x6634bb) | - |
| Saturn v6/Japanese J1 League Final reschedule.patch | 1 | jap_j1.cpp | JapJ1::create_schedule (0x6634bb) | - |
| Saturn v6/Regen CA level reset.patch | 13 | player_regen.cpp | PLAYER_REGEN::regenerate_as_youth_player (0x7ac3f6) | - |
| Saturn v6/Russian second nationality.patch | 1 | transfer_manager.cpp | TRANSFER_MANAGER::daily_update (0x8c5c90) | - |
| Saturn v6/Scottish Premiership stadium requirements.patch | 7 | sco_prm.cpp | ScoPrm::ScoPrm (0x7f0bd6) | - |
| Saturn v7/EFL Cup fix.patch | 3 | eng_cc_cup.cpp | EngCcCup::create_round_table (0x56c9d6) | - |
| Saturn v7/English FA Cup Fifth Round.patch | 2 | eng_fa_cup.cpp | EngFaCup::create_round_table (0x56f822) | - |
| Saturn v7/Goalkeeper training boost.patch | 6 | training_manager.cpp | TRAINING_SCHEDULE::set_type (0x8b4ee4) | - |
| Saturn v7/North American friendlies edit.patch | 1 | friendly.cpp | Friendly::build_international_date_table (0x5cb501) | - |
| Saturn v7/Republic Of Ireland contracts.patch | 2 | Setup.cpp | create_irish_comps (0x834f11) | - |
| Saturn v7/Russian contracts.patch | 2 | Setup.cpp | create_russian_comps (0x836b6a) | - |
| Saturn v7/Saudi Arabia restriction removal.patch | 6 | shortlist_manager.cpp, transfer_manager.cpp | Shortlist_Manager::fill_shortlist_slot (0x83fb6d); Shortlist_Manager::add_player_to_club_shortlists (0x842c6f); TRANSFER_MANAGER::can_club_bid_for_player (0x8ce9d2) | - |
| Saturn v7/South American continental finals.patch | 105 | conmebol_liber.cpp, conmebol_merc.cpp | ConmebolLiber::create_schedule (0x4c35cf); ConmebolMerc::create_schedule_fragment_4c4b40 (0x4c4c99) | - |
| Saturn v7/Turkish TFF 2. Lig fixture changes.patch | 11 | tur_second_b.cpp | TurSecondB::create_schedule (0x900194) | - |
| Saturn v8/Asian Cup fixture reschedule.patch | 18 | asia_nations.cpp | AsiaNations::AsiaNations (0x40e89c); AsiaNations::create_schedule (0x40eba0); AsiaNations::set_up_rules (0x40f4e1) | - |
| Saturn v8/Confederations Cup disable.patch | 1 | Setup.cpp | create_other_int_comps (0x830f15) | - |
| Saturn v8/Coupe de Belgique replays removal.patch | 7 | bel_fa_cup.cpp | BelFaCup::create_round_table (0x41d70a) | - |
| Saturn v8/Croatian league play-offs disable.patch | 27 | cro_a1.cpp, cro_a2a.cpp, cro_a2b.cpp | CroA1::CroA1 (0x513e80); CroA1::create_schedule (0x5140f3); CroA1::set_up_rules (0x51497e); CroA1::start_new_season (0x514a1e) and 8 more | - |
| Saturn v8/Fixture reschedules/England/English FA Community Shield fixture reschedule.patch | 1 | eng_charity.cpp | EngCharity::create_round_table (0x56d718) | - |
| Saturn v8/Fixture reschedules/England/English FA Cup fixture reschedule.patch | 25 | eng_fa_cup.cpp | EngFaCup::create_round_table (0x56f3fb) | - |
| Saturn v8/Fixture reschedules/England/English FA Trophy fixture reschedule.patch | 183 | eng_fa_trophy.cpp | EngFaTrophy::create_round_table (0x570f83) | - |
| Saturn v8/Fixture reschedules/England/English Football Championship fixture reschedule.patch | 214 | eng_first.cpp | EngFirst::create_schedule (0x571a13) | - |
| Saturn v8/Fixture reschedules/England/English Football League Cup fixture reschedule.patch | 15 | eng_cc_cup.cpp | EngCcCup::create_round_table (0x56c64b) | - |
| Saturn v8/Fixture reschedules/England/English Football League One fixture reschedule.patch | 113 | eng_second.cpp | EngSecond::create_schedule (0x575833) | - |
| Saturn v8/Fixture reschedules/England/English Football League Trophy fixture reschedule.patch | 28 | eng_auto_cup.cpp | EngAutoCup::create_round_table (0x56aeb8) | - |
| Saturn v8/Fixture reschedules/England/English Football League Two fixture reschedule.patch | 170 | eng_third.cpp | EngThird::create_schedule (0x577173) | - |
| Saturn v8/Fixture reschedules/England/English Premier League fixture reschedule.patch | 122 | eng_prm.cpp | EngPrm::create_schedule (0x57372b) | - |
| Saturn v8/Fixture reschedules/World Cup Qualifiers/African World Cup Qualifying fixture reschedule.patch | 38 | wc_african_cup.cpp | WcAfricanCup::create_round_table (0x90f69d) | - |
| Saturn v8/Fixture reschedules/World Cup Qualifiers/Asian World Cup Qualifying fixture reschedule.patch | 90 | wc_asia_league.cpp | WcAsiaLeague::WcAsiaLeague (0x911c4d); WcAsiaLeague::create_schedule (0x911f96) | - |
| Saturn v8/Fixture reschedules/World Cup Qualifiers/Error message suppression.patch | 5 | world_cup.cpp | WorldCup::add_qualified_team (0x92e7a1) | - |
| Saturn v8/Fixture reschedules/World Cup Qualifiers/Oceanic World Cup Qualifying fixture reschedule.patch | 342 | wc_oceania_league.cpp | WcOceaniaLeague::create_schedule (0x91e328); WcOceaniaLeague::set_up_rules (0x91ed3c); WcOceaniaLeague::create_second_group_stage (0x91f303) | - |
| Saturn v8/Polish Ekstraklasa points halving removal.patch | 6 | pol_first.cpp | PolFirst::create_final_stage (0x7c9df9) | - |
| Saturn v8/Regens mega boost.patch | 2 | index.cpp | set_key_ids (0x6029c8) | - |
| Saturn v8/Spanish fixture reschedule.patch | 818 | spa_cup.cpp, spa_first.cpp, spa_second.cpp, spa_second_b.cpp, spa_super.cpp | SpaCup::create_round_table (0x84d2e3); SpaFirst::create_schedule (0x84e50f); SpaSecond::create_schedule (0x853d4f); SpaSecondB::create_schedule (0x8565bf) and 1 more | - |
| Saturn v8/Spanish new game start date change.patch | 84 | key_nation.cpp | key_nation_build_table (0x668c85) | - |
| Saturn v8/Spanish Segunda División B non-EU players.patch | 31 | spain_rules.cpp, transfer_offer.cpp | SPAIN_RULES::fill_squad_restrictions (0x859592); SPAIN_RULES::can_make_offer (0x85999d); TRANSFER_RULES::can_sign_player (0x8e85f3) | - |
| Saturn v8/Turkish reserve matches.patch | 29 | record_utils.cpp, turkey_rules.cpp | ReserveComp::can_clubs_field_reserve_sides (0x7e6c11); TURKEY_RULES::fill_squad_restrictions (0x902203) | - |
| Saturn v8/Turkish Süper Lig minor fixture reschedule.patch | 8 | tur_first.cpp | TurFirst::create_schedule (0x8fd626) | - |
| Saturn v8/Turkish training period extension.patch | 47 | Setup.cpp | create_turkish_comps (0x837e0f) | - |
| Saturn v8/Türkiye Kupasi update.patch | 115 | tur_cup.cpp | TurCup::create_round_table (0x8fc733) | - |
| Saturn v8/UEFA Super Cup subs.patch | 1 | eur_super_cup.cpp | EurSuperCup::EurSuperCup (0x57a171) | - |
| Misc Patches/FixSaturnFrenchJokerWindowPatch.patch | 21 | france_rules.cpp | FRANCE_RULES::init_transfer_windows (0x5c15eb); FRANCE_RULES::can_make_offer (0x5c19c8); FRANCE_RULES::post_deadline_news (0x5c1a99); FRANCE_RULES::write_deadline_news_text (0x5c1bef) | - |
| fairedinkum Patches/EPLFixtureFixes.patch | 196 | eng_fa_cup.cpp, eng_prm.cpp, eng_third.cpp | EngFaCup::create_round_table (0x56f634); EngPrm::create_schedule (0x573767); EngThird::create_schedule (0x577ed4) | - |
| 2020 Patches/English Fixtures Update.patch | 1031 | eng_auto_cup.cpp, eng_cc_cup.cpp, eng_charity.cpp, eng_fa_cup.cpp, eng_fa_trophy.cpp, eng_first.cpp, eng_prm.cpp, eng_second.cpp, eng_third.cpp | EngAutoCup::create_round_table (0x56aeb8); EngCcCup::create_round_table (0x56c64b); EngCharity::create_round_table (0x56d718); EngFaCup::create_round_table (0x56f3fb) and 5 more | - |
| 2020 Patches/German Super Cup.patch | 649 | Setup.cpp, conmebol_liber.cpp, world_club_cup.cpp | ConmebolLiber::update_staff_records_for_status (0x4c41a0); create_world_club_comps (0x8311e7); create_german_comps (0x83472d); WorldClubCup::WorldClubCup (0x92b51a) and 2 more | PATCHCLUBCOMP |
| 2020 Patches/PlayerRestrictions.patch | 36 | australia_rules.cpp, brazil_rules.cpp, croatia_rules.cpp, england_rules.cpp, france_rules.cpp, greece_rules.cpp, japan_rules.cpp, korea_rules.cpp, norway_rules.cpp, poland_rules.cpp, portugal_rules.cpp, russia_rules.cpp, turkey_rules.cpp, usa_rules.cpp | AUSTRALIA_RULES::fill_squad_restrictions (0x412dc6); BRAZIL_RULES::fill_squad_restrictions (0x43f2cb); CROATIA_RULES::fill_squad_restrictions (0x518634); FRANCE_RULES::fill_squad_restrictions (0x5c1a4b) and 13 more | - |
| 2020 Patches/Recopa Sudamericana.patch | 844 | Setup.cpp, inter_amer_cup.cpp | InterAmerCup::InterAmerCup (0x6320f8); InterAmerCup::create_round_table (0x6323fc); InterAmerCup::select_teams (0x632480); create_world_club_comps (0x831253) and 1 more | PATCHCLUBCOMP |
| 2020 Patches/Squad numbers.patch | 341 | arg_second.cpp, bel_third.cpp, den_first.cpp, den_second.cpp, eng_conf.cpp, fra_third.cpp, ger_regional.cpp, hol_first.cpp, ire_prm.cpp, ita_ser_c1a.cpp, ita_ser_c1b.cpp, ita_ser_c2a.cpp, ita_ser_c2b.cpp, ita_ser_c2c.cpp, jap_j2.cpp, nir_prm.cpp, pol_first.cpp, pol_second.cpp, sco_first.cpp, sco_second.cpp, sco_third.cpp, spa_second_b.cpp, swe_second.cpp, tur_second_b.cpp, usa_mls.cpp, wel_first.cpp | ArgSecond::set_up_rules (0x407ea1); BelThird::set_up_rules (0x422733); DenFirst::set_up_rules (0x5523f8); DenSecond::set_up_rules (0x554bab) and 22 more | - |
| 2020 Patches/FIFA World Club Cup.patch | 1286 | Setup.cpp, asia_cup_winner.cpp, award_manager.cpp, ger_lge_cup.cpp | AsiaCupWinner::select_qualified_clubs (0x40d849); AWARD_MANAGER::create_nation_awards (0x4136a3); GerLgeCup::GerLgeCup (0x5dc148); GerLgeCup::create_round_table (0x5dc45d) and 4 more | - |
| 2020 Patches/German Subs Increase.patch | 48 | ger_cup.cpp, ger_first.cpp, ger_lge_cup.cpp, ger_second.cpp | GerCup::GerCup (0x5d8c8c); GerFirst::set_up_rules (0x5db489); GerLgeCup::GerLgeCup (0x5dc1ad); GerLgeCup::set_up_rounds (0x5dcba6) and 1 more | - |
| 2020 Patches/Greek Subs Increase.patch | 67 | gre_cup.cpp, gre_prm.cpp, gre_second.cpp, gre_super.cpp | GreCup::GreCup (0x5e88f4); GrePrm::set_up_rules (0x5eaf26); GreSecond::set_up_rules (0x5ebe55); GreSuper::GreSuper (0x5ec0ac) | - |
| 2020 Patches/French Subs Increase.patch | 39 | fra_cup.cpp, fra_first.cpp, fra_lge_cup.cpp, fra_second.cpp, fra_third.cpp | FraFirst::set_up_rules (0x5bc489); FraSecond::set_up_rules (0x5bf0fe); FraThird::set_up_rules (0x5c0782); FraCup::FraCup (0x5ba19b) and 1 more | - |
| 2020 Patches/Champions League Subs Increase.patch | 34 | eur_super_cup.cpp, euro_champ.cpp, euro_champ_qual.cpp, european_cup.cpp | EurSuperCup::EurSuperCup (0x57a16e); EuroChamp::set_up_rules (0x57b69e); EuroChampQual::set_up_rules (0x57e95c); EuropeanCup::EuropeanCup (0x58383f) | - |
| 2020 Patches/Remove Mexico From Copa Libertadores.patch | 71 | ?, conmebol_seeding.cpp | ConmebolSeeding::ConmebolSeeding (0x4c60f5); collect_conmebol_clubs (0x4c6354) | - |
| Saturn v2/Copa Argentina.patch | 1920 | .data, Setup.cpp, pol_lge_cup.cpp | PolLgeCup::PolLgeCup (0x7ca54c); PolLgeCup::create_round_table (0x7ca7a6); PolLgeCup::collect_entrants (0x7cad30); PolLgeCup::start_new_season (0x7cb091) and 2 more | PATCHCLUBCOMP |
| Protection Patches/NoNorthernLeagueJumpPatch.patch | 12 | league.cpp | League::process_promotion_relegation_chain (0x689c6e) | - |
| Protection Patches/StupidNULLPointerCrash.patch | 63 | index.cpp, transfer_manager.cpp | set_key_ids (0x60301e); TRANSFER_MANAGER::update_appearance_clauses_after_match (0x8c3caa) | TAPANISPACEPATCH |
| Protection Patches/WorldCup_NULL_Crash_Protection.patch | 38 | comp_util.cpp, new code section | compare_clubs_by_reputation_desc (0x4b07b0) | EXPANDEXE |
| Protection Patches/protect_against_virtual_staff_195_error.patch | 17 | stadium.cpp | Stadium::calculate_match_attendance (0x85d891); Stadium::get_travel_distance_factor (0x85d8b8) | - |
| Protection Patches/NullNewsItemProtection.patch | 23 | comp_text.cpp, new code section | Text::draw_wrapped (0x4aeb0a) | EXPANDEXE |
| Protection Patches/luke_transfer_offer_protection_patch.patch | 29 | new code section, transfer_offer.cpp | TRANSFER_RULES::can_make_offer (0x8e8827) | EXPANDEXE |
| Protection Patches/vascobenny_staff_records_protection_patch.patch | 47 | new code section, staff_records.cpp, transfer_manager.cpp | Staff_Records::add_transfer_records (0x86d606); TRANSFER_MANAGER::finalise_transfer (0x8c94c5) | EXPANDEXE |
| Protection Patches/transfer_manager_protection.patch | 11 | shortlist_manager.cpp | Shortlist_Manager::rebuild_club_shortlist (0x84aea5); Shortlist_Manager::clear_bid_markers_for_player (0x84aebb) | - |
| Protection Patches/danny_bhoy67_crash_squad_manager_protection_patch.patch | 29 | new code section, squad_manager.cpp | SQUAD_MANAGER::allocate_squad_number (0x85a556) | EXPANDEXE |
| Protection Patches/woerd86_netherlands_protection_patch.patch | 29 | hol_first.cpp, new code section | HolFirst::set_club_progress (0x5f74ac) | EXPANDEXE |
| Protection Patches/Teebo78_ProtectionPatch.patch | 26 | comp.cpp, new code section | Comp::all_stages_complete (0x48ce46) | EXPANDEXE |
| Protection Patches/Transfer_Offer_Protection_Patch.patch | 23 | new code section, transfer_offer.cpp | TRANSFER_OFFER::get_weighted_value (0x8e7bef) | EXPANDEXE |
| Misc Patches/AllowJanuaryTransfersInChampionsLeague.patch | 2 | european_awards.cpp | EUROPE_RULES::get_ineligibility_code (0x58334a) | - |
| Saturn v3/Competition changes/Scottish Cup.patch | 4 | sco_fa_cup.cpp | ScoFaCup::create_round_table (0x7ed9ac) | - |
| Saturn v3/Scottish playoffs.patch | 16 | sco_first.cpp, sco_prm.cpp | ScoFirst::ScoFirst (0x7ee028); ScoFirst::set_up_rules (0x7eee96); ScoFirst::start_new_season (0x7eef7c); ScoFirst::set_club_progress (0x7ef106) and 2 more | - |
| Saturn v6/Scottish Premiership stadium requirements.patch | 7 | sco_prm.cpp | ScoPrm::ScoPrm (0x7f0bd6) | - |
| Misc Patches/BTeamsIncreaseTo50Players.patch | 2 | Database.cpp | database_trim_senior_and_b_team_squads (0x541f08) | CHANGECLUBLASTDIVISION |
| 2020 Patches/UpdateGoldenGoals.patch | 66 | asia_club_champ.cpp, asia_cup_winner.cpp, asia_super_cup.cpp, aus_nsl.cpp, eng_auto_cup.cpp, eur_super_cup.cpp, euro_champ.cpp, european_cup.cpp, fifa_confed.cpp, hol_cup.cpp, hol_super.cpp, jap_emp_cup.cpp, jap_j1.cpp, jap_j2.cpp, jap_j_cup.cpp, kor_fa_cup.cpp, kor_league_cup.cpp, kor_super_cup.cpp, oceania_club_champ.cpp, swe_cup.cpp, tur_cup.cpp, uefa_cup.cpp, usa_open_cup.cpp, world_club_champ.cpp, world_cup.cpp | AsiaClubChamp::create_round_table (0x40afe1); AsiaCupWinner::create_round_table (0x40d0d5); AsiaSuperCup::create_round_table (0x410a1c); AusNsl::create_schedule (0x411930) and 23 more | - |
| Misc Patches/TurkishSubsForeignRestrictionsPatch.patch | 29 | transfer_manager.cpp, transfer_offer.cpp, tur_cup.cpp, tur_first.cpp, tur_second.cpp, tur_second_b.cpp, turkey_rules.cpp | TRANSFER_MANAGER::can_club_bid_for_player (0x8cec6f); TRANSFER_RULES::can_make_offer (0x8e8844); TurCup::TurCup (0x8fc41c); TurFirst::set_up_rules (0x8fe023) and 4 more | - |
| Misc Patches/RemoveSecondNameRequirement.patch | 6 | Setup.cpp | setup_handle_enter_name_input (0x821656) | - |
| Misc Patches/DontAskAboutPlayerComparison.patch | 29 | transfer_screens.cpp | transfer_screens_build_comparison_prompt (0x8f4210); transfer_screens_handle_comparison_prompt_action (0x8f4598) | - |
| Saturn v1/Scout Role Offer.patch | 1 | contract_manager.cpp | staff_can_take_job (0x4cba67) | - |
| Saturn v5/Irish Leinster Senior Cup fix.patch | 8 | .data |  | - |
| 2021 Patches/Irish Leinster Senior Cup fix V2.patch | 1 | ire_leinster_cup.cpp | IreLeinsterCup::select_clubs (0x636a8d) | - |
| 2021 Patches/ReplaceLimerickWithTreaty.patch | 13 | .data |  | - |
| 2023 Patches/Italy Restructure 2023.patch | 1162 | ?, ita_c_cup.cpp, ita_cup.cpp, ita_ser_a.cpp, ita_ser_b.cpp, ita_super.cpp, italy_rules.cpp | ItaCCup::create_schedule (0x63d1e9); ItaCup::create_schedule (0x63eced); ItaCup::select_entrants (0x63fbde); ItaSerA::ItaSerA (0x640740) and 13 more | CHANGECLUBDIVISION, CHANGECLUBLASTDIVISION, CHANGECLUBLASTPOSITION |
| 2023 Patches/Freeze France To 18 Teams.patch | 19 | fra_cup.cpp, fra_first.cpp, fra_second.cpp, fra_super.cpp, fra_third.cpp | FraCup::collect_entrants (0x5bab90); FraFirst::create_schedule (0x5bb6b2); FraFirst::create_table (0x5bc2c3); FraFirst::set_up_rules (0x5bc470) and 4 more | - |
| Saturn v2/Copa América tiebreaks.patch | 108 | goldcup.cpp | GoldCup::create_schedule (0x5e0d01) | - |
| Saturn v5/Copa América entrants.patch | 4 | goldcup.cpp | GoldCup::set_up_team_list (0x5e1fff) | - |
| 2021 Patches/Copa America 2024 Start.patch | 17 | germany_rules.cpp, goldcup.cpp, host_country.cpp | GERMANY_RULES::write_deadline_news_text (0x5e0651); GoldCup::GoldCup (0x5e06b5); GoldCup::start_new_season (0x5e1594); HostCountry::init_default_table (0x5fa178) and 1 more | - |
| 2021 Patches/Allow Italian loans + January loans until the end of the season.patch | 4 | england_rules.cpp | ENGLAND_RULES::get_loan_period (0x579cbc) | - |
| 2021 Patches/Allow loans between Premier League teams.patch | 3 | england_rules.cpp, scotland_rules.cpp | ENGLAND_RULES::can_loan_player (0x579df4); SCOTLAND_RULES::can_loan_player (0x7f66d6) | - |
| 2021 Patches/Allow Uefa Super Cup at major stadiums.patch | 5 | eur_super_cup.cpp | EurSuperCup::create_round_table (0x57a48d) | - |
| 2021 Patches/World Cup first year add reputable teams.patch | 34 | index.cpp, world_cup.cpp | set_key_ids (0x601a83); WorldCup::seed_teams (0x92f308) | - |
| Misc Patches/Asia Cup add only reputable teams.patch | 33 | asia_nations.cpp, new code section | AsiaNations::select_and_draw_teams (0x40ff24) | EXPANDEXE |
| 2021 Patches/WorldCupAdjustments.patch | 12 | wc_asia_league.cpp, wc_europe_league.cpp, wc_south_american_league.cpp, world_cup.cpp | WcAsiaLeague::WcAsiaLeague (0x911cb8); WcSouthAmericanLeague::WcSouthAmericanLeague (0x92036e); WcEuropeLeague::WcEuropeLeague (0x9182dc); WorldCup::set_up_team_list (0x92dfca) and 1 more | - |
| 2021 Patches/DoubleHeapMemory.patch | 19 | library_without_asserts, new code section | EnumPrintersA_import_thunk (0x944ee1) | EXPANDEXE |
| 2021 Patches/DontLoadCPUInf32.patch | 1 | .data |  | - |
| Misc Patches/BrazilSubsTo9.patch | 13 | bra_champ_cup.cpp, bra_cup.cpp, bra_nat_first.cpp, bra_nat_second.cpp, bra_nat_third.cpp, bra_reg_central.cpp, bra_reg_gaucho.cpp, bra_reg_goias.cpp, bra_reg_parana.cpp, bra_reg_pern.cpp, bra_reg_rio.cpp, bra_reg_santa.cpp | BraChampCup::BraChampCup (0x4259f8); BraCup::BraCup (0x427504); BraCup::set_up_rounds (0x427ed6); BraNatFirst::set_up_rules (0x42a628) and 9 more | - |
| Misc Patches/CopaLibertadores9Subs.patch | 11 | conmebol_liber.cpp | ConmebolLiber::set_up_rules (0x4c391b) | - |
| 2021 Patches/Oceania OFC Tapani Patch.patch | 25 | oceania_club_champ.cpp | OceaniaClubChamp::create_schedule (0x7973b5); OceaniaClubChamp::set_up_rules (0x7979ee); OceaniaClubChamp::start_new_season (0x797dc2) | - |
| Misc Patches/Disable virtual_staff.cpp 195 error.patch | 5 | virtual_staff.cpp | VIRTUAL_STAFF::fill_fixture_squads (0x90d4bc) | - |
| Misc Patches/Stack Increase.patch | 5 | library_without_asserts | EnumPrintersA_import_thunk (0x400150) | - |
| Misc Patches/Italy Subs to 9 Named 5 Used.patch | 49 | ita_c1_super.cpp, ita_c_cup.cpp, ita_cup.cpp, ita_ser_a.cpp, ita_ser_b.cpp, ita_ser_c1a.cpp, ita_ser_c1b.cpp, ita_ser_c2a.cpp, ita_ser_c2b.cpp, ita_ser_c2c.cpp, ita_super.cpp | ItaC1Super::ItaC1Super (0x63c64c); ItaCCup::ItaCCup (0x63cc94); ItaCup::ItaCup (0x63e954); ItaSerA::set_up_rules (0x6416dd) and 7 more | - |
| Misc Patches/English Subs to 9 Named 5 Used.patch | 45 | eng_charity.cpp, eng_conf.cpp, eng_fa_trophy.cpp, eng_first.cpp, eng_prm.cpp, eng_second.cpp, eng_third.cpp | EngCharity::EngCharity (0x56d3ec); EngConf::set_up_rules (0x56ee32); EngFaTrophy::EngFaTrophy (0x570c6b); EngFirst::set_up_rules (0x572e10) and 3 more | - |
| Misc Patches/Coup de France and Trophee des Champions Finals 95 Subs.patch | 22 | fra_cup.cpp, fra_super.cpp | FraSuper::FraSuper (0x5bf4c2); FraCup::set_fixture_substitutes (0x5bb155) | - |
| Misc Patches/Xeno Register 30 Players for Euro Comps.patch | 2 | squad_manager.cpp | SQUAD_MANAGER::send_euro_registration_news (0x85b05a) | - |
| Misc Patches/Xeno National Squad Increase.patch | 6 | national_teams.cpp | national_teams_get_squad_size_limits (0x76d4b2) | - |
| 2021 Patches/Australian League Bug Fix.patch | 21 | aus_nsl.cpp | AusNsl::create_table (0x411cd5); AusNsl::set_up_rules (0x411d24) | - |
| Misc Patches/Australia to Asia V2.patch | 32 | asia_club_champ.cpp, asia_cup_winner.cpp, discipline.cpp, friendly.cpp, host_country.cpp, national_teams.cpp, oceania_club_champ.cpp, oceania_nations.cpp, rb_australia.cpp, wc_oceania_league.cpp | AsiaClubChamp::select_qualified_clubs (0x40ba85); AsiaCupWinner::select_qualified_clubs (0x40d968); Discipline::create_rule_sets (0x55de95); Friendly::is_banned_nation_pair (0x5cc436) and 8 more | ADDNATIONCOMPHISTORY, CHANGENATIONCONTINENT, DELETENATIONCOMPHISTORY |
| 2023 Patches/Set Euro Host 2024 To Germany.patch | 7 | euro_champ_qual.cpp, host_country.cpp | HostCountry::init_default_table (0x5f9c0a); EuroChampQual::create_groups_and_results (0x58191c) | - |
| 2023 Patches/Tapani_Euro_Patch.patch | 500 | euro_champ.cpp, index.cpp | EuroChamp::update_for_date (0x57c699); EuroChamp::seed_teams (0x57c724); set_key_ids (0x6021ed) | TAPANISPACEPATCH |
| 2023 Patches/Set World Cup Host 2026 to Mexico.patch | 2 | host_country.cpp | HostCountry::init_default_table (0x5f9bb8) | - |
| Misc Patches/Include SanMarino in Euro Qualifiers (Tapani).patch | 231 | euro_champ_qual.cpp, european_awards.cpp, index.cpp | EuroChampQual::get_group_team_count (0x57d9d0); EuroChampQual::set_up_rules (0x57e979); EuroChampQual::create_playoff_stage (0x57f340); EuroChampQual::collect_entrants (0x57f600) and 4 more | TAPANISPACEPATCH |
| Misc Patches/Tapani_Relegation_Patch.patch | 1177 | .rdata, index.cpp, jap_j2.cpp, league.cpp, nir_first.cpp, rus_prm.cpp, sco_third.cpp, wel_first.cpp | set_key_ids (0x601ff0); rus_prm_exchange_first_and_second_division_clubs (0x7ebe20); League::process_promotion_relegation_chain (0x689c6e); WelFirst::set_up_rules (0x925ce8) and 4 more | TAPANISPACEPATCH |
| 2022 Patches/Leinster Cup Add Aditional Leinster League Team.patch | 3 | ire_leinster_cup.cpp | IreLeinsterCup::select_clubs (0x636b9d) | - |
| Misc Patches/match_eng_1225_error_turn_off.patch | 5 | match_man.cpp | MATCH_MAN::pick_team (0x6dd41c) | - |
| 2022 Patches/Reverse FA Cup Changes.patch | 33 | eng_fa_cup.cpp | EngFaCup::collect_entrants (0x56fc65); EngFaCup::create_round_table (0x56f3fb) | - |
| Misc Patches/Yugoslavia_To_Serbia.patch | 20 | .data |  | CHANGENATIONCONTINENT |
| 2023 Patches/Swedish League Restructure.patch | 2 | swe_prm.cpp | SwePrm::create_table (0x89043c) | CHANGECLUBDIVISION, REORDERDATA |
