# Review: claude/table-view-rules-off @ e49b25c9

Date: 24 December 2026 (UTC). The change on top of claude/table-view-order 5ebb959f, which is in main.

**Verdict: no finding. Ready to merge.**

**Read:** the whole difference: the two tests for changing rules are gone from `season_table_view.c`, the unit test covers both, two lines of `faults.tsv`.

**The author's question: is there a league whose rows are rightly not in the order of their place bytes, now that the load repair also runs on careers with the original's rules?** I found none.

**Run, all with changing rules off:**

| Run | Result |
|---|---|
| Seven careers played on by holiday, one of them with every league: 330 to 740 days. At each daily update the test of the load repair ran on every league, and on each group when it is updated, without writing | about 600,000 checks, no row would move |
| The same test in a game where the order of the view was left in the table on purpose | it reports 12 competitions, so the test does see the fault |
| 47 loads of my saves with the branch's engine | the repair moved nothing |
| The Away table by real clicks, English Premier Division and Croatian First Division, 16 February 2002 | shown right, and the game goes on |
| Saves made on the Away table by the engine before this change, loaded by this one | the rows of both leagues are put back; saves made by this engine need nothing |

**Not run:** the browser build; a career with changing rules off that is older than 740 days; the author's runs over the season's end, which I did not repeat.

## For the owner to know (not a finding)

With changing rules off the game stays as the original, but here it now differs on purpose: in the original, a look at the Home or Away table can change who plays a play-off, or stop the game with a box. Now a look changes nothing. A game in which nobody looks at those tables stays as it was. A career that was saved with such a table open is put right at its next load.

## What can a player no longer see or do after it?

Nothing. The Home and Away tables stay, and show the same rows.
