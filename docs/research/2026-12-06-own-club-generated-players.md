# Create your own club: a squad of made-up players

6 December 2026. Asked by the orchestrator for Mike, after `2026-12-06-create-your-own-club.md` ("the club note"). The
owner's design: the player picks a league and a club to replace, makes a new club in its place, and gets a squad of
new made-up players in a chosen club style (amateur, semi-professional, professional, youth-driven). The players are
editable like any player, the squad can be made again as often as wanted, and names and data fit the league and the
country. Research only: nothing is built here.

Original: the clean 3.9.68 `cm0102.exe`, read with a capstone disassembly; every function cited was read for this note
unless it says "not read". `rand(n)` is `utils_random` 0x90cfc0 (0..n-1). Data: the 3.9.68 files of the game's own
`Data`. Earlier notes cited by name: `2026-11-10-data-set-editor.md` ("data set editor"), `2026-10-19-club-records.md`
("club records"), the club note. Tables: `2026-12-06-own-club-leagues.tsv` (every league of the data: clubs,
reputation, CA, PA, age, players 19 or under) and `2026-12-06-own-club-ca-pa-by-age.tsv`.

## Answer

- **Made-up players work today, on both engines, with no game code change.** A copy of the game's data, written by the
  page's own writer (`web/dataset.js`), with Exeter City renamed "Test Rovers", its 26 players released and 25 new
  players added, started a new game, played through 2001/02 natively and 150 days in the browser engine, and saved
  with all 25 at the club (section 6).
- **The page has the writer already.** `DataSet.add` appends a staff row and a player row and links them; `leaveClub`
  and a club of -1 release a player. Nothing in the load limits 25 more rows.
- **The generator needs only CA, PA, positions, age, nation and names.** The game sets every attribute's level from
  CA at a new game, and fills attributes left at 0 from a real player of similar CA and position (section 3). So a
  generated player can leave the attributes at 0 and the game makes them as for its own data, or the page can write
  a shape the player then edits.
- **Names: take them from the nation's own names in the name tables, as the game does; add no new name rows.** The
  game's name index keeps one run of rows per nation, and new rows can replace a nation's run (section 2). The existing
  editor's new name rows did that; fixed in code review C22.
- **Old squad: release, do not delete** (section 4).
- **Size: M for the generator and its screen, on top of the takeover (M) of the club note.**

## 1. Records

What a player is in the data (data set editor, "A player's rows", read from `convert_staff` 0x52caa1 and the id pass
`FUN_005315a0`):

- `staff.dat` holds the staff table (6: format 1, 157-byte rows, 169,342 in 3.9.68), the non-player table (9) and the
  player table (10: 70-byte rows, 139,769), one after another; `index.dat` gives each table's count and offset.
- A player is a staff row (names, birth, nation +0x1a, second nation +0x1e, club +0x39, job +0x3d = 11, joined +0x3e,
  contract end +0x46, personality +0x56..+0x5d, flags +0x5f = 2, preferences +0x61..+0x90, player row +0x91) and a
  player row (id, CA +0x05, PA +0x07, positions +0x0f..+0x1a, attributes +0x1b..+0x44).
- Ids are rows: every id in the data is its row, and the id pass turns ids into pointers to that row. A new person's
  id is the staff count, his player row the player count. Rows go at the end of their table; the counts and the
  offsets of the later tables of `staff.dat` change in `index.dat`.
- A club's squad list (+0xd7, 50 ids, packed) holds every player of the club. At a new game `create_game` sets staff
  +0x39 for each squad member (the club note, section 2), and `CONTRACT_MANAGER::initialise_all_staff_contracts`
  0x4c7560 makes each contract from the staff row (0x4c7832..0x4c785e); a player with no contract end gets 1 to 6
  years (0x4c7696..0x4c7768).
- No other index refers to a player. The contract index (0xae2d0c, staff id × 0x4f, `season_records.c`), the key ids
  and the reserve are made at the load from the counts. `src/cm3/key_ids_table.c` has no chain of people's names:
  only colours, nations, continents, club and staff competitions, and clubs. So no rule finds a person by name, and a
  made-up person cannot take or break a key.

**Limits.** The load sizes each table from its count (0x52990e..0x529cc0, data set editor), so there is no fixed
maximum; ids must be the rows, in order. A club takes at most 50 players (`joinClub` refuses the 51st). The game adds
its own reserve of 23,000 staff rows for people it makes later (`2026-10-18-staff-reserve-boxes.md`); 25 more rows in
the data do not touch it.

