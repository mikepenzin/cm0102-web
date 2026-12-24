# The English names of the season code in a game in another language

C463, fault F161. The tables of the season code name clubs, competitions, cities, stadiums and awards in English. A game in one of the nine other languages holds its own names. A comparison of the two finds only the names that are the same in both.

## What the original does

A new game (`create_game`) loads the data at 0x8282a7: English names. At 0x8282ec it takes the settings, and `database_load_language_names` 0x5339a0 (called at 0x5d85bd) writes the names of `<language>.lng` over the records. [0x9b5984] holds the number of that language: 2 French, 3 German, 4 Italian, 5 Spanish, 6 Danish, 7 Dutch, 8 Norwegian, 9 Portuguese, 10 Swedish. An empty name in the file leaves the English one. The season code moves the clubs after that, at 0x828389, and makes its competitions at 0x829640. A load of a save writes the names again when the settings ask for another language than that of the save.

`eng.lng` is in the save and keeps the first English name of each row. The original finds its key records by it (0x603c52 to 0x603c89), so the leagues of 2001/02 have no such fault.

How many names differ from the English one (3.9.68): clubs 236 (Danish) to 2580 (German) of 13640, club competitions 370 to 385 of 433 in each language, awards about 530 of 543, stadiums up to 4341, cities up to 483.

## What it did

New careers with every league, German against English, three days (live engine dfa70246):

| Start | Divisions that get their clubs | Clubs in another division | Competitions missing |
|---|---|---|---|
| 2024, changing rules on | 1 of 45 | 536 | 16 |
| 2024, changing rules off | 1 of 44 | 493 (England only) | |
| 2001, changing rules on | 0 of 12 | 80 | 0 |
| 2001, changing rules off | the original's own game: no moves in any language | 0 | 0 |

## The fix

`season_english(address)` (`src/recomp_rt/win/season_english.c`) gives the English name of a name field: the record's row in `eng.lng`, when memory holds the text of that row in the file of the game's language, else the text in memory. A name that the season code gave stays as it is. A game in English reads no file. `season_change_data_name` gives the English name of a competition that was renamed, also when the career had another language at that time (`season_english_text`).

What a player sees did not change: the news, the tables and the file names in a save take the name in memory, as before.

## Every place that looks a record up by an English name

All of them work in the ten languages now. "Before" says what they found in another language.

| File (`src/recomp_rt/win/`) | Looks up | Before |
|---|---|---|
| `season_clubs.c` 218, 953 | the divisions and clubs of the moves of a start season | same names only |
| `season_clubs.c` 579 to 1432 | closed clubs, reserve sides, plain names, the zones of Argentina | same names only |
| `season_change.c` 428 `season_change_data_name` | competitions, for `season_comps.c` 305, 316, 847, `season_cup_engine.c` 366, `season_cup_forms_game.c` 480, `season_history.c` 320, `season_uefa.c` 921, `season_bra_champ.c` 235, `season_bra_states.c` 146 and 189, `season_names.c` 295, `original_faults.c` 895 | same names only; no new competition whose record was not found |
| `season_comps.c` 865, 870 | the records that the season code adds, at a load | same names only |
| `season_history.c` 154 to 222 | clubs and competitions of the history rows of a new game | worked: it runs before the language names |
| `season_history.c` 466, 902 to 934 | the title holders of a start season | same names only |
| `season_con_champ.c`, `season_club_chain_game.c`, `season_club_cups.c`, `season_cup_engine.c`, `season_cup_groups.c`, `season_tur_groups.c`, `season_spa_groups.c` | clubs of the real fields and groups of cups | same names only |
| `season_uefa_super_cup.c` 63, 91 | stadium and city of the real finals | same names only |
| `season_kind_club_world.c` 476 | the host nation | same names only |
| `season_bra_states.c` 202, `season_bra_third.c` 258, 260 | club and city, for the state of a Brazilian club | same names only |
| `season_mls.c` 224, 686 | the clubs of the conferences and the Canadian clubs | same names only |
| `season_sizes_arg.c`, `season_sizes_arg_second.c`, `season_arg_stages.c`, `season_divisions.c` 816 to 825 | zones and places of Argentina, clubs of the Portuguese series | same names only |
| `season_bel_second.c`, `season_bel_third.c`, `season_cro_second.c`, `season_den_groups.c`, `season_den_second.c`, `season_esp_second.c`, `season_fin_second.c`, `season_fra_second.c`, `season_ger_second.c`, `season_gre_second.c`, `season_ire_second.c`, `season_ita_second.c`, `season_ned_second.c`, `season_nor_second.c`, `season_pol_second.c`, `season_rus_second.c`, `season_sco_pyramid.c`, `season_swe_second.c`, `swe_second_groups.c` | reserve sides ("Bayern Munich Amateure") and their first teams | a side whose own name is translated in one of the two only |
| `season_closed_step.c` 67, `season_sizes.c` 1544 to 1715, 2155 | closed clubs, clubs of a division | same names only |
| `season_nl_table.c` | Serbia of the Nations League: the row of `eng.lng` is "Yugoslavia" (C466) | not found in French, German, Danish, Dutch, Portuguese, Swedish |

