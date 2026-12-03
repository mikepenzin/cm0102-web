# Season review: a club's season in a saved game

3 December 2026. For the Season review (docs/superpowers/specs/2026-12-03-season-review-design.md): how the page reads,
from a .sav, a human manager's club and one of its seasons: the final table, the results, the players' stats and the
transfers. Original: cm0102.exe 3.9.68; every address is in the original. Checked against a player's save (a 2001/02
game with changing rules on, human manager at Leeds United, club id 3747, saved 19 April 2008; the save of the
"call to 0" report of 25 November 2026). "Not established" marks what is still open.

## The season

The game's season year, for the player stats history and the transfers, runs from day 170 of a year (about 20 June) to
day 169 of the next: every fee node of an English club in the player stats history from 2001 to 2007 falls in that
window of its transfer record (with 1 July as the boundary, Nico Buck's move of 27 June 2006 falls in the wrong season).
The year is the one `key_nation_get_club_season_year` 0x669950 gives.

## Results: the fixtures

`fixtures_<calendar year>.tmp` (a merged part, `fixtures_#.tmp.parts`): an s32 count, then records of 0x4f bytes
(docs/research/2026-10-15-holiday-next-match-inventory.md): +0 competition id, +0xc home club, +0x10 away club, +0x28
s16 year, +0x2a s16 day of the year from 0, **+0x43 the home goals, +0x44 the away goals** (-1 not played; the
inventory called +0x43 "result"), +0x45 and +0x46 the half-time score. Leeds' 2007/08 league: 5-0 Derby (3-0 at half
time), 3-1 Arsenal (2-1), and the sums of the season agree with the table below.

## The final table

**Ended seasons: `club league history.tmp`, indexed by `club history.dat`.** The game's own row of each club at the end
of each league season (`Club_History::record_comp_season` 0x442e80 builds it from the table row, 0x442fc9..0x44302f,
and appends it with `FILE_LLIST::add_node` 0x58e340; `Club_History::Club_History` 0x442ab0 opens the list with record
size 0x15, 0x442bd8).

- `club history.dat`: an int count, then 16 bytes per club by club id: +0 and +4 the first and last node of its league
  list (-1: none); +8 and +0xc probably its cup list (not established).
- `club league history.tmp`: nodes of 0x15 bytes and an s32 next offset (0x19), back to back: +0 i32 competition id,
  +4 s16 season year (league +0x40), +6 s8 position from 0, +7 four bytes (row +0xd, not established, 0 here),
  +0xb..+0xe u8 played, won, drawn, lost, +0xf s16 goals for, +0x11 s16 goals against, +0x13 s16 points. 0x442e80 adds
  14 to played for one competition: the key 0x9cf858, the Ekstraklasa (season_pol_playoff.c KEY_POL_FIRST), whose
  groups and spring stage count as one season.
- A whole past table: every club's node of that competition and year, by position.
- Leeds, Premier League (7): 2001/02 4th 78 pts, 2002/03 3rd 77, 2003/04 3rd 70, 2004/05 3rd 79, 2005/06 1st 101
  (32-5-1, 97-36), 2006/07 1st 86 (25-11-2, 79-32); each row equals the sums of the fixtures. 2006/07 rebuilt: Leeds 86,
  Manchester United 83, Liverpool 78, Arsenal 74 ... Nottingham Forest 20th, 29.

**The running season: the league's part, `<competition name>_<competition id>.tmp`** (League save 0x6891c0,
`sprintf("%s_%d.tmp")`, '/' and '.' made '_'). The rows: one block of (teams, league +0x3e s16) x 0x3b bytes, written
at 0x6896f0, in table order: +0 i32 club id, +4 s8 position from 0 (`League::sort_table` 0x6827d0 at 0x682aee),
+0x11..+0x14 u8 played, won, drawn, lost, +0x15 s16 goals for, +0x17 s16 goals against, +0x19 s16 points (the totals:
home plus away, `League::apply_result_to_table` 0x685f60, 0x686452..0x6864b1), +0x1f and +0x2d the same 14 bytes for
home and away matches, +0x37 u8 status (255 open; `League::update_positions_and_status` 0x684cd0). The sort:
`league_compare_table_rows` 0x683210. Not established: a fixed offset of the block (the Comp part before it has a
variable length: found by a scan for n rows with row i at position i, played = home + away and W + D + L = played; in
this save at 0x7fd9 of "Premier League_7.tmp"), and bytes +0xd, +0x1b..+0x1e, +0x39, +0x3a. Leeds 2007/08 on 19 April
2008: 1st, 32 played, 25-5-2, 83-31, 80 points.

Trap: the save also holds "FA Premier League_7.tmp", left from the competition's older name, with the 2006/07 table
frozen in it. Take the part of the competition's current name (club_comp.dat).

## The players' stats