**Already done in the port.**
- The data set editor adds players to data in format 1 (the game's data and copies of it). Its check (data set
  editor, "Checks of an edited copy") loaded the result through the loader port with no error.
- `season_records.c` (slice 15b, club records) appends staff, player, name and history rows to the files it merges
  for a season game: `add_squad` writes staff rows in both formats (0x9d and 0x6e bytes, with a preference row for
  the second), new name rows, and careers (season_records.c `add_squad`). Season games with club records load them, so
  appended people go through the game's own load path, in both formats.
- Neither makes players from nothing: the editor takes the fields from the player, `season_records.c` copies people
  of another database.

**Both engines.** The browser build is the same translated code as the native build (web/README.md). The experiment
ran both (section 6).

## 2. Names

- Three tables: `first_names.dat` (44,281 rows), `second_names.dat` (104,395), `common_names.dat` (13,256), 60 bytes
  a row: the text (51), the row as id +0x33, a nation +0x37, a count byte +0x3b (data set editor).
- **The game's index.** `database_build_nation_name_index` 0x539750 makes a table of 0x24 bytes per nation at
  [0xae2338] (0x539750..0x539766). It is called at 0x82836c in `create_game` 0x828110 and at 0x82b801 in
  `load_game_data` 0x82a9c0, so it is built from the data at every new game and every load of a save. For each name table it walks the rows in order
  (0x539862..0x53992a second names, 0x539932..0x5399fb first names, 0x539a03..0x539acb common names), skips a row
  whose nation is not 0..nations-1 (0x53988c..0x53989b), and groups **consecutive** rows of one nation: when the
  nation changes it stores the previous run's first row, row count and the sum of its count bytes for that nation
  (0x5398b6..0x5398dc), overwriting any earlier value. The run in progress at the end of the table is never stored
  (no store after the loop, 0x539932).
- **The data fits that:** in all three tables each nation's names are one contiguous run (202, 202 and 199 runs, no
  nation with two). England has 836 first names (rows 17,774..) and 4,721 surnames, Scotland 345 and 1,442. The last
  valid run (the Dominican Republic: 4 first names, 3 surnames, 1 common name) is not stored. The nation of a name
  row is the name's own nation, not every player's: only 31% of players' first names and 69% of their surnames carry
  the player's nation.
