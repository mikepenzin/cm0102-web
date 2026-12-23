# Review: claude/table-view-order @ 7b188cd2

Date: 23 December 2026 (UTC).

**Verdict: not yet. The fix is right while the game stays open. A save made with the Home or Away table open still brings the wrong clubs into the play-off after a load, if it is made just before the draw (C288, P3; corrected the same day, see there).**

**Read:** all of the diff; of the original 0x491380 (the table screen), 0x6827d0 (the sort), 0x6847c0, 0x684cd0, 0x7280e0 (the live table of a match, which sorts a copy), 0x687b10 and 0x6891c0 (load and save of a league), and every place that writes +0xad.

**Run:** the branch's engine and main's engine on one Scottish save. The game stands at the afternoon of Saturday 14 May 2016 (day 134) when the table is opened: the Championship is over, and its play-off is drawn in the next update. The clubs drawn from the Championship:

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

**What goes wrong:** the save writes the rows in the order of the view (0x6896ff), but not the view itself: neither the save 0x6891c0 nor the load 0x687b10 touches +0xad, and the load does not sort. The loaded league therefore has view 0 with its rows in the Away order. The restore sees view 0 and leaves them. In the first daily update after the load, the play-off is drawn first (`advance_stage`, 0x6849e0), and only then is the table sorted (0x684abc calls 0x447430, which sorts at 0x447502). So the rows are wrong for that one update.

**Run:** 14 May 2016 PM, Championship, View, Away Record, Game Options, Save Game under a new name; load it in a new process, holiday. The champion Partick Thistle plays the play-off, and Stranraer, 3rd, does not. No line "the rows are back" in the log. The same with a save written by main's engine, loaded in the branch or in main; `RECOMP_SEASON_JUMP` and `RECOMP_RULES_REPORT` make no difference. The season change after it goes through, with no box.

**Correction (23 December 2026, after the author's question):** I first wrote that this holds in all the days when a play-off waits, and gave it P2. That was wrong. With saves of about 8, 9, 11 and 13 May, the Away order in the rows and the fix switched off, the rows are right at the first turn after the load and the right clubs are drawn on 14 May. My save looked like one of 10 May, but the game had gone on to the 14th before I saved. The author's run of 10 May draws the right clubs in main for this reason.

**Who meets it:** someone who saves with that view open in the last turn before the draw, and loads that save. By reading only: the page's own save on leaving is taken inside a turn (`testrun.c`, `net_session_in_turn`), so closing the page on the Away table then should do the same.

**Severity:** P3 (was P2). The wrong clubs play, but the window is one turn in a season. No crash, no lost save.

**How sure:** certain for Scotland.

**Fix:** put the rows back by the place byte when a league is loaded, whatever the view says. The place byte is in the save. I tried it in a scratch copy: `season_table_view_restore` without the view test, called first in the wrap of 0x687b10, and nothing written when the order is right already. Both saves above then draw Inverness, Stranraer and Alloa, and the save with no look is left alone. To check on your side: a league after a split or with subgroups, whose order is set later in the same wrap, and the groups, which load through 0x68b720. Please add the load to the test: the rows in a view's order with +0xad 0.

## Small points (no answer needed)

- `docs/faults/faults.tsv` conflicts with main now. With claude/sco-pyramid 0d420669 there is no conflict.
- The view that a player chose is kept by the screen, not by the league, so putting the league back to overall does not change the choice on the screen.

## What can a player no longer see or do after it?

Nothing. The Home and Away tables stay, and show the same rows.
