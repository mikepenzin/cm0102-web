# Review: the leagues in every language (C463), the US Open Cup with rules off (F164), the short MLS season (F166), and the joined heads

- Commits: `c6fc7491` and `7c33742a` (C463, main's and the live form); `429722e8` and `beefccca` (F164, the same); joined: live `7f903473`, main `e4b6adc6`; on top of these F166: live `38650ccb`, main `643f9743`
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: `38650ccb` (live-next-3 with F166) is ready as a whole, preview first. `643f9743` (main) is ready too.** Without F166, `7f903473` is no worse than live, but a new career of 2026 in Swedish or Norwegian stops at the start, on live as well (the author's run). So take the heads with F166.

## C531 (low): the joined main form compared two names in the game's language. Fixed

`src/recomp_rt/win/season_mls.c`, `lend_open_cup` at `e4b6adc6`: `win_str` for the long and the short name, where the live form has `season_english`. In a career in another language with changing rules off, a second team or a closed club could have been lent to the cup. Read, not run. **Fixed** in `491ecb22`, which came before I had written this down: the two forms are now the same there.

## The findings of before

- **C463: Fixed.** See the runs. **The difference in `eng.lng` is accepted:** in my English pair of 2024 nothing but the `.lng` files differs, and the new names are the set's own.
- **C466: Fixed.** The row of the table keeps its place, so the fixtures stay.
- **C464, C465:** open, low, taken for a branch of their own.
- The number F163 stands for two faults now: the short names here, and the save while a nation waits (`claude/season-wait-after-load`). One of them needs another.

## Read

- **`season_english.c`.** A name changes only when memory holds exactly the text of that row in the file of the game's language; else it stays. An English game opens no file. The caches go at each data load, before and after it. The row of a club comes from 0xae23fc, as in 0x545880.
- **The places left with `win_str`:** gone through in all season files. What remains is the log, the news, file names and the nations, which have functions of their own. No look-up by an English name is left.
- **`eng.lng` from the records.** The row of a record was found by an equal long name, so only short names, article bytes and codes can differ from before.
- **F164.** 0x90b530 reads a club's division twice, for the two lower leagues and for the MLS; 0x4afbd0 sorts by reputation (0x4b07d0, +0x80) and draws. Nothing else in the call reads +0x57, so a lent club cannot be seen elsewhere. The divisions go back before the hidden MLS clubs get theirs; no club is in both lists.
- **F166.** `season_mls_form_season` gives another answer than before in one case only: changing rules on, a game being made, and the MLS in its short season. That is a career of 2026 which begins in the spring of 2027. All other games, and every save, get the form they had.
- **The joined live head** is what git makes of its two parents, but for documents. The languages, the Open Cup, the Schedule tab and the Dutch repair touch no common line; the live form of `lend_open_cup` reads English names.

## Run (native engine, stops at a wrong read, own games)

The engine of the C463 rows is `c6fc7491`; rows of the joined live head are `7f903473`; F164 alone is `429722e8` (2023) and `beefccca` (2026).

| What | Result |
|---|---|
| Every league, with the season's database, against English (the author's `start_language_run.py`): 2003 Spanish, Dutch; 2026 French; 2012 Italian, French, Danish; 2024 German, Portuguese, Swedish | same divisions, leagues and competitions |
| The same with changing rules off, 2024: German, Dutch | the same |
| **English**, 2024 with its database, England, United States and Germany, 380 days past the season change, before and after | the same to the byte, but for the ten `.lng` files |
| A German career begun by the old engine (60 days), played on by the new one | loads, 120 days, saved, no box |
| A German career begun by the new one, saved, loaded, 330 days | past the season change, no box |
| F164, joined live head: 2023, the game's own data, rules off, United States | 1 club lent (9 in the A-League), 300 days, no box |
| **Without F166**, `c6fc7491`, 2026 with its database, Swedish | **stops at the start, "usa_mls..cpp 95"**, not saved |
| **With F166**, `38650ccb`, the same: Swedish, Norwegian | saved, the same divisions and leagues as in English |
| Joined live head, every league with the season's database: 2023 rules off, German, Portuguese; 2021 rules on, Italian, Norwegian | the same as in English |
| F164 with the databases of 2023 and 2026, rules off | nothing lent, 500 and 250 days, no box |
| Joined live head: Holland, England, United States: 2007 rules on, 630 days over a load; 2025 rules off, 400 days over a load | the Dutch play-offs end, the season changes, no box |

CI is green on `7f903473`, `38650ccb` and `643f9743`. Not run by me: main's joined heads (read, and the parts run one by one), and a Norwegian career through the whole short season (the author's run, 130 days).

What a player can no longer see or do: nothing. As the author says, a career begun in another language keeps the wrong leagues it started with; only new ones are right. The players should be told so with the update.
