# Review: claude/feature-own-club (2026-12-06 14:39 UTC)

Branch head 6b54cd5095e4d0e9c21c1eeee7285b8e7d77a0bc. Two commits, both docs and the idea generator:
06b36c9 (the idea folder, `tools/research/idea_folders_data.py`) and 6b54cd5 (research note
`docs/research/2026-12-06-create-your-own-club.md`). The branch's `src/` is the same as origin/main.

What could not be checked here: this container has no `cm0102.exe` and no game data. The CI secrets are not
available, and web.archive.org refuses the connection. So no address was disassembled for this review. The claims
were checked against the repo instead:
- the function map (`docs/research/function-map/`) and the data map (`docs/research/data-map/`);
- the port's table generated from the exe (`src/cm3/key_ids_table.c`, `tools/research/gen_key_ids.py`);
- the season code;
- the earlier research notes the new note cites.

The function bounds cited agree with the function map. `Finance::init_for_club` 0x5961d0 runs up to
`Finance::get_max_wage` 0x5968d0, so 0x596830..0x5968c2 lies inside it. The map's sizes count instructions.

**Cash below 1.5 × reputation².** Not disassembled. The earlier note `2026-11-26-club-finances.md` cites the same
reads (+0x65, and +0x80 at 0x5962be and 0x5962c9). The run is consistent with the cash branch: 5,000,000 at
reputation 3,000 gave 5,164,186, inside ±10 %. The run does not test the other side of the comparison.

**season_records.c.** Section 3's description matches the code:
- `FILL_TO 22`, `MIN_SQUAD 16` and `RESERVE_PER_CLUB 16u`;
- the stadium and its city (season_records.c:873-904);
- `shift_national` (season_records.c:464, 791);
- the gate `season_game_changes()` (season_names.c:217-220).

**Generated README.** `python3 -I tools/research/idea_folders.py` on 6b54cd5 rewrites nothing: the committed
`create-your-own-club/README.md` and the index line equal the generator's output.

## C20: A renamed club keeps its league in a season game; the note says it leaves, and its own run says otherwise

- Commit: 6b54cd5
- File: docs/research/2026-12-06-create-your-own-club.md, section 4 ("In a season game a renamed club leaves its
  league"), and the "Open questions" item 2 that rests on it. Code: src/recomp_rt/win/season_clubs.c:877-886
  (Leave) and :958-967 (the refill).
- What goes wrong: the note follows `move_clubs` only as far as the Leave step. There, the renamed club matches no
  list row and gets `c->div = 0`. The note does not follow the refill that comes next. For each listed division that
  is short, the first loop (season_clubs.c:958-960) takes back, before any other club, "the clubs that the database
  had there and that no list keeps":
  - `!c->kept`, not national, the division's nation, `!c->div`, and `c->db_div == d->at`.
  - The renamed club is exactly such a club. Its list row stays unmatched (`div[t].missing++`), so the division is
    one short, and the club returns to its own division.
  - Only another club that the database had there and that no list keeps could take the place first, and only if it
    comes earlier in the club table.
- The note's own experiment says so too:
  - Run 1 started a 2001/02 game with `changing_rules` at its default.
  - The default is "on" (src/recomp_rt/win/options.c:58).
  - `custom_database_run.py`, whose steps the note says it used, writes only `display` and `database` to
    settings.txt (tests/smoke/custom_database_run.py:77-78).
  - So that game had `season_game_changes()` true (season_names.c:219) and ran `move_clubs`, and Test Rovers kept
    its Third Division place.
  - The note gives "2001/02 with changing rules off" as the only safe case. A default new game is a game with
    changing rules on.
- Failure scenario: Mike answers question 2 from section 4. He either limits the tool to copies of the game's data,
  or plans a change of the season code ("the club moves must learn the made club") that is not needed. Meanwhile
  the case the note calls safe, changing rules off, is not the one players get by default.
- Severity: P2. It decides the scope of the feature.
- Suggested fix:
  - Rerun run 1 with `RECOMP_CLUB_LOG=1` and record the club moves lines for Test Rovers. Expect a "missing:" line
    for Exeter City and no other club in its place.
  - Rerun once with a later start year, for example Exeter's league in a 2003 or 2005 list.
  - Then rewrite section 4: when the renamed club keeps its place, and when another club that left the division
    can come before it.
  - State which `changing_rules` value each run used.

## C21: The key-club list is not 211 names, and renaming a key club shows a box at every load

- Commit: 6b54cd5
- File: docs/research/2026-12-06-create-your-own-club.md, section 1, "Names the game looks for: key clubs" ("211
  names", "In England the key clubs of the lower leagues are Brighton, Cardiff City, Swansea City and Wrexham",
  "renamed, its key finds nothing").
- What goes wrong: three statements disagree with the port's table, which was generated from `cm0102.exe`.
  - **The count.** `src/cm3/key_ids_table.c:2377-2752` ("372 club names, FUN_006146b0, in 4 chain(s)") holds 372
    entries of 366 distinct name addresses. The data map names 305 club key globals with a string in that function's
    chain (`docs/research/data-map/index.cpp.md`). The note's 211 matches neither, so a list "of the names of
    0x6146b0's compares" built from it would miss many key clubs.
  - **The English lower leagues.** The data map's chain also names Crystal Palace, a First Division club in 2001/02,
    which the note's English list leaves out. It also names Merthyr Tydfil.
  - **The consequence of renaming.** `g_key_id_globals` marks with 1 the key ids for which `set_key_ids` shows the
    box "index.cpp 5809" when no row sets them (key_ids_table.c:14). Brighton 0x9d025c (key_ids_table.c:1097),
    Swansea 0x9d0430 (:1212), Cardiff 0x9d0434 (:1213) and Wrexham 0x9d043c (:1215) are marked 1. Elgin 0x9d029c
    and Peterhead 0x9d02a0 (:1113-1114) are marked 0. `season_load_check.c:5-8` describes the check: after the
    chains, a box for each key id still -1, then the load goes on at -1. So renaming Brighton, Cardiff, Swansea or
    Wrexham does not just "lose the club": it shows that box at every new game and every load of a save.
- Failure scenario: the tool is built from the note. It refuses only the 211 names, and the English list of four.
  - A player takes over Crystal Palace, or another key club missing from the list, and renames it. Whatever rule
    uses that key loses its club.
  - For a club marked 1, the player also gets "index.cpp 5809" every time the game loads. The smoke runs set
    `RECOMP_NO_BOX=1` (custom_database_run.py:79), so a run like the note's would not show it.
- Severity: P3. It is research, but it is the stated input of the tool's refusal list.
- Suggested fix:
  - Correct the count, and take the refusal list from the generated chain of `key_ids_table.c`
    (`g_key_club_chain`) rather than a hand list.
  - Correct the English example.
  - Add the box consequence: for each key club, whether its id is marked to show the box.
