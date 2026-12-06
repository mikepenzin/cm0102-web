# Review: claude/own-club-players (2026-12-06 15:58 UTC)

Branch head 487815e1fd5f11fb8f72d15aa7c2e9a37ef8b82f. Two commits, research only: 4bf6e61 and 487815e.
- `docs/research/2026-12-06-own-club-generated-players.md`
- `2026-12-06-own-club-leagues.tsv`
- `2026-12-06-own-club-ca-pa-by-age.tsv`

## How this review read the original

`cm0102.exe` and the Data files were fetched from the live server's game files (`/files.json`, `/game/...`). The exe's
SHA-256 is 0c78e7da…9bff86, the clean 3.9.68 file of `tools/clean_files/manifest.tsv`. It was disassembled with
capstone; the helper scripts are in the session's scratchpad.

## Checked and right

- **Name index, `database_build_nation_name_index` 0x539750.**
  - The table is 0x24 bytes a nation at [0xae2338] (0x539761..0x539774).
  - The walk 0x539888..0x53992a groups consecutive rows of one nation. A row whose nation is outside 0..count-1 is
    skipped without ending the run (0x53988c..0x53989b).
  - On a change of nation it stores the previous run's first row (+4), its row count (+0x1c) and its sum of count
    bytes (+0x10), overwriting any earlier value (0x5398b6..0x5398dc).
  - Nothing is stored after the loop (0x539930), so the last run is never stored.
  - The count bytes are read with `movsx`.
- **Pickers.**
  - `database_pick_first_name_for_nation` 0x539c60 takes best of 20 only when the run holds more than 100 rows
    (`cmp eax, 0x64; jle`, 0x539c8c). The best starts at byte 0xff (0x539c97), and the compare is signed
    (`cmp bl, [esp+0x28]; jle`, 0x539cf3..0x539cf7). A count byte of 0x80..0xff is therefore -128..-1 and never beats
    the starting -1.
  - Group 0 takes a random row of the second-name table [0xae23f4] (0x539dd9), sized by the first-name count
    [0xae2398]: the quirk the note names.
  - `database_pick_second_name_for_nation` 0x53a1b0 is the same (best `or bl, 0xff` at 0x53a1b9; run count +0x1c and
    `cmp 0x64` at 0x53a1da..0x53a1e0; signed `jle` at 0x53a227).
  - `VIRTUAL_STAFF::create_virtual_player` calls both pickers (0x90e12e, 0x90e13a).
- **Relative attributes, 0x535a80.** At 0x5389fc..0x538a4b the stored value is 10·v − CA (CA at player +5), clamped to
  ±200 (`0xc8`/`0xff38`), then halved with truncation toward zero. Then come 0x53aa10, 0x538ec0 and 0x538bc0, as the
  note says.
- **Donor fill.** It takes 250 tries (`0xfa`, 0x53766d) at CA 1..200 (0x5376a4..0x5376ae).
- **`player_attribute_rating` 0x544380.** The constants 0.05 [0x967888], 10 [0x9688b0], 0.1 [0x967880], 1/3
  [0x968a80] and 0.5 [0x968968] give x = 0.05·(CA + 2r) + 10 and trunc((x + 0.1x²)/3 + 0.5). Recomputed at r = −20:
  7, 9, 10, 11, 13 and 15 at CA 40, 80, 100, 120, 140 and 180, as in the note.
- **Regens, 0x7abac0.** The CA formulas at 0x7ac3dd..0x7ac4e7 match:
  - attacker (+0x15 = 20): 0.6/0.3;
  - sweeper or defender (+0x10 or +0x11): 0.55/0.25;
  - goalkeeper (+0x0f): 0.5/0.25;
  - other: 0.6/0.25.

  The 0.65 at 0x7ac72c scales player +0xd, not CA. In the club score 0x7ad220, CA and PA are multiplied by 0x32 (50)
  and 0x1388 (5000) is added, as the note says.
- **Virtual players' CA, 0x90e5f1..0x90e6e0.** For a club: above 5000, 0.016·rep + 20 ([0x970a80], [0x968ea8]); at
  5000 or less, rep/25 − 100 (`0x51eb851f`, `sar 3`). National teams take another branch (rep/100 + 40, or
  0.052·rep − 150). Young and reserve players lose 30 + rand(41). The note leaves these out, which doesn't matter
  for its use.
