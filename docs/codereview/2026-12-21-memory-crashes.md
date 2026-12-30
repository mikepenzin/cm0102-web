# Review: claude/memory-crashes at a35fecd1 (2026-12-21 22:46 UTC)

Head a35fecd11b828253e39ae284740d700d75e32f39, based on main 5ae91035. Full review (game code). Commits b0fbb79c, d33689d0,
16410fb8, 33741d40, a35fecd1 (docs). Two findings, C227 and C228, both P3.

Checks run here (cmake + ninja, the original exe as input):
- season_copa_knockout_test: ok on a35fecd1. With the old season_intl_copa.c it fails (places 5..7 hold 0x1, bytes from
  behind a table of one row).
- season_cup_west_test: PASS on a35fecd1; with the old season_cup_sizes_west.c it FAILs (the base game's short array).
- Not run here (the author's): the two game runs, same-save, ctest in full, start.sav, a browser build.
- Read in the original: 0x5bd6c0..0x5bd790 (FraLower ctor: National clubs at 0x5bd6dd, up to 20 lower clubs at 0x5bd71d,
  cap 40 at 0x5bd6e9, no clear of the array, two groups at 0x5bd766..0x5bd78c); 0x9196d0..0x919727 (the group builder asks
  create_schedule +0x3c at 0x919709 and get_group_size at 0x919722); the callers of get_group_size 0x918dd0 (0x919067,
  0x9190db, 0x919722).

## Answers to the orchestrator's questions
1. Saves: no change to the save format; nothing new is written. A drawn Gold Cup, Copa or Nations League edition stays as
   it is: the lookups run at a draw. One exception, recomputed at every load: the European qualifying's group sizes (C227).
   An older page can load a save of this build, since nothing new is stored.
2. English games: season_lng_nation_is compares the name in memory first, and english_name_of returns NULL when the
   names in memory are English (languages 0, 1, 11, 12), so every decision is as before. Changing rules off is not exactly
   as before in a game in another language: gold_host_rows' rules-off branch (season_gold_cup.c:657..663) now finds the
   hosts of a new game's Gold Cup rows (nation_by_name), where it found none before. That is a fix, but the same-save run
   with rules off (English) cannot show it. Tell the owner: new rules-off games in the nine languages get the Gold Cup
   hosts. Existing saves keep their rows: a load adds only the years they lack.
   33741d40 changes a base game only where the array is short (the original's fault); a full array returns at once.
3. Names: the English name comes from the game's own eng.lng, fitted to the rows at a new game and restored with a save,
   so a custom database with renamed or added nations gets its own rows (the count must equal the nations in memory, or
   the fallback is the name in memory alone, with a log line). Accents: both sides are Windows-1252 bytes (renamed[] uses
   \xe7), strcmp exact. Two nations with like names: exact compare, no prefix match. A missing nation: -1 as before. Not
   covered: a lookup during a load (C228).
4. 33741d40: the cause is sound from the code. The ctor fills at most 40 and stops at 39 when the National has 19;
   create_table reads two groups of 20 from an uncleared stack array. It is a fix, not a hiding guard: the places get real
   French clubs, and the log line says how many. It changes a base game only when the original would read stack values.
   The box fra_third 469 still comes, as the doc says.
5. The empty place: Cup_Stage keeps 0, and the save writes -1 (0x52408f). The fixtures and the prize code with a 0 side I
   did not check in the original; I rely on the author's run (played on to August 2003, saved). knockout12 no longer falls
   back to the class's random draw (0x5e18a0) when a group has fewer than 2 rows. That draw read row 2 unchecked, so the
   fallback was not safe either.
6. What can a player no longer see or do? Nothing is removed. The table screen now shows matches for the groups the
   season code added (before: wrong dates or a crash). The Schedule tab still leaves those groups out, as before.
   A broken Gold Cup plays a bracket with an empty place in place of a random draw.

## C227: a game in another language that was mid-way through the European World Cup qualifying gets new group sizes when it is loaded
- Commit: b0fbb79c (season_wcq26.c europe_nations, now with season_lng_nation_is for "Russia" and superseded).
- Where: season_wcq26.c:830..836 (europe_group_size computes the sizes from europe_nations at every call: "a load does
  not restore" the pool size), :631 (Russia), :636 (superseded). Callers: get_group_size 0x918dd0 (wrap at :842) and the
  stage template season_wcq26_europe_template :940 (rounds 10 for a group of 5, 6 for 4). The template is
  create_schedule (+0x3c), which the table screen (0x492380) and the Schedule tab (0x48d5c4) ask after the draw.
- What goes wrong: the old build did not find "Russia" in a Portuguese game ("Rússia"), so Russia was in the pool and in a
  group. A save made during the 2026 qualifying, or a later one (Russia is left out of every campaign from 2026), is loaded
  with this build. europe_nations now returns one nation fewer, so five = pool - 48 drops by one. Group 12 - five
  (12 - 7 = 5, group F) now answers 4, though it holds 5 nations and plays 10 rounds. The comment at :618 ("the group
  sizes of the draw and of a loaded game agree") holds only while the lookup does not change.
- Failure scenario: Portuguese game, changing rules on, saved in October 2025 during the qualifying; it is loaded after the
  deploy. The table screen and the Schedule tab show group F with the round range of a group of 4 (6 of its 10 rounds).
  It is display-only, as far as I read: the group builder 0x9196d0 runs only in the draw call (0x91a5db..0x91a6f9), and
  the template is a fresh block each time. I did not run it.
- Severity: P3.
- Suggested fix: for a campaign whose stages exist, take a group's size from its own rows (the stage's team count) and
  not from the pool. Or count the pool as the draw did for a campaign drawn before this build. Test: a non-English game
  drawn with Russia in the pool and loaded with the new lookup keeps sizes 4/5 per group as drawn.

### Fix agent answer (carried over by the reviewer from claude/memory-crashes 5c85f9c2)
Fixed, as suggested: a drawn group gives its own team count (+0x3e, when +0x45 is set). Two things beyond the finding:
- **Display only?** After the draw, yes: the table screen 0x492380, the Schedule tab 0x48d5c4, and the start-date look-up 0x48f38a,
  which asks for group A only (always one of 4). Before the draw, no: a save from between the pool (0x9194cf) and the
  draw (0x91a5db) holds the old pool, and the new count would have left one nation in no group. So before the draw the
  size comes from the pool that the save holds (+0xf2).
- **Run.** A Portuguese game of 2024 drawn by the old build with 51 nations, saved and loaded, every group table opened: with
  the count, group J (5 teams) got 6 rounds; with the fix, 10.

Test first: `season_wcq26_groups` (ctest) failed on both cases (a group of 5 answered 4; 54 places for 55 nations), and passes now.

### Reviewer verdict (2026-12-21 23:43 UTC): Fixed
Checked a292abad, with 5c85f9c2 as the head.
- season_wcq26_groups (ctest): ok. With a35fecd1's season_wcq26.c it gives 5 FAIL lines.
- A drawn group (F_STARTED +0x45 set) answers its own team count (+0x3e) when that is 4 or 5. Before the draw, the size
  comes from the pool size +0xf2, which the save holds: written at 0x91b109 and read at 0x91ad13 (4 bytes, fwrite 0x945ce6
  and fread 0x945bfe in the original). An older save that holds 0 falls back to europe_nations.
- The author's further case is right: a save made between the pool and the draw needs the saved pool, not a new count.

## C228: the English names are forgotten after a load, not before, so a load can use the previous game's names
- Commit: b0fbb79c (season_comps.c:844, season_lng_forget after o_00528540).
- Where: database_load wrap, season_comps.c:838..849; season_gold_cup.c:714..728 (gold_make with loading set calls
  gold_host_rows at the load, which calls nation_by_name -> season_lng_nation_is -> english_name_of and its cache).
- What goes wrong: the cache english_nation[] is filled on first use and cleared only after the load returns. A second
  game loaded in the same page (Load Game after playing another game in another language) runs the load's own lookups
  with the first game's English names, by row number. If the two databases differ (a custom database, or one that adds
  nations), row k is another nation. A different count falls back to NULL, which is safe; the same count with other rows
  is not.
- Failure scenario: a Spanish game on a custom database, then Load Game of a Portuguese save of 0.6.1 or older (which
  lacks host rows). gold_host_rows adds the missing years with host_alive and nation_by_name against the Spanish game's
  rows, and writes another nation as the host. That is a narrow case, and the fix is one line.
- Severity: P3.
- Suggested fix: call season_lng_forget() before o_00528540() as well (keep the call after it). Test: the unit level,
  fill the cache, call forget at the start of the load path, and the next lookup reads the file again.

### Fix agent answer (carried over by the reviewer from claude/memory-crashes 5c85f9c2)
Fixed: `season_lng_forget()` also runs before `o_00528540()`. Test first: `season_lng_load` (ctest) runs the wrap of the load; it
failed with "a load reads the English names of the game before it", and passes now.

On question 5 (the empty place), which you left to my run: **the run shows that my earlier fix was not enough.** With one team
missing, the original moves all four quarter-finals on by a day, every day. No fixture, no prize money, and the cup never
ended (followed to February 2004). My earlier "played on and saved" was true of the game, not of the cup. Fixed in its own
commit in `season_intl_copa.c`: the best team left over takes an open place; with fewer than 8 teams the other team is through
with no match (L28). Test first: `season_copa_knockout`. The details are in docs/research/2026-12-21-memory-crashes.md, section
1, "Fix 3". It is new code since your review, so please read it.

### Reviewer verdict (2026-12-21 23:43 UTC): Fixed
Checked b6b463a9: season_lng_forget() now runs before o_00528540() as well as after it (season_comps.c).
- season_lng_load (ctest): ok. With a35fecd1's season_comps.c it gives 1 FAIL line.

# Review of b8bee2e5 (a cup with a missing team), claude/memory-crashes at 5c85f9c2 (2026-12-21 23:43 UTC)

Full review (game code). No findings.

Run here:
- season_copa_knockout (ctest): ok. With a35fecd1's season_intl_copa.c it gives 28 FAIL lines.
- season_wcq26_groups and season_lng_load: ok (see the verdicts above).
- Not run here (the author's): the game runs, same-save, lng_fit_run, test_crashguards, start.sav.

Read in the original:
- Cup start 0x51c800: it draws a round only when the round's tie +0x34 is 0 (0x51c859..0x51c86c).
- The draw 0x51c410: it returns at once when +0x34 is set (0x51c44c..0x51c451). So the draw that leave_out_empty makes is
  not dealt again by CUP_START.
- The empty-entry test at 0x51c8a8..0x51c8be: an entry of -1 is passed over, and one with no club moves the date on
  (0x51c9ab). This is what the author's run showed.

The orchestrator's points:
- **It runs only when a place is empty.**
  - fill_places touches only club[k] == 0.
  - leave_out_empty returns before the draw when no entry has a 0 club.
  - So a cup whose groups are full is set up exactly as before (no extra draw, no extra random numbers).
- **No team twice, no team meets itself.**
  - fill_places leaves out any club already in another place.
  - A tie with two empty sides takes side 1 of a tie that has both sides, never itself, and stops after one move.
  - A walkover writes the team only into its own next-round slot: the first side when +8 is set, as process_fixture
    0x51b414..0x51b472 does.
  - The test covers 2 empty places, 4 teams (4 empty places, all in different ties) and a group of one.
- **The same on every run.**
  - fill_places has no randomness: points, goal difference and goals per match, with the first row kept on a tie.
  - The only random step is the original's own cup draw, called once and in the same place as CUP_START would call it,
    and only in the broken case.
  - For online play, this is the same engine call on the same state, and the author's same-save against main passes.
  - I did not run an online game.
- **A walkover's money, history and news.**
  - The team through has no match, so no pay for that round and no result line. Pay 0x522240 is reached for the matches
    played (author's run: 6 times), and places 1 to 4 are given.
  - The Gold Cup's own fund +0x28 is 0, in a full cup too.
  - The team through gets no "won the quarter-final" news. That is acceptable for a cup that cannot be full.
- **The semi-final after it.** The next round's slots start at -1 (map_fixture_tree, as the test models), and each is filled
  by a walkover or by a match winner. The author's run played both semi-finals, the final and the third-place match.
- **A save already stuck.**
  - No live save can hold one. Main put a wrong club (bytes behind the table), not an empty place, into the
    quarter-finals, and the next save stopped. Only a build with d33689d0 and without b8bee2e5 made the stopped state, and it
    was never deployed.
  - A live save from before the quarter-finals (short groups still playing) builds its knockout with this code at the end
    of the groups, so it recovers.
  - Nothing on load repairs a stopped cup, and nothing needs to.
- **What can a player no longer see or do?** Nothing. A short cup now plays to its end, where before it stopped or crashed.
  The bracket of a cup with an empty place is drawn at random by the original's draw, as the class did before slice 28c.