- **How the game picks a name for a nation** (`database_pick_first_name_for_nation` 0x539c60;
  `database_pick_second_name_for_nation` 0x53a1b0 the same on the second names and the nation's +0x1c, +0x04):
  - with more than 100 rows in the nation's run (0x539c89..0x539c8f): 20 random rows of the run (0x539ca0,
    0x539cb1..0x539cde), keeping the one with the highest count byte, compared as a **signed** byte (0x539cec..0x539cf7).
    A first name of one letter or with a "." is passed over (0x539cf9..0x539d38);
  - with 100 or fewer: the nation's group byte +0x77 picks a key nation through a jump table (0x539df0..0x539f0e, for
    example [0x9cf458], [0x9cf298]; one case picks one of two by rand(2), 0x539ea5..0x539ecf), and the name comes from
    that nation's run (from 0x539f3d). Group 0: a random row of the whole table (0x539daa..0x539def; the first-name
    picker then takes the row from the second-name table [0xae23f4] at 0x539dd9, an original quirk);
  - no nation: a random row of the whole table (0x539d6b..0x539da9).
  The youth players of a season end (`PLAYER_REGEN::regenerate_as_youth_player` 0x7abac0) and the virtual players
  (`VIRTUAL_STAFF::create_virtual_player` 0x90e0a0, from the club's nation, 0x90e123..0x90e1ab) take their names from
  these pickers.
- **What the generator should do:** the same, in the page: for the club's nation, the run of its rows in each table
  (more than 100 rows: best of 20 by count byte; else the run of the key nation for its group), and reuse those rows.
  No new name rows, so the index is the same as the game's own. Avoid a first name and surname pair that a real
  person of the data already has.
- **A defect in the existing writer, now fixed** (code review C22, branch `claude/dataset-name-rows`).
  `DataSet.nameId` appended a row for a name the tables lacked with the player's nation, after the last row. Rows of
  two nations appended in turn (a new Italian name, then a new English name) made the first a stored run, which
  **replaced that nation's own run**: Italy's index then pointed at the appended rows, so every Italian name the game
  made took the fallback of another nation. It also raised a name's count byte to 255, which the signed compare never
  picks above 127. The fix writes new name rows with no nation (-1), which the builder skips without ending a run
  (0x53988c..0x53989b), and stops the count at 100, the data's highest. The made-up players reuse names and do not
  go through `nameId` at all (section 7).

## 3. Strength: how the game sets a player's level

Read by a helper with the same tools; the disassembly of each function is kept outside the repo. Every formula below
is from the code at the addresses given.

### At a new game: `database_player_initialisation` 0x535a80

- **The level is CA.** In the second pass (0x53898b..0x538a68) 18 attributes (Anticipation, Crossing, Decisions,
  Dribbling, Finishing, Handling, Heading, Long Shots, Marking, Off the Ball, One on Ones, Passing, Penalties,
  Positioning, Reflexes, Tackling, Throw Ins, Creativity) are stored relative to CA: r = trunc(clamp(10v - CA, -200,
  200) / 2) (0x5389fc..0x538a4b). `staff_normalise_player_physical_attributes` 0x538ec0 then checks Pace,
  Acceleration, Technique, Work Rate and others against CA (0x538efc..0x5390e4), and
  `staff_normalise_player_attributes` 0x538bc0 moves the core relative values so their mean is -20 (0x538c34..0x538e97).
  The game shows an attribute as `player_attribute_rating` 0x544380: x = 0.05·(CA + 2r) + 10, rating =
  trunc((x + 0.1x²)/3 + 0.5), 1..20. With r at -20 an average attribute shows 7 at CA 40, 9 at 80, 10 at 100, 11 at
  120, 13 at 140, 15 at 180. **So the data values of those 18 attributes give only the player's shape; CA gives the
  level.** The other attributes keep their 1..20 values, within the physical check.
- **An attribute of 0 is "random"** (0x537636..0x537bd3): the game picks a donor among 250 random players with CA 1..200
  by a score of CA difference and position likeness (0x537665..0x537831), and fills each 0 from the donor's value moved
  by (CA - donor CA)/10 and rand(6) - 3 (0x53791d..0x5379d0); without a donor value, rand(11) + CA/10 - 5. Work Rate and
  Natural Fitness, young players' Strength, Stamina and Influence, and a goalkeeper's outfield attributes get their
  own rules (0x537a2f..0x537abc, 0x537bb0).
- **PA:** a value of 1..200 is kept (a player under 25 gets a new one with 1 chance in 25, 0x536af0..0x536b15, and any
  player can be turned into a random potential: 1 in 2000 to -2, 1 in 750 to -1, 1 in 100 to 0, 0x53621b..0x53626c).
  -1 becomes about 80..160 and -2 about 120..200 (0x536a19..0x536c59); 0 a draw from the table at 0x9b5988
  (0x536b1b..0x536be3). PA is then at least CA.
- **CA 0** becomes a low value from PA and age (0x536c61..0x536d58); in the data's lower leagues this is common (Serie D:
  1,591 of 3,489 players), so their new-game CA is mostly in single figures. CA above PA becomes PA - rand(40)
  (0x536d5c..0x536e86).
- **Age:** from the birth date (staff +0x10); outside 14..50 a new date is drawn (0x536804..0x53693b).
- **Positions:** a goalkeeper rating of 16..19 becomes 20; with no position at 20 the best of 6..19 becomes 20; with
  none above 5 a profile is drawn; one foot becomes 20 (0x536efe..0x537636).
- **Personality:** values outside 1..20 are drawn (0x535ea4..0x536195).

A check against a new game of the game's data (the all-leagues save of the test fixtures, 57,369 players matched by
name and birth): the data's CA was kept for 98.9% and its PA for 96.5%; CA 0 became a median of 13.

### Youth players at the end of a season: `PLAYER_REGEN::regenerate_as_youth_player` 0x7abac0

- It reuses the player row of a retired player (0x7abb06..0x7abb38): his PA, positions and most attributes.
- Nation: the pool's, or with 1 chance in 4 for a nation of fewer than 100 players another nation with 100 or more
  (0x7abcd7..0x7abd1d). Names from the pickers of section 2.
- CA from PA by position: attacker 0.3·PA + rand(0.6·PA), defender 0.25·PA + rand(0.55·PA), goalkeeper 0.25·PA +
  rand(0.5·PA), other 0.25·PA + rand(0.6·PA) (0x7ac3dd..0x7ac73b). Age mostly 16..20, with CA caps of 80 to 110 by age.