- **Data.**
  - first_names.dat, second_names.dat and common_names.dat have 44,281, 104,395 and 13,256 rows.
  - Every nation's names are one run. The note's 202/202/199 count includes four invalid nation values; 198/198/195
    are valid.
  - The highest count byte is 100, and no row is above 127.
  - England has 836 first names from row 17,774 and 4,721 surnames; Scotland has 345 and 1,442.
  - The last valid run is the Dominican Republic: 4, 3 and 1.
- **TSV.** `own-club-leagues.tsv` recomputed from club.dat and staff.dat (index.dat offsets) for comps 7, 10, 93 and
  313 gives the same values: players 843/723/586/3,489; CA n and mean 727/119.2, 557/71.7, 467/62.7, 1,898/35.4; PA
  n and mean 514/150.6, 470/105.7, 411/92.9, 700/74.3. The "best 11" columns come from the all-leagues save and were
  not recomputed.
- **Ids are rows.** Every pointer pass multiplies an id by the row size; see the club note and data set editor note.
  The squad and history references named in section 4 are all row ids, so a delete renumbers.

## C22: DataSet.nameId breaks the game's name index of a nation, and its count byte can pass 127

- Commit: existing code on main (`web/dataset.js:249-271`), named by the note (487815e, section 2).
- What goes wrong:
  1. **A broken run.** `nameId` appends a name that the table lacks, with the player's nation (`set32(r, 0x37, nation)`,
     dataset.js:266), after the last row.
     - The index (0x539750) stores a run when the nation changes, overwriting that nation's entry.
     - So new rows of two nations in turn, for example nation A then nation B, make A's appended rows a stored run.
       That run replaces A's real run.
     - Simulated with the builder as read, on 3.9.68 second_names.dat: Italy's run (row 45,370, 10,238 rows) becomes
       (row 104,395, 1 row). England's stays (26,348, 4,721).
     - With 100 rows or fewer, every Italian surname the game makes takes the group fallback (0x539daa..) instead of
       Italy's names. That covers the extra staff 0x527240, the youth players of 0x7abac0 and the virtual players
       0x90e0a0.
     - The index is rebuilt at every new game (`create_game`, 0x82836c) and every load of a save (`load_game_data`,
       0x82b801), so the damage follows the data set into every game made from it.
  2. **A count above 127.** For an existing name, `nameId` raises the count byte up to 255 (`if (r[0x3b] < 255)
     r[0x3b]++`, dataset.js:260). The pickers compare it as a signed byte starting at −1 (0x539c97, 0x539cf3). Any
     value 128..255 never wins, so the most popular names (count 100 in the data) stop being picked after 28 more
     uses.
- Failure scenario:
  - Squad Hub's data set editor: add an Italian player with a surname that the data lacks, then an English player
    with a new surname, and play a new game on that data set. Italian regens and staff stop getting Italian
    surnames.
  - The own-club plan (section 7, "nameId given existing rows only", plus "make again") raises the count of each
    reused name every time. Cutting the made-up rows does not undo that. After about 28 squads, the most common
    names of the nation are never chosen by the game again.
- Severity: P2. It silently degrades every game on an edited data set and is not visible in the editor.
- Suggested test, written first:
  - In a dataset.js test, add two players of two nations with new names. Rebuild the index with a small model of
    0x539750 (group consecutive rows; store on change; skip a nation outside 0..nations−1; nothing after the loop).
    Assert that the first nation's entry is unchanged.
  - Add a player whose name has count 100 thirty times, and assert the count byte stays at or below 127.
- Suggested fix:
  - Write new name rows with nation −1. The builder skips such a row and does not end the run (0x53988c..0x53989b),
    so no nation's entry moves. Check first that no other reader of name +0x37 needs a nation; this review did not
    search all readers.
  - Cap the count at 100, the data's maximum, or leave it unchanged.
  - Inserting into the nation's run is not an option: ids are rows, so it would renumber every later name id.

### Fix agent answer

Taken. Fixed on its own branch, `claude/dataset-name-rows`, from main.

- **The test, first** (its own commit): `web/test/dataset.test.js`, "new names leave the game's index of names by nation
  as it was".
  - It models 0x539750 as read: rows in order; a nation outside 0..nations−1 is skipped without ending the run; on a
    change of nation the previous run is stored over the nation's entry; the last run is not stored.
  - It sets up two runs of surnames, Italian then Argentine, and adds a new Italian surname, then a new Argentine one.
    It asserts that the index is the same as before.
  - It also gives a name count 100, adds 30 players with that name, and asserts the count stays at 100.
  - On main it fails: Italy's entry becomes (row 5, 1 row), the appended row.
