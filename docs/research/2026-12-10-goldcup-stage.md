# The code-70 crashes of 2003: two of this fork's international competitions (10 December 2026)

Follow-up of docs/research/2026-12-10-report-triage.md, group 1. Both crashes reproduce from the saves the players sent
with their reports (kept in the report bucket; not in the repo). The build is main be3ab07 plus the diagnosis line of
this branch, native Linux, the clean files, `-seed 1` and the test clock. The steps load the save, wait for Continue
Game, then go on holiday: the manager menu, Go on Holiday at (150, 410) in classic mode, then Yes. (The item at
(150, 427) is the runtime's "Holiday until next match", which stops before the human manager's match.)

## The diagnosis line (this branch)

`season_stage_fixture_check` (`src/recomp_rt/win/season_load.c`), called first in the wraps of League::add_result
0x685d30 (`season_kor_stages.c`) and Cup::process_fixture 0x51a150 (`season_playoffs.c`). It does the original's test
(0x685dc4..0x685de7 and 0x51a1cd..0x51a1ed: a competition that is not a stage itself, +0x44 0xff, and a fixture stage
byte +0x42 other than 0xff that must lie in 0..+0x30). It also checks that the byte is below the stage count +0x2c and
that the slot is not 0. When any of these fails, it logs one line per competition and stage:

    recomp: stage test: <where>: <competition> <year>: a fixture of stage s (day d of y), stage count n, current stage c, slot p

It reads only and changes nothing.

## Report 8mrr5t (league..cpp 3214/3215, ChromeOS): the Gold Cup 2003 does not reload

Reproduced. The load shows the box league..cpp 4836. On the first holiday day:

    recomp: stage test: League::add_result: CONCACAF Gold Cup 2003: a fixture of stage 2 (day 189 of 2003), stage count 4, current stage -1, slot 000072ef: past the current stage
    recomp: message box from 0x685e5e: Error: v3.9.68 league..cpp 3214

Why (a read trace of the load, and the code):
- The save is of 26 June 2003, before the Gold Cup's draw. Its file `CONCACAF Gold Cup_458.tmp` holds +0xa7 = 0
  (the matches of each team, read at 0x687ea4), +0x3c = 1 (read at 0x68833d), +0x3e = 1 team in group A (read at
  0x688386), and a history array for each row. The tail holds +0x2c 4, +0x30 -1, +0x44 0xff, +0x38 0, +0x36 0: the
  writer League::save_to_temp_file 0x6891c0 wrote a consistent file.
- League::load_from_temp_file 0x687b10: when +0xa7 is -1 it works out (+0x3e - 1) * +0x3c (0x688c29..0x688c42), here
  0. For each row it allocates +0xa7 bytes and reads them with fread (0x688c59..0x688c95). It wants the return 1, but
  a read of 0 bytes returns 0, so it jumps to the box 0x12e4 = 4836 (0x688d13) and leaves the load. The writer wrote
  0 bytes there (0x6897af..0x6897e3), so nothing is out of step: only the reader cannot take a size of 0.
  The original never saves a League of one team with histories, so its own games never get here.
- The load stops before +0x2c/+0x30 and the stages (0x688e11..0x689017). The object keeps its constructor's +0x30 -1
  and a stage array that malloc did not clear (slot 2 = 0x72ef). The fixtures of the groups (in the fixture list, a
  separate part of the save) then reach League::add_result with stage 2 → the boxes 3214/3215. Next
  Comp::get_fixture_match_importance 0x48e190 calls through slot 2 with no test (0x48e19c..0x48e1b2): the player's
  "bad call to 0 from 0x48e1b5".
- Group A of one team: the fork's group sizes for the 4-group Gold Cups of 2002 and 2003 count the places that hold a
  team (`rt_intl_copa_group_size`, `season_intl_copa.c`). Before the draw this gave 1 for group A. Still to check:
  whether one team is a sound state before the draw, or whether the table should keep 3 rows from the start.

## Report 4amle8 (Cup..cpp 1139, Android): AFC Asian Cup Qualifying lost its stages

Reproduced. The save loads without a box. On the first holiday day (12 February 2003):

    recomp: stage test: Cup::process_fixture: AFC Asian Cup Qualifying 2003: a fixture of stage 0 (day 42 of 2003), stage count 0, current stage -1, slot 00000000: past the current stage
    recomp: message box from 0x51a261: Error: v3.9.68 Cup..cpp 1139

Why:
- The save's own file `AFC Asian Cup Qualifying_463.tmp` ends with +0x2c 0, +0x30 -1, +0x44 0xff. On the day of that
  save the object had no stages, but the fixture list still held its matches of stage 0. So the damage happened
  earlier in that player's game and was saved.
- The object is this fork's (`season_nat_qual.c`, class Eur_Super_Cup, slice 29c). Its `next_edition` (called each day
  from slot 5) frees the stages "of the edition that ended" (`season_chain_set_up(obj, NULL, 0)`) as soon as today
  reaches the next edition's first day less START_BEFORE (or the table's draw days). It does not check that the current
  edition is over. When the next edition's window opens before the last matches of the current one, the stages go and
  their fixtures stay. Best hypothesis (medium-high); the proof is a run of a changing-rules game through the Asian Cup
  qualifying of 2002/03 with the diagnosis line on.

