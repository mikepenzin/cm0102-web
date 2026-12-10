# Create club and Create player on Update Team data sets (format 2) (2026-12-09)

Research for the owner's decision of 9 December 2026: Create club (`web/ownclub.js`, features.js `own-club`) and
Create player (`web/editor.js`, `web/dataset.js`) on every data set the page can open, Update Team data sets too.
Read-only: no code changed. Sources: `cm0102.exe` of the clean files (SHA-256 `0c78e7da…`, the manifest's), read with
objdump; the 26 data sets of the live Library (downloaded to a scratch folder, not kept, not committed); the hand port
`src/cm3/database.c`; `web/dataset.js`. The function map was not used.

## Result

It can be done safely, and it is small. The page's writer (`DataSet.output`) already rebuilds a file of several tables
and moves the later tables' offsets in index.dat, and it already knows table 22's 52-byte rows (`ROW[22]`). Only two
places refuse format 2: `add` (dataset.js ~l.403) and `takeOverProblem` (~l.443). A new player in format 2 needs a
110-byte staff row, a 70-byte player row (as now) and one 52-byte preferences row; a made club needs nothing new: a
take over keeps the club's row, division, league and competition places, in both formats.

## Which data sets are format 2

Every Library data set but one. Read from each set's index.dat and staff.dat:

| Data sets | Staff (table 6) | Table 22 |
|---|---|---|
| Original 3.9.68 | format 1, 157 bytes | none (table 8, empty, instead) |
| the other 25: every Update Team set from October 2003 to October 2026, and Original 3.9.60 and 3.9.65 (Swedish fix) | format 2, 110 bytes | format 1, one row per staff row |

In all 25: the index header's two ints are 0; staff.dat holds tables 6, 9, 10 and 22 in that order, from offset 0, with
no gap; every staff row's id is its row; every preferences row's id is its row; every staff row's preferences link
(+0x65) is its own row (e.g. October 2026: 175,044 of 175,044). Four sets have bytes after table 22 (October 2016 and
October 2014: 232, September 2010: 164, September 2005: 1,856); the game reads by offset and count, and `output` keeps
bytes after the last table where they are (after the new rows).

## How the game reads them (cm0102.exe)

- **The read loop** 0x52b37c: `cmp [esi+0x33], 0x16; ja; jmp [eax*4+0x52da34]` — a case for each table 0..22. Table 6
  goes to 0x52c164, table 22 to 0x52c2e4 (the table at 0x52da34, entries 6 and 22).
- **Table 6** 0x52c164: when the 157-byte buffer of the sizing exists (`[0xae2404]`, format 1) it reads into it with
  0x54e780 (later converted by convert_staff 0x52caa1); else (0x52c224) it reads into the staff array `[0xae23bc]`
  with **0x54e630**: `cmp [entry+0x3f], 2` — any other format stops the game with an error (line 0x33a) — then one
  `fread(array, 0x6e, count)` (0x54e6d5..0x54e704). So a format 2 row is the game's own 110-byte staff record, read
  as it is, from row 0.
- **Table 22** 0x52c2e4: reads into the preferences array `[0xae23c8]` with **0x54fc10**: format must be 1 (`dec eax`,
  else the error line 0x539), then `fread(array, 0x34, count)` (0x54fcb3..0x54fce2).
- **Sizing** 0x52990e (the table at 0x52d9d8): table 6 at 0x529b31 makes the staff array of count + the manager rows +
  0x5f05 or 0x52d reserve rows, and the 157-byte buffer only when the format is 1 (0x529b63..0x529b8a); table 22 at
  0x529b9a makes the preferences array of count + the manager rows (`[0xae2370]`), 0x34 bytes a row.
- **Links**: the id pass (FUN_005315a0, `database_links.c`; `preferences_fields` and `staff_fields` in
  `src/cm3/database.c`) makes the staff row's +0x61 (player), +0x65 (preferences), +0x69 (non-player) and the
  preferences row's 6 clubs (+0x04) and 6 people (+0x1c) into pointers; -1 is none. So a new row's links must be a
  row of its table or -1.

## The rows

**Staff, format 2 (110 bytes)** = the format 1 row up to +0x60 (the same offsets: names, born, year, nations, national
team +0x24/+0x28, the two dates +0x29/+0x31, club +0x39, job +0x3d, joined +0x3e, contract end +0x46, +0x4e, +0x52,
personality +0x56..+0x5d, +0x5e, flags +0x5f, +0x60), then player row +0x61, preferences row +0x65, non-player row
+0x69, one byte +0x6d. The favourite clubs and people are not in the row (format 1 holds them at +0x61..+0x90).

**Preferences (52 bytes)**: id, 6 club ids, 6 staff ids. 161,100 of October 2026's 175,044 rows are all -1.

**What the October 2026 players (flags 2, 139,436 rows) hold**, where it differs from 3.9.68: second nation -1 for
115,506 (3.9.68: -2), national team -1 for all (3.9.68: -2), +0x60 255 for 119,297 and 0 for 20,137 (3.9.68: 0),
+0x6d 0 for 63,769 and leftover bytes (205, 211, 210 …) for the rest; non-player -1 for all; +0x5e 1; job 11; the
dates +0x29/+0x31 "no date" (31, 1900). Negative ids are none either way, and the game's own reserve rows write 0 at
+0x60 and +0x6d (`blank_staff`, 0x52a1c2).

## The recipe

**A new player in format 2** (Create player, and each made player of Create club):

1. Staff row at the end of table 6: id = the staff count; the fields as `add` writes them now up to +0x60; second
   nation and national team -1 (the format 2 data's own "none"); +0x60 0, +0x6d 0; player +0x61 = the player count;
   preferences +0x65 = the preferences count; non-player +0x69 = -1. Not the format 1 lines that write +0x61..+0x90,
   +0x91, +0x95, +0x99 (they would overwrite the links).
2. Player row at the end of table 10: as now (zeros, id, the fields).
3. Preferences row at the end of table 22: its id, then 12 × -1.
4. index.dat: counts of 6, 10, 22 up by one; offsets of 9, 10, 22 moved (`output` does this, per table, by the order
   of the offsets). No other file changes but the name tables (a new name, as now) and club.dat (the squad slot).
5. Make again (`dropMade`) and a refused add take the preferences row back out too.

A set whose layout is not this one is refused with a plain line (see Scope; none of the 25 sets is like that).

**A made club**: no new row. `takeOver` writes the club's row (name, short name, status, cash, reputation, kit),
its ground (a copy when shared: a stadium row, format 1 in both), releases the old squad (staff +0x39 -1, +0x3d 0:
the same offsets in format 2) and empties the 50 squad slots and the 20 selected; then the made players as above. The
club keeps its row, nation, division, league table place and competition places, as in format 1. Other people's
favourite clubs that name it (preferences rows) still name it, as in format 1.

## Risks

1. **Wrong bytes stop the game at load** (0x54e630/0x54fc10 stop on a wrong format; a wrong size shifts every later
   table). Guard: a round-trip test on the real sets (below) and a full compare of every byte but the new rows and
   the touched fields; a load and a season in the real engine.
2. **An edited copy is a Custom data set** (the SHA-256 of club.dat and staff.dat no longer match,
   `seasons_db_identify`), whose season the game measures from the dates of birth (`plan_for_folder`,
   season_dates.c ~l.548..577). I ran the page's `dateShift` (the same measure) on all 25 sets against the 3.9.68
   data: 23 measure their own season. **Two do not**: September 2005 Helvete measures 2004 (known 2005), October 2003
   Sawczuk measures 2001 (known 2003). A copy of either with a made club starts a season earlier than the set itself.
   This is true today for any edit of a player in those two sets (format 2 edits are already allowed); Create club
   only makes it more common. The editor already shows the season it measures. Not fixed by this work (Needs the
   owner).
3. **Defaults the data does not explain**: +0x60 (255 for most format 2 players, 0 for 20,137; meaning unknown) and
   +0x6d. 0 is what the game's own reserve rows write and what 3.9.68 players hold; the engine run checks it.
4. **Same-save rule**: none. The change is in the page, not in the game; the game's decisions with the same data are
   unchanged. A made data set is new data, as in format 1.

## Plan in slices

1. **Writer** (dataset.js, ~40 lines): `add`, `dropMade` and the refusal for format 2 as above; `takeOverProblem`
   loses its format line. Tests: `test/fakes.mjs` gets a format 2 variant (tables 6, 9, 10, 22 in staff.dat); unit
   tests in `dataset.test.js` and `ownclub-writer.test.js` (add, Make again, a refused add, the round trip with the
   page's own reader, every other byte unchanged); a real-data test like `ownclub-real.test.js` that runs with
   `CM_UT_DIR` (a Library set unpacked by hand; skipped without it): take over a club of October 2026 with 22 made
   players and one Create player, read back, compare the whole file but the new rows and the touched fields.
   Also `layoutProblem()` and unit tests: a format 2 fake passes; malformed fakes (no table 22, a short table 22, an
   id that is not its row, format 3) are refused, and a refused add leaves `output()` byte-identical.
2. **Create player**: nothing to change in editor.js beyond the refusal's text; `editor-check.mjs` gets a format 2
   data set and adds a player.
3. **Create club**: `ownclub-check.mjs` and the clubgen tests on a format 2 set; the club list no longer greys every
   club.
4. **Texts**: the two lines "… in the format of the game's own data only" go from the page (and the ten tables, skill
   web-languages); a new refusal line for a malformed set (ten languages). web/README.md ("Data sets", "Create club"),
   the 2026-11-10 note's "Not done", the feature's README "Update Team data sets later".
5. **Engine run**: a native build (`cmake -DCM0102_EXE=…`; the clean exe is served at `/game/cm0102.exe` and matches
   the manifest) with a game folder; October 2026 with a made club: new game, the made club's first fixtures, holiday to
   the season's end. Whether the rest of the game folder can be put together in this container is the open point;
   else Max runs it on his machine with `tests/smoke/update_team_sweep.py`'s steps.

Size: small. Slices 1–4 are about a day of work and review; slice 5 depends on the game folder. The engine run covers one set per year band at least (3.9.60, 2003, 2005, 2010, 2016, 2026), all 25 if the
machine allows (the sweep `tests/smoke/update_team_sweep.py` ran 49 folders at ~75 s each).

## Scope: any data set whose layout is known (the owner, 9 December 2026)

The owner's decision replaces an earlier "given data sets only" scope (a fingerprint list, dropped): no limit by where
a data set came from. The page reads the layout from the data, as the game does, and writes only to a layout it knows.

**The layout check** (`DataSet` reads it once when a set opens; `layoutProblem()` gives a line or null):

- Staff format 1 (table 6 has format 1): as today (the 157-byte rows; `add` and the take over as now).
- Staff format 2 (table 6 has format 2, which 0x54e630 needs): table 22 is there with format 1 (0x54fc10 needs it);
  tables 6, 9, 10 and 22 are in staff.dat; the count of table 22 is the count of table 6; the last staff row's id is
  its row and its +0x65 is its own row; the last preferences row's id is its row; the last player link (+0x61 of the
  staff rows) is below the player count. (Every row is checked at the first add, once: ids = rows for staff and
  preferences, +0x65 = the row; 175,044 rows take a few ms.) All 25 format 2 Library sets pass; nothing else is
  needed for them.
- Anything else (another format number, table 22 missing or of another count, ids that are not rows): the layout is
  not one the page knows. Create club and Create player write nothing and show one line in place of the club list and
  of the Create player form: "This data set's layout is not supported yet, so clubs and players cannot be made in
  it." (ten languages). Editing existing players stays as today.

**A refused or failed add changes nothing**: every check comes before the first byte is written (as `takeOver` does
now), and `add` takes its rows back out (staff, player and the new preferences row) when `write` refuses; the output
of a refused add is byte-identical to the input (a unit test on a malformed fake).

**What an odd community set could still do**: a set that passes the check but means something else by a byte the page
does not write (+0x60, whose meaning is unknown: 255 for most format 2 players, 0 for 20,137 of October 2026's) gets
the new player's 0 there, the value the game's own reserve rows have; the page never reads or changes that byte of the
set's own rows. A set with table rows that pass the check but have wrong contents elsewhere (a broken club, a bad
name row) is as broken in the game with or without a made club: the page does not make it worse, and the editor's
existing checks (row bounds, `DataSet` constructor: every table inside its file) still stop an unreadable set at open.

**Nothing is taken away**: format 1 sets (uploaded ones too) work as today; format 2 sets gain both tabs; the two
"format of the game's own data only" lines go.

## Early access

No new key. Create club and Create player are `own-club` (features.js; both tabs already take its gate, editor.js ~l.418, ownclub.js ~l.21 and ~l.351),
and this widens them to more data sets, which the early-access skill does not list as a feature of its own. The
format 2 sets follow the `own-club` day: Club Legends while it is early, everyone after. If `own-club`'s day has passed
when this ships, every player gets it at once (Needs the owner).

## Engine run (9 December 2026)

A native build of this branch (`cmake -DCM0102_EXE=<clean cm0102.exe>`, Linux, SDL dummy drivers) with the clean game
folder (all 762 files of `tools/clean_files/manifest.tsv`, checked). In each data set `tools/web/make_club_set.mjs`
made a club as the page does (`takeOver`, `makeSquad` style pro, 22 `addMade`, and one Create player with no club):
the club of England's second tier with the most players that the game does not look for. Then
`tests/smoke/made_club_season.py`: a new game on the data set (England's leagues, the smoke run's steps), holiday,
the save 345 game days later, past the end of the season. In the save the made club ("Test Rovers", found by name: the
save keeps the loaded nations' clubs only, with ids of its own) has its season in its records (club records.dat: one
node a club that played a season in a league), as every other club of the loaded leagues, and its made players in its
squad (October 2026: 20 of the 22 still there, the others sold in the season, and the club's own signings).

| Data set | Format | Club replaced | Result | Seconds |
|---|---|---|---|---|
| the game's own data (control) | 1 | Coventry City | ok, squad 38 | ~300 |
| Original 3.9.60 (Swedish fix) | 2 | Coventry City | ok, squad 39 | 311 |
| October 2003 Sawczuk | 2 | Coventry City | ok, squad 38 | 332 |
| September 2005 Helvete | 2 | Plymouth Argyle | ok, squad 35 | 330 |
| September 2010 ODB | 2 | Queens Park Rangers | ok, squad 32 | 316 |
| October 2016 | 2 | Sheffield Wednesday | ok, squad 40 | 338 |
| Winter 2025 | 2 | Norwich City | ok, squad 30 | 386 |
| October 2026 | 2 | Millwall | ok, squad 29 | ~600 |

Not run here: the browser build (Emscripten) and the same-save checks of the skill, which need Max's fixture saves; the
change is in the page, not the engine, so the game's decisions with the same data are unchanged.
