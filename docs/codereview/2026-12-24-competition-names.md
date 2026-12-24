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