The nation and the club of a real new player (`real_players.c`) are the work of F158, with the names of the nations.

## On the live version (`claude/competitions-any-language-live`)

It needs nothing of the branch of the nations' names (F156, F158, F159). Without that branch the nations of a season keep their old names there (German "Jugoslawien", "FJR Mazedonien") and Kazakhstan does not join UEFA by the season code. The draw of the Nations League of 2024/25 is the same in English, German and Portuguese. The commit "A league's dates at the end of the heap are read" (main's 006800c2) is part of it: without it a new English career of 2005 with every league stops at the box "usa_mls..cpp 95", and one of 2024 has 20 clubs in Argentina's first division. A career with those 20 clubs is not changed by a load, and has its 30 clubs from its next season, in January 2026.

Places that need nothing: the nations have functions of their own (`season_lng.c`, F156); `season_records.c`, `season_dates.c` and `season_careers.c` read the files of the data, which are English; the key records are the original's own look-up.

## The start date

The original starts a career on the date of the main nation, which the language gives (0x830520): 29 June 2024 in German, 13 July in English, 16 March 2025 in Norwegian. The cups of the weeks between are further on in one of the two games, so their clubs, draws and substitutes differ. That is no fault, and the live engine does the same. Two cases that the check met:

- Copa America 2001: when the groups are over, `goldcup.cpp` gives a place more, to a best third (0x5e1b27). A career that starts on 30 June has 2, one that starts on 14 July 3.
- Copa Merconorte 2001: the constructor sets no clubs (0x4c17c1), and a career that starts in August has them drawn.

## Careers that run

- **Begun with the wrong leagues.** Such a career keeps its leagues. Nothing repairs it. A German career of 2024 made by the live engine, played on 420 days by the new one: no box, saved. Italy changes its season 60 days late (day 230, "not complete") in the new engine and in the live one, for its Serie C has the clubs of the data and not those that its play-off is made for (inference from the log). Careers begun in English do not have that.
- **The way round for a player on the live engine** (begin in English, save, load in German) gives the right leagues of the first season only. At the season change the engine looks for new competitions again: `new_bra_norte`, `new_bra_nordeste`, `new_bra_centro` and the UEFA Nations League were not made. With this fix they are.
- **English.** A save played on 420 days, past a season change, is the same to the byte with and without the fix.

## The check

`tests/seasons/start_language_run.py`: a new career with every league for each start season in the ten languages, against the English one. It sees the start of a career only. An English career of 100 days or more, with the engines before and after, is the test for a change of a table: the order of the rows in `season_nl_table.c` decides the fixtures, and three days did not show it (C466).
