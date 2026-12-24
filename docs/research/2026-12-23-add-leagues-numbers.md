# Adding leagues: every number that must change (23 December 2026)

Annex to the stage 2 design. A new save gets the added clubs and people after the career's own, so a club's or person's
number (row) can move, and a row copied from the donor save can hold numbers that mean something in the donor only.
Original: `cm0102.exe`, virtual addresses, read in the code. Tools: `tools/research/merge_leagues/`.

Every call that writes a save is listed at the end, 715 in all, each with what it holds. The list is printed from the tools
(`python3 tools/research/merge_leagues/save_sites.py`), so the page and the tool cannot differ.

## Can the national teams keep their numbers? No

The national teams, two for each nation, are the last rows of the club table, and the game works out their place from the number of clubs:

- `database_get_national_team` 0x53b3d0: row = nation number − 2 × nations ([0xae2350]) + clubs ([0xae235c]) (0x53b4c2 to 0x53b4e0).
- `database_is_national_team` 0x53b900: one of the last 2 × nations rows. Clubs added after them would be "national teams".
- 104 functions do the same sum (club count and nation count within eight instructions of each other).

Empty rows as padding would only help careers that were made with them. So all of them move by the number of clubs added.
The numbers of the career's own clubs and people stay, but for the human manager's row, which must be the last person.
Their count is the career's own: 426 in the 2001 data, 428 in that of 2012, 462 in those of 2021 and 2026.

## How the places are found

Nothing is searched for, and no file number of a competition is used (it differs between data sets).

1. **Pointers.** Most of the game's tables hold a pointer in memory and write the number at the save. The engine saves the same
   career once more with each national team's number raised by 1000 just before the write. Every place that differs is one of
   these, whatever part it is in; a difference that is not a national team stops the tool. Done for each career, not from a list.
2. **Plain numbers.** The engine writes a map beside the save (`RECOMP_SAVE_MAP=1`, `src/recomp_rt/win/leagues_run.c`): for each
   part, the address after the call that wrote it, the bytes of a row, the count of rows. A number is read only where a call of
   the list below wrote it, in the columns named there. A call that is not in the list, rows of another size, or a part that the list does
   not name stop the tool, and the career is refused.
