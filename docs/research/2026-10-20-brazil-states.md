# Brazil's state championships by state (0.6.0 slice 20e)

Date 2026-10-20. Original: `clean-3968/cm0102.exe` 3.9.68, virtual addresses. Spec: slice 20, Q283, Q332, Q363.
Research: shared notes `slice-20-research-bra.md` (slice 20 session). "Inference" marks a statement that the code
does not prove.

## What the original does

- `create_brazilian_comps` 0x832980 makes 17 objects: Série A, B, C, 12 state championships, the Copa do Brasil and
  the Champions Cup (object count 0x11 at 0x832a56). Three state objects hold a region: North (BraRegNorth, key id
  [0x9cf994]), Northeast (BraRegNortheast, [0x9cf9a4]) and Central (BraRegCentral, [0x9cf998]).
- A state class picks its clubs in `create_table` (North 0x435d80, Northeast 0x436d90, Central 0x430ef0): every club
  whose state record (club +0x60) is the class's key id, up to the class's count (+0x3e = 10, 16, 15 at 0x435d96,
  0x436da6, 0x430f06). It returns true only with exactly the count. The constructor calls it directly (BraRegNorth
  0x435340 at 0x435400), then `League::create_fixtures` 0x6835c0 (0x43543a).
- The round table of a state class (vtable +0x3c, `create_schedule`; North 0x435640): stage -1 is the league,
  18 rounds of 0x41 bytes for North (malloc 0x492 at 0x435685), each with a date (0x68a160) and three slots
  (0x68a1c0). Later stages are the semi-finals and the final (North), or a knockout of 8 (Central 0x4307b0).
- Inside the state classes only `create_table` reads the key id (0x435e2d, 0x436e3d, 0x430f9d). Other readers of
  the 12 key ids: `BraChampCup::select_entrants` 0x426d80, `BraCup::select_entrants` 0x427f00 (clubs by club +0x60),
  `bra_nat_first_exchange_state_league_clubs` 0x42b130 (club +0x60 between a championship and its lower record),
  `bra_nat_first_fill_brazilian_cup_entrants` 0x42b760 (the tables of the 12 objects, each read only to its +0x3e:
  0x42b8fe, 0x42b926), `bra_nat_first_fill_champions_cup_entrants` 0x42bba0 (the 12 champions) and
  `BrazilAwards::daily_update` 0x43ebf3. Each of them reads the original 12 objects by key id.

## The state of a club (Q600)

The data has no state field. The stadium's city (club +0x69 stadium id, stadium +0x38 city id) ends with the state
code, "Fortaleza (CE)", in the Update Team databases to March 2020 (79 to 99 percent of Brazilian clubs), and almost
never from November 2020 (2 to 3 percent). Measured on the test databases, 2026-10-20.

- **Q600.** The state of a club: the suffix "(XX)" of its city in the database that runs; else the suffix "(XX)" at
  the end of its own name (the databases from November 2020 write it there for about half of the Brazilian clubs:
  "Sociedade Esportiva do Gama (DF)"; review 1 of 2026-10-20); else its city name in the city table
  `docs/research/bra-city-states.tsv` (the city names with a suffix in the Update Team databases from 2005 to 2020:
  public geography, one state a name); else its club name in the same table's club part; else no state. Without the
  club suffix the tables gave a state to 77 to 80 percent of the Brazilian clubs of the databases from November 2020.
  Four names of the city table are also towns of another state (Cascavel, Itabaiana, Palmas, Viana): a club of the
  other town gets the table's state, only in a database whose city has no suffix.

## Design

- The 15 objects take their clubs by state. The three composite objects become the championship of one state:
  North the Paraense (PA), Northeast the Cearense (CE), Central the Mato-Grossense (MT). The 12 new objects: from the
  North region Maranhense (MA), Amazonense (AM), Piauiense (PI), Acriano (AC); Northeast Potiguar (RN), Paraibano
  (PB), Alagoano (AL), Sergipano (SE); Central Brasiliense (DF), Capixaba (ES), Sul-Mato-Grossense (MS),
  Tocantinense (TO).
