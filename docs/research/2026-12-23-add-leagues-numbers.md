# Adding leagues: every number that must change (23 December 2026)

Annex to the stage 2 design. A new save gets the added clubs and people after the career's own, so a club's or person's
number (row) can move, and a row copied from the donor save can hold numbers that mean something in the donor only.
Original: `cm0102.exe`, virtual addresses, read in the code. Tools: `tools/research/merge_leagues/`.

## Can the national teams keep their numbers? No

The 2 × 213 national teams are the last rows of the club table, and the game works out their place from the number of clubs:

- `database_get_national_team` 0x53b3d0: row = nation number − 2 × nations ([0xae2350]) + clubs ([0xae235c]) (0x53b4c2 to 0x53b4e0).
- `database_is_national_team` 0x53b900: one of the last 2 × nations rows. Clubs added after them would be "national teams".
- 104 functions do the same sum (club count and nation count within eight instructions of each other).

Empty rows as padding would only help careers that were made with them. So all 426 numbers move by the number of clubs added.
The numbers of the career's own clubs and people stay, but for the human manager's row, which must be the last person.

## How the places are found: three ways that do not depend on each other

1. **Pointers.** Most of the game's tables hold a pointer in memory and write the number at the save. The engine saves the same
   career once more with each national team's number raised by 1000 just before the write. Every place that differs is one of
   these, whatever part it is in. This is done for each career, not from a list.
2. **Plain numbers.** These do not show in way 1. Every write of a save was logged with the address that makes it (seven
   careers, June 2002 to 2010), and each column whose values are all a team or −1, but which way 1 leaves alone, was read in the code.
   From the other side, all 492 functions that turn a number into a club (× 581 + [0xae23b4]) were listed with the field they
   read; 398 read it from a field or a fixed place. This list was gone through by module (transfers, contracts, awards, records...),
   not field by field; it gave the job lists of `man_conf.dat`, and no other part that was not already looked at.
3. **Memory.** A test build of the engine leaves a gap after each block of memory and reports a write into it
   (`heap_check.patch`). It found the season's figures and the fines table, in runs that had ended "ok".

## National teams as plain numbers

`national_ids.py <career> <new>` fails if one of these names another team in the new save. Count: national numbers found in
eleven careers (`--count`).

| Place | Written at | Found, in careers |
|---|---|---|
| competition parts: season's teams, 118 bytes, +0 | 0x4ac67c | 2,723 in 11 |
| season's players, 45 bytes, +8 | 0x4ac80f | 5,265 in 11 |
| records of the season, 617 bytes, 24 columns | 0x4ac91c | 2,296 in 11 |
| records of all time, 617 bytes, 24 columns | 0x4ac9a5 | 2,296 in 11 |
| runs carried over, 28 bytes, +0 | 0x4ace0d | 1,295 in 11 |
| European qualifying, kept results, 79 bytes, +12 +16 | 0x5804d1, 0x91af54 | 1,632 in 6 |
| World Cup seeds; European finals seeds, 5 bytes, +0 | 0x92f150; 0x57c5d0 | 96 in 3; 64 in 4 |
| `match_stats.dat`, 12 bytes, +0 +4 | 0x72af94 | 22,568 in 11 |
| `news.dat`, 223 bytes, slots by kind of news | 0x787dd8 | 404 in 11 |
| `man_conf.dat`: vacancies (38 bytes) +14 | 0x68ebbd | 15 in 1 |
| departures (6 bytes) +2 | 0x68ecc2 | 14 in 1 |
| ultimatums (4 bytes) +0 | 0x68eecc | none seen |
| `media.dat`, 23 bytes, +12 | 0x72b779 | 3 in 2 |
| `national_teams.dat`, 18 bytes, +0 | 0x776d5b | 151 in 7 |
| history files that the engine does not write again: competition records, team awards, match stats, staff history, fixtures | rows of 1246, 521, 3450, 57, 79 bytes | moved in `add_clubs.py` |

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
