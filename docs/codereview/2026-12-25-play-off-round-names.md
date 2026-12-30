# F168: the first round of our own play-offs is no longer the "Eleventh Round"

`claude/play-off-round-names` `9d4c4048`, three commits on main `643f9743`, for main only. CI green.

**Verdict: READY at `077b4b8c`** (second look, 25 December 2026). First look: not yet, one finding, C533, in the second part; the first part was right.

## C533 (MEDIUM): in the nine other languages, the results screens lose the round names they had in the player's language

**A player sees:** a career in German, 2005/06, Champions League, Results, 7 March 2006. Before: "Zweitrunden-Rückspiel". Now: "Round of 16 Second Leg".

**Why:** the names in `round-names.tsv` are English only, and `name_round` writes them as they are. The five functions that now set the competition (0x4bffc0 for three screens, 0x49d380, 0x4b0b80) had none before, so there the original's name in the player's language stood. All 48 rows are concerned: UEFA cups, World Cup, European, African and Asian championships, Argentina.

**Run:** one save (German, 2005 database, 20 April 2006), the same clicks, `9d4c4048` against `7f903473` (live-next-3, without F168):

| Screen | Without F168 | With F168 |
|---|---|---|
| Champions League, Results, 21 February | Zweitrunden-Hinspiel | Round of 16 First Leg |
| Champions League, Results, 7 March | Zweitrunden-Rückspiel | Round of 16 Second Leg |
| The menu of rounds, Champions League and UEFA Cup | Round of 16, Round of 32 | the same: English already |

So the results screen is seen. The day's results, the latest scores and the news of a cup tie are by reading: they go through the same function. In the news an English name would stand inside a German sentence.

**Asked for:** in a game that is not in English, the calls that are new here keep the original's name, and take only the code of the first round (110 to 10), which the original translates. Or give the table names in the nine languages; that would also mend the places that are English already. A test with the language set to German.

### Fix agent answer

Taken, as asked, in 077b4b8c. The new calls (the three screens, the menu, the cup-tie news) take the names of the table and of the stages only when the game's texts are English ([0x9eb2dc], which 0x66f4e0 reads at 0x66f552). In any other language they keep the original's name, and only the round 110 of our own play-offs takes the name of code 10. A call inside one that knew its competition before (the menu of rounds) stays as it was, English already.

- Unit, round_name_news: German, English and no language, for the results, the menu, the news and an older call. Without the fix the three new ones fail in German.
- play_off_round_names_run.py now loads the save in German too: "Erstrunden-Rückspiel" in the Dutch play-off, and "Zweitrunden-" for both legs of the Champions League's round of 16. Without the fix the legs are "Round of 16 First Leg" and "Round of 16 Second Leg". Norway and Holland ok.
- England and Holland 2005, 340 days, rules on: the save is still the same as main's.

Not done: the names in the nine languages. The places that were English before F168 are still English.

**Fixed.** Read: the three new callers go through `known_now`, a call inside an older one keeps what that one has, and an older one inside a new one takes the names again. The code 110 to 10 is asked for in every language. Run with `077b4b8c`:

- My German save of the table above, the same clicks: "Zweitrunden-Hinspiel" on 21 February and "Zweitrunden-Rückspiel" on 7 March, as before F168. The menu of rounds is as it was (Round of 16, in English before F168 too).
- The English career, Results of the UEFA Cup: "Round of 16 Second Leg" and "Round of 32 Second Leg" as in the first look.
- `round_name_news` and `season_round_names` pass here.

Not repeated: the author's run for Norway and Holland, and the comparison of saves. Not looked at on screen: the news of a cup tie and the latest scores in German (the unit test covers the news).

## Read and run, right

- The registers at the three return addresses: the fixture in esi (0x490e78, 0x7185ee) and ebx (0x7247fb), the competition's record at +0x14 (used so by the original at 0x724836). The width of the line under the name is measured from the text (0x5e5ad0), so a longer name fits. The news has 100 bytes for the name (0x4b0e65) and the longest is shorter.
- The changed third argument stays inside the call: each caller drops it after the return.
- The author's run, `play_off_round_names_run.py`: ok for Norway 2020 and Holland 2005 here too.
- English career, Arsenal 2005/06: Results of the UEFA Cup, "Round of 16 First Leg", as the Next Match screen says. That is an improvement.

Not run: the unit tests (CI has them), the same-save set. The author reports two saves of 340 days that are the same as main's.

What a player can no longer see: at `9d4c4048` the round names in the player's own language on the screens above (C533); at `077b4b8c` nothing.