- Club: a score of 5000 + rep − |current rep − rep| − |PA·50 − rep| − |CA·50 − rep| and training bonuses
  (`player_regen_score_club_for_player` 0x7ad220, 0x7ad231..0x7ad276): **the game puts a player of ability A at a club
  of reputation about 50·A.**

### Virtual players: `VIRTUAL_STAFF::create_virtual_player` 0x90e0a0

A copy of a random real player's row of the same position group (0x90e486..0x90e5ef) with CA from the club's reputation
(0x90e5f1..0x90e6e0: above 5000, 0.016·rep + 20; at 5000 or less, rep/25 − 100, which is 0 or less below about 2500)
and PA = CA. They are stand-ins for a match and far weaker than real players in the lower leagues: not a model.

### The numbers by league (2001/02 data)

From `2026-12-06-own-club-leagues.tsv`; CA and PA without the values of 0 or less. "Best 11 / 12-22" is the mean CA of
each club's 11 best and its players 12 to 22 after a new game (the all-leagues save).

| League | Club rep | CA mean, p10..p90 | PA mean, p10..p90 | Age | Best 11 / 12-22 | Under 20: CA / PA |
|---|---|---|---|---|---|---|
| English Premier | 7075 | 119, 70..157 | 151, 124..175 | 23.1 | 150 / 131 | 81 / 133 |
| English First | 5146 | 100, 65..130 | 127, 103..150 | 22.9 | 120 / 96 | 78 / 120 |
| English Second | 4167 | 85, 58..110 | 118, 100..140 | 22.6 | 102 / 78 | 64 / 111 |
| English Third | 3125 | 72, 41..97 | 106, 75..130 | 22.4 | 88 / 57 | 52 / 93 |
| Conference | 1841 | 63, 37..86 | 93, 65..120 | 24.2 | 76 / 45 | 43 / 81 |
| Isthmian, Northern, Southern Premier | about 1000 | 51..54, 30..77 | 78..82 | 24.5..26.1 | 51 / 23 (Isthmian) | |
| Scottish Premier | 5750 | 102, 67..135 | 132, 105..160 | 23.3 | 126 / 105 | 77 / 126 |
| Scottish Third | 1450 | 55, 30..80 | 79, 55..110 | 23.8 | 69 / 45 | |
| Serie A | 6917 | 119, 66..164 | 153, 120..181 | 21.7 | 148 / 124 | 76 / 126 |
| Serie D | 764 | 35 | 74 | | | |
| Spanish First | 7500 | 129, 99..155 | 149 | 25.6 | 145 / 123 | |
| Bundesliga | 7722 | 135, 102..157 | 153 | 25.6 | 150 / 134 | |
| French First | 6611 | 99, 50..135 | 134 | 22.0 | 136 / 118 | 72 / 125 |
| Eredivisie | 5861 | 112, 65..142 | 142 | 22.6 | 134 / 118 | 84 / 135 |

In every league a club's best 11 sit at about the 70th to 80th percentile of the league's CA, and players 12 to 22 at
about the 25th to 50th. CA/PA by age (`2026-12-06-own-club-ca-pa-by-age.tsv`): 0.54 at 17, 0.64 at 19, 0.72 at 21,
0.77 at 23, 0.80 at 25, 0.82 from 27.

### Styles, relative to the chosen league