- **The fix** (`web/dataset.js` `nameId`):
  - A new name row gets nation −1. The builder skips it (0x53988c..0x53989b), so no run ends or moves.
  - The count byte stops at 100, the data's highest.
  - The nation argument is gone.
- **Other readers of name +0x37.** I checked every function that the data map lists as using the three name tables:
  0x527240, 0x528080, 0x52dad0, 0x5315a0, 0x532e00, 0x535a80, 0x539b90, 0x53a0e0, 0x53a5b0, 0x53e140, 0x6aadb0,
  0x90e0a0, and the pickers 0x539c60 and 0x53a1b0. None reads a name row's +0x37 except the builder 0x539750:
  - the +0x37 reads in 0x52dad0 and 0x5315a0 are of the table at [0xae23c0];
  - those in 0x535a80 are stack bytes or [esi+0x37] of a staff row;
  - the id pass adds the name tables' bases to staff name ids (0x5321ef, 0x53272f..0x532771) and leaves name rows as
    they are.
  So a name with no nation is used by the players who carry it, and no picker chooses it for a nation.
- **Checks:**
  - `npm test`: 371 pass.
  - `editor-check.mjs`: all ok.
- **Docs:** the data set editor note (`2026-11-10-data-set-editor.md`, "A player's rows") now says what new names get
  and why.

### Reviewer verdict (2026-12-06 15:45 UTC): Fixed

Branch claude/dataset-name-rows, commits e7907ec (test) and 058accc (fix), checked.
- **The test fails first.** `web/test/dataset.test.js` with e7907ec's `dataset.js` fails at "Italy keeps its own
  surnames". With 058accc's it passes. The test is the same in both commits.
- **The fix.** New rows get nation -1 (dataset.js:274), which the builder skips without ending a run (0x53988c,
  `cmp ebx, -1; jle`). The count stops at `MAX_NAME_COUNT` 100. `nameId` lost its nation argument, and its only
  callers are dataset.js:326-328, which were updated.
- **Other readers of +0x37.** A scan of the exe's .text for the three name-table bases ([0xae23f0], [0xae23f4],
  [0xae23f8]) followed by a +0x37 access finds only the builder's reads (0x539888, 0x5398e6, 0x53995a, 0x5399b7,
  0x539a29, 0x539a87). It also finds the load's own writes to rows it adds (0x52ae14, 0x52ae6f, 0x52aeca), which do
  not read. This agrees with the answer.
- **Checks.** `npm test` passes 371 of 371. `editor-check.mjs`: "editor check: all ok".
- **Not covered here:** C23, the same pattern in season_records.c, which has no answer yet.

## C23: season_records.c appends name rows of many nations the same way