**The running season: `player stats.dat`** (`PlayerStats::save_stats` 0x7c55a0): int, int N, N records of 0x20 bytes,
int M (the player records), M entries of 0x27 bytes (by player record index, staff row +0x61): six i32 record indexes
(-1 none) for the categories Non Competitive, League, Cup, Continental, International, Senior Club (0x7c3920; names
0x7c14b0), +0x18 and +0x1c the first and last node of the player's history list (0x7c613f..0x7c614d), +0x20 s16 league
appearances and +0x22 s16 league goals at his club (career at the club, 0x7c47b0).

The 0x20-byte record (`player_stats_get_record_value` 0x7c2150, labels 0x7c1b20): +0 appearances (subs included), +1
sub appearances, +2 goals, +3 conceded, +4 penalties, +6 assists, +7 team goals, +8 team conceded, +9 won, +0xa lost,
+0xb yellow, +0xc red, +0xd man of the match, +0xe s16 rating sum (average = sum / appearances), +0x10 and +0x12 passes
(+0x12 / +0x10 the %), +0x14 tackles, +0x16 dribbles, +0x18 and +0x1a shots on target %. Not established: +5, +0x1c.

**Past seasons: `player stats history.tmp`** (`PlayerStats::archive_player_stats` 0x7c5fe0): nodes of 0x2b bytes and an
s32 next (0x2f), back to back: +0 s16 season year, +2 i32 club id, +6 the 0x20-byte record, +0x26 i32 fee (-1 an archive
at the season's end, else the fee of the move that ended his time at the club), +0x2a u8 category x 8 + loan flag. A
node does not name its player: walk each player's list (entry +0x18 to +0x1c). A player's season at a club: his nodes of
that year, club and category League (2), summed. The whole history is there (rows back to 1978 from the data's careers).

Leeds 2006/07, League: the players' goals sum to 79 (the table's goals for; 2005/06: 97). Top scorer Maxim Tsigalko 21
goals in 25 appearances, average 8.28, 9 man of the match; Ibrahimovic 13 (7.82), David May 9. On 19 April 2008 (the
running season, player stats.dat): Tsigalko 37 in 30, 8.70. The squad's league goals then sum to 82 against the table's
83 (not established: an own goal is the likely cause).

## The transfers

Records of 0x25 bytes (made in `move_player_to_club` 0x8c9940..0x8c9a4f, `free_transfer_staff` 0x8c1c01..0x8c1c78,
`handle_player_accepted_terms` 0x8c275b..0x8c27c1): +0 i32 staff id, +4, +8, +0xc i32 first, second and common name
ids, +0x10 i32 club to (-1 released), +0x14 i32 club from (-1 none), +0x18 i32 fee, +0x1c u8 type (0 transfer, 2 loan,
3 free release; 1, 4 and 5 not established), +0x1d s16 day of the year from 0, +0x1f s16 year. The recent ones are in
`transfer.dat` (an int count and the array, written at 0x8bdaa5..0x8bdab0; here 11,665 records of 2007 and 2008 at
offset 15,299,240), the older ones in `transfers_<calendar year>.tmp` (the merged part; raw records, no header),
where `TRANSFER_MANAGER::clear_old_past_transfers` 0x8c3eb0 moves them (its cut-off: not established). Not established:
the unit of the fee (pounds or the game's display unit).

Leeds 2006/07 in: Nico Buck from Aston Villa 9,000,000 (27 June 2006), David May from Celtic 8,500,000, Edson Leandro
7,500,000 (1 June 2007), ...; out: Diego Rivero to Lazio 14,000,000, D'Alessandro 13,500,000, ...

## The human manager and his club

The human places are the last 16 staff rows (`Staff_Records::clear_human_manager_record` 0x86fc70,
`human_manager_is_human_club` 0x600a50); a place is used when its row has a name (as web/shortlist.js). His club now:
staff +0x39 (and the club's +0xcf holds his staff id). This save has two: Hairan Saraydarian (67152) at Leeds, and a
second place (67151) with a name, job manager and no club (he left Lyon in 2007): the page lists the managers with a
club, or lets the player choose.

His club in a past season: `staff history.tmp` (nodes of 0x35 bytes and an s32 next, record size at 0x8684e4), whose
kind-10 entries `Staff_Records::add_league_finish_records` 0x86a070 writes for the manager of every club of a finished
league: +0 date (s16 day, s16 year), +8 i32 club id, +0xc u8 kind 10, +0xd i32 competition id, +0x15 i32 position from
1. Staff 67152: Leeds, Premier League, 4th in May 2002, 3rd 2003, 3rd 2004, 3rd 2005, 1st 2006, 1st 2007. Kinds 100 and
101 (bought, sold: `add_transfer_records` 0x86cd70) not decoded. `human_manager.dat` (a count of 16, records of varying
length) not parsed: not needed.

## Trophies

The competition history rows of `club_comp_history.dat` (tests/seasons/future/history_check.py): competition, year,
winner, runner-up. Leeds: the Premier League, FA Cup, Champions League, Club World Cup, Super Cup and Community Shield
of 2006 and 2007; the League Cup final of 2002 lost.
