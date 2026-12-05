# Two more patches of the CM0102 Patcher community as options: every nation's jobs together, a chairman's attributes

Asked by a player (December 2026), as the three of 2026-12-03 (`2026-12-03-patch-options.md`,
`2026-12-03-hidden-attributes-column.md`): two patches listed as AllJobsTogether and ChairmanAttributes in the Misc Patches
of Jon Betts's CM0102 Starter Kit (README, github.com/JonBetts/CM0102-Starter-Kit), which applies the Misc Patches of
Nick's CM0102 Patcher. Both off by default. Nothing of either patch is copied: the runtime does the same in its own code
behind an option. A file offset of the .text section is the address minus 0x400000 (.text at 0x401000, raw 0x1000).
Every address below was read in our copy of cm0102.exe 3.9.68 (sha256 0c78e7da..., tools/clean_files/manifest.tsv).

## all_jobs_together (src/recomp_rt/win/all_jobs.c, tools/recomp/all_jobs.py)

Source: Nick's CM0102Patcher, `MiscPatches.zip`, `Misc Patches/AllAvailableJobsInOnePlace.patch` (John Locke,
champman0102.net viewtopic.php?p=77352): one line, `0x2b1030 0x75 0xeb`. Its text: "If you select 'International' it
will show every available job, if you select a country it will show every available domestic job." The Starter Kit
calls it AllJobsTogether: "all jobs show against every nation's job page". Our copy has 0x75 there.

In the game: 0x6b1030 is `jne 0x6b1063` (75 31) in the Job Information screen's build, 0x6b0b10 (the function map's
`job_information_screen_build`; its size there, 993, is short: the build runs to the ret at 0x6b12cb, and the loop at
0x6b0fbe jumps back to 0x6b0dec). The screen (title "Job Information", 0xa15424) is opened by 0x6b0a10, which sets its
parameter 0 to the nation of the human manager's job; the nation menu sets it to another nation or to -1,
"International" (0xa153e8). Parameter 1 holds the built list (rows of 10 bytes: club, manager, security), parameter 2
its count; 0x6b1790 clears them when the nation changes, so the list is built again.

The list (0x6b0fce..0x6b1153) goes over every club of the club table (count [0xae235c], rows of 0x245 bytes from
[0xae23b4]); edi is the screen's nation id ([esp+0x10], parameter 0):

1. 0x6b0fff `club_can_be_managed` 0x544820 (read at 0x544820..0x5448b6): a club (id below [0xae235c] - 2 x [0xae2350])
   with a division (+0x57), not a B team (`club_get_linked_b_team` 0x540a50), in a running competition
   ([0xadadfc][division id] set) of a nation chosen at the start (nation +0x11c bit 2); or a national side (ids from
   [0xae235c] - 2 x [0xae2350] up to [0xae235c] - [0xae2350]) of a nation with +0x88 over 150; never an under-21 side
   (the last [0xae2350] ids, 0x544857). Else the next club.
2. 0x6b100f..0x6b101f: the club has a nation (+0x53) and the nation has +0x71.
3. 0x6b1026 `database_is_national_team` 0x53b900 (0x53b97a..0x53b99e: id >= [0xae235c] - 2 x [0xae2350]), then
   **0x6b1030 jne 0x6b1063**: a national side goes to 4; a club must pass 0x6b1032..0x6b105d: the screen is not on
   International (edi != -1), the club has a division in a running competition, and **the club's nation is the
   screen's nation** (`cmp [club+0x53]->id, edi` at 0x6b105b).
4. 0x6b1063..0x6b1099: a national side only on International (edi > -1 skips it), with the nation's +0x88 at least 100
   (1000 for an under-21 side, `club_is_national_team` 0x5409b0: the last [0xae2350] ids, which the rows draw with
   "U21", 0x6b145f; step 1 has left those out already).
5. 0x6b109f..0x6b10e6: not a B team (0x540a50 again); a club with no manager (+0xcf null) gets 0, else the manager's
   job security, word +6 of the club's 0x49-byte board record at [[0xb67a44]] (MANAGER_MANAGER,
   `manager_manager_get_board_confidence` 0x885800 reads the same word); a security of 4050 or more leaves the club
   out (0x6b10e1).
6. The row is added (realloc every 50 rows, 0x6b10e8..0x6b112d); after the loop the rows are sorted by security,
   `compare_job_information_rows` 0x6b3be0 through qsort 0x945333.

