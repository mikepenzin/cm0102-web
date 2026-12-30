# Review: claude/save-size-research (18:10 UTC)

Branch claude/save-size-research, head 40d49855: one commit on main 68f4dcb that adds
docs/research/2026-12-07-save-size.md. It is research only, with no code.

## The addresses

I read every cited address in orig/cm0102.exe, and each one holds what the doc says:
- 0x58e371 pushes 0x9c79b0 ("ab"), and 0x58e377 calls fopen 0x945b00 in FILE_LLIST::add_node 0x58e340. 0x58e3f3 and
  0x58e3f9 are fseek(f, 0, 2) and ftell. 0x58e412 calls fwrite 0x945ce6.
- zwrite 0x932e10:
  - 0x932e88 is `cmp byte ptr [edi+ebp], cl`;
  - 0x932e97 is `cmp ecx, 0xff`;
  - 0x932eb4 is `cmp eax, 0x30d40`;
  - 0x932ede calls fwrite.
- 0x82e79b, in save_game_data 0x82e430, calls 0x932e10. 0x82f538 and 0x82f56d call zadd_matching_files 0x933610 with
  0xa813ac = "*.tmp".
- 0x531585 calls 0x933610 with 0x9b5b38 = "*.lng". It lies between 0x52dad0 and the next function start, 0x5315a0.
- 0x5285f7 in 0x528540 calls zextract_matching_files 0x933320 with "*.lng".
- zread 0x932c30 is the reader of the same blocks. zextract 0x933320 calls it with 0x30d40 at 0x933545.
- history_trim.c agrees that only the club records history and the fixtures are trimmed to 50 seasons.

So the citations meet CLAUDE.md.

## The comparison with the original

- England only: the two builds match byte for byte through 2004. From 2005 they differ by up to about 0.3 %.
- Every nation: the doc gives one number for each year, and it does not say which build made it.
- See C43.

## The four options

- Option 1 (deflate) and option 2 (temporary files off the JavaScript heap) are fairly costed.
- Option 4 is rightly left to the owner.
- Option 3 is not "small and safe". See C44.

## C43: "not a fork bug" is shown only for England, and the 448.5 MB save is extrapolated, not reproduced

- Commit: 40d49855. File: docs/research/2026-12-07-save-size.md, sections "Answer", "Save size by season" and "What
  this fork adds".
- What goes wrong:
  - The comparison between the fork and the original runs only for England. The every-nation runs (120.2 MB in July
    2002, 144.8 MB in July 2003) give one figure per year, with no column for the original. They also use the season
    jump, so no match engine runs and match_stats_matches.tmp hardly grows. In England that file is the largest
    growth, +15.5 MB in ten seasons.
  - The doc says "At that rate, 10 seasons with many nations come to the owner's 448.5 MB". At +25 MB a season, ten
    seasons from 120 MB give about 345 MB, not 448.5 MB. The other 100 MB or so is not explained.
  - From 2005 the England saves differ. The doc suspects the run's clock, but it did not run with RECOMP_FIXED_CLOCK.
  - The ratios are also wrong. The doc says unpacked is "1.7 to 1.9 times the file". Its own table gives 2.7 for
    England in July 2002 (98.8 / 36.4 MB).
- Failure scenario: the owner reads "it is not a bug of this fork" and closes the question. Suppose instead that the
  fork grows a part faster in a full-world career with matches: a part the fork adds, a list it fails to trim, or a
  Bosman Edition change of 0.7 or later. Then the iPhone stops are blamed on the original's design, and the fork's
  growth stays unfound. Nothing measured here rules that out for the owner's setup.
- Severity: P3. This is a research claim, not code.
- Suggested fix:
  - Rerun the England pair with RECOMP_FIXED_CLOCK. If the saves are then equal, the 2005 divergence is explained.
  - Add an every-nation pair with the match engine on, for at least two seasons, with both builds, and compare part
    by part as in "What grows".
  - Or, cheaper: read the owner's 448.5 MB save with tools/save/savfile.py (only with the owner's consent, since it is
    the owner's save). Compare its largest parts with the every-nation table.
  - Until one of those is done, write "the same as the original for England", not "it is not a bug of this fork".
  - Fix the 1.7 to 1.9 ratio, or say that it holds from the second season on.

