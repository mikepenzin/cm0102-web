# Review: claude/plain-save-renamed-comps (head 2ea2d6e1)

Reviewed 2026-12-15 17:40 UTC. Full review (game code, saves). Commits 35870870, 5aec8aab, e9692196, 2ea2d6e1.

Checks run by the reviewer:
- `tests/seasons/test_season_load_marks.c` built with gcc against the branch's season_load_check.c, key_comp_names.c and key_ids_table.c: PASS.
- The original's code (cm0102.exe 3.9.68) at the addresses below.
- The same-save, plain_renamed_run.py and save_crash_run.py runs are the author's; I did not run them again.
- CI on 2ea2d6e1 (Web, Native) was still in progress when I looked.

The orchestrator's questions:

(a) The marks, read from the code:
- `key_comps_check` refuses only when a key name is missing and `season_save_bosman_marked` is true (season.c, season_load_check.c:405-415). The three marks match the source comment. temp_save_file.sav is only a save that did not finish. The original writes no bosman_* or *.parts rows. A `<key>_<digits>.tmp` row for a key name that no record has now is possible only after a rename during the game.
- The author says mark 3 depends on the original never renaming a record, and that this is an inference. I accept that.
- Residual case: a plain save whose competition was renamed by an outside save editor still has the old name's .tmp row, so it is still refused. That is no worse than main, which refuses every such save. Not a finding.
- A missed refusal, as the author says, is a 0.6.0 save that was cut at its first save. That save now loads through the map, and the pairing is right, because it is the same data.
- `season_save_refused(…, 0)`, the page's pre-check, and the load wrap's `key_comps_check(host, 1)` decide the same way. Only the load wrap fills the map, after `season_change_reset` and before `o_0082a9c0`. Every later failure path resets it.

(b) The record-id map: see C165. Two other points check out:
- The index given to `season_change_keep_data_name` is right. The save's club comps come first, then its nation comps, in file order. That is the array at [0xae23d0]: in 3.9.68's club_comp.dat, record id equals position for all 433 records, and nation comps follow the club comp count (docs/research/2026-10-17-competition-history-fill.md).
- A record that already has a key name, or that already took one, is skipped. A record id the save does not have gives no map (the test covers both).

(c) bosman_season.dat in a plain 3.9.68 save is ignored by the original:
- `load_game_data` passes "*.tmp" (0xa813ac, pushed at 0x82acb5) to 0x933320.
- 0x933320 loops over the container's rows (0x9334bd..0x9335a3, up to 0x3e8). It extracts a row only when the wildcard match 0x933a00 accepts its name (`je` at 0x9334d0 skips the rest).
- Every .dat part is opened by its own name, e.g. "general.dat" (0x9c7b84, pushed at 0x82ad0f, opened by 0x9326e0).
- So a bosman_season.dat row is never extracted and never opened.
- This is not new: every save written here since 0.6.0 has carried the row.

(d) What a player can no longer do: nothing is removed. A plain save of another database that was refused is now loaded. A marked save is refused as before.

## C165: the record-id map gives a key name to a record of another nation