## Proposed fixes

1. **The reader takes a 0-byte history row (fixes 8mrr5t, and repairs that save).** At 0x688c95, a row read of size
   0 counts as read. A recompiler site, as `tools/recomp/seasons.py` does elsewhere. Only that path changes, and the
   original reaches it only with a box. With it, the ChromeOS save loads +0x2c/+0x30 and the stages as written.
   Small; game code; the same-save checks unchanged by construction.
2. **The writer side of the Gold Cup:** decide whether group A of one team before the draw is right (point above).
   If not, fix the sizes in `season_intl_copa.c`. Medium.
3. **`next_edition` waits for the edition to end (fixes the cause of 4amle8).** Free the stages only when the
   current edition's stages are complete (+0x30 = +0x2c - 1 and its last stage finished) or none of its fixtures is
   left. Small, in `season_nat_qual.c`. It changes the game only where the fork's own code broke it (season games).
4. **Saves already damaged as 4amle8's:** the stages are gone from the save, so they cannot be rebuilt. Proposed: a
   fixture whose stage the competition does not have (the diagnosis line's case, with no slot) is dropped when it
   comes up: no result, no table, no box. The wraps of League::add_result and Cup::process_fixture return as the
   original does after its box, and Comp::get_fixture_match_importance gets the same test. The player's game then
   goes on; that qualifying edition simply has no more matches. Small to medium. **Needs the owner:** in those saves,
   the remaining qualifying matches of that edition are not played (a player can see that).
5. The Android reports of "season gold cup 2005: no bracket" (group 2 of the triage) are not covered by these saves.
   They need their own look once 1 to 3 are in.

Risk: game code and saves (strongest model; the same-save checks and the two saves played on to past the failing days).

## The fixes (branch claude/goldcup-stage, 10 December 2026)

Runs: native build of the branch, the clean files, the rules table (`RECOMP_RULES_TABLE`, as the download's
Seasons/rules.tsv), `-seed 1`, the test clock; load, Go on Holiday, save after n days. `RECOMP_BOX_FIXES=off` gives the
original's way in the same binary (the failing runs below).

1. **Done.** `tools/recomp/league_load.py` 0x688C98: the jne to the box 4836 (0x688cea) is taken only when the row is not
   0 bytes (`rt_league_row_read_failed`, the test of League_Stage's 0x68c898). 8mrr5t off: box 4836 at the load; on: no
   box, +0x2c 4 and +0x30 -1 read. That save still fails without (4): it holds +0x30 -1 and no stage objects (the loader
   reads stages 0 to +0x30 only, 0x68900d..0x689017), while the original's draw leaves +0x30 at the last group
   (GoldCup::create_group_stage 0x5e16b0 writes it at 0x5e186e; update_for_date 0x5e22e0..0x5e22ee). So its stages were
   already lost in the player's game.
2. **No change.** A clean game with changing rules on (July 2001 to July 2003) draws the Gold Cup 2003 with 12 teams, three
   in each group (A: Mexico, Brazil, Trinidad & Tobago). A group A of one team comes only from a draw that cannot field
   enough nations: update_for_date calls set_up_team_list (0x5e21f2) and create_group_table (0x5e2200) without a test of
   the first, and `season_gold_cup_entrants` writes the list before it returns 0. Not seen in any run; how the player's
   game got there is not known (its log holds only the load).
3. **Done, as a guard.** `next_edition` (`season_nat_qual.c`) frees the stages only when the original has ended the edition
   (+0x4c, 0x51f92f), it has none, or today is past its last match day of the table, and logs once when it waits. The
   overlap hypothesis above does not hold for the Asian qualifying (the edition of 2003 plays from 21 March 2003, the next
   starts in 2005), and the failing fixture (11 February 2003) is older than the edition: the cause of 4amle8's loss is not
   found. The same clean game never waits.
4. **Done (the owner's yes, 10 December).** `season_stage_fixture_missing` (`season_load.c`): a fixture of a stage the
   competition does not have (past +0x2c, or no stage in its slot) is dropped by League::add_result and
   Cup::process_fixture (they return 0, as after their boxes at 0x685ecb and 0x51a26a), and
   Comp::get_fixture_match_importance 0x48e190 asks the competition itself (the 0xff path, 0x48e198..0x48e1b2). One line
   per competition: `recomp: stage test: <where>: <competition> <year> has no stage s (stage count n): its fixtures of
   that stage are dropped, with no result`. 4amle8 off: Cup.cpp 1139; on: plays 20 days and saves. 8mrr5t off: 4836,
   then 3214; on: plays 45 days (to 9 August 2003, past the Gold Cup) and saves. In those saves the dropped matches of
   that edition are not counted.

Same-save (`smoke_run.py --same-save --runs normal,again,rules-on --ref-build` main 937f88e): PASS.