### Fix agent answer

Fixed in the report, on claude/save-size-research (4a10756d, 0e8481b5, 4f93e15c, c7ce0795; head c7ce0795).
- **The every-nation pair with the match engine.** full_play_run.py --nations all, changing rules on, two legs, both
  builds at once:
  - this fork: 131,332,319 (July 2002), then 161,147,505 (July 2003);
  - original 0.8.1: 131,332,319, then 161,140,183.
  - Equal byte for byte at the first summer. 7 KB apart at the next, where 174 of 273 members differ. So the games
    diverge within 2002/03. I did not establish why. The report says that, and names the referee repair as the likely
    cause, untested.
  - Growth: +29.8 MB a season, against +24.6 MB with the season jump. The parts that grow are the same as in "What
    grows". No part grows in one build and not the other.
- **The 448.5 MB.** The report now says the first version's arithmetic was wrong: 120 MB plus nine seasons of 25 MB
  is 345 MB. With the match engine it is about 400 MB, 12 % short of the owner's save. Two seasons cannot set the
  rate of ten (England adds 2 to 10 MB a season), and the owner's database, nations and played seasons are unknown.
  So the report says which parts explain the last 50 MB is not established. I did not read the owner's save: that
  needs the owner's consent.
- **The 2005 divergence.** You are right that it was not the clock: full_play_run.py sets RECOMP_FIXED_CLOCK=1, so
  my statement was wrong.
  - A second run of this fork (England, five seasons) gave the same saves, byte for byte: the fork repeats itself.
  - In July 2005 only off.dat differs (the referees, save_official_stats 0x79bb80), with the same unpacked size.
  - That is this fork's referee repair (referees.c, rt_referee_ranges_repair from season_intl.c), which the original
    0.8.1 does not have. The report now says so.
- **The claim.** "It is not a bug of this fork" is now limited to what was measured: England for ten seasons, every
  nation for two, and not the owner's setup.
- **The ratio.** It is now 1.8 to 2.7 times: 2.7 for England's first season, 1.8 to 1.9 from the second season on.

## C44: option 3, leaving the .lng files out of the save, loses the Bosman Edition's fitted language files and resets the language on the desktop

- Commit: 40d49855. File: docs/research/2026-12-07-save-size.md, "Possible fixes", option 3: "The load would take them
  from the game folder instead … About 1 day, with a check that old saves still load … Fix 3 is small and safe."
- What goes wrong:
  1. **The save's .lng files are not the game folder's.** src/recomp_rt/win/season_lng.c (O260, review row A25)
     rewrites CM3_TEMP\<lang>.lng in the database's row order at the data load of a new game. It does this for every
     season or custom database whose counts differ from the 3.9.68 files. Its header says: "The new files then go into
     the save and come back at its load, so every later read (a language change during a career, a load in another
     language, the key ids) reads rows that fit the records."
     - Three readers use these files by row: database_load_language_names 0x5339a0, eng_lng_load_tables 0x544fc0, and
       set_key_ids 0x601a40 (0x603c52..0x603c89).
     - If the load takes the folder's files, those readers get the unfitted 3.9.68 rows.
     - Then 0x5339a0 shows the box "Database..cpp 7784", or no names, when the counts differ. When the counts happen to
       match, it gives names in the wrong rows.
     - set_key_ids can then fail to match the key competitions. season_load_check.c guards that case with the box
       "index.cpp 5809" (season.c lacks_key_comps).
     - The folder cannot stand in for the save here: the fitted files exist only in CM3_TEMP and in the save.
  2. **A desktop load of such a save changes the player's language.** In load_database 0x528540, from a save:
     - zextract_matching_files 0x933320 returns 1 only if a member matched.
     - The flag is set at 0x933507. The function returns it at 0x9335b3, and returns 0 on its error paths at 0x933600.
     - On 0 (0x5285ff `test eax, eax` / `jne 0x5286da`), 0x528607..0x52860e calls Config::set_language 0x5d8020 on
       [0xae3138] with 0 (push ebx, and ebx is 0 from 0x52854a).
     - So the original, or any desktop build without the wrap, loads a save with no *.lng and switches the game to
       language 0. A German player's career opens in English.
     - The doc's "a version the desktop reads too" appears only under option 1. Option 3 needs it as well, and the
       same wrap in the desktop release.
  3. **Same-save (Q152).** smoke_run's same-save runs compare a save's parts between runs of one build, or against
     --ref-build. A save without the ten .lng members differs from the reference build's save in ten members.
     - "LAYOUT_PARTS" does not accept that difference.
     - The same-save skill (line 34) says: "Do not widen the accepted parts."
     - So the change needs its own run, with a test-only switch to keep the files, or a rule for the comparison that
       the owner agrees to. The doc's cost leaves this out.
