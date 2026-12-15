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
