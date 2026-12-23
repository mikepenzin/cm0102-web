# Add leagues to a career: the tool for saves with every player (stage 1)

`web/addleagues.js` makes a new saved game from a career, with more nations' leagues in it. The first saved game does not
change. This is for a career made with "Load every player" (`load_all_players`); a normal career lacks the people and
most of the clubs (below, "What stage 2 has to add"). The two studies before it: `2026-12-15-add-league-study.md` and
`2026-12-18-merge-leagues-study.md`. Addresses are of cm0102.exe 3.9.68.

## What the tool changes

| Part | Change | Why |
| --- | --- | --- |
| `nation.dat` | league byte (+0x11c) = 2 | the load builds the leagues of each nation whose byte is not 0 (0x669180); without a `.tmp` part a competition makes its season new (0x687bef) |
| `awards.dat` | the nation's object, in its place of 30 | a stream with no names in a fixed order (0x4135b0) |
| `discipline.dat` | the nation's rule bodies, empty (6 bytes each) | the same kind of stream (0x55d420, body 0x7e78a0) |
| `club.dat` | division and place of last season (+0x5b, +0x5f) of the nation's clubs, from the database | a new game clears them for nations that are not selected; the German League Cup asks for the first 6 (0x5dc750), an Italian cup fills 32 places by them (0x63faf0) and never ends without |
| `club_comp_history.dat`, its count in `index.dat` | the nation's past winners, from the database, with the career's club ids | a new game drops them (0x539ae0); cups look up their last winner |

Three traps met on the way:

- The clubs' database ids are in `index.dat` at 1943, not at its end. Read from the end, the history named wrong clubs.
- Joined divisions (Belgium's third, Finland's first, Turkey's Category B) must **not** be joined by the tool: for the
  season 2001 the constructors do it and keep the old division at +0x60 (0x4224ec). Doing it first breaks the load.
- `slice()` of a Node `Buffer` is a view: the first version changed the caller's database. A test holds it now.

## Which nations

26 nations can be selected beside the first. From an England career of 14 July 2001 with every player:

- **17 can be added**: Argentina, Australia, Belgium, Germany, Greece, Holland, Italy, Northern Ireland, Norway, Portugal,
  Russia, Scotland, South Korea, Spain, Sweden, United States, Wales.
- **9 are refused**, because the career lacks clubs that their competitions count at the load. It holds 7,500 of the
  database's 13,214 clubs; a game started with the nation holds all of that nation's clubs.

| Nation | It asks for | The career has | Without them |
| --- | --- | --- | --- |
| Brazil | 56 clubs in the Third Division | 53 | error box |
| Croatia | 16 in the Second Division South | 15 | error box |
| Denmark | 92 Danish clubs (0x551254) | 74 | error box |
| Finland | 10 in each half of the First Division (0x593a82) | 9 in the North | error box |
| France | 222 French clubs (0x5baa64) | 197 | error box |
| Japan | 80 Japanese clubs (0x662510) | 57 | error box |
| Poland | 36 whose last season was in the lower division (0x7c86a0) | 33 | error box |
| Republic of Ireland | 5 of each regional league (0x634969) | 2 in Connacht, 3 in Munster, 1 in Ulster | never ends |
| Turkey | 10 in each group of Category B (0x90089d) | 9 in group 5 | error box |

`nationsToAdd` counts these before anything is written. Its answer was the same as the engine's for all 26. The counts of
Denmark, France and Japan are the size of the cup read in the code, so a career just above them was not seen.

## Known differences from a game started with the nation

- Past winners that the career does not hold as clubs are left out (Holland: 44 of 243 rows, such as DWS Amsterdam). An
  old runner-up is left empty.
- Officials: a career holds few of the other nations' (Holland: 50 fewer). The game then uses the nation's own (0x79c8af).
- The engine also makes extra staff and players for the clubs of a selected nation at a new game (Holland: 720 and 14).

## What stage 2 has to add

A normal one-league career holds 2,086 clubs and 9,520 people, against 7,500 and 173,608 with every player. So rows must
be added, and that moves ids. National teams have the ids straight after the last club, so each club added moves them all.

Every table with a row per club, from a log of all writes of one save (T = clubs + 426 national teams):

| Part | Row | Place |
| --- | --- | --- |
| `club.dat` | 581 | clubs only |
| `index.dat` | 4 | from 1947, count at 1943 |
| `general.dat` | 6, then 4 | the last two tables |
| `staff records.dat` | 8 | before the last 4 bytes |
| `club history.dat` | 16 | after a count |
| `club records.dat` | 106 | before the last 8 bytes |
| `tactics.dat` | 145 | 48 rows more than T; their order was not read |
| `fine.dat` | 1 | from 8, count at 4 |
| `national_teams.dat` | 6 | clubs only, after lists of no fixed length |
| `finance.dat` | 359 | the whole part |
| `transfer.dat` | 9, with 40 rows of 37 for each club; 16 | after lists of no fixed length |
| `man_conf.dat` | 73 | from 4, count at 0 |
| `club_dates.tmp` | 2 | the whole part |

Where national teams' ids stand, found by a save whose national rows had 1,000 added to their ids in memory: `nat_club.dat`
+0; `staff.dat` +0x24; `Preferences.dat` +4, +16, +20, +24 (other columns may hold them too); `nation_comp_history.dat`
+10, +14, +18, +22; the `.tmp` parts of the national competitions (record ids from 433). The engine does not write the
history files again at a save, so that method does not show them: `fixtures_<year>.tmp` holds them at +8, +12, +16 of its
79-byte rows, and staff history, stadium, match statistics and player statistics files still have to be read.

## Proof so far

Made with `tools/research/merge_leagues/add.mjs` and played by `run.py` (native engine, no match engine, test turbo 6).

- Each of the 17 alone: loads and plays 3 days. The other 9 fail as in the table above.
- Holland against the engine's own England + Holland game: the award object is byte for byte the same; division, last
  division and last place are the same for all 115 Dutch clubs that both hold; the history is the same but for the rows above.
- Holland added to a career of December 2001 and one of June 2002: loads and plays 3 days. In December the game plans the
  whole Dutch season into the months left (8 of the 306 league games in 2001, 298 in 2002); in June it makes 2002/03.
- Unit tests: `web/test/addleagues.test.js`, on an invented career.

Still open: two season changes, several nations at once over time, the normal speed, the screens, the player's club
before and after, season games (changing rules, data after 2001), and the calendar-year nations added late in a year.