The rows show "Available" (no manager, 0xa153b4) or the security in words: Very Insecure (to 3000), Insecure (to 3500),
Slightly Insecure (to 4275; the list stops at 4049) (0x6b1576..0x6b15d1). Up to 100 rows the list is one page; above
100 (0x6b11f7) it is in pages of the rows that fit (349 pixels over the font's line height, 0x6b119c..0x6b11bf), with
page buttons (`gui_add_page_buttons` 0x5ede20).

The patch makes 0x6b1030 always jump: every club that passes 1 and 2 (a club of a running league of any chosen nation)
goes to 4 and 5 without the nation test. So a nation's page lists the vacancies and insecure jobs of the clubs of every
chosen nation (no national sides: step 4 still leaves them out of a nation's page), and International lists those of
every club as well as the national sides it listed before. The checks the jump skips besides the nation (a division in a
running competition) are those of `club_can_be_managed` already.

The runtime: with the option on, 0x6b1030 becomes `if (rt_all_jobs() || !cc_e(F)) goto L_6b1063;`, with it off the
original's jne.

Does the game play differently? Nothing in steps 1 to 6 writes game data: 0x544820, 0x53b900, 0x5409b0 and 0x540a50
only read (0x540a50 and 0x53b900 write only the error box's text on a null club), the rows go into the screen's own
buffer. Applying for a job is still the player's click on a row (0x6b19d0, the same confirm as before). So the option
changes what the screen lists; a run that opens the screen with the option on allocates a larger list than one with it
off, and a different allocation can change later days (memory layout), as `2026-12-03-patch-options.md` found for a
screen opened or not.

## chairman_attributes (src/recomp_rt/win/chairman_attributes.c, tools/recomp/chairman_attributes.py)

Source: listed as ChairmanAttributes in the Starter Kit's README ("The ability to see the attributes of every chairman in
the game. Please note this doesn't include other non-players like Managing Directors"); a forum thread asks for "your
chairman's stats" (champman0102.net viewtopic.php?t=3613&start=150). **Its bytes were not reached**: it is not in Nick's
repository (no "chairman" in any version of `MiscPatches.zip` nor in its sources), the Starter Kit's source has no patch
files (they come inside its release, which this session could not download), and champman0102.net refuses automated
reads (403). So the change below is read from the game's own code only: the one test that hides a chairman's lines. To
compare with the patch, paste its lines.

In the game: the Profile tab of the staff profile, `staff_screens_draw_profile_tab` 0x87a510, has a chairman part
0x87b0f8..0x87b844 (`2026-11-26-manager-editor-fields.md`): the six chairman lines (Business Acumen 0x87b1eb, Discipline
0x87b2cd, Interference 0x87b3a4, Man Handling 0x87b46f, Patience 0x87b56c, Resources 0x87b642), each a number and words,
and Ambition (staff +0x57, 0x87b715). It is drawn only when (0x87b0f8..0x87b126):

- the staff member has a non-player record (+0x69, 0x87b0fc);
- **byte +0xb of his row in the per-staff table [0xae2d0c] (0x4f bytes a row) has bit 0x40** (0x87b117 test, 0x87b11c
  `je 0x87b844`);
- his job (+0x3d) is 1, Chairman (0x87b122; the jobs as `database_get_job_name` 0x53ad0f names them).

After it, 0x87b844..0x87b85f: without bit 0x40 a chairman's tab ends there (0x87b85f `je 0x87cd59`), with it he also
gets the style part (Preferred Formation, Preferred Style, the "Other" lines) that the other non-players get.

Bit 0x40 is a developers' switch, not a game state. Its only writers (every byte write to +0xb of a [0xae2d0c] row in
.text): `CONTRACT_MANAGER::initialise_all_staff_contracts` 0x4c7560 keeps bit 0x80 alone (0x4c7671..0x4c7678, `and
dl, 0x7f`: the creation clears it); `load_game_data` 0x82a9c0 copies it from the save (0x82b05c..0x82b069 and three
more); and `player_setup_apply_line` 0x7a3a10, the debug file player_setup.cfg (CM3_DATA), whose keyword "ARSE"
(type 0x20, `player_setup_type_from_name` 0x7a324f..0x7a3261) sets bit 0x40 (bl = 0x40, 0x7a3ad2) in every row
(0x7a3be6..0x7a3c1c). The same bit makes a chairman's name a link on the club screen (0x4617bf, below), and is read
for coach report wording (0x488207), scouts' trait flags (0x7bdc3a) and the obscene gesture ban's story (0x7db007):
none of those three changes with this option.
So in a normal game no chairman's lines show: his Profile tab (open to a chairman: the tab is shut for job 2, Managing
Director, at 0x874a8f, and for the human managers' places) holds the lines every staff member has, and no attributes.

The runtime: with the option on, 0x87b11c becomes `if (!rt_chairman_attributes() && cc_e(F)) goto L_87b844;`: the
chairman part is drawn for every chairman with a non-player record; its other two tests stay, so a Managing Director
or any other non-player gets nothing new (as the Starter Kit says of the patch). 0x87b85f stays: with the option on a
chairman's tab still ends after his lines, as without bit 0x40.

The club screen (added 5 December 2026, after a player found he could open a chairman only through Find): the
Finances & Info tab, General Info view (`club_screen_draw_info_tab` 0x460590), lists the Non-Playing Staff at
0x461760..0x461934. A staff member with job 1 (0x4617a6) and without bit 0x40 (0x4617bf, `jne 0x46185e` at 0x4617c4)
gets a plain label, `ScreenManager::add_area_text` 0x804100 (0x4617ff, or 0x46184e for a national side's staff as
`database_is_national_team` 0x53b900 tells); every other staff member gets a button with the profile action,
`ScreenManager::add_area_button` 0x8040a0 with id 0x7d7 (0x4618ed; 0x7dc for a national side, 0x461898) and the staff
record as its data. So in a normal game the chairman is the one name of the list that cannot be clicked, and the patch
must have opened this test too, as the player expected it to. With the option on, 0x4617c4 becomes `if
(rt_chairman_attributes() || !cc_e(F)) goto L_46185e;`: the chairman's name is a button as the others are, and a click
opens his profile through the game's own handler (0x7643d0, id 0x7d7: `2026-10-14-clickable-names-inventory.md`), as
Find opens it. Each row has one name widget either way; the job label after it is the same.

Does the game play differently? The chairman part only formats and draws: `langlib_sprintf` 0x66f4e0, sprintf
0x944c9f, `Display::add_area` 0x55fba0, `ScreenManager::add_area_text` 0x804100, `font_get_height` 0x5e5cd0 and
`non_player_attribute_rating` 0x544410 (a rating of the byte and the record's ability). It writes no game data. These
are values the original hides (Business, Interference, Patience, Resources are read by the board's decisions,
`2026-11-26-manager-editor-fields.md`); the settings line says so, as for the three before (Mike, 3 December 2026).

## Seen

The test saves of tests/fixtures (start.sav: Test Smoke at Arsenal, 14.7.01, England's leagues only; allleagues.sav:
the same with every league), classic mode:

- Job Information (Test Smoke's menu): start.sav, England's page: the same four rows off and on (Cambridge Utd,
  Lincoln, Sheff Wed Available, Brighton Insecure), as England is the only nation. International: off, Ireland's
  national side (Available); on, the four English clubs and Ireland. allleagues.sav, England's page: off the same four;
  on, the clubs of every nation (La Roche, France; AOAN, Greece; Adanaspor, Turkey; Adelaide City, Australia; ...) in
  7 pages.
- Peter Hill-Wood (Arsenal's chairman; Find, Non-Player): off, his Profile tab has his birth line and "Chairman" only;
  on, Business Acumen 3 "Poor Businessman, is unlikely to generate extra club income", Discipline 20, Interference 10,
  Man Handling 19, Patience 9, Resources 7, Ambition 7, each with its words. Arsène Wenger's profile (not a chairman)
  is the same on and off.
- Arsenal Squad, Finances & Info, General Info, a click on Peter Hill-Wood (the first Non-Playing Staff row): off,
  nothing happens (his name is no link, the club screen stays); on, his profile opens on the Profile tab with the seven
  lines above. A player found the off behaviour on 5 December 2026 (he could open a chairman through Find only).

## The game plays the same

- smoke_run.py --same-save, start.sav and a new game: jobs-on, jobs-off, chairman-on, chairman-off, off and locks equal
  normal (PASS): with the screens not opened, the options change nothing. --options (the box, now nine rows on Squads):
  PASS.
- The same screens with the option on and off, two game days (patch_options_run.py jobs-days, chairman-days): England's
  page of start.sav (the same list on and off), Wenger's profile and Arsenal's General Info view (the staff list, the
  chairman's name a label off and a button on; patch_options_run.py chairman-club-days) save the same bytes. The option's code path itself
  changes nothing.
- A screen that draws more changes the days after it, in the parts of memory layout only: International in start.sav
  (5 rows on, 1 off) gives saves that differ in general.dat and national_teams.dat; Hill-Wood's profile (7 lines on,
  none off) in fifa_rankings.dat, general.dat, national_teams.dat, staff history.tmp and transfer.dat: the five
  LAYOUT_PARTS (smoke_run.py). Each run gives the same save twice (off = off again, on = on again). This is what
  `2026-12-03-hidden-attributes-column.md` found for a profile drawn with more cells, and `2026-12-03-patch-options.md`
  for a screen opened or not; the code read above writes no game data. So a save after a screen that shows more is not
  compared on and off.
- Not run here: the match check (--match), which plays prematch.sav, a save made by hand that this session did not
  have; jobs-on/off and chairman-on/off are in MATCH_RUNS for it.

## Checks

- tests/options: the defaults off and the lines in settings.txt.
- tests/smoke/patch_options_run.py --cases jobs,chairman (start.sav) and jobs-nation (allleagues.sav, only when named):
  the screens off and on; chairman-club, the click on the chairman in Arsenal's staff list opens his profile on and not
  off; jobs-days, chairman-days and chairman-club-days, the same screens, two game days, the same save.
- smoke_run.py: jobs-on/off and chairman-on/off in SAME_SAVE_RUNS and MATCH_RUNS; both in the "off" run and in
  PATCH_OPTIONS (the run "locks").