- A wrap of each composite class's `create_table` picks the clubs of the object's state when the object's record is
  one of the 15 (the three composite records and the 12 new ones), else it calls the original. A wrap of
  `create_schedule` gives stage -1 a round table for the count.
- The 12 new objects: slice 26's module (`season_comps.h`), a new record each (`like` the region's championship
  record, so its continent, nation and level), made with the North class constructor 0x435340 (size 0xee): the
  semi-finals and final format. No vtable copy: the wraps tell the objects by record.

## What the runs showed

- The constructor asks for the round table of stage -1 before it calls `create_table` (a test log of the schedule
  wrap: the three region objects asked with no clubs picked yet). So the schedule wrap plans the count itself, and
  `create_table` takes the count the round table was made for.
- The state objects hold the year of the edition in +0x40, which is the year its matches are played: the edition 2002
  plays from February to May 2002. The rules table names a season by its first year, so the edition 2002 (real season
  2002) is the row of 2001/02. (Until 25 December 2026 this doc said that the edition 2001 plays in 2002 and that the
  count is that of the row of +0x40. Both were wrong: see "Fault F178" below.)
- 11 January 2002, the first state match day, stopped at the box "Area..cpp 507" in the day fixtures screen
  (`build_day_fixtures_screen` 0x717db0): `Area::layout` 0x403350 stops when an area wants more than 30 rows on a page
  (+0xbac, 0x4033ec), and with more rows than a page it makes a scrollbar (0x4034bb..0x4034c7). The base game (changing
  rules off) passes the same day. The wrap of 0x403350 gives such an area 30 rows a page in a season game, so the
  screen scrolls (Q609). The new objects also start their rounds 0 to 3 days earlier by state, at most 4 a day (Q610).

## Decisions (recommended answers taken, for Max to confirm)

- **Q600** the state source (above).
- **Q601 Count.** The table's club count of the season (the nearest earlier known row, Q248), capped at the clubs of
  the state that the database holds. With no known count: the clubs of the state, at most 16.
- **Q602 Which clubs.** The clubs of the state with the region's championship record (club +0x60) first, then those
  with the region's lower division record, then those with no state record; within each, the highest reputation
  first. Since 25 December 2026 (F184): when the state has more clubs than the championship has places, the clubs of
  Série A get a place first, then those of Série B, then Série C (club +0x57), then the others in the order above. In the
  data most clubs of a state have no state record, so a club of Série C with a low reputation was left out for clubs of no
  division (Sampaio Corrêa in 2014, Coruripe in 2006). The order of the clubs that play stays the one above. A championship
  that is under way keeps its clubs: the new order acts when an edition picks its clubs, each January.