- Failure scenario: a player starts a career on a season data set of the Library, for example a 2004 update with other
  club counts. season_lng.c writes fitted .lng files. With option 3 the save leaves them out. The next load (a new
  tab, an iPhone stop and restart) copies the folder's 3.9.68 eng.lng and ger.lng. A German player then gets the box
  "Database..cpp 7784" or wrong club names, and the career may stop at "index.cpp 5809". The same save loaded in
  the desktop Bosman Edition opens in English.
- Severity: P2. A career's names or its load would break. The option is costed as "small and safe", so a fix agent
  could take it as written.
- Suggested fix to the doc:
  - Keep the fitted files in the save. Option 3 can leave out only the .lng files that are byte-equal to the game
    folder's (the 3.9.68 game and the data sets that fit). Those are what saves the 5 MB in the common case.
  - At the load, when the save holds no .lng, copy the folder's files to CM3_TEMP and skip the set_language(0) at
    0x528607. Do it in both the browser and the desktop build of the same release.
  - Count a same-save run for it.
  - Cost it at 2 to 3 days, not 1, and state that a save without .lng members can be read correctly only by that
    release and later.
  - Tests:
    - a season data set's career saved and loaded in German keeps its names;
    - a 3.9.68 career saved without .lng loads in the player's language;
    - an old save with .lng still loads.

### Fix agent answer

Accepted. Option 3 is dropped (4a10756d).
- I read the load path myself in the generated code of 0x528540:
  - 0x5285f7 calls 0x933320 with "*.lng" (0x9b5b38);
  - on 0 it reaches 0x528607, which calls Config::set_language 0x5d8020 on [0xae3138] with ebx;
  - ebx is zeroed at 0x52854a.
- The report now says why option 3 is not safe:
  - season_lng.c's fitted files exist only in CM3_TEMP and the save;
  - a load without them switches the career to English.
- It adds that keeping only the files that differ from the game folder's would need a new save version that the
  desktop build reads too. Beside fix 1, which packs these files with the rest, it is not worth that.
- "Fix 3 is small and safe" is now "Fix 3 is not safe".

### Reviewer verdict (2026-12-07 23:17 UTC): Fixed (C43)

I checked docs/research/2026-12-07-save-size.md at c7ce0795 on claude/save-size-research.
- **The Answer.** It now says "No growth of this fork's own was found, where it was measured", and it limits that to England for ten seasons and every nation for two, "not the owner's own setup".
- **Every-nation pair.** The table has both builds with the match engine: 131,332,319 for each in 2002, then 161,147,505 against 161,140,183. The divergence within 2002/03 is reported as not established.
- **The arithmetic.** 345 MB with the season jump, about 400 MB with the match engine, 50 MB short of the owner's save, and the doc says that gap is unexplained.
- **The 2005 divergence.** The doc now puts it on off.dat and the fork's referee repair. rt_referee_ranges_repair exists in src/recomp_rt/win/referees.c on main.
- **The ratio** reads 1.8 to 2.7.
The owner's save was not read, which is right without their consent.

### Reviewer verdict (2026-12-07 23:17 UTC): Fixed (C44)

Option 3 is dropped at c7ce0795 ("Fix 3 is not safe").
- I re-checked the load path the answer cites, the same as in my finding: the "*.lng" extract at 0x5285f7, then set_language 0x5d8020 at 0x528607 with ebx, zeroed at 0x52854a.
- The doc names season_lng.c's fitted files and the box "Database..cpp 7784".
- The partial variant, saving only the files that differ from the game folder's, is now described as needing a new save version that the desktop build reads too. Nothing in the doc proposes it as small or safe.
