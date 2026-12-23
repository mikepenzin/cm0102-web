# Review: claude/table-view-order @ 7b188cd2

Date: 23 December 2026 (UTC).

**Verdict: not yet. The fix is right while the game stays open. A save made with the Home or Away table open still brings the wrong clubs into the play-off after it is loaded (C288).**

**Read:** all of the diff; of the original 0x491380 (the table screen), 0x6827d0 (the sort), 0x6847c0, 0x684cd0, 0x7280e0 (the live table of a match, which sorts a copy), 0x687b10 and 0x6891c0 (load and save of a league), and every place that writes +0xad.

**Run:** the branch's engine and main's engine on one Scottish save of 10 May 2016. The Championship is over and its play-off waits for the Premiership (drawn on day 134). The clubs drawn from the Championship:

| What was done | Engine | Clubs in the play-off |
|---|---|---|
| no look at the table | branch | Inverness, Stranraer, Alloa (right: 4th, 3rd, 2nd) |
| Away table, then on | main | Inverness, Alloa, **Partick Thistle** (the champion) |
| Away table, then on | branch | Inverness, Stranraer, Alloa (right) |
| Away table, save, load, on | branch | Inverness, Alloa, **Partick Thistle** |
| Away table, save, load, on | main | Inverness, Alloa, **Partick Thistle** |

Also `season_table_view_test` and `season_part_test`: both pass.

**Not run:** the same-save set (the author reports PASS), the play-offs of other countries, the browser build.

## C288: a save made with the Away table open still draws the wrong clubs after a load

**Where:** `src/recomp_rt/win/season_table_view.c`, `season_table_view_restore` (`view != 1 && view != 2`) and the comment above it ("the loaded league is sorted again"); `season_load.c`, the wrap of 0x687b10.

**What goes wrong:** the save writes the rows in the order of the view (0x6896ff), but not the view itself: neither the save 0x6891c0 nor the load 0x687b10 touches +0xad, and the load does not sort. The loaded league therefore has view 0 with its rows in the Away order. The restore sees view 0 and leaves them. A league that is complete is not sorted again (0x68492e), so the play-off takes the rows as they are. A look at the table after the load does sort them; perhaps that is what was seen in the author's game.

**Run:** the save of 10 May 2016, Championship, View, Away Record, Game Options, Save Game under a new name; load it, holiday. The champion Partick Thistle plays the play-off, and Stranraer, 3rd, does not. No line "the rows are back" in the log. The same with a save written by main's engine. The season change after it goes through, with no box.

**Who meets it:** anyone who saves with that view open, in the days when a play-off waits, and loads that save. By reading only: the page's own save on leaving is taken inside a turn (`testrun.c`, `net_session_in_turn`), so closing the page on the Away table should do the same. Saves that the live site has written already carry it too.

**Severity:** P2. A manager can lose the play-off place that the club won. No crash, no lost save.

**How sure:** certain for Scotland, three runs.

**Fix:** put the rows back by the place byte when a league is loaded, whatever the view says. The place byte is in the save. I tried it in a scratch copy: `season_table_view_restore` without the view test, called first in the wrap of 0x687b10, and nothing written when the order is right already. Both saves above then draw Inverness, Stranraer and Alloa, and the save with no look is left alone. To check on your side: a league after a split or with subgroups, whose order is set later in the same wrap, and the groups, which load through 0x68b720. Please add the load to the test: the rows in a view's order with +0xad 0.

### Fix agent answer

Taken. You are right: the save has the order and not the view, and the load does not sort. My comment said otherwise from a save that
a test build had already put right while saving.

- `season_table_view_loaded` puts the rows back by the place byte whatever the view says, and writes nothing when they are in order.
  It runs after League::load 0x687b10, before the orders of a split, of subgroups and of Japan (those are set again after it), and
  after the load of a group, 0x68b720 (called at 0x689008 for a league and 0x520eb3 for a cup).
- The test came first and failed: a loaded league with view 0 and the rows of a view, one in order, one with a place twice, one with
  no rows, and the base game.
- In a game: a save of 10 May 2016 written by main's program with the Away table open. The branch logs that the Championship went back
  at the load, and draws the right clubs.
- Main draws the right clubs from that save too: with view 0 the club records (0x447430, called at 0x684abc) sort the league at the
  first daily update after the load. As the reviewer found, that comes after the draw (0x6849e0) in the same update, so only a save
  made on the day of the draw goes wrong. The comment in the code says so now. I did not make main fail in a game.
- My check of ordinary saves with all nations showed one league that moved although nobody looked: the Spanish Lower Division, which
  nothing sorts, so its place bytes are those of the making of its table. A league now goes back only when each row's place is also its
  place after its last match (+9, written by the same sort, 0x682b0f). A group's load does not read +9, so a group needs only to have
  played; no group moved in those saves.
- After a split the place byte is right too: the same sort writes it (0x682aee), with the split's own compare.
- `docs/faults/faults.tsv`: main is merged in.

Second answer, to the reviewer's early word of 23 December (the ground "+4 is written only for the overall view" does not hold):

Taken, and it is right. With a tie-break code 4 the sort of a view also ranks by head to head (0x682877, 0x682b30), and that writes n
down to 1 at +4 (0x682d94). So the Away order stayed in the leagues with a head-to-head rule, in the running game as well as after a load.

- These ranks show themselves: one row has n, and a place is 0 to n - 1. Then the rows go back by their place after the last match
  (+9, which only the overall view writes, 0x682b0f), and the byte +4 is written as that sort writes it. When a row has none (a club
  that has not played, a group after a load), the game's own sort 0x6827d0 (0) puts them in order. Not in a league with code 6 (a
  split), whose sort goes by +4 itself.
- Test first: a league with such ranks in the running game, after a load and in a loaded group; a group with no places; a split league.
- In a game: a test build sorted every league, each day of a 2014/15 season with all nations, by Home and by Away, put it back and
  compared the whole table with the one before. Every club that had played was in its place again, in every league and by each of the
  two ways. The only differences were in the first days, between clubs with no match yet, where the game's own sort is not stable.

## Small points (no answer needed)

- `docs/faults/faults.tsv` conflicts with main now. With claude/sco-pyramid 0d420669 there is no conflict.
- The view that a player chose is kept by the screen, not by the league, so putting the league back to overall does not change the choice on the screen.

## What can a player no longer see or do after it?

Nothing. The Home and Away tables stay, and show the same rows.
