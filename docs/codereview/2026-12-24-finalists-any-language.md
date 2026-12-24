# Review: claude/finalists-any-language (F156, which is C457, and F157)

- Commit: `d133e29e` against `d20980c4`
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: ready to merge, with the preview first as for all game code. No finding. C457: Fixed.**

## What was read

The whole change. The nations of the tables are now looked up by the English names of the game's own `eng.lng`, then by the names in memory; the loops keep their order (first the table's spellings, then the rows), so a game in English asks the same questions as before.
`dead_name`, `dead_records` and `superseded` ask for a later name on **another** row, which is what a Spanish game needs: there "Yugoslavia" is the English name too, so that row is renamed while `eng.lng` keeps the old name. No other place of the season code compares a nation of its tables with the name in memory alone, but for the renames themselves (as before).

## Run (native engine, own careers, changing rules on, stops at a wrong read)

| Career | Result |
|---|---|
| English, 2003 start, 290 days, before and after | the same save, to the byte |
| Spanish, 2001 start, new | "Serbia and Montenegro" from 2002, Kazakhstan joins UEFA, 51 nations in Europe's qualifying (50 before, without Serbia) |
| Spanish, 2001 start, **made by the version before**, October 2002 | before: the box index..cpp 5809 at the load. Now: no box, played 330 days on |
| German, 2003 start, **made by the version before**, April 2004 | loads and plays 490 days on, over the summer; no box |
| German, 2021 start with its database, 330 days, loaded, 420 days | 32 of 32 finalists in 2022, no box; the dead row Yugoslavia leaves the pools as in English |
| Spanish 2019, Danish 2025, English 2021, each with its database, saved, loaded, 20 days | no box; 24 of 24 for the Euro of 2020 |

The author ran the ten languages for the starts 2003 and 2005; not repeated.

## What a player in the middle of such a career sees

Not a finding, but worth a line for support: a career not in English that was begun before this gets the news "Kazakhstan now plays in UEFA" at its next new season, years late (April 2004 in my run: news in July 2004). The World Cup qualifying that has begun is not drawn again, so Kazakhstan sits that one out.
A wrong field of finalists that such a career has drawn already stays.

What a player can no longer see or do: nothing.