3. **What is left.** `national_ids.py --left` counts, for every column of every call, the values that look like a national team
   and that neither way moves, against the ranges beside them, in 15 careers of 2001 to 2026. Each column it listed was
   looked at and none is a team (money, attendances, a match's own number; `COUNTED` in the tool); now it lists none.
4. **Memory.** A test build of the engine leaves a gap after each block of memory and reports a write into it
   (`heap_check.patch`). It found the season's figures and the fines table, in runs that had ended "ok".

`national_ids.py <career> <map> <new> <map>` then compares the two saves, place by place.

"No team" in the list says one of two things: the code was read (a reason or an address), or only the rows were counted ("rows
seen"). 551 of the 715 calls wrote something in the 11 careers, and 21 more in a game with every league; the other 143 are marked by their code or by the same rows
seen from a second call. **The list is as good as that**: a call that is wrongly marked and that no career reached would not be noticed by the tool.

A competition that the season gave another name is in the save under its old name too. The game makes the file's name from the
present name and number of the record, at the save and at the load (0x687b38 to 0x687bae, 0x51fc28 to 0x51fc99), so the old file is
never read again and stays as it is.

Known limit: in some kinds of news one slot is a team or something else (0x1b, 0xfa8, 0xbd0, 0x3e9). Those are left alone,
so an old item of these kinds can name another national team. It is text only.

## Row numbers and places in files, copied with a donor's row

`check_lists.py <save>` fails if one is out of its table or file, or if two owners share one. Plain careers pass it. All
nine new saves of the earlier prototype that were checked failed it, those that had played well too.

| Field | Used at | In a new row |
|---|---|---|
| `player stats.dat`, 39 bytes, +0 to +20: six rows of the season's figures | 0x7c3920 | −1 |
| the same, +24 +28: past seasons, `player stats history.tmp` | 0x7bfeaa, 0x7c614d | −1 |
| `club history.dat`, 16 bytes: past leagues and cups | 0x44302f, 0x4431a2 | −1 |
| `club records.dat`, 106 bytes, +0 +4: its two rows of records; +8 +12: past seasons | 0x452710, 0x4528d0; 0x447fd2 | −1 |
| `staff records.dat`, 8 bytes for a person and for a club: history | 0x86dccc, 0x868f97 | −1 |
| `injury.dat`, 31 bytes, +14: the injury; +20 +24: past injuries | 0x62d432 | −1 |
| `discipline.dat`, 29 bytes: four bans; +20 +24: past bans | 0x555606, 0x55cc09 | −1 |
| `general.dat`, 79 bytes for a person, +0: the contract | 0x4db5c0 | the new contract row |
| `finance.dat`, 359 bytes, +8: its own number | 0x59b427 | the new number |
| `general.dat`, 4 bytes at the end: teams by reputation | 0x82e99d | sorted in |
| `fine.dat`: the clubs' table comes after the list of fines | 0x5a5180, 0x5a53d0 | placed after the list |

The job lists of `man_conf.dat` stand after the clubs' rows, so in the new save they start 73 bytes later for each added
club. The builder missed that until a career of November 2005 had such rows (29); it now stops on any number that is not the
one expected. A load also draws the groups of Turkey's third tier again (club +0x60, 33 to 37): `tur_first_assign_third_tier_groups`
0x8fe580, called at 0x8fe062, and with the seasons' rules `prepare()` of `src/recomp_rt/win/season_tur_groups.c`.

## Numbers of the seasons' own clubs and grounds

`index.dat` gives each club its row in the name tables (`eng.lng` and nine more; header of 8 counts, then 79 bytes a club,
`src/recomp_rt/win/season_lng.c`). Rows of the database (13,214 clubs, 8,917 grounds) are the same in every game. The clubs and
grounds that the season rules add stand after them, in an order that changes with the start season, so a donor's number is
looked up by name (`savio.club_numbers`), or by the two clubs beside it when the name changed too (Queensland Roar, now
Brisbane Roar). A club that the career's tables lack gets a new row after the national teams' (`savio.add_names`). That count is
not compared at a load: a game has a list of its rows, [0xae23fc] (0x533ecb). `check_places.py` compares names and grounds.

## What each manager knows of a player

`fog.dat`: on or off, then for each of 16 managers a number and a table (row of the manager, 9 bytes a person: level and date;
0x5afad0, 0x5b0170). The career's table gets a row for each added person, level 0 on today's date; the game's daily update
0x5b0260 raises it. A donor made without a manager has no table (the load stops at 0x5b0148). `check_masking.py`.

## The list: calls that write a team as a plain number

| Address | Bytes a row | A team as a plain number at | What |
|---|---|---|---|
| 0x417794 | 14 | +4 | award shortlists (0x4178a0) |
| 0x418e3b | 17 | +4 | absences |
| 0x452220 | 907 | +35, +39, +70, +74, +105, +109, +142, +146, +173, +177, +204, +208, +235, +239, +266, +270, +456, +460, +684, +688, +747, +751, +815, +856 | club records, this season |
| 0x4523c2 | 907 | +35, +39, +70, +74, +105, +109, +142, +146, +173, +177, +204, +208, +235, +239, +266, +270, +456, +460, +684, +688, +747, +751, +815, +856 | club records, all time |
| 0x4ac681 | 118 | +0 | competition: season's teams |
| 0x4ac814 | 45 | +8 | competition: season's players |
| 0x4ac921 | 617 | +1, +15, +23, +31, +58, +62, +93, +97, +134, +138, +165, +169, +199, +223, +247, +271, +300, +348, +352, +387, +422, +453, +485, +540, +544, +603, +607 | competition: records of the season |
| 0x4ac9aa | 617 | +1, +15, +23, +31, +58, +62, +93, +97, +134, +138, +165, +169, +199, +223, +247, +271, +300, +348, +352, +387, +422, +453, +485, +540, +544, +603, +607 | competition: records of all time |
| 0x4ace12 | 28 | +0 | competition: runs carried over |
| 0x4dc4a7 | 21 | +8 | contract talks (0x4ca191) |
| 0x4dc54f | 80 | +4 | contracts |
| 0x4dc718 | 111 | +4 | contract offers |
| 0x4dc7f2 | 111 | +4 | contract offers |
| 0x569d0e | 17 | +4 | disputes (0x56a030) |
| 0x57c5e9 | 5 | +0 | European finals: seeds |
| 0x5804d6 | 79 | +12, +16 | European qualifying: kept results |
| 0x59b427 | 359 | +8 | finances: the row's own team |
| 0x5ac1ac | 79 | +12, +16 | fixtures |
| 0x5ac1ec | 79 | +12, +16 | fixtures |
| 0x5ac22d | 79 | +12, +16 | fixtures |
| 0x5af51e | 15 | +7, +11 | ties whose legs are looked at again (0x5ab6a5) |
| 0x5c976a | 20 | +8, +12, +16 | friendlies asked for |
| 0x62b456 | 48 | +18, +22 | injuries: the match (0x631dcd, 0x631de1) |
| 0x62b5d3 | 17 | +9 | illnesses: the club (0x62e98d) |
| 0x68ebc2 | 38 | +14 | board: vacancies |
| 0x68ecc7 | 6 | +2 | board: departures (0x69b650) |
| 0x68eed1 | 4 | +0 | board: ultimatums |
| 0x72af94 | 12 | +0, +4 | match stats, this season |
| 0x72b6e2 | 25 | +4 | media: outbursts (0x733a60) |
| 0x72b779 | 23 | +12 | media |
| 0x776d60 | 18 | +0 | national teams: qualified |
| 0x787dd8 | 223 | by the row's kind | news, slots by kind |
| 0x7ad91f | 26 | +4 | retirements |
| 0x7b26a9 | 4 | +0 | scouts: the club to watch (0x7b3e20) |
| 0x7b2b6e | 20904 | +0, +14, +55, +96, +137, +178, +219, +260, +301, +342, +383, +432, +473, +514, +555, +596, +637, +678, +719, +760, +801, +850, +891, +932, +973, +1014, +1055, +1096, +1137, +1178 and so on, 501 in all | scouts: the report on it, and the other team of each match (0x7bd322, 0x7bd5f3) |
| 0x7f81b8 | 17 | +0 | scout requests |
| 0x82e99d | 4 | +0 | all teams, the best reputation first |
| 0x83b3df | 8 | +4 | shortlists |
| 0x84c737 | 68 | +4, +8, +12, +16, +20, +24, +28, +32, +36, +40, +44, +48, +52, +56, +60, +64 | simulated leagues |
| 0x87004b | 210 | +74, +94, +114 | managers: spells (0x86fc5f, 0x869c5b, 0x869bdd) |
| 0x8af8dd | 517 | +16, +41, +66, +91, +116, +141, +166, +191, +216, +241, +266, +291, +316, +341, +366, +391, +416, +441 | team of the year |
| 0x8bdab5 | 37 | +16, +20 | past transfers |
| 0x8bdc8a | 13 | +4, +8 | sell-on clauses |
| 0x8bdd42 | 13 | +1, +5 | fee instalments |
| 0x8bddf0 | 13 | +9 | appearance money |
| 0x8bde9e | 13 | +9 | international appearance money |
| 0x8be22e | 80 | +4 | contracts of transfers to come |
| 0x8e5b4d | 65 | +8 | transfer offers |
| 0x91af59 | 79 | +12, +16 | World Cup qualifying: kept results |
| 0x92f169 | 5 | +0 | World Cup: seeds |

| Part that a save copies from a file | Bytes a row, from | A team as a plain number at |
|---|---|---|
| comp records history.tmp | 623, 0 | +3, +17, +25, +33, +60, +64, +95, +99, +136, +140, +167, +171, +201, +225, +249, +273, +302, +350, +354, +389, +424, +455, +487, +542, +546, +605, +609 |
| club records history.tmp | 913, 0 | +37, +41, +72, +76, +107, +111, +144, +148, +175, +179, +206, +210, +237, +241, +268, +272, +458, +462, +686, +690, +749, +753, +817, +858 |
| past_team_awards.tmp | 521, 0 | +16, +41, +66, +91, +116, +141, +166, +191, +216, +241, +266, +291, +316, +341, +366, +391, +416, +441 |
| past_year_awards.tmp | 78, 0 | +22, +46, +70 |
| match_stats_matches.tmp | 3450, 0 | +0, +4 |
| staff history.tmp | 57, 0 | by the row's kind |
| injury_history.tmp | 48, 0 | +18, +22 |
| fixtures_*.tmp | 79, 4 | +12, +16 |
| transfers_*.tmp | 37, 0 | +16, +20 |
| club league history.tmp |  | none |
| club cup history.tmp |  | none |
| club history.tmp |  | none |
| ban_history.tmp |  | none |
| player stats history.tmp |  | none |
| human events*.tmp |  | none |
| computer events*.tmp |  | none |
| bosman_season.dat |  | none |
| bosman_rules.dat |  | none |
| *.lng |  | none |
| Friendly Cup_*.tmp |  | none |
| Friendly League_*.tmp |  | none |

A team as a pointer:

| Address | Function | Why |
|---|---|---|
| 0x521496 | Cup::save_cup_to_disk | columns +0 |
| 0x5240bd | Cup_Stage::save_to_file | columns +0 |
| 0x54e5f2 | db_files_write_clubs | columns +0, +179, +183, +187 |
| 0x54e619 | db_files_write_clubs | the rows of 0x54e5f2 in one block |
| 0x54e73f | db_files_write_staff | columns +36 |
| 0x54e763 | db_files_write_staff | the rows of 0x54e73f in one block |
| 0x54fd1f | db_files_write_staff_extra | columns +4, +16, +20, +24 |
| 0x54fd43 | db_files_write_staff_extra | the rows of 0x54fd1f in one block |
| 0x55033f | db_files_write_comp_history | columns +10, +14, +18, +22 |
| 0x550363 | db_files_write_comp_history | the rows of 0x55033f in one block |
| 0x5c990a | Friendly::save_to_temp_file | friendly matches: +16, +20 (0x5c7060) |
| 0x5c9b9f | Friendly::save_to_temp_file | the club (0x5c9baf) |
| 0x5c9d42 | Friendly::save_to_temp_file | open dates a club asks for: ten rows of 25 bytes (0x5c9cf8) |
| 0x689704 | League::save_to_temp_file | columns +0 |
| 0x689745 | League::save_to_temp_file | columns +0 |
| 0x689a56 | League::save_to_temp_file | columns +0 |
| 0x68cd9a | League_Stage::save_to_file | columns +0 |
| 0x68cdda | League_Stage::save_to_file | columns +0 |
| 0x91117b | WcAfricanCup::save_extra_data | columns +0 |
| 0x91447b | WcAsiaLeague::save_extra_data | columns +0 |
| 0x917d5d | WcConcacafCup::save_extra_data | columns +0 |
| 0x91b159 | WcEuropeLeague::save_extra_data | columns +0 |

No team:

| Address | Function | Why |
|---|---|---|
| 0x417740 | AWARD_SHORTLIST::save | 11 rows seen |
| 0x4177e0 | AWARD_SHORTLIST::save | 176 rows seen |
| 0x417828 | AWARD_SHORTLIST::save | 11 rows seen |
| 0x418a5d | AWOL::save | 11 rows seen |
| 0x418af0 | AWOL::save | 373,523 rows seen |
| 0x418b8d | AWOL::save | 11 rows seen |
| 0x418bf4 | AWOL::save | 2 rows seen |
| 0x418c27 | AWOL::save | 11 rows seen |
| 0x418cf8 | AWOL::save | 775 rows seen |
| 0x418d2c | AWOL::save | 11 rows seen |
| 0x420ea9 | BelSecond::save_extra_data | 1 rows seen |
| 0x420eba | BelSecond::save_extra_data | 1 rows seen |
| 0x420ecb | BelSecond::save_extra_data | 1 rows seen |
| 0x420edc | BelSecond::save_extra_data | 2 rows seen |
| 0x424299 | BelThird::save_extra_data | 2 rows seen |
| 0x4242aa | BelThird::save_extra_data | 2 rows seen |
| 0x4242bb | BelThird::save_extra_data | 2 rows seen |
| 0x4242cc | BelThird::save_extra_data | 4 rows seen |
| 0x444066 | Club_History::save | 11 rows seen |
| 0x4440ee | Club_History::save | 42,506 rows seen |
| 0x452106 | Club_Records::save_fragment_452070 | 11 rows seen |
| 0x45218d | Club_Records::save_fragment_452070 | 11 rows seen |
| 0x4522a8 | Club_Records::save_fragment_452070 | 11 rows seen |
| 0x45232f | Club_Records::save_fragment_452070 | 11 rows seen |
| 0x45244a | Club_Records::save_fragment_452070 | 11 rows seen |
| 0x4524d2 | Club_Records::save_fragment_452070 | 42,506 rows seen |
| 0x45255a | Club_Records::save_fragment_452070 | 11 rows seen |
| 0x4525e1 | Club_Records::save_fragment_452070 | 11 rows seen |
| 0x452671 | Club_Records::save_fragment_452070 | a list of six bytes, no reader turns one into a team |
| 0x4ac572 | Comp_Stats::save | 485 rows seen |
| 0x4ac5f5 | Comp_Stats::save | 485 rows seen |
| 0x4ac705 | Comp_Stats::save | 485 rows seen |
| 0x4ac788 | Comp_Stats::save | 485 rows seen |
| 0x4ac89b | Comp_Stats::save | 485 rows seen |
| 0x4aca30 | Comp_Stats::save | 485 rows seen |
| 0x4acab6 | Comp_Stats::save | 485 rows seen |
| 0x4acb3c | Comp_Stats::save | 485 rows seen |
| 0x4acbc2 | Comp_Stats::save | 485 rows seen |
| 0x4acc48 | Comp_Stats::save | 485 rows seen |
| 0x4accf1 | Comp_Stats::save | 485 rows seen |
| 0x4acd78 | Comp_Stats::save | 485 rows seen |
| 0x4c6be5 | ConmebolSeeding::save_to_temp_file | 11 rows seen |
| 0x4c6c2d | ConmebolSeeding::save_to_temp_file | 121 rows seen |
| 0x4c6c77 | ConmebolSeeding::save_to_temp_file | 11 rows seen |
| 0x4c6cbd | ConmebolSeeding::save_to_temp_file | 11 rows seen |
| 0x4dc450 | CONTRACT_MANAGER::save_to_disk | 11 rows seen |
| 0x4dc4fa | CONTRACT_MANAGER::save_to_disk | 11 rows seen |
| 0x4dc5a1 | CONTRACT_MANAGER::save_to_disk | 11 rows seen |
| 0x4dc5f8 | CONTRACT_MANAGER::save_to_disk | 30,683 rows seen |
| 0x4dc64a | CONTRACT_MANAGER::save_to_disk | 11 rows seen |
| 0x4dc6b0 | CONTRACT_MANAGER::save_to_disk | 11 rows seen |
| 0x4dc78b | CONTRACT_MANAGER::save_to_disk | 11 rows seen |
| 0x4dc81d | CONTRACT_MANAGER::save_to_disk | 11 rows seen |
| 0x52122d | Cup::save_cup_to_disk | 209 rows seen |
| 0x52123c | Cup::save_cup_to_disk | 209 rows seen |
| 0x521266 | Cup::save_cup_to_disk | 209 rows seen |
| 0x521274 | Cup::save_cup_to_disk | 209 rows seen |
| 0x521282 | Cup::save_cup_to_disk | 209 rows seen |
| 0x521290 | Cup::save_cup_to_disk | 209 rows seen |
| 0x5212a1 | Cup::save_cup_to_disk | 209 rows seen |
| 0x5212af | Cup::save_cup_to_disk | 209 rows seen |
| 0x5212bd | Cup::save_cup_to_disk | 209 rows seen |
| 0x5212cb | Cup::save_cup_to_disk | 209 rows seen |
| 0x5212dc | Cup::save_cup_to_disk | 209 rows seen |
| 0x5212ed | Cup::save_cup_to_disk | 209 rows seen |
| 0x5212fb | Cup::save_cup_to_disk | 209 rows seen |
| 0x521309 | Cup::save_cup_to_disk | 209 rows seen |
| 0x52131a | Cup::save_cup_to_disk | 209 rows seen |
| 0x52132b | Cup::save_cup_to_disk | 209 rows seen |
| 0x52133c | Cup::save_cup_to_disk | 209 rows seen |
| 0x52134a | Cup::save_cup_to_disk | 209 rows seen |
| 0x52135b | Cup::save_cup_to_disk | 209 rows seen |
| 0x521369 | Cup::save_cup_to_disk | 209 rows seen |
| 0x521377 | Cup::save_cup_to_disk | 209 rows seen |
| 0x521385 | Cup::save_cup_to_disk | 209 rows seen |
| 0x521396 | Cup::save_cup_to_disk | 209 rows seen |
| 0x5213ad | Cup::save_cup_to_disk | dates of a round |
| 0x5213c2 | Cup::save_cup_to_disk | 209 rows seen |
| 0x521436 | Cup::save_cup_to_disk | one number of a cup |
| 0x52144d | Cup::save_cup_to_disk | 722 rows seen |
| 0x521523 | Cup::save_cup_to_disk | 722 rows seen |
| 0x521540 | Cup::save_cup_to_disk | 209 rows seen |
| 0x52154e | Cup::save_cup_to_disk | 209 rows seen |
| 0x52155c | Cup::save_cup_to_disk | 209 rows seen |
| 0x52157f | Cup::save_cup_to_disk | 322 rows seen |
| 0x52159e | Cup::save_cup_to_disk | 33 rows seen |
| 0x5215b2 | Cup::save_cup_to_disk | 33 rows seen |
| 0x5215e0 | Cup::save_cup_to_disk | 94 rows seen |
| 0x52161e | Cup::save_cup_to_disk | 289 rows seen |
| 0x521635 | Cup::save_cup_to_disk | 289 rows seen |
| 0x52165e | Cup::save_cup_to_disk | 209 rows seen |
| 0x52166c | Cup::save_cup_to_disk | 209 rows seen |
| 0x5216b1 | Cup::save_cup_to_disk | 2,938 rows seen |
| 0x523f03 | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f11 | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f1f | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f2d | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f41 | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f4f | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f5d | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f6b | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f7f | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f90 | Cup_Stage::save_to_file | 68 rows seen |
| 0x523f9e | Cup_Stage::save_to_file | 68 rows seen |
| 0x523fac | Cup_Stage::save_to_file | 68 rows seen |
| 0x523fbd | Cup_Stage::save_to_file | 68 rows seen |
| 0x523fcb | Cup_Stage::save_to_file | 68 rows seen |
| 0x523fd9 | Cup_Stage::save_to_file | 68 rows seen |
| 0x523fee | Cup_Stage::save_to_file | 68 rows seen |
| 0x524062 | Cup_Stage::save_to_file | one number of a stage |
| 0x524079 | Cup_Stage::save_to_file | 159 rows seen |
| 0x52414d | Cup_Stage::save_to_file | 159 rows seen |
| 0x531349 | save_database | 11 rows seen |
| 0x53135b | save_database | 11 rows seen |
| 0x531370 | save_database | 242 rows seen |
| 0x531377 | save_database | index.dat: see the names |
| 0x531389 | save_database | index.dat: see the names |
| 0x53139e | save_database | index.dat: see the names |
| 0x531418 | save_database | 11 rows seen |
| 0x531430 | save_database | 11 rows seen |
| 0x53143c | save_database | index.dat: see the names |
| 0x531454 | save_database | index.dat: see the names |
| 0x53147b | save_database | 11 rows seen |
| 0x53148d | save_database | 11 rows seen |
| 0x5314aa | save_database | index.dat: see the names |
| 0x5314bc | save_database | index.dat: see the names |
| 0x5314d4 | save_database | 11 rows seen |
| 0x5314f6 | save_database | index.dat: see the names |
| 0x54d702 | db_files_write_continents | 66 rows seen |
| 0x54d729 | db_files_write_continents | the same rows as its other call |
| 0x54d862 | db_files_write_nations | 2,399 rows seen |
| 0x54d889 | db_files_write_nations | the same rows as its other call |
| 0x54d9bf | db_files_write_cities | 76,851 rows seen |
| 0x54d9e3 | db_files_write_cities | the same rows as its other call |
| 0x54db0f | db_files_write_stadiums | 103,294 rows seen |
| 0x54db33 | db_files_write_stadiums | the same rows as its other call |
| 0x54efef | db_files_write_players | 95,844 rows seen |
| 0x54f013 | db_files_write_players | the same rows as its other call |
| 0x54fbcf | db_files_write_non_players | 280,519 rows seen |
| 0x54fbf3 | db_files_write_non_players | the same rows as its other call |
| 0x54fe6f | db_files_write_staff_history | the same rows as its other call |
| 0x54fe93 | db_files_write_staff_history | the same rows as its other call |
| 0x5501ef | db_files_write_comps | 6,790 rows seen |
| 0x550213 | db_files_write_comps | the same rows as its other call |
| 0x55048f | db_files_write_staff_comps | 5,973 rows seen |
| 0x5504b3 | db_files_write_staff_comps | the same rows as its other call |
| 0x5506cf | db_files_write_officials | 15,487 rows seen |
| 0x5506f3 | db_files_write_officials | the same rows as its other call |
| 0x55081f | db_files_write_records_0x3a | 374 rows seen |
| 0x550843 | db_files_write_records_0x3a | the same rows as its other call |
| 0x55096f | db_files_write_or_read_records_0x3c | 2,139,442 rows seen |
| 0x550993 | db_files_write_or_read_records_0x3c | the same rows as its other call |
| 0x555eac | Discipline::save | 373,523 rows seen |
| 0x555f5e | Discipline::save | 11 rows seen |
| 0x555fb5 | Discipline::save | 265 rows seen |
| 0x556003 | Discipline::save | 11 rows seen |
| 0x55605a | Discipline::save | 32 rows seen |
| 0x5560f4 | Discipline::save | 11 rows seen |
| 0x556180 | Discipline::save | held bans of a player on loan (0x5564a4) |
| 0x569bbd | DISPUTE::save | 11 rows seen |
| 0x569c50 | DISPUTE::save | 373,523 rows seen |
| 0x569cab | DISPUTE::save | 11 rows seen |
| 0x5708b9 | EngFaCup::save_extra_data | 11 rows seen |
| 0x5708ca | EngFaCup::save_extra_data | 11 rows seen |
| 0x5708db | EngFaCup::save_extra_data | 11 rows seen |
| 0x57c5fa | EuroChamp::save_extra_data | 11 rows seen |
| 0x57c60b | EuroChamp::save_extra_data | 11 rows seen |
| 0x58047c | EuroChampQual::save_extra_data | a count |
| 0x580586 | EuroChampQual::save_extra_data | 15 rows seen |
| 0x580616 | EuroChampQual::save_extra_data | 15 rows seen |
| 0x58065f | EuroChampQual::save_extra_data | 15 rows seen |
| 0x58db56 | FIFA_RANKINGS::save_dat | 2,399 rows seen |
| 0x58dbb3 | FIFA_RANKINGS::save_dat | 2,399 rows seen |
| 0x58dbda | FIFA_RANKINGS::save_dat | 7,942 rows seen |
| 0x58dc0b | FIFA_RANKINGS::save_dat | 11 rows seen |
| 0x58dcbb | FIFA_RANKINGS::save_dat | 11 rows seen |
| 0x594fe5 | FinFirst::save_extra_data | four numbers of a Finnish division |
| 0x5a54b6 | Fine::save | 11 rows seen |
| 0x5a5519 | Fine::save | 557 rows seen |
| 0x5a5542 | Fine::save | 11 rows seen |
| 0x5a563a | Fine::save | 42,506 rows seen |
| 0x5a5696 | Fine::save | 11 rows seen |
| 0x5a56fb | Fine::save | a person and a date (0x5a5f23) |
| 0x5ac130 | FIXTURE_MANAGER::save_fixtures | a count |
| 0x5ac2c8 | FIXTURE_MANAGER::save_fixtures | 11 rows seen |
| 0x5af0fb | fix_man_save_club_dates | 42,506 rows seen |
| 0x5af4f2 | fix_man_save_fixture_leg_checks | a count |
| 0x5afb84 | FOG_OF_WAR::save | 11 rows seen |
| 0x5afbfb | FOG_OF_WAR::save | 11 rows seen |
| 0x5afc1b | FOG_OF_WAR::save | 165 rows seen |
| 0x5b0199 | FOG_OF_WAR_MAP::save | 11 rows seen |
| 0x5b01e4 | FOG_OF_WAR_MAP::save | 373,523 rows seen |
| 0x5c9706 | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c9717 | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c9728 | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c9739 | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c974d | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c97bd | Friendly::save_to_temp_file | 1,397 rows seen |
| 0x5c9855 | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c99a6 | Friendly::save_to_temp_file | a count |
| 0x5c9a05 | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c9a7f | Friendly::save_to_temp_file | one byte |
| 0x5c9aa8 | Friendly::save_to_temp_file | a count |
| 0x5c9b07 | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c9b94 | Friendly::save_to_temp_file | a date |
| 0x5c9bf0 | Friendly::save_to_temp_file | a count |
| 0x5c9c51 | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c9e57 | Friendly::save_to_temp_file | a count |
| 0x5c9eaf | Friendly::save_to_temp_file | 11 rows seen |
| 0x5c9f14 | Friendly::save_to_temp_file | 2,399 rows seen |
| 0x5c9f48 | Friendly::save_to_temp_file | 8,118 rows seen |
| 0x5e9fca | GreCup::save_extra_data | 8 rows seen |
| 0x5ea00a | GreCup::save_extra_data | 268 rows seen |
| 0x5f508a | HolCup::save_extra_data | 1 rows seen |
| 0x5f50ce | HolCup::save_extra_data | 86 rows seen |
| 0x5f75c9 | HolFirst::save_extra_data | 1 rows seen |
| 0x5f75da | HolFirst::save_extra_data | 1 rows seen |
| 0x5f75eb | HolFirst::save_extra_data | 1 rows seen |
| 0x5f75fc | HolFirst::save_extra_data | 1 rows seen |
| 0x5fb3c4 | HostCountry::save_temp_file | 11 rows seen |
| 0x5fb3d3 | HostCountry::save_temp_file | 2,166 rows seen |
| 0x5ffabb | HUMAN_MANAGER::save | 11 rows seen |
| 0x5ffb5d | HUMAN_MANAGER::save | 352 rows seen |
| 0x5ffb75 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffb8d | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffba5 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffbc0 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffbd8 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffbf0 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffc08 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffc23 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffc3b | HUMAN_MANAGER::save | 8,800 rows seen |
| 0x5ffc53 | HUMAN_MANAGER::save | 8,800 rows seen |
| 0x5ffc6b | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffc86 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffc9e | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffcb9 | HUMAN_MANAGER::save | 45,760 rows seen |
| 0x5ffcd4 | HUMAN_MANAGER::save | 183,040 rows seen |
| 0x5ffcf2 | HUMAN_MANAGER::save | 45,760 rows seen |
| 0x5ffd0d | HUMAN_MANAGER::save | 183,040 rows seen |
| 0x5ffd28 | HUMAN_MANAGER::save | 45,760 rows seen |
| 0x5ffd40 | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffd5b | HUMAN_MANAGER::save | 880 rows seen |
| 0x5ffd73 | HUMAN_MANAGER::save | 2,816 rows seen |
| 0x5ffd8b | HUMAN_MANAGER::save | 176 rows seen |
| 0x5ffda9 | HUMAN_MANAGER::save | nicknames, a person and a text (0x6002f4) |
| 0x5ffdd2 | HUMAN_MANAGER::save | 11 rows seen |
| 0x5ffe61 | HUMAN_MANAGER::save | 11 rows seen |
| 0x5fff00 | HUMAN_MANAGER::save | 528 rows seen |
| 0x62b378 | Injury::save | 373,523 rows seen |
| 0x62b409 | Injury::save | 11 rows seen |
| 0x62b4a3 | Injury::save | 11 rows seen |
| 0x62b4f4 | Injury::save | return news of a player (0x62e1b5) |
| 0x62b53e | Injury::save | 11 rows seen |
| 0x62b675 | Injury::save | 11 rows seen |
| 0x62b71a | Injury::save | a knock in a match: a person (0x62be90) |
| 0x633f65 | IntertotoCup::save_extra_data | 11 rows seen |
| 0x63acc5 | IrePrm::save_extra_data | 10 rows seen |
| 0x689304 | League::save_to_temp_file | 277 rows seen |
| 0x689313 | League::save_to_temp_file | 277 rows seen |
| 0x689340 | League::save_to_temp_file | 277 rows seen |
| 0x689351 | League::save_to_temp_file | 277 rows seen |
| 0x689362 | League::save_to_temp_file | 277 rows seen |
| 0x689370 | League::save_to_temp_file | 277 rows seen |
| 0x689384 | League::save_to_temp_file | 277 rows seen |
| 0x689395 | League::save_to_temp_file | 277 rows seen |
| 0x6893a6 | League::save_to_temp_file | 277 rows seen |
| 0x6893b4 | League::save_to_temp_file | 277 rows seen |
| 0x6893c5 | League::save_to_temp_file | 277 rows seen |
| 0x6893d3 | League::save_to_temp_file | 277 rows seen |
| 0x6893e1 | League::save_to_temp_file | 277 rows seen |
| 0x6893ef | League::save_to_temp_file | 277 rows seen |
| 0x689400 | League::save_to_temp_file | 277 rows seen |
| 0x68940e | League::save_to_temp_file | 277 rows seen |
| 0x68941f | League::save_to_temp_file | 277 rows seen |
| 0x689430 | League::save_to_temp_file | 277 rows seen |
| 0x689441 | League::save_to_temp_file | 277 rows seen |
| 0x689452 | League::save_to_temp_file | 277 rows seen |
| 0x689460 | League::save_to_temp_file | 277 rows seen |
| 0x68946e | League::save_to_temp_file | 277 rows seen |
| 0x68947f | League::save_to_temp_file | 277 rows seen |
| 0x68948d | League::save_to_temp_file | 277 rows seen |
| 0x68949b | League::save_to_temp_file | 277 rows seen |
| 0x6894a9 | League::save_to_temp_file | 277 rows seen |
| 0x6894be | League::save_to_temp_file | 277 rows seen |
| 0x68952b | League::save_to_temp_file | one number of a league |
| 0x68953f | League::save_to_temp_file | 277 rows seen |
| 0x689550 | League::save_to_temp_file | 277 rows seen |
| 0x689561 | League::save_to_temp_file | 277 rows seen |
| 0x689572 | League::save_to_temp_file | 277 rows seen |
| 0x689586 | League::save_to_temp_file | 277 rows seen |
| 0x689597 | League::save_to_temp_file | 277 rows seen |
| 0x6895a8 | League::save_to_temp_file | 277 rows seen |
| 0x6895b9 | League::save_to_temp_file | 277 rows seen |
| 0x6895cd | League::save_to_temp_file | 277 rows seen |
| 0x6895db | League::save_to_temp_file | 277 rows seen |
| 0x6895e9 | League::save_to_temp_file | 277 rows seen |
| 0x6895fa | League::save_to_temp_file | 277 rows seen |
| 0x689610 | League::save_to_temp_file | 4,693 rows seen |
| 0x68961e | League::save_to_temp_file | 277 rows seen |
| 0x68962c | League::save_to_temp_file | 277 rows seen |
| 0x689643 | League::save_to_temp_file | 25 rows seen |
| 0x689713 | League::save_to_temp_file | 164 rows seen |
| 0x689780 | League::save_to_temp_file | 164 rows seen |
| 0x6897ce | League::save_to_temp_file | 2,235 rows seen |
| 0x6897f6 | League::save_to_temp_file | one number of a league |
| 0x6898e7 | League::save_to_temp_file | 277 rows seen |
| 0x6898f5 | League::save_to_temp_file | 277 rows seen |
| 0x689903 | League::save_to_temp_file | 277 rows seen |
| 0x689926 | League::save_to_temp_file | 279 rows seen |
| 0x689945 | League::save_to_temp_file | 35 rows seen |
| 0x689959 | League::save_to_temp_file | 35 rows seen |
| 0x689987 | League::save_to_temp_file | 65 rows seen |
| 0x6899c5 | League::save_to_temp_file | 244 rows seen |
| 0x6899dc | League::save_to_temp_file | 244 rows seen |
| 0x689a05 | League::save_to_temp_file | 277 rows seen |
| 0x689a13 | League::save_to_temp_file | 277 rows seen |
| 0x68ca90 | League_Stage::save_to_file | 533 rows seen |
| 0x68ca9e | League_Stage::save_to_file | 533 rows seen |
| 0x68caaf | League_Stage::save_to_file | 533 rows seen |
| 0x68cac0 | League_Stage::save_to_file | 533 rows seen |
| 0x68cad1 | League_Stage::save_to_file | 533 rows seen |
| 0x68cadf | League_Stage::save_to_file | 533 rows seen |
| 0x68caed | League_Stage::save_to_file | 533 rows seen |
| 0x68cafb | League_Stage::save_to_file | 533 rows seen |
| 0x68cb0c | League_Stage::save_to_file | 533 rows seen |
| 0x68cb1a | League_Stage::save_to_file | 533 rows seen |
| 0x68cb28 | League_Stage::save_to_file | 533 rows seen |
| 0x68cb36 | League_Stage::save_to_file | 533 rows seen |
| 0x68cb47 | League_Stage::save_to_file | 533 rows seen |
| 0x68cb5c | League_Stage::save_to_file | 533 rows seen |
| 0x68cbc9 | League_Stage::save_to_file | one number of a stage |
| 0x68cbdd | League_Stage::save_to_file | 533 rows seen |
| 0x68cbee | League_Stage::save_to_file | 533 rows seen |
| 0x68cbff | League_Stage::save_to_file | 533 rows seen |
| 0x68cc10 | League_Stage::save_to_file | 533 rows seen |
| 0x68cc24 | League_Stage::save_to_file | 533 rows seen |
| 0x68cc35 | League_Stage::save_to_file | 533 rows seen |
| 0x68cc46 | League_Stage::save_to_file | 533 rows seen |
| 0x68cc57 | League_Stage::save_to_file | 533 rows seen |
| 0x68cc6b | League_Stage::save_to_file | 533 rows seen |
| 0x68cc79 | League_Stage::save_to_file | 533 rows seen |
| 0x68cc87 | League_Stage::save_to_file | 533 rows seen |
| 0x68cc95 | League_Stage::save_to_file | 533 rows seen |
| 0x68ccac | League_Stage::save_to_file | 3,116 rows seen |
| 0x68ccba | League_Stage::save_to_file | 533 rows seen |
| 0x68ccc8 | League_Stage::save_to_file | 533 rows seen |
| 0x68cce0 | League_Stage::save_to_file | dates of a round |
| 0x68cda9 | League_Stage::save_to_file | 533 rows seen |
| 0x68ce2f | League_Stage::save_to_file | 527 rows seen |
| 0x68ce5c | League_Stage::save_to_file | 2,546 rows seen |
| 0x68ce83 | League_Stage::save_to_file | 6 rows seen |
| 0x68e9f8 | MANAGER_MANAGER::save_man_conf | 11 rows seen |
| 0x68eabd | MANAGER_MANAGER::save_man_conf | 42,506 rows seen |
| 0x68eb59 | MANAGER_MANAGER::save_man_conf | 11 rows seen |
| 0x68ebf6 | MANAGER_MANAGER::save_man_conf | 11 rows seen |
| 0x68ecfb | MANAGER_MANAGER::save_man_conf | 11 rows seen |
| 0x68edcc | MANAGER_MANAGER::save_man_conf | a list that nothing adds to (0x68dd4a, 0x68e6eb) |
| 0x68ee00 | MANAGER_MANAGER::save_man_conf | 11 rows seen |
| 0x68ef05 | MANAGER_MANAGER::save_man_conf | 11 rows seen |
| 0x68f012 | MANAGER_MANAGER::save_man_conf | a ban appeal: a person (0x6abe33) |
| 0x72af06 | Match_Stats::save | 11 rows seen |
| 0x72b023 | Match_Stats::save | 44 rows seen |
| 0x72b06f | Match_Stats::save | 11 rows seen |
| 0x72b0b8 | Match_Stats::save | 11 rows seen |
| 0x72b694 | Media::save_media_dat | 11 rows seen |
| 0x72b72f | Media::save_media_dat | 11 rows seen |
| 0x7664d9 | MiniCup::save_extra_data | 3 rows seen |
| 0x7664ea | MiniCup::save_extra_data | 3 rows seen |
| 0x766da5 | MiniLeague::save_extra_data | 2 rows seen |
| 0x76708f | MONTH_AWARD::save_to_disk | 2,028 rows seen |
| 0x7670da | MONTH_AWARD::save_to_disk | 169 rows seen |
| 0x767d80 | MONTH_RATINGS::save_to_disk | 21 rows seen |
| 0x767dcf | MONTH_RATINGS::save_to_disk | 12,163 rows seen |
| 0x767e1a | MONTH_RATINGS::save_to_disk | 21 rows seen |
| 0x767e62 | MONTH_RATINGS::save_to_disk | 21 rows seen |
| 0x76a3cd | NationAwards::save | 70 rows seen |
| 0x776aad | NationalTeams::save_dat | 2,399 rows seen |
| 0x776afe | NationalTeams::save_dat | 11 rows seen |
| 0x776b75 | NationalTeams::save_dat | 55,740 rows seen |
| 0x776bf3 | NationalTeams::save_dat | 11 rows seen |
| 0x776c6a | NationalTeams::save_dat | 55,740 rows seen |
| 0x776cfd | NationalTeams::save_dat | 11 rows seen |
| 0x776d8d | NationalTeams::save_dat | 37,708 rows seen |
| 0x776e5e | NationalTeams::save_dat | 3,103 rows seen |
| 0x776e8d | NationalTeams::save_dat | 2,399 rows seen |
| 0x776f12 | NationalTeams::save_dat | 2,399 rows seen |
| 0x787d46 | News::save_to_zip | 11 rows seen |
| 0x787e60 | News::save_to_zip | 11 rows seen |
| 0x787ee8 | News::save_to_zip | 176 rows seen |
| 0x787f70 | News::save_to_zip | 11 rows seen |
| 0x794ff0 | Notes::save_notes | 176 rows seen |
| 0x79502c | Notes::save_notes | a note: a person, dates, text (0x7953d0) |
| 0x79505f | Notes::save_notes | 176 rows seen |
| 0x79509d | Notes::save_notes | a note: a list that nothing adds to |
| 0x79bc5b | OfficialsManager::save_official_stats | 11 rows seen |
| 0x79bd21 | OfficialsManager::save_official_stats | 15,487 rows seen |
| 0x79bd70 | OfficialsManager::save_official_stats | 11 rows seen |
| 0x79be04 | OfficialsManager::save_official_stats | 2,399 rows seen |
| 0x79be9b | OfficialsManager::save_official_stats | 15,487 rows seen |
| 0x7ad896 | PLAYER_REGEN::save_retire_dat | 11 rows seen |
| 0x7ad9a0 | PLAYER_REGEN::save_retire_dat | 11 rows seen |
| 0x7ada29 | PLAYER_REGEN::save_retire_dat | 1,135 rows seen |
| 0x7adaaa | PLAYER_REGEN::save_retire_dat | 11 rows seen |
| 0x7adb33 | PLAYER_REGEN::save_retire_dat | 30 rows seen |
| 0x7adbb4 | PLAYER_REGEN::save_retire_dat | 11 rows seen |
| 0x7adc3d | PLAYER_REGEN::save_retire_dat | 279 rows seen |
| 0x7b23b7 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b2400 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b244c | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b2497 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b24e3 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b252e | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b257a | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b25c6 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b2611 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b265d | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b26f4 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b2740 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b278c | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b27d7 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b2823 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b286f | PLAYER_SEARCH::save | 17,600 rows seen |
| 0x7b28c2 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b290e | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b295e | PLAYER_SEARCH::save | the players a scout has found (0x7b62a0) |
| 0x7b29ae | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b29fa | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b2a45 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b2a91 | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7b2ada | PLAYER_SEARCH::save | 1,760 rows seen |
| 0x7c56b6 | PlayerStats::save_stats | 11 rows seen |
| 0x7c573d | PlayerStats::save_stats | 11 rows seen |
| 0x7c57c5 | PlayerStats::save_stats | 368,641 rows seen |
| 0x7c584d | PlayerStats::save_stats | 11 rows seen |
| 0x7c58d5 | PlayerStats::save_stats | 280,519 rows seen |
| 0x7c595d | PlayerStats::save_stats | 11 rows seen |
| 0x7c59e4 | PlayerStats::save_stats | 11 rows seen |
| 0x7c5a6b | PlayerStats::save_stats | 11 rows seen |
| 0x7c5af2 | PlayerStats::save_stats | 11 rows seen |
| 0x7c5b79 | PlayerStats::save_stats | 11 rows seen |
| 0x7c5c00 | PlayerStats::save_stats | 11 rows seen |
| 0x7c5c4c | PlayerStats::save_stats | 11 rows seen |
| 0x7c5cdb | PlayerStats::save_stats | 317,300 rows seen |
| 0x7e7ba3 | RulingBody::save | 93 rows seen |
| 0x7e7bf7 | RulingBody::save | 5,467 rows seen |
| 0x7e7c56 | RulingBody::save | 93 rows seen |
| 0x7e7cba | RulingBody::save | bans that start later, a copy of the match with two clubs at +0x2c and +0x30 (0x7e7a9e, 0x7e7b0b): league clubs, no national team |
| 0x7ec205 | RusPrm::save_extra_data | 17 rows seen |
| 0x7f80fe | SCOUT_MANAGER::save | 11 rows seen |
| 0x7f81a5 | SCOUT_MANAGER::save | 11 rows seen |
| 0x7f81ca | SCOUT_MANAGER::save | 176 rows seen |
| 0x82e7a0 | save_game_data | 11 rows seen |
| 0x82e7d0 | save_game_data | 11 rows seen |
| 0x82e7ed | save_game_data | 11 rows seen |
| 0x82e809 | save_game_data | 11 rows seen |
| 0x82e826 | save_game_data | 11 rows seen |
| 0x82e843 | save_game_data | 11 rows seen |
| 0x82e85f | save_game_data | 11 rows seen |
| 0x82e87c | save_game_data | 11 rows seen |
| 0x82e898 | save_game_data | 11 rows seen |
| 0x82e8b5 | save_game_data | 11 rows seen |
| 0x82e8d2 | save_game_data | 11 rows seen |
| 0x82e908 | save_game_data | 11 rows seen |
| 0x82e925 | save_game_data | 11 rows seen |
| 0x82e949 | save_game_data | 373,523 rows seen |
| 0x82e973 | save_game_data | 42,506 rows seen |
| 0x839680 | save_fifa_transfer_rules | 11 rows seen |
| 0x8396ca | save_fifa_transfer_rules | 11 rows seen |
| 0x83b395 | Shortlist_Manager::save | 11 rows seen |
| 0x83b42f | Shortlist_Manager::save | 176 rows seen |
| 0x83b450 | Shortlist_Manager::save | 11 rows seen |
| 0x83b4ee | Shortlist_Manager::save | 1,215,952 rows seen |
| 0x83b53a | Shortlist_Manager::save | 42,506 rows seen |
| 0x83b5d2 | Shortlist_Manager::save | 1,700,240 rows seen |
| 0x84c6ea | SimulatedStats::save | 11 rows seen |
| 0x859d30 | SQUAD_MANAGER::save | 11 rows seen |
| 0x85bf19 | Stadium::save_to_temp_file | 11 rows seen |
| 0x85bf62 | Stadium::save_to_temp_file | 11 rows seen |
| 0x85bfaf | Stadium::save_to_temp_file | 1,918 rows seen |
| 0x85bff9 | Stadium::save_to_temp_file | 11 rows seen |
| 0x85c041 | Stadium::save_to_temp_file | 11 rows seen |
| 0x85c08a | Stadium::save_to_temp_file | 11 rows seen |
| 0x85c108 | Stadium::save_to_temp_file | 94,320 rows seen |
| 0x85c1d0 | Stadium::save_to_temp_file | 11 rows seen |
| 0x8700a5 | Staff_Records::save | 373,523 rows seen |
| 0x8700fb | Staff_Records::save | 42,506 rows seen |
| 0x87014d | Staff_Records::save | 11 rows seen |
| 0x870197 | Staff_Records::save | 11 rows seen |
| 0x893715 | SweSecond::save_extra_data | twelve numbers of a Swedish division |
| 0x8996af | Tactics::write_to_save | 11 rows seen |
| 0x899744 | Tactics::write_to_save | 308 rows seen |
| 0x899794 | Tactics::write_to_save | 11 rows seen |
| 0x8997e7 | Tactics::write_to_save | 187 rows seen |
| 0x899879 | Tactics::write_to_save | 11 rows seen |
| 0x8998cc | Tactics::write_to_save | 43,466 rows seen |
| 0x899919 | Tactics::write_to_save | 11 rows seen |
| 0x899965 | Tactics::write_to_save | 495 rows seen |
| 0x8999af | Tactics::write_to_save | 110 rows seen |
| 0x8af88f | TEAM_AWARD::save_to_disk | 192 rows seen |
| 0x8af92b | TEAM_AWARD::save_to_disk | 192 rows seen |
| 0x8af978 | TEAM_AWARD::save_to_disk | 192 rows seen |
| 0x8af9c3 | TEAM_AWARD::save_to_disk | 192 rows seen |
| 0x8b14fd | TRAINING_MANAGER::save_training_dat | 280,519 rows seen |
| 0x8b1552 | TRAINING_MANAGER::save_training_dat | 11 rows seen |
| 0x8b15a2 | TRAINING_MANAGER::save_training_dat | 1,837 rows seen |
| 0x8b15f4 | TRAINING_MANAGER::save_training_dat | 11 rows seen |
| 0x8b1648 | TRAINING_MANAGER::save_training_dat | training: a person and a schedule |
| 0x8b1696 | TRAINING_MANAGER::save_training_dat | 1,056 rows seen |
| 0x8bd5a0 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bd677 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bd773 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bd7c6 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bd85c | TRANSFER_MANAGER::save_to_disk | 1,650 rows seen |
| 0x8bd888 | TRANSFER_MANAGER::save_to_disk | 916 rows seen |
| 0x8bd8bd | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bd94c | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bd9a2 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bda08 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bda5e | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bdb0c | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bdb63 | TRANSFER_MANAGER::save_to_disk | 1,388 rows seen |
| 0x8bdbbf | TRANSFER_MANAGER::save_to_disk | 373,523 rows seen |
| 0x8bdc29 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bdcb2 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bdd99 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bde47 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bdefa | TRANSFER_MANAGER::save_to_disk | 42,506 rows seen |
| 0x8bdf64 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8bdfc5 | TRANSFER_MANAGER::save_to_disk | free transfers to come: a person (0x8c1757) |
| 0x8bdfed | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8be07d | TRANSFER_MANAGER::save_to_disk | 1,379 rows seen |
| 0x8be156 | TRANSFER_MANAGER::save_to_disk | 11 rows seen |
| 0x8e5bae | TRANSFER_OFFER::save | 2,447 rows seen |
| 0x8e5c0b | TRANSFER_OFFER::save | 1,715 rows seen |
| 0x8e5c73 | TRANSFER_OFFER::save | 2,447 rows seen |
| 0x8e5cd6 | TRANSFER_OFFER::save | players in part exchange (0x8c8f0c) |
| 0x903355 | UefaCup::save_extra_data | 26 rows seen |
| 0x905588 | UefaSeeding::save_to_temp_file | 11 rows seen |
| 0x9055d0 | UefaSeeding::save_to_temp_file | 577 rows seen |
| 0x90561f | UefaSeeding::save_to_temp_file | 11 rows seen |
| 0x90566a | UefaSeeding::save_to_temp_file | 11 rows seen |
| 0x9056bf | UefaSeeding::save_to_temp_file | a count |
| 0x90570b | UefaSeeding::save_to_temp_file | 550 rows seen |
| 0x91112a | WcAfricanCup::save_extra_data | 11 rows seen |
| 0x91113b | WcAfricanCup::save_extra_data | 11 rows seen |
| 0x91442a | WcAsiaLeague::save_extra_data | 22 rows seen |
| 0x91443b | WcAsiaLeague::save_extra_data | 22 rows seen |
| 0x917cea | WcConcacafCup::save_extra_data | 11 rows seen |
| 0x917cfb | WcConcacafCup::save_extra_data | 11 rows seen |
| 0x917d0c | WcConcacafCup::save_extra_data | 11 rows seen |
| 0x917d1d | WcConcacafCup::save_extra_data | 11 rows seen |
| 0x91aeaa | WcEuropeLeague::save_extra_data | 11 rows seen |
| 0x91aefe | WcEuropeLeague::save_extra_data | a count |
| 0x91b009 | WcEuropeLeague::save_extra_data | 11 rows seen |
| 0x91b097 | WcEuropeLeague::save_extra_data | 11 rows seen |
| 0x91b119 | WcEuropeLeague::save_extra_data | 11 rows seen |
| 0x92f17a | WorldCup::save_extra_data | 11 rows seen |
| 0x92f18b | WorldCup::save_extra_data | 11 rows seen |
| 0x93020f | YEAR_AWARD::save_to_disk | 400 rows seen |
| 0x930257 | YEAR_AWARD::save_to_disk | 400 rows seen |
| 0x931500 | YEAR_RATINGS::save_to_disk | 22 rows seen |
| 0x93154c | YEAR_RATINGS::save_to_disk | 74,521 rows seen |

Not a part of a save:

| Address | Function | Why |
|---|---|---|
| 0x58e417 | FILE_LLIST::add_node | history files: see PARTS |
| 0x58e46c | FILE_LLIST::add_node | history files: see PARTS |
| 0x58e56e | FILE_LLIST::add_node | history files: see PARTS |
| 0x58e7b2 | FILE_LLIST::add_node | history files: see PARTS |
| 0x58e82f | FILE_LLIST::add_node | history files: see PARTS |
| 0x58e880 | FILE_LLIST::add_node | history files: see PARTS |
| 0x58e8de | FILE_LLIST::add_node | history files: see PARTS |
| 0x58ea8b | FILE_LLIST::add_node_list | history files: see PARTS |
| 0x58eace | FILE_LLIST::add_node_list | history files: see PARTS |
| 0x58ec2c | FILE_LLIST::add_node_list | history files: see PARTS |
| 0x58ed82 | FILE_LLIST::add_node_list | history files: see PARTS |
| 0x58edab | FILE_LLIST::add_node_list | history files: see PARTS |
| 0x58ede5 | FILE_LLIST::add_node_list | history files: see PARTS |
| 0x58edff | FILE_LLIST::add_node_list | history files: see PARTS |
| 0x58ee2b | FILE_LLIST::add_node_list | history files: see PARTS |
| 0x5b6a25 | Formation::save_to_disk | formation file of its own |
| 0x5b6b1b | Formation::save_to_disk | formation file of its own |
| 0x5b6c1d | Formation::save_to_disk | formation file of its own |
| 0x5b6c94 | Formation::save_to_disk | formation file of its own |
| 0x5b6d0b | Formation::save_to_disk | formation file of its own |
| 0x5b6d81 | Formation::save_to_disk | formation file of its own |
| 0x5b6df8 | Formation::save_to_disk | formation file of its own |
| 0x5b6e6f | Formation::save_to_disk | formation file of its own |
| 0x5b6f2c | Formation::save_to_disk | formation file of its own |
| 0x5b6fda | Formation::save_to_disk | formation file of its own |
| 0x5b7078 | Formation::save_to_disk | formation file of its own |
| 0x5d8882 | Config::apply_and_save | config file |
| 0x5d88ca | Config::apply_and_save | config file |
| 0x5d8914 | Config::apply_and_save | config file |
| 0x5d895f | Config::apply_and_save | config file |
| 0x5d89aa | Config::apply_and_save | config file |
| 0x5d89f8 | Config::apply_and_save | config file |
| 0x5d8a3f | Config::apply_and_save | config file |
| 0x5d8a8d | Config::apply_and_save | config file |
| 0x5f0153 | HallOfFame::save | hall of fame file |
| 0x5f0270 | HallOfFame::save | hall of fame file |
| 0x5f034a | HallOfFame::save | hall of fame file |
| 0x6d9ba2 | Match_Events::save_event_log | human/computer events: see PARTS |
| 0x6d9bb1 | Match_Events::save_event_log | human/computer events: see PARTS |
| 0x6d9bc0 | Match_Events::save_event_log | human/computer events: see PARTS |
| 0x6d9c01 | Match_Events::save_event_log | human/computer events: see PARTS |
| 0x6d9c28 | Match_Events::save_event_log | human/computer events: see PARTS |
| 0x7292d5 | Match_Stats::Match_Stats | match_stats_matches.tmp: see PARTS |
| 0x729b0f | Match_Stats::write_match_record | match_stats_matches.tmp: see PARTS |
| 0x7b3752 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b37be | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3817 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3875 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b38d2 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3958 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3a07 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3a66 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3aee | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3b50 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3bb3 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3c0d | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3c63 | PLAYER_SEARCH::save_to_file | player search file |
| 0x7b3cf2 | PLAYER_SEARCH::save_to_file | player search file |
| 0x8b540d | TRAINING_SCHEDULE::save_to_file | training file |
| 0x8b5433 | TRAINING_SCHEDULE::save_to_file | training file |
| 0x8b5459 | TRAINING_SCHEDULE::save_to_file | training file |
| 0x8b547f | TRAINING_SCHEDULE::save_to_file | training file |
| 0x8b54a5 | TRAINING_SCHEDULE::save_to_file | training file |
| 0x8b54cb | TRAINING_SCHEDULE::save_to_file | training file |
| 0x8c3fee | TRANSFER_MANAGER::clear_old_past_transfers | transfers_<year>.tmp: see PARTS |
| 0x90c1be | utils_append_u32_to_file | a file of its own |
| 0x90cd03 | utils_copy_file | copies a file |
| 0x93280e | zopen | the container |
| 0x932b30 | zclose | the container |
| 0x932ba6 | zclose | the container |
| 0x932bc6 | zclose | the container |
| 0x932bd8 | zclose | the container |
| 0x932bfe | zclose | the container |
| 0x932ee3 | zwrite | the container |
| 0x932f2a | zwrite | the container |
| 0x932fc6 | zwrite | the container |
| 0x93300d | zwrite | the container |
| 0x93306b | zwrite | the container |
| 0x933565 | zextract_matching_files | unpacks files |
| 0x933706 | zadd_matching_files | copies packed files |