- **Q603 Too few clubs.** A format needs 4 clubs (semi-finals) or 8 (the Central class's knockout of 8), counted on
  the clubs of the state in the database, not on the season's count (a count below the minimum is raised to it). A
  region object whose state has fewer keeps the original's region, and the new objects of that region's other states
  are not made in that game: their clubs play in the region championship, as in the original (review of
  2026-10-20: in the 3.9.68 data Mato Grosso has 5 clubs, so the clubs of DF, ES, MS and TO stay in the Central
  championship). A new object is not made when its state has fewer than 4 clubs.
- **Q611 One championship a club.** A club plays in at most one of the 15. The picker leaves out:
  - a club in the table of another of them;
  - a club with the record of a single state ("Brazilian ... State Championship" or "... Lower Division" other than
    the three region records and their lower divisions), which a later database's own class picks by club +0x60;
  - a club with the record of a region object that keeps its region (Q603), which the original's picker takes.
  A club of one state with the record of another region stays in its own state: the October 2021 data files the
  Maranhão clubs under the Northeast record.
- **Q604 Format.** Each state plays its class's format with the count: the league stage of its class's meetings
  (double round robin for the North class, single for Northeast and Central, as the original), then the class's
  semi-finals and final (Central: its knockout of 8). The league match days spread evenly between the template's first
  and last league day.
- **Q605 Moves.** The 12 new championships have no promotion or relegation. This slice writes no club +0x60, so the
  original's exchange 0x42b130 works on the original records as before.
  0.7.4 slice 21c changes this for the seven championships of one state that play a real form (São Paulo, Rio, Minas,
  Rio Grande do Sul, Paraná, Bahia, Pernambuco): at each new edition the clubs that play get the championship record and
  the others the lower record (season_bra_champ.c). The readers of +0x60 also include `comp_util_is_league_division`
  0x4b076a (the first row's club), `compare_club_honours` 0x4c03ca, `FIXTURE_MANAGER::add_fixture` 0x5aa746 (a home
  club's weekday) and `match_day_is_fixture_of_human_interest` 0x6b6327. A save of 0.7.4 loaded in an older build shows
  the box at 0x43cdf3 at the next change when a record holds fewer clubs than the class's count.
- **Q606 Cups.** The Copa do Brasil and the Champions Cup keep the original's 12 objects and records. The places
  that come from the three composite objects now come from one state each. The clubs of the 12 new states keep their
  region record, so `BraCup::select_entrants` 0x427f00 still finds them by record.
- **Q607 Records.** Each new record copies the region championship record's ids and level (`like`).
- **Q608 No championship.** Clubs of Amapá, Roraima and Rondônia, and clubs with no state: no state championship
  (they keep their national division).
- **Q609 Day screen.** A screen area of more than 30 rows a page shows 30 and scrolls, in a season game only.
- **Q610 Match days.** The 12 new championships start 0 to 3 days before the North template's first day, by state,
  so that no more than four of them play on one day.
- Changing rules off: the start season's counts for the whole game (Q232). The base game and
  `RECOMP_SEASON_CODE=off`: nothing changes (Q152).

## Fault F178 (25 December 2026): a year behind, and the count of the next season

In a career from 2001/02 with changing rules on, the 12 new championships are made at the season change of 11 January
2002, just before the original's own objects step to 2002. `state_make` replaced the year it was given (2002) by the
+0x40 of the North object, which still held 2001. `start_new_season` 0x435e80 adds one a year (`inc` at 0x435ee0), so
they stayed a year behind in every season: their dates (the template's days in the year +0x40) lay in the year before,
and the matches went to the first free days, 13 January to 21 February 2002 and about 14 January to 4 February 2003,
in place of February to May. Careers from a later start do not have it: there the championships are made with the new
game, when both years are equal.

**The year.** `state_make` now takes the year it is given.

**The count.** `row_count` took the row of the edition's own year, which is the next real season: with the right year the
Amazonense of 2002 would have had the 6 clubs of 2003. It now asks `season_league_edition_row`, as the leagues do. This
holds for every start year and also for the Paraense, the Cearense and the Mato-Grossense, which had the right year.

**A running career.** At the next season change of January the year is put right (`put_year_right`), after
`start_new_season` has filed the finished season (Comp_Stats 0x4a1c50) and stepped the year, and before
`set_up_rules` 0x439430 asks for the round table (0x4394bc). No match exists yet at that moment. The finished season
keeps the year it was played under and the year between is in no history. A season that is being played keeps the
count of its table: `free_table` 0x687970 (called at 0x435e90) clears the table before a new season is planned, so while
the table is there its count wins over the row.

Club counts by edition, "before → after (real)". The first edition a player plays is 2002 in a start of 2001/02, 2009
in one of 2008/09, 2011 in 2010/11, 2017 in 2016/17 and 2026 in 2025/26. The editions 2008, 2010, 2016 and 2025 are made
at the start of those games. Real: the club count of the rules table for that real season; "?" is a season whose
count the table does not know, which takes the nearest earlier known count (Q248); "none" takes all the clubs of the
state, at most 16 (Q601).

| Championship | 2002 | 2008 | 2009 | 2010 | 2011 | 2016 | 2017 | 2025 | 2026 | Clubs in the 3.9.68 data |
|---|---|---|---|---|---|---|---|---|---|---|
| Paraense | 14 → 14 (14) | 14 → 14 (14) | 14 → 14 (14) | 14 → 14 (14) | 14 → 14 (14) | 10 → 10 (10) | 10 → 10 (10) | 12 → 12 (?) | 12 → 12 (?) | 12 |
| Cearense | 10 → 10 (10) | 10 → 10 (10) | 12 → 10 (10) | 12 → 12 (12) | 12 → 12 (12) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 |
| Mato-Grossense | 12 → 12 (12) | 16 → 20 (20) | 15 → 16 (16) | 15 → 15 (15) | 10 → 15 (?) | 10 → 11 (11) | 10 → 10 (10) | 10 → 10 (?) | 10 → 10 (?) | region kept |
| Amazonense | 6 → 9 (9) | 10 → 10 (?) | 10 → 10 (?) | 9 → 10 (?) | 10 → 9 (9) | 8 → 7 (7) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (8) | 8 |
| Maranhense | 13 → 12 (12) | 10 → 10 (?) | 9 → 10 (?) | 9 → 9 (9) | 9 → 9 (?) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (?) | 8 → 8 (?) | 7 |
| Piauiense | 11 → 10 (10) | 12 → 8 (8) | 9 → 12 (12) | 9 → 9 (9) | 8 → 9 (?) | 7 → 8 (8) | 6 → 7 (7) | 8 → 8 (?) | 8 → 8 (?) | 5 |
| Acriano | 7 → 6 (6) | 10 → 7 (?) | 10 → 10 (10) | 8 → 10 (10) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (8) | 5 |
| Potiguar | none → none (?) | 11 → none (?) | 11 → 11 (11) | 10 → 11 (?) | 10 → 10 (10) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (?) | 10 |
| Paraibano | 10 → 15 (15) | 10 → 10 (?) | 10 → 10 (?) | 10 → 10 (?) | 10 → 10 (?) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 7 |
| Alagoano | 8 → 8 (8) | 10 → 8 (?) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (?) | 9 → 10 (10) | 8 → 9 (?) | 8 → 8 (8) | 8 |
| Sergipano | 14 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 5 |
| Brasiliense | none → none (?) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (8) | 12 → 8 (8) | 12 → 12 (12) | 12 → 12 (12) | 10 → 10 (10) | 10 → 10 (?) | region kept |
| Capixaba | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | 8 → 10 (10) | 10 → 8 (8) | 10 → 10 (?) | 10 → 10 (10) | 10 → 10 (10) | 10 → 10 (10) | region kept |
| Sul-Mato-Grossense | 14 → 20 (20) | 18 → 16 (16) | 18 → 18 (18) | 16 → 18 (18) | 14 → 16 (16) | 12 → 12 (12) | 10 → 12 (12) | 10 → 10 (10) | 10 → 10 (?) | region kept |
| Tocantinense | 10 → 10 (10) | 10 → 13 (13) | 8 → 10 (10) | 8 → 8 (8) | 8 → 8 (8) | 8 → 8 (8) | 7 → 8 (8) | 8 → 8 (?) | 8 → 8 (?) | region kept |

The count is then capped at the clubs of the state in the database (Q601), which is the last column for the 3.9.68 data.
Measured there, in games from 2001, 2008, 2010, 2016 and 2025 with changing rules on, four or five editions each: no
championship has more clubs than its state has in the data, and before and after differ only in the Amazonense (2002: 6
before, 8 after; 2003: 8 and 6; 2016: 8 and 7). The season databases have other clubs, so other counts of the table can
show there; those are not measured.

**The clubs left out.** A count below the clubs of the state leaves out clubs, before and after alike. The order is
Q602: the clubs with the region's championship record first, then the clubs with its lower division record. With
`RECOMP_BRA_STATES_LOG` the game names each one. In the five games these are Libermorro and Nacional Fast Club (Amazonas,
one edition of the 2001 start; Libermorro also in 2016) and Clube Atlético Piranhas and Sport Clube Parnamirim (Rio
Grande do Norte, every edition from 2016 on, before and after alike). All four have their region's lower division record
("Brazilian North Lower Division", "Brazilian Northeast Lower Division") and no national division: they stay where the
original has them, and none with a championship record is left out.

That holds for the 3.9.68 data, which these five games play. With a season database a club of a national division can
be left out, because the order does not look at the division (review finding C542, measured by the reviewer). 2014:
Sampaio Corrêa (Série B) sat out 2014 and 2015 before, 2014 now. 2006: Coruripe (Série C, no state record) sat out 2006
and 2007 before, and now 2008 too, where the right row has 8 clubs and not 10.

**Real days in 2002** (rsssfbrasil.com, one source, read 25 December 2026): Amazonas 13 January to 30 May, Rio Grande do
Norte 17 February to 12 June, Alagoas 24 February to 29 June, Sergipe 17 March to 28 July, Paraíba 24 March to 28 July.
Maranhão, Piauí and Acre were not found. The game keeps the days of the original's template, February to May, for all.

Tests: `bra_states_run.py` fails when a championship ends the run in another edition than the Paraense, and with
`--old <program of a build before the fix>` it plays careers of that build on (saved in a table and in the off season).

## Tests (2026-10-20)

- ctest `season_bra_states` (the state of a city code, a city of the table, a club of the table, no state) and
  `season_bra_states_table` (the C table matches the tsv): pass; ctest 40 of 40.
- `tests/seasons/bra_states_run.py <program> <game> --only 2001-on,2014-on,2021-on,2001,load --jobs 3`: all pass,
  with no club in two of the 15 championships of one year (after the review fixes of 2026-10-20, Q603, Q611).
  - 2001-on (3.9.68 data): the Paraense 12 clubs, the Cearense 10; the Central object keeps its region (5 clubs of
    Mato Grosso, fewer than 8) with its 15 clubs, so the Brasiliense, Capixaba, Sul-Mato-Grossense and Tocantinense
    are not made; 11 championships in 2001 and again in 2002 (the years of the fault F178; now 2002 and 2003).
  - 2014-on (October 2014): 15 championships, 147 clubs.
  - 2021-on (October 2021, no city codes: the club name codes and the tables): 11 championships, 92 clubs, in 2021,
    2022 and 2023; the Maranhense has its 6 clubs (filed under the Northeast record in the data).
  - An earlier 2021-on run met the box club_records..cpp 794 (`ReserveComp::add_result`, day 155 of 2022). A run of
    main's build without this slice met it on the same day, and the rerun of this slice did not: not this slice.
  - 2001 (changing rules off): no line of this slice.
  - 2014-off (3.9.68 data, 2014/15 with changing rules off): every edition has the counts of the row 2014/15 (C543).
  - load: a save on day 75 of 2015 (16 March, inside the state season), loaded, 60 more days, saved: no box.
- The two areas of 31 rows a page in the 2001-on run are menus, not the day fixtures screen (found 27 October 2026,
  O259): the Competitions menu of the side bar lists the competitions of a nation, a separator and Awards, and Brazil's
  has 29 competitions (the original's 17 and the 12 state championships of this slice), so 31 rows of 21 pixels
  (651 pixels). `menu_rows.c` makes the 25th competition of a menu open a sub menu "More" (an item with a child area
  as the nation items have, `ScreenManager::add_menu_area` 0x415600 and `add_menu_item` 0x415640), so a menu has 27
  rows at most. The wrap of `Area::layout` (Q609) stays as a logged net and does not act.
- Same-save (Q342): `smoke_run.py <program> <game> --same-save` with `--save start.sav`, `--save prematch.sav` and a new game,
  runs again, season-code-off, kinds-base (and rules-off for the new game): every run equal to normal.
