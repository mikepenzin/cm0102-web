# Adding leagues: which country in which month

24 December 2026. The results: `2026-12-24-add-leagues-by-month.tsv`, a line for each career, day and nation, made by
`tools/research/merge_leagues/months.py` with the engine of `2026-12-24-add-leagues-new-game-steps.md`. The page's list, `web/addleaguesmonths.js`,
is made from it by `proven.py`; `proven_test.py` fails when the two differ.

A test career goes on by itself, and on the 22nd of each month every nation is added and checked: the engine's log, the people, clubs, lists,
grounds and past winners, the divisions, and each club's matches against a new game of that season. A month is open for a nation only when all its runs
were right. A month without a run is closed, and so is one with a fault that no nation could be named for.

**What it does not say.** The careers are in England, played by the computer, in their first season; the day is always the 22nd. Another day,
an older career or another home country goes through the same check at the end of the work, which refuses a bad save. Nothing was played on from these saves:
the runs of 60 to 330 days are in the two older documents.

## Faults of the checks, found here

| Fault | Test that failed first |
|---|---|
| A club in a European cup with fewer than 14 registered players was a fault, also when all its players were registered. Ordinary games have such clubs (2015: Bangor City 13, Reggina 9, Varteks 6), and the game fills them for a match (0x90dae0; it counts players, not registered ones, 0x90d8f0). An ordinary game of 2015 and one with Wales, Italy and Croatia added in July: 130 days each, no fault | `savio_test.py` |
| Australia's cup of 32 was taken for its league, as all the league's clubs play in it | `check_fixtures_test.py` |
| The empty places of the second Asian cup count for nothing: an ordinary game with Australia alone has them | `web/test/enginelog.test.js` |

One fault was in the tool: a club missing from the career's names was guessed by its place between two others, so from January 2011 Iraklis Psachna got the name
and ground of NK Dugopolje. Now the guess needs a club that the career holds, of the same country (`savio_test.py`).