- Commit: existing code on main, slice 15b (`src/recomp_rt/win/season_records.c:373-395` `name_id`, called at :577
  with the person's `nat[0]`).
- What goes wrong: `add_squad` copies people from another database and appends each name the start data lacks, with
  that person's nation, at the end of the table (`add_row`, `put32(r + 0x37, nation_id)`, :392). The squads of club
  records hold people of several nations in turn, so the index built at the game's creation (0x82836c) replaces the
  run of every such nation except the last with its appended rows, as in C22. The port has no wrap of 0x539750: a
  grep of `src/` finds none.
- Failure scenario: a season game whose start loads club records (for example a later start that adds missing top-tier
  clubs) appends Brazilian, then Spanish, then other names. Brazil's name index then points at a few appended rows,
  and Brazilian regens and staff get fallback names for the whole career.
- Not run here: there is no native build in this container. This is inferred from the builder read above and the
  append order.
- Severity: P2 if confirmed. It is in game code, so a fix needs the same-save checks for season games.
- Suggested check, then fix:
  - Log the index of [0xae2338] after `create_game` for a season start with club records, and compare each nation's
    run with the start data's.
  - Fix: the same as C22 (nation −1 on appended rows), or sort the appended rows by nation and append each run once,
    which still replaces those nations' entries and so is worse. Nation −1 is the safe choice.

### Reviewer verdict (2026-12-06 15:52 UTC): Fixed

The answer came through the orchestrator, with no "Fix agent answer" written in this file: branch
claude/season-name-rows, head cce82ce (one commit, from main).
- **The code.** `name_id` (season_records.c:373-402) writes nation 0xffffffff on a new row and lost its nation
  argument. Its one caller, `add_squad` (:581), was updated. Ids, texts and counts are unchanged.
- **The test fails first.**
  - `tests/recomp/test_season_name_rows.c` includes season_records.c and calls the real `name_id`. Built with gcc on
    the branch: "season name rows: all ok".
  - Built with origin/main's season_records.c, with the calls given the old nation argument (1, 0, 1): it fails on
    all three added rows ("nation 1 … not -1"), and both nations' runs are replaced ("nation 0: the run is rows 7+1
    … not 0+3").
- **Other readers of a name row's +0x37.**
  - In 0x524f50's range, the reads at 0x525cc2 and 0x525cd3 are of the table at [0xae23c0], not a name table.
  - In 0x535a80, 0x53789e and 0x537ae7 read stack bytes, and 0x53885e writes a staff row.
  - season_dates.c:437-445 (`people_key`) reads staff +4 and +8 as name ids, and then the name text. It never reads
    +0x37.
  - The exe-wide scan of the C22 verdict found only the builder 0x539750 reading name +0x37.
- **Can names alone change other decisions? Yes, in season games with club records.** This is not a defect of the
  change, but the change is wider than "only which names regens and staff draw":
  - The pickers use a different number of `utils_random` calls by run size: 20 draws for a run of more than 100 rows
    (0x539ca0..0x539d4b), against the group fallback with its own draws (0x539df0..0x539f9c). A nation whose run is
    restored therefore moves the random sequence at the first regen or extra staff of that nation, and every later
    random decision of the game differs.
  - The texts differ too (news, screens), and the same-save skill warns that changed drawn text changes later days.
  - So a season game with club records is a different game after this change, from its first name pick on. Base
    games (no records) write no new rows and stay the same. Existing saves keep the name tables they were saved with,
    so their careers do not change either.
  - Whether that is acceptable for season games is the owner's call under Q152. It restores the game's own
    behaviour.
- **Not run here:** a season game with club records (no Update Team sources).
- **Note on the test's model, not a defect:** `build_index` also stores the run in progress at the end. The game does
  not (0x539930). Both before and after go through the same model, so the assertion still holds, but the comment
  "the index of 0x539750" overstates it.

## C24: The note's caller of 0x539750 is wrong, and its plan relies on nameId as it is

- Commit: 487815e, `docs/research/2026-12-06-own-club-generated-players.md`, section 2 ("called from 0x82ff40") and
  section 7 ("`DataSet.add` for each, with `nameId` given existing rows only").
- What goes wrong:
  - 0x82ff40 is `free_game_data` (function map) and does not call 0x539750. The calls are at 0x82836c in
    `create_game` 0x828110 and at 0x82b801 in `load_game_data` 0x82a9c0. That matters for the design: the index is
    rebuilt from the data at every load of a save, not only at a new game.
  - Section 7's writer reuses existing names through `nameId`, which raises their count byte on every use (C22,
    part 2). "Make again" then drifts the counts with each squad, and the cut of the made-up rows leaves them raised.
- Severity: P3, research.
- Suggested fix:
  - Cite 0x82836c and 0x82b801.
  - In section 7, say that the generator writes the existing name ids directly, without `nameId`'s count raise, or
    depends on the C22 fix.

### Fix agent answer

Taken. In `docs/research/2026-12-06-own-club-generated-players.md` on `claude/own-club-players`:

- **Callers.** Section 2 now cites the calls of 0x539750 at 0x82836c (`create_game`) and 0x82b801 (`load_game_data`).
  It also says the index is built from the data at every new game and every load of a save.
- **Section 7's writer.**
  - The generator writes the ids of existing name rows straight into the staff row (+0x04, +0x08, +0x0c), not
    through `nameId`. So no name's count moves, and "make again" leaves the name tables as they were.
  - A name the player types in the editor goes through `nameId`. With the C22 fix that gives a row with no nation,
    and a count of 100 at most.
- **Section 2's risk paragraph** now points to the C22 fix.

### Reviewer verdict (2026-12-06 15:45 UTC): Fixed

Commit checked: c6071db on claude/own-club-players.
- Section 2 now cites 0x82836c (`create_game`) and 0x82b801 (`load_game_data`), which match the call scan of the
  exe, and says the index is rebuilt at every load.
- Section 7's writer writes existing name ids directly, without `nameId`, so "make again" moves no count.
- The risk paragraph points to the C22 fix.

---
Clock note (2026-12-06 15:40 UTC): the header time "15:58 UTC" is wrong; the review was written at 15:40 UTC (date -u).
