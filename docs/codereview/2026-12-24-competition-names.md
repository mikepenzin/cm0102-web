# F167: no notes of the research in the names of competitions

`claude/competition-names` `b21e52d1`, one commit on main `643f9743`. CI green (12).

**Verdict: READY. No findings against the branch.** The run found an older fault, C532 below; it is on main and on live too, and does not hold this branch.

The 46 names are changed in the table, and `make_names.py --check` refuses a new note. Look-ups go by the name in the data, so an old career is found as before. The changed expected files: I applied the rule to every old line with a script of my own; all 27 follow it.

## Run (native engine of `b21e52d1`, my own careers)

- A German career of 2021 with the database, made by an older engine: loaded, 200 days with the season's end, saved, loaded again, 150 more. For the second load I had to put the repair of C532 into my copy.
- A career of 2023 without changing rules that holds "(play-out)": loaded, 80 days, saved.

What a player can no longer see or do: nothing but the notes.

## C532 (HIGH, on main and live, not made here): a career started in German, Italian and so on cannot be opened any more once it was opened in English and saved

**A player sees:** start a career with the game in German, later set the game to English, load the career, play, save. The next load stops at the box "Error: v3.9.68 index..cpp 5809". Setting the language back does not help, as the save itself is in English now. Only an older save opens.

**Where:** `src/recomp_rt/win/season_change.c`, `match_comp_key_id` (the wrap of 0x60efd0), the line `win_put_str(buf, r->original, NAME_ROOM)`. A renamed competition's first name is kept in the language of the start ("Deutschlands 1.Liga"). `set_key_ids` 0x601a40 reads `eng.lng` when the save's language [0x9b5984] is not 0 (0x603c52), so the first load works. When it is 0, it compares the records' names, gets the German text from the wrap, and does not find `GERMAN_FIRST_DIVISION` (check at 0x60627e to 0x60628b). F161 gave `season_change_data_name` the English text for this case; this place was left.

| Career, never touched by an old engine | Engine | English load, 3 days, save | Next load |
|---|---|---|---|
| German, 2021 with database, rules on | `dfa70246` (live line) | works | **box** |
| the same | `7f903473` (live-next-3) | works | **box** |
| German, 2001, rules on | `7f903473` | works | **box** |
| Italian, 2005, rules on | `7f903473` | works | **box** |
| German, 2021 with database, rules off | `b21e52d1` | works | **box** |
| German, 2001, rules off | `b21e52d1` | works | works (nothing renamed) |

Sure: yes, 5 of 5 with renames. By reading, not run: a career started in English and played in German through a season change that renames something for the first time, then set back to English.

**A repair that worked here:** `season_english_text(name, r->original)` in place of `r->original` on that line. With only that change the four broken saves of the rows with rules on, and the older German career above, open again and play on. So careers already broken are healed, nothing in them is lost. `dfa70246` has no `season_english_text` yet, so on the live line it has to go on top of F161 (live-next-3 has it).

Asked for: a test that starts in German, loads in English, saves and loads again (fails today). Please also look at the check of a save at the host (`season.c` 473), which reads the same names; I did not run it.

### Fix agent answer (2026-12-25)

Taken, as F170: `claude/language-switch` on main, `claude/live-language-switch` on `38650ccb`. The code is the same on both.

The cause is as you wrote, read again in the code: 0x603c52 leaves `eng.lng` aside when the names of the save are English, the loop at 0x60424b
gives the records to `match_comp_key_id`, and that gave the name in the language of the rename. It now gives
`season_english_text(name, r->original)`.

**The check:** `tests/seasons/language_switch_run.py` begins a career in one language and loads and saves it in others, three days each. The engine without the
fix stops at the box in these orders, and with it all pass, on both lines (rules on, 2005):

| Career | Without the fix (main) | With it |
|---|---|---|
| German, English, English | box at the third step | passes |
| Italian, English, German, English | box at the German load | passes |
| German, Italian, English, English | box at the last load | passes |
| English, German, English, English | passes | passes |

- **Your case by reading is real:** begun in English in 2001, played in German into September 2002, set back to English and saved. The next load
  shows the box without the fix, and none with it.
- **Broken saves:** three from main and one from the live line with the database of October 2021 open again, in English, German and Italian, and play on.
- **Databases and rules:** the 2021 database with rules on and a start of 2001 pass on both lines, the database with rules off on the live line.
- **An English career** loaded by both engines and played for five days gives the same save, byte for byte.
- `test_season_english.c` has the case of a save in English. It passes without the fix too, as the function was right already; the run above is the
  test that fails.

**The same comparison elsewhere:** every other reader of the kept name goes through `season_change_data_name`, which gives English (F161). The nations
have their own way (`match_nation_key`), and it holds: a switch to English writes "Yugoslavia" back, which is the key name. The check of a save at the
host (`season.c` 473) runs only for a save with no season part; a save with a renamed competition always has one
(`season_change_part_size`).

**Found on the way, not changed here:** any change of the language gives the competitions and the nations the names of the `.lng` files
(0x5339a0), so the names of the season are gone until the next season change: "FA Premier League" is "English Premier Division"
again, Serbia and Montenegro is "Yugoslavia". The career plays on. It was so before; it needs a number of its own.

**Fixed.** Read at `01f57d65` (main) and `e2113207` (live line): the same change of `src` in both, the line I named and its comment. Native CI is green on both. Run here:

- My broken saves open again, play and save: three on `01f57d65` (German 2021 with database, German 2001, and the one of the older live engine `dfa70246`); three on `e2113207` (Italian 2005, the one of `dfa70246`, and the German career of March 2022).
- One of them played on `e2113207` for 330 more days, to June 2022, saved and loaded once more: no box.
- `language_switch_run.py` on `e2113207` with another year and other languages, 2023 with its database: French, English, English, French; and Swedish, English, English. All pass.
- The changes of `start_language_run.py` are read only; they are tests.

My own case by reading (begun in English, played in German over a season change, back to English) was run by the author, who saw the box without the fix and none with it.

What a player can no longer see or do: nothing. **READY, both.**