A proposal from the numbers, for Mike to settle (P = percentile of the league's CA in the data, without zeros):

| Style | Best 11 CA | Players 12-22 CA | Ages | PA | Club status |
|---|---|---|---|---|---|
| Professional | about P75 | about P40 | mean 24..26: 3 of 20 or under, 6 over 30 | CA / ratio of the age (table above) | 1 |
| Semi-professional | about P50 | about P20 | mean 26..27 | nearer CA: less growth | 2 |
| Amateur | about P25 | P5..P15 | 18..36, mean about 26 | close to CA, except the young | 3 (a running division makes it 2, the club note) |
| Youth-driven | 5 or 6 of 27..32 at P50..P75 | 16 to 18 of 16..21 | mean about 21 | of the young: the league's PA at P60..P95; CA by the youth formula, 0.25·PA + rand(0.6·PA), capped as the game caps by age | 1 or 2 |

Squad: 22 to 25 players, 3 goalkeepers, 8 defenders, 8 midfielders, 5 or 6 forwards, each with one position at 20 and
a side.

### What the generator writes

- CA and PA, both 1..200 (never 0: a 0 is drawn again by the game).
- One position at 20 and a side; the goalkeeper's rating 20 and the rest low.
- A full birth date (age 16..36), nation, names (section 2), contract end, club.
- Attributes: two choices. (a) Leave them at 0: the game fills them at each new game from a real player of similar CA
  and position, so the shape changes from game to game. (b) Write a shape (for example from a donor of the data, as
  the game does, or from position templates), which the player then edits. Either way the level follows CA; an edit
  of the 18 relative attributes changes the shape, not the level. Recommendation: (b), so the editor shows real
  values and the player's edits stay; use the game's donor rule (0x537665..0x5379d0) so the shape is as the game's.
- Personality 0 (the game draws it) except Determination where the style wants it.

## 4. The replaced club's old squad

- **Release** (as the club note, run 2, and the experiment): each player out of the squad list (`leaveClub`), his
  club -1 and job 0. At a new game he gets no contract (0x4c7832..0x4c7837) and is a free agent; AI clubs sign them
  (one of 26 had joined Stevenage within a month in the club note's run). Nothing else changes; his career history
  (staff_history.dat: 388 rows at Exeter, 182 people) stays, and still names the club's row, which is now the new
  club.
- **Delete:** ids are rows, so taking a row out moves every later staff id, player row and name use: the staff
  history, the preferences (+0x61..+0x90 of every staff), the squad lists of every club, the contracts. That is the
  whole renumbering that `season_records.c` does for national team ids, for the 169,342 people. Large, and a mistake
  would break the data set.
- Free agents in a lower league do not change the game's balance much; the game's own data has 25,372 free players.
- **Recommendation: release.** Optionally ("Keep them out of the game") a released player could get a club of none and
  a retirement flag, but the game has no such field in the data that this note found; not worth it.
- What stays with the club's row, whatever the squad: its history (club comp history: Exeter is named in 2 rows, 1977
  and 1990), the careers that name it, its rivals, stadium and records. The club note covers the club's own fields.

## 5. Effect on the game

- **No game rule looks at made-up players differently.** They are rows like any other: the new game pass of section 3
  treats them as the data's players, the key ids name no person, and the port's rules (season code, Q152 checks) do
  not look at people by name except where noted below.
- **The same-save checks stay the same.** They run on the clean data (`tests/smoke/smoke_run.py`), which the page never
  changes: a data set is a copy in the user folder (`Databases/<name>`). The game code is not touched.
- **Port code that reads people of a data set:**
  - `measure_folder` (season_dates.c) matches people of a Custom data set with the game's data by first name, surname
    and day of birth to find the data's season (at least 2,000 matches, 80% of them agreeing); made-up people match
    nobody, and a copy of the game's data still shares nearly all of its people, so 25 more change nothing. A made-up name and birthday equal to a real person's would count once;
    the generator avoids real pairs (section 2).
  - `season_records.c` `add_squad` skips a person that the start data holds (`person_key`), only for its own records.
  - The club moves of a season game (the club note, section 4) concern the club, not the players.
- **Data sets made from Update Team data** keep staff in format 2 and preferences in table 22, where `add` refuses
  (data set editor, "Not done"). Made-up players there need `add` to write format 2 rows, as `season_records.c` does.
- The game's balance: a made-up squad is as strong as its CA says. In the experiment, flat attributes of 6..12 with CA
  60..110 in the Third Division gave a club that finished 23rd or 24th (section 6), which is the "amateur in a pro
  league" case; the styles of section 3 set CA from the league.

## 6. Experiment (6 December 2026)

Scripts and outputs outside the repo (the session's scratchpad).

- **The data set**, written by `web/dataset.js` in Node: a copy of the game's data; club row 3735 (Exeter City)
  renamed "Test Rovers" (long and short name); its 26 players released (`write` with club -1: out of the list, club
  -1, job 0); 25 players added with `add`: nation England, born 1975..1984, contract to June 2003 or 2004, 3
  goalkeepers, 8 defenders, 8 midfielders, 6 forwards (position 20 and a side), CA 60..110, PA CA..CA+40, every
  attribute 6..12. Changed files: club.dat, first_names.dat, second_names.dat (18 new surnames, one nation), staff.dat,
  index.dat. Reread: staff 169,342 → 169,367, players 139,769 → 139,794, the squad the 25 new ids;
  `check_squad_lists` (tools/seasons/own_db/convert.py) passes.
- **Native engine** (this checkout's build), the human manager on Test Rovers (the club screen shot shows the 25 new
  names), Go on Holiday, no error line in any run, exit 0:

  | Run | Changing rules | Result |
  |---|---|---|
  | save after 150 days | on | 27 matches to 8 December 2001; the save holds the 25, 24 at the club (one sold to West Brom), 8 real players signed |
  | to February 2003 | on | ran on with no error |
  | save after 520 days | on | 2001/02: 23rd of 24; the club stayed in the Third Division (a season game moves the clubs of its lists; the Third Division has none) and plays 2002/03; 25 in the save, 21 at the club; the human manager sacked |
  | to February 2003 | off | ran on with no error |
  | save after 520 days | off | 24th; relegated to the Conference, which the default leagues do not play; 25 in the save, 20 at the club |

- **Browser engine**: the live site's engine (`/engine/cm0102_recomp.wasm`, JSPI build) in headless Chromium with the
  page's loader and the local server, the data set put in the user folder `Databases/` and chosen in settings.txt (the
  page's own Upload and Use screens were not driven). Runs of 60 and 150 days: the club screen shows Test Rovers with
  the 25; 30 matches to 8 December 2001; the save after 150 days holds the 25, 24 at the club; no error line and no
  page error.
- Not done: the browser with changing rules off, the browser into 2002/03, the Upload/Use screens, a style other than
  flat attributes, attributes left at 0.

## 7. Plan and size

The whole feature, on the takeover of the club note:

| Part | What | Size |
|---|---|---|
| Takeover (club note) | pick a nation, a league, a club (refusing key clubs, `g_key_club_chain`); names, colours, stadium, money and reputation; release the squad | M |
| Generator (`web/clubgen.js`, no DOM, tested in Node) | per style: count, positions, ages, CA/PA from the league's own distribution read from the data set (the percentiles computed in the page, not a fixed table); names from the nation's runs (section 2), no real pairs; birth dates; contracts; attribute shapes by the donor rule; a seed, so "make again" gives a new squad and the same seed the same one | M |
| Writer | `DataSet.add` for each, with the ids of existing name rows written straight into the staff row (+0x04, +0x08, +0x0c), not through `nameId`, so no name's count moves and "make again" leaves the name tables as they were (a name the player types in the editor goes through `nameId`: no nation, count at most 100); "make again" takes the previous made-up players out: they are the last rows, so they are cut from the ends of the tables (no renumbering), or released if the data set had other changes after them | S |
| Screen (Squad Hub, data sets) | a "Create your club" form: nation, league, club, name, colours, stadium, money, style; a squad list with Make again; each player opens the existing player editor (`editor.js`, the data set form) | M |
| Editor fixes (section 2) | done in code review C22 (new name rows with no nation, count at most 100) | - |
| Checks | Node tests of the generator (counts, ranges by style and league, names of the nation, no real pairs, same seed same squad) and of the writer (bytes, index.dat, a cut of the made-up rows); editor-check with the form; a native run as section 6 for each style; early access (`features.js`), texts in ten languages | M |

Overall L (two M parts and the checks), with the takeover. No engine change; the same-save checks are not touched.

## Open questions for Mike

1. **Styles:** the four of section 3, with those levels? Others (for example "Galácticos": a squad at the top of the
   league; "Veterans")? Recommendation: the four, levels as proposed, tuned after a few test seasons.
2. **Strength relative to what:** the chosen league (recommended: a semi-pro squad in the Premier Division is weaker
   than one in the Conference), or a fixed level per style?
3. **Attributes:** written by the generator so the editor shows them and the player's edits stay (recommended), or
   left at 0 so the game makes them at each new game?
4. **Editing:** the player editor shows the data's values; the game then sets the level of 18 attributes from CA. Say
   so in the editor for data sets ("CA sets the level; these set the shape")? Recommended.
5. **Names:** only names of the club's nation (recommended), or a mix by the league's foreign share?
6. **Make again:** the whole squad only, or one player at a time too? Recommended: both.
7. **Squad size:** 22 by default (the season fill's 22), between 16 and 30?
8. **Update Team data sets:** made-up players need format 2 rows there; in the first build, or later? Recommended:
   the game's own data first.