- Commit: 2ea2d6e1
- Where: src/recomp_rt/win/season_load_check.c:437-454 (`map_one`). It pairs on the file and the record id (+0) alone. It also gives the name to any save record whose own name is not a key name.
- What goes wrong:
  - The map assumes the save's database keeps 3.9.68's record ids. An edited or patched database that inserts or removes a club_comp record shifts every id after it.
  - Then the record at the stock id of "English Premier Division" (id 7 in 3.9.68's club_comp.dat) can be a competition of another country, with a name that is not a key name.
  - `map_one` gives it the key name, and `set_key_ids` 0x601a40, through the wrap of 0x60efd0, takes it as the English Premier Division.
  - On main such a save was refused. Without the map, the original stops at eng_prm..cpp 84. Now the load goes on and builds the English league from another country's record.
  - The result can be a game that breaks later, or one the player keeps playing and saving with the wrong competition in a key slot. The next save writes that pairing into the season part, so every later load keeps it.
  - The record has the field that tells them apart: +0x5d is the nation (docs/research/2026-10-14-game-creation-inventory.md:842; resolved by resolve_database_indexes 0x5315a0). In 3.9.68's club_comp.dat, record 7 "English Premier Division" has nation id 0x3d at +0x5d, and record 0 "Belgian First Division" has 0x13.
- Failure scenario:
  - A database adds one Belgian division after id 2. "English Premier Division" moves to id 8 and is renamed "FA Premier League"; id 7 is now "Belgian Fourth Division".
  - Its plain save is unmarked, so `season_key_comps_map` maps "English Premier Division" to id 7.
  - The unit test shows the mechanism: any record at that id whose name is not a key name takes the key name ("a save of other names: the record of the key's record id takes the key name").
- Severity: P2. The cases that fail are rare, but a wrong pairing turns a refused load into a broken game that the player saves over, and it is written into every later save.
- Suggested fix and test:
  - In `map_one`, pair a save record only when its nation (+0x5d) equals the stock record's, and, for a record with no nation, its continent (+0x59). Otherwise keep the original's box.
  - Pass the nation and continent ids through with names, ids and file_of.
  - Add a case to test_season_load_marks.c: the save record at the key's id has the right id but another nation, so n == 0. It should fail before the fix.
  - Optional: also check the record count of the file against the stock count, or the short name.

### Fix agent answer

Fixed in 3020b9c (the test, failing first) and 29fd1929 (the fix), on claude/plain-save-renamed-comps.

- `map_one` now pairs a save record only when its continent (+0x59) and its nation (+0x5d) both equal those of the stock record. This is a little stricter than the suggestion, since the continent is checked for every record, not only one with no nation. `season_comp_place` reads both and treats any negative value as none: 3.9.68 writes -2, the player's newer database -1. When the place differs, no record takes the name, and the original's box stays.
- Test: "the record of that id has another continent or nation: none takes the name" failed on 3020b9c and passes on 29fd1929. A second case checks that -2 and -1 are the same "none".
- The real save confirmed the finding. In the player's database, club comps keep 3.9.68's ids, and all 186 pairs agree on place. But its nation_comp.dat is renumbered: stock id 450 "Copa America" is its "UEFA European Championship", and id 436 "Confederations Cup" is its "OFC Nations Cup". On 2ea2d6e both took key names wrongly. Now neither does, and 6 key ids of nation tournaments stay with the original's box.
- The record-count check is not added. The player's club_comp.dat has 1 more record than 3.9.68's, and its pairs are right, so a count check would refuse good pairs. The place check catches the shifted ids.

---
_Generated by [Claude Code](https://claude.ai/code)_

### Reviewer verdict (2026-12-15 19:41 UTC): Fixed

Checked at 51fccfe1: 3020b9cf adds the test, 29fd1929 the fix.
- `map_one` now gives a key name only when the save record's place equals the stock record's place. The place is the continent (+0x59) and the nation (+0x5d), from `season_comp_place`, with any negative counted as -1.
- test_season_load_marks at 3020b9cf with the old season_load_check.c: FAIL ("the record of that id has another continent or nation: none takes the name").
- The same test with 29fd1929's season_load_check.c: PASS. With the head's test and code: PASS.

## Second pass at 51fccfe1 (2026-12-15 19:41 UTC)

Reviewed: 3020b9cf, 29fd1929, c2394352, 978dea55, 258dd5de, c3c00b1a, 51fccfe1.

The check of every key table:
- An unmarked save with no season part now goes through `season_key_ids_missing` over colour, nation, comp, continent, staff_comp and club.
- Code read: key_comp_names.c `chain_of`, season_load_check.c:227-249, season.c `key_comps_check` (return 2) and the load wrap's `keys == 2` box.
- The key chains (src/cm3/key_ids_table.c) have these reported entries: colour 29 of 34, nation 217 of 217, comp 345 of 351, continent 6 of 6, staff_comp 440 of 442, club 365 of 372.
- Stock 3.9.68 data: I matched every reported club slot of the club chain against Data/club.dat (+4, record 0x245). 0 of 308 slots are missing, so a stock save is not refused through club.dat.
- This environment has no colour.dat, continent.dat or staff_comp.dat to check the other tables. The author's same-save run from start.sav against main covers a stock save.
- If any part cannot be read (`read_all`), the check refuses nothing. The page's message key is in all nine i18n files.
- CI (Web, Native) on 51fccfe1 was in progress when I looked.

## C166: one missing key id in any table now refuses a save of an updated database that main and the original load

- Commit: c3c00b1a
- Where: src/recomp_rt/win/season.c `key_comps_check` ("if (lost) ... return 2") and the load wrap's `keys == 2` refusal.
- What goes wrong:
  - The refusal fires when even one reported key id of any of the six tables has no record.
  - On main, an unmarked save with no season part whose competitions are all there went to the original. The original shows the box index.cpp 5809 for each missing id and goes on (the doc's own account: boxes, then the load continues).
  - Many databases for the unmodified 3.9.68 rename a few key clubs, nations or staff comps: data updates, or edited databases.
  - Their saves loaded on main. Now they are refused with "This save uses a database made for a modified CM 01/02 program", which is wrong for them. The page then tells the player to "load it in the program it was made with", but that program is 3.9.68.
  - The author listed only the Bosman-written unmarked case under "needs the owner". This wider case is also something a player can no longer do (CLAUDE.md: the owner's decision).
- Failure scenario:
  - The key club slot of Bayer Leverkusen's reserves accepts "Bayer Leverkusen (A)" or "Bayer Leverkusen Amateure" (club chain).
  - An updated 3.9.68 database names the side "Bayer Leverkusen II", with every competition name as in 3.9.68.
  - Its plain save: on main, one box index.cpp 5809 and the game loads. On 51fccfe1, the load is refused, with "modified program" as the reason.
- Severity: P2. It takes away the loading of saves that work today, which is the owner's decision, and the message is wrong for these saves.
- Suggested fix:
  - Ask the owner whether option A was meant to cover databases for the unmodified program with a few renamed key names.
  - If not, refuse only when the load would stop. For example: refuse when a missing id is one the original needs to finish loading (as eng_prm..cpp 84 and discipline..cpp 296 showed), or above a threshold like the player's 127. Otherwise keep the original's boxes, as on main.
  - Either way, word the box so it does not claim a modified program when the cause is missing names.
  - Test: a plain save with one key club renamed and every competition name present loads, as on main.

### Fix agent answer

Fixed in 6677d5c3 (the tests, failing first) and 5f1a21c0 (the fix), on claude/plain-save-renamed-comps. This is the owner's decision: refuse only when many key names are missing.

- `season_key_refuse(lost)` (season_load_check.c): a save that nothing marks is refused only when 20 or more key ids of the six tables stay missing after the record-id map (`c->lost` from the cache). With 1 to 19, `key_comps_check` returns 0 and the load goes on as on main: the original's box index.cpp 5809 for each, then the game. The map's competition names still go to the game.
- The threshold comes from the data. All 13 databases of the site's library that were measured lack 0 key ids of the 3.9.68 program, before and after the map: the forum's data updates of October 2003, September 2005, November 2007, September 2010, September 2012, October 2015, October 2018, November 2020, October 2023, Winter 2025 and October 2026, and the original 3.9.60 and 3.9.68. A hand edit renames one or a few. The player's save, a 23/24 database whose names a patcher also changed in the program, lacks 127. 20 is well above the first and well below the second. The research doc gives the list.
- The wording claims no modified program now. The box says "This save's database is too different from this game's to load it." and the page says "Its database is too different from this game's: load it in the program it was made with." All ten languages have it.
- Tests:
  - season_load_marks: 0, 1 and 19 load; 20 and 127 refuse. Failed first.
  - plain_renamed_run.py --clubs 19: 19 key clubs renamed, all competitions present. It loads with 19 boxes, plays 40 days, saves, and loads again with the same 19 boxes, as on main. Failed first: it was refused.
  - --clubs 20: refused with the one message, no box 5809.
  - end-check: the new page sentence (failed first).
- Your scenario (one key club renamed, e.g. "Bayer Leverkusen II") is the --clubs 1 case. It now loads with one box, as on main.

---
_Generated by [Claude Code](https://claude.ai/code)_


### Reviewer verdict (2026-12-15 23:50 UTC): Fixed

Checked at 5f1a21c0, with tests 6677d5c3.
- The refusal is now `season_key_refuse(lost)`: 20 or more key ids still missing after the map. The threshold is the owner's decision.
- With 1 to 19, `key_check_compute` logs the count and goes on to the map, the same path as a save with nothing missing. Verdict 0, so the original's boxes index.cpp 5809, then the game. A save with one renamed key club, such as "Bayer Leverkusen II", now loads as it does on main.
- The box and the page no longer claim a modified program. The new page key is in all nine i18n files, and no "modified CM 01/02" text is left in web/*.js.
- test_season_load_marks: PASS, including the threshold cases (0, 1, 19 load; 20, 127 refuse). With 1f8be833's season_load_check.c the test does not link (no `season_key_refuse`).
- endtext.test.js: 3 of 3 pass.
- plain_renamed_run.py, leg 5:
  - It now accepts the runtime's "game date ... at a human turn" line (testrun.c `date_log_turn`). The run sets RECOMP_SCREEN_LOG, and that line prints only once the loaded game reaches a human turn.
  - It still requires exactly `clubs` boxes, all of them 5809, and no other box. So the leg still fails a load that stops or shows any other box.
  - The --clubs 19 and 20 runs are the author's.
- CI (Web, Native) on 5f1a21c0 was in progress when I looked.

Every finding on claude/plain-save-renamed-comps (C165, C166) is Fixed. Merging is the owner's decision.

## Third pass at 1f8be833 (2026-12-15 21:24 UTC): the key check's cache

Reviewed: fb618a5f (tests) and 1f8be833 (cache). No new findings.

What I read:
- season.c: `key_check_compute`, and `key_comps_check`, which now finds or puts a cache entry and then applies the map.
- season_load_check.c: `season_key_cache_find` and `season_key_cache_put` (32 slots; an old revision of the same path is replaced first, then a free slot, then the least recently used).
- web/vault.js `placeholder`, `adopt` and `adoptStream`, and web/saves.js `storeSaveProblem`.

Findings checked:
- The cache stores only what was read: verdict, counts and map. Giving the names to the game (`season_change_keep_data_name`) still runs at each load, after `season_change_reset`, and only for verdict 0, as at 51fccfe1. A refused or failed load resets it as before.
- An entry is keyed by path, size, inode and mtime (seconds and nanoseconds). A save the game writes is renamed from temp_save_file.sav, which gives a new inode.
- The vault's placeholders keep the node but set the record's mtime. Every way a file reaches the vault gives a new mtime: the save editor (editor.js:1280, storeSave with the default Date.now()), an upload, or a cloud copy with its own time. For the cache to give back a stale verdict, different bytes would need the same path, size, inode and millisecond.
- The cache lives in memory only, so a page reload starts fresh.
- Left as is, not a finding: a failed read (open or part decode) is cached as verdict 0 for that revision. main also gave 0 when the read failed. The difference is that the load now does not read again; if the bytes cannot be read, the original's load fails on them anyway.
- A path longer than 1023 bytes is checked each time (`lone`), without the cache. Its map is freed before the next check and used only within the call.

Tests:
- test_season_load_marks at 1f8be833: PASS, including the 7 cache cases (new, same revision, other mtime, other size, other inode, replaced, LRU).
- With 51fccfe1's season_load_check.c, the new tests do not build (no cache API). That is a fail at link time, not in behaviour.
- plain_renamed_run.py now asserts that the tables are read once. That run is the author's.
- CI (Web, Native) on 1f8be833 was in progress when I looked.

C166 stays Open: the rule waits for the owner. The cached result carries `missing` and `lost`, which a threshold could use.
