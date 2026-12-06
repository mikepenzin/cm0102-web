# Create your own club: a club of the player's in a data set

6 December 2026. Asked by the orchestrator for Mike (high priority, from a supporter's request on Buy Me a Coffee: "a
way in the editor to add an entirely new team ... throw a team in a low league with some funds and try and get them to
the top"). Feature doc: `docs/features/ideas/create-your-own-club/README.md`. Research only: nothing is built here.

Original: the clean 3.9.68 `cm0102.exe`, virtual addresses, read with a capstone disassembly (the code of each
function cited was read for this note unless it says "per <doc>"). Data: the 3.9.68 files of the game's own `Data`.
Earlier research this builds on, cited by name: `2026-10-19-club-table-users.md` ("table users"),
`2026-10-19-club-records.md` ("club records", slice 15b), `2026-10-17-club-moves-and-names.md` ("club moves"),
`2026-11-10-data-set-editor.md` ("data set editor"), `2026-11-26-club-editor-fields.md` ("club fields"),
`2026-11-26-club-finances.md`.

## Answer

- **Taking over a club works today with the game as it is.** A copy of the game's own data with Exeter City
  (English Third Division) renamed "Test Rovers" and its cash set to 5,000,000 started a new game. The club stood in
  its league under the new name, the human manager took it, and it played three months with no error. The bank balance
  of the save was 5,164,186. With its whole squad made free agents as well, the game also started and played, on
  virtual players (below).
- **A new club record is possible but larger.** The port already adds club records to a new game: slice 15b's
  `season_records.c` merges new records into the files the load reads, with every reference fixed, a stadium, a city
  and a squad filled to 22. A league takes a fixed number of clubs, so a new club in a league also needs one club out
  of it.
- **Recommendation:** build the takeover first (size M), as a Squad Hub tool for data sets. Leave a new record (size
  L) for later, on top of `season_records.c`.

## 1. A club's fields: what the page can change, and what the game makes at a new game

A data set's `club.dat` row is 581 bytes (0x245); ids are rows (data set editor). The save writes the same record with
the same offsets (club fields, "the members"), so the offsets of `club-editor-fields.md` hold for the data too. Checked
on the data for Liverpool (row 6635): stadium +0x69 = 68 "Anfield", capacity (stadium +0x3c) 44,350.

### Safe to set, and how the game reads them

| Field | Offset | How the game uses it at a new game |
|---|---|---|
| Long name | +0x04, 51 bytes | the name everywhere: `club_get_english_name` 0x545880 returns club +0x04 when the language [0x9b5984] is 0 or 1 (0x54589e..0x5458a9, 0x54596c..0x545971). The port keeps the language at 0 (table users 4), so the .lng files never rename it |
| Short name | +0x38, 26 bytes | lists and fixtures (the run showed "Test Rovers ENG D3" in Select Team) |
| Cash | +0x65, 4 bytes signed | seeds the bank balance, **only when cash is below 1.5 x reputation²** (below) |
| Reputation | +0x80, 2 bytes signed | 1..10,000. Sets the balance when the cash does not, the highest wage (`Finance::init_for_club` 0x596830..0x5968c2, club fields), the number of coaches, scouts and physios the game makes (0x527422..0x527429), the attendances and training below when they are 0 |
| Colours | +0x83..+0x97, six colour ids | home, away and third kit text and shirt (`database_get_club_kit_colours` 0x53b6ec, club fields). Ids of `colour.dat`'s 34 rows; the 3.9.68 data uses -2 for none |
| Stadium | +0x69, stadium id | stadium.dat (78 bytes): name +0x04 (51), city +0x38, capacity +0x3c, seats +0x40, expansion +0x44 (club fields). Every Conference club's stadium serves that club alone, but Wincham Park serves 2 clubs; an edit of a shared stadium changes it for all of them |
| Professional status | +0x64 | 1 professional, 2 semi-professional, 3 amateur. An amateur club in a running division becomes semi-professional (0x596280..0x5962b0) |
| Attendances | +0x73, +0x77, +0x7b | when 0 or less, made from the reputation at a new game (0x829984..0x829ab2, minimums 250 and 75, and 12,500 plus a random amount) |
| Training | +0x7f | outside 1..20, made from the reputation at a new game (0x829ab5..) |

**The balance.** `Finance::init_for_club` 0x5961d0, cash = club +0x65, rep = club +0x80:
- cash not 0 and cash < 1.5 x rep² (0x5962c9..0x5962f1; 1.5 is the double at 0x968940): the balance is the cash plus or
  minus a random tenth of it (0x5962f3..0x596340).
- otherwise, and for a club whose name starts with "Rushden" (strncmp of 6 at 0x596352 with 0x9c877c) the cash the
  same way. For every other club the balance comes from the reputation band (table 0x9c8290) and the nation
  (0x5963ba..0x596575), and the cash is not used.
- So a reputation of 1,500 takes a cash of at most 3,374,999; 2,000 at most 5,999,999; 3,000 (Exeter) at most
  13,499,999. **The page must raise the reputation with the money, or tell the player the cap.** Exeter's 5,000,000
  at reputation 3,000 gave 5,164,186 in the run.

### Made by the game at every new game (no use setting them)

- +0x6d owns the stadium: 1 for every club, 0 for a club whose name starts with "Brighton" or "Wimbledon" (strncmp of
  6 with 0xa813a0 and 0xa81394, 0x82992e..0x82995c, in `create_game`'s club loop 0x829916..0x829b09).
- +0x80 reputation of 0 or less: a random value (0x829960..0x82997d).
- +0x244 linked club: set by `database_trim_senior_and_b_team_squads` 0x541e60 (club fields, table users).
- +0x1db, +0x1df European entry and seed: set by the UEFA seeding (club fields).
- Contracts: made from the staff rows (section 2).

### Names the game looks for: key clubs

`set_key_ids` 0x601a40 passes each club's name (+0x04) to `match_club_key_id` 0x6146b0 (loop 0x604385..0x6043a7). That
function compares it with a fixed list of names and stores the club's row in a key (for example "Arsenal" in
[0x9d0110], "Brighton and Hove Albion" in [0x9d025c], "Swansea City" [0x9d0430], "Wrexham" [0x9d043c], "Elgin City"
[0x9d029c]). The game's rules then reach those clubs through their keys. 211 names (listed by reading the
function's compares). Two rules follow:
- **Do not take over a key club**: renamed, its key finds nothing, and the rule that needs it loses its club. In
  England the key clubs of the lower leagues are Brighton, Cardiff City, Swansea City and Wrexham, and in Scotland
  Elgin City and Peterhead; none in the Conference.
- **Do not give a club a key club's name**: the key then names the made club (each match overwrites the key).
The page needs that list (the names of 0x6146b0's compares), to refuse both.

### The league's count

A league takes a fixed number of clubs: `EngConf::create_table` 0x56ecb0 sets 22 (+0x3e at 0x56ecc2), takes the clubs
whose division (+0x57) is its key, in the order of the club table, and stops at 22 (0x56ed54..0x56ed7f). With fewer it
returns without a table (0x56ed95..0x56edab); other classes stop at an assert then (club moves, `CLASS_SIZE` comment in
`season_clubs.c`: fra_first.cpp 108). A takeover keeps the club's division, so every count stays. A 23rd club of a
division plays in no league.

## 2. The squad

From the code (read for this note, addresses in each line):

- **The squad list is the master.** `create_game` sets staff +0x39 for every squad member whose +0x39 is none
  (0x82882f.., table users). So a player is taken out of a club by taking him out of the list (+0xd7, 50 slots,
  packed) and setting his +0x39 to -1, as `dataset.js` `leaveClub` already does.
- **A free agent needs nothing else.** `CONTRACT_MANAGER::initialise_all_staff_contracts` 0x4c7560 makes a contract
  only for a staff row with a club (0x4c7832..0x4c7837) and one of the player and staff jobs (0x4c783d..0x4c785e),
  through `STAFF_CONTRACT::generate_initial_contract` 0x85e960; it writes +0x52 for every row (0x4c7676..0x4c768b, the
  data's value is not used). A player with a club and no contract end in the data (31, 1900) gets one of 1 to 6 years
  (0x4c7696..0x4c7768). The wage is staff +0x4e when set and within reason, else the default (0x85eb75..0x85eca3).
- **No minimum squad at a new game, and none fills one.** No code adds players at a new game (table users 8,
  confirmed: nothing in `create_game` makes real players). Youth and regens come only at the end of a season.
- **Virtual players before each match.** `MATCH_DAY::play_matches` 0x6b4360 calls `VIRTUAL_STAFF::fill_fixture_squads`
  0x90d2f0 (0x6b43f8, 0x6b4a43), which tops up both clubs with `top_up_club_squad` 0x90dae0 (0x90d3bd, 0x90d3f4):
  up to 25 temporary players by position group (`create_virtual_player` 0x90e0a0 at 0x90dee3, the 25 at 0x90ddbc and
  0x90dde0), taken back after the match (`release_fixture` 0x90d6b0). A club with no nation (+0x53 none) gets none
  (0x90db33..0x90db38), and a club of a fixture with fewer than 15 filled slots after the top-up stops the game with
  "virtual_staff.cpp 195" (0x90d45f..0x90d4bc). **So a club with a nation and no players plays.** The club screen
  tops up the club a human views (`fill_viewed_club_squad` 0x90d4f0, from 0x484215): in run 2 the emptied club
  showed 20 grey players at Select Team.
- **An AI club then signs real players.** The day loop `game_main_day_loop` 0x5cccd0 runs the shortlists
  (`Shortlist_Manager::update_club_shortlist` 0x83a730, 0x5cdcdf..0x5cdd15) and `make_club_bids` 0x84a020 every day
  for a club of a selected nation in a real division (0x5cdd1a..0x5cdd6d). Bids and contract offers (free agents
  included: no contract, 0x84a1b7) stop at 50 players with bids (0x84a179..0x84a183). How fast a squad of 0 fills
  was not measured.
- **A human club with few players.** The pre-match team selection says "You must select eleven outfield players"
  when fewer than 11 are picked (0x7273a7..0x72746e, texts 0xa17150, 0xa170cc, 0xa17038). Whether it blocks the match
  was not checked. Free agents can be offered contracts as usual.
- **Non-playing staff.** `database_generate_extra_non_playing_staff` 0x527240 gives a club of a selected nation its
  coaches, scouts and physios from its reputation (0x527422..0x527429) and a manager when it has a division and none
  (0x527d11, 0x527d37); not an English club with reputation 500 or less (0x52732d..0x527349), not a B team
  (0x5273e6..0x5273fe). So a made club needs no staff in the data, if its reputation is above 500.

**What clearing a squad needs, then:** each player out of +0xd7 (and +0x1e0, the 20 selected, empty in the data) with
+0x39 = -1. Nothing else. The game plays the club on virtual players until it signs its own. A "fresh squad" needs
new staff rows; the page already adds players to a data set in format 1 (data set editor; `dataset.js` `add`), and
`season_records.c` has a fill that takes good unattached players of the nation into a new club (22, two goalkeepers,
at least 16; club records, Q509).

## 3. A new club record

What refers to a club by its row, and what grows (table users, club records):

- Ids are rows. The national teams follow the clubs in one table and their ids count on from club.dat's
  (13,214..13,639 in 3.9.68). A new row in club.dat moves every national team id by one. These hold club ids and
  must move: nat_club.dat +0x00, club rivals +0xb3..+0xbb, staff +0x24 and +0x39, the preferences, staff history
  +0x0a, club and nation comp history +0x0a..+0x16 (club records, "the merged files").
- The national teams must stay the last 2 x 213 rows: `database_get_national_team` 0x53b3d0 and the test 0x53b900
  compute them from the count (table users 3).
- The load makes the club table with no spare rows (0x528540, table users 1); the stadium, colour and city tables
  too. A new club therefore goes into the files the load reads, not into memory later.
- The .lng names are indexed by club row, but the port keeps the language at 0, so names come from the record
  (section 1). After `database_trim_club_table` 0x5267c0 the language index [0xae23fc] needs a valid row for the new
  club (slice 15b sets it).
- The staff reserve is sized at the load, and the made club gets up to 16 non-playing staff from it (0x527240), so
  the reserve must grow by 16 (club records).
- The league count (section 1): to put the club in a league, one club of that league must leave it (its +0x57 to
  the division below, whose count then grows by one, and so on down), or the new club stays out of every league.

**What the port already has.** `season_records.c` (slice 15b) does all of this for season games: at the data load it
builds merged copies of club.dat, nat_club.dat, stadium.dat, city.dat, staff.dat and the name and history files in
host memory, with the new records after the clubs, every national team id moved, a stadium and city per club, a
squad filled to 22, the staff reserve grown, and the language index set after the trim (club records). Its records
come from `Seasons/club_records.tsv`; slice 15's club moves then put each in its division and take another out
(`season_clubs.c` `move_clubs`). It runs only in a season game (`season_game_changes()`: a start year other than
2001, or changing rules on).

**Two ways to make one for the player:**
- In the files, by the page: `dataset.js` grows club.dat and moves every national team id in the files listed above,
  adds a stadium (and a city), and moves one club of the league down. A large rewrite of the data set; every
  Library data set and every format would need it.
- At the load, by the engine: the data set carries a small description of the club (a text file in the folder:
  name, short name, nation, division, stadium, capacity, colours, cash, reputation, squad wanted), and a variant of
  `season_records.c` adds it at every new game on that folder, for the base game too. This reuses tested code, but it
  is game code: a change of the engine, with the same-save checks (the base game must stay the same game).

## 4. Seasons and the Library's data sets

- A copy of the game's own data is a Custom data set that starts in 2001/02 (run 1's log: "data loaded from a database
  folder (Custom) in 2001"). Its club.dat and staff.dat no longer match a known database's fingerprint
  (`seasons_db_identify`, data set editor), so any edited copy is Custom; an edited Library data set then starts in
  the season its dates give (`measure_folder`, data set editor), not by its fingerprint.
- **In a season game a renamed club leaves its league.** Slice 15's club moves (`season_clubs.c` `move_clubs`, only
  when `season_game_changes()`) find each club of a season's list by its record id **and** its name (`same_name`), or
  by its name alone in the nation. A renamed club matches neither, so it is "a club in a target that no list keeps
  there" and leaves the division (`c->div = 0`), and another club fills the place. In England every league from the
  Premier Division down has lists. So a takeover in a Library data set, or in any game that does not start in
  2001/02 with changing rules off, loses its league. The takeover must either keep to the base game, or the club
  moves must learn the made club (for example the data set names the record and its old name, and the moves match
  the old name). Not tried in a run.
- A data set made from a Library data set travels as a data set of its own (Download, Upload, Cloud Saves); it is not
  in the Library unless the admin adds it.

## 5. What the page already has

- `web/dataset.js` (`DataSet`): opens and writes the 20 files; reads clubs (`clubs()`, `clubName`), a club's league
  (`leagueOf`: +0x57 into club_comp.dat), nations; moves players between clubs (`leaveClub`, `joinClub`, keeping the
  list packed); adds players and names (format 1 staff only). It edits no club field yet. A takeover adds: the club's
  fields of section 1, the stadium row, and "clear the squad" (a loop over `leaveClub` with +0x39 = -1).
- `web/savedit.js` and Squad Hub's Clubs tab (Club finances): edit a club of a **saved game** (balance in
  finance.dat, reputation, training, stadium, colours, attendances; club fields). The labels, ranges, colour picker
  and checks (minimum <= average <= maximum, seats <= capacity) can be reused for a data set; the record offsets are
  the same, the balance is not (a data set has cash +0x65, a save has finance.dat).
- Squad Hub's data set screens (`web/editor.js`, `setspanel.js`): the place for a "Take over a club" form; a new data
  set is a copy of the game's data or of a Library data set, as today.

## 6. The experiment (6 December 2026, native engine, 3.9.68 data)

Scripts and outputs outside the repo (the session's scratchpad); the steps were those of
`tests/smoke/custom_database_run.py` with Select Team scrolled to the club.

- The club: Exeter City, row 3735, English Third Division (club_comp row 10, 24 clubs), reputation 3,000, cash 0, 26
  players. The Conference (22 clubs) is a league the default Select League(s) does not run, so the run used the
  lowest league that plays by default.
- **Run 1, renamed and cash:** club.dat row 3735 +0x04 and +0x38 "Test Rovers", +0x65 5,000,000 (23 bytes changed).
  The game started (exit 0, no error line). Select Team listed "Test Rovers ENG D3" in Exeter's place; the human
  manager took it ("Test Rovers appoint Test Smoke as manager", "Board expecting difficult season", "2001/02 Third
  Division fixture list decided"). A holiday ran from 14 July to 20 October 2001 with no error ("Hull (10th) v Test
  Rovers (11th)"). The save after one day: names as set, cash 5,000,000, bank balance 5,164,186.
- **Run 2, also the squad emptied:** +0xd7 all -1, and staff +0x39 = -1 for the 26 players (104 bytes of staff.dat).
  The game started and played to 18 October 2001 with no error line ("Rushden 0:2 Test Rovers" on 15 September,
  Test Rovers 7th). Select Team showed 20 grey players for the club before the game was made (the club screen's
  virtual players, section 2). The save after one day held 25 player ids in the squad that are not rows of the
  save's staff table (virtual players: the ids follow the staff count). One of the 26 freed players had joined
  Stevenage by then.
- Not checked: the Conference as the club's league, a save and load of run 2, how fast the club signs real players,
  whether the human's team selection blocks a match with fewer than 11, the in-game Finance screen.

## Recommendation

**Build first: take over a club (size M).** A Squad Hub tool on a data set (a copy of the game's data):

1. Pick a club of a playable league (a nation, a division); refuse a key club, a national team and a B team.
2. Set the long and short name (refuse a key club's name and a name another club of the nation has), the colours
   (the 34), the stadium's name and capacity (a new stadium row when the stadium is shared), the reputation, and the
   money (the cash, held below 1.5 x reputation², or the reputation raised to fit it).
3. The squad: keep it, or clear it (every player a free agent). The game plays a cleared club on virtual players and
   signs real ones.
4. Write the data set; the player starts a new game on it as on any data set.

Its checks: `dataset.js` tests (the bytes changed and no others; a cleared squad's players free; the national teams
and every other club unchanged), a native run like the experiment (start, take the club, a season, save and load), and
the web checks. No game code changes, so the same-save set is not touched. Early access (`features.js`) as a new
feature, and the texts in ten languages.

**Later: a new club record (size L).** In the engine, on top of `season_records.c`: a description file in the data
set folder, read at the load of the base game too, with the club moves taking one club of the chosen league down.
Same-save checks (the base game without such a file must stay the same game), both engines, and a season game.

**Also later, small:** a generated young squad for a cleared club, from the fill of `season_records.c` (unattached
players) or new players made by `dataset.js`; and keeping the made club in its league in season games (section 4).

## Open questions for Mike

1. Take over first, a new record later: agreed?
2. Which data sets: only copies of the game's own data (2001/02, where the made club keeps its league), or Library
   data sets too, which needs the season code to learn the made club (section 4)?
3. What the player may set: names, colours, stadium name and capacity, money, reputation, professional status? Can
   the money be any amount (the game ties it to the reputation), and may the player raise the reputation, which also
   raises the wages the club may pay and the board's view?
4. The squad: keep and clear only, or also a generated squad? If generated, from unattached real players (as
   `season_records.c` does) or new made-up young players? Made-up players change who exists in the game world.
5. Which leagues: any league of a playable nation, or only the lowest of each nation? The Conference runs only when
   the player turns it on in Select League(s); should the tool say so?
6. Early access: is the tool a new feature for Club Legends first (the early-access skill says yes)?
