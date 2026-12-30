# Review: claude/table-view-order @ 7b188cd2, third look @ 5ebb959f

Date: 23 December 2026 (UTC).

**Verdict (third look, 5ebb959f): ready to merge. C288, C289 and C290 are Fixed. The author's own same-save run and the loads with all nations were not in yet when this was written; the merge waits for them.**

Second look (e7722195): not yet, C289 and C290 (both P2, both on main too).

First look (7b188cd2): not yet, C288.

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

**Correction (23 December 2026, after the author's question):** I first wrote that this holds in all the days when a play-off waits, and gave it P2. That was wrong. With four saves between 7 and 13 May, the Away order in the rows and the fix switched off, the rows are right at the first turn after the load and the right clubs are drawn on 14 May. My save looked like one of 10 May, but the game had gone on to the 14th before I saved. The author's run of 10 May draws the right clubs in main for this reason.

**Who meets it:** someone who saves with that view open in the last turn before the draw, and loads that save. By reading only: the page's own save on leaving is taken inside a turn (`testrun.c`, `net_session_in_turn`), so closing the page on the Away table then should do the same.

**Severity:** P3 (was P2). The wrong clubs play, but the window is one turn in a season. No crash, no lost save.

**How sure:** certain for Scotland.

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

### Reviewer verdict (23 December 2026): Fixed (e7722195)

Two saves of 14 May 2016 PM with the Championship in Away order, one written by the branch and one by main's engine, loaded in the new engine: "the rows are back", and Inverness, Stranraer and Alloa in the play-off (right; before: Inverness, Alloa, Partick Thistle). The same day's save in normal order: no line, right draw. A save of the days before with Away rows: right draw.

The guard for ordinary saves holds: 48 other saves (2001 to 2023, all leagues or a few) load with no table touched. A group's weaker test also moved nothing in them.

## C289: in leagues with a head-to-head rule the rows do not go back

**Where:** `season_table_view.c`, `rows_back` and the comment that only the overall sort writes the place byte +4.

**What goes wrong:** when one of the tie-break codes +0xc5..+0xc8 is 4 and the rows have their results (+5), the sort 0x6827d0 calls `rank_by_head_to_head` 0x682b30 for the Home and Away views too, and that writes its own rank to +4 (0x682d94). The overall sort then writes the right place over it at 0x682aee; with a view that write is skipped (0x682acd). After a look at the Away table every row of the Druga HNL has place 10, 11 or 12. `rows_back` rightly refuses such a table, so the restore only sets the view to 0 and the rows stay in the Away order until the next sort. The draw comes before that sort. The load refuses for the same reason.

Measured after one Away sort. Places lost: Serie A and B, the Spanish divisions, J1 and J2, the Polish, Russian and Croatian second divisions, the groups of the Champions League, the Europa League and the European Championship qualifying. Places kept: England, Scotland, Belgium, Argentina, Lega Pro, Prva HNL.

**Run:** a 2014/15 game with Croatia, Russia and Poland, changing rules on, a save of 10 April 2015, played on. The Druga HNL ends with NK Mladost Molve 1st (67 points) and NK NASK 2nd (59). Its play-off is drawn on day 139:

| What was done | Engine | Drawn from the Druga HNL |
|---|---|---|
| no look | branch | NK NASK (right) |
| Away order on day 139 | branch | **NK Mladost Molve**, the champion |
| Away order, days 128 to 150 | branch, restore on | **NK Mladost Molve** |
| Away order, days 128 to 150 | branch, restore off (as main) | **NK Mladost Molve** |
| Away order on day 138 only | branch | NK NASK (right: the day's sort comes first) |

Spain and Japan draw the right clubs on the branch, with the right places; with the restore off the clubs are the same but their places are wrong (Oviedo 9th for 6th). Russia is right in both. In Italy I saw no play-off to compare. Not measured: who goes through from a European group.

**Severity:** P2. A club that won the league plays the play-off and the 2nd does not. No crash, no lost save. Not new: main does the same.

**How sure:** certain for the Druga HNL. The Away order was set by a test build that makes the same two steps as the screen (view 0x491e4c, sort 0x491e52), not by clicks.

**Fix:** do not read the order from +4. Keep a copy of the rows from before the screen is built and put it back right after (this also answers C290), if nothing reads the rows after the build. For a load there is no copy: there the game's own overall sort (view 0, 0x6827d0) gives the order.

### Fix agent answer

Taken, your way. The wrap of 0x491380 copies the rows of its league before the build and puts them back right after it, with the view
overall; the restores before the update and before the season change are gone, so the running game reads no order from +4 any more.

- Does anything on the screen read the rows after the build? One thing keeps a pointer to a row: the button of the place number
  (0x491fa3, id 7). Its click (0x497532) opens the league progress screen, and that writes view 0 and sorts (0x49bb44, 0x49bb4a) before
  it reads the row. So it shows what it shows in main. The name buttons hold the club, the figures are texts. The other sorts for a view
  are the live table's, of a copy of the league (0x728942); 0x46f736 and 0x444361 write view 0.
- Load: with head-to-head ranks at +4 (a row has n, which is no place) the rows go back by the place after the last match (+9), and
  when a row has none, by the game's own sort, but not in a split (code 6), whose sort goes by +4.
- Test first (`test_season_table_view.c`): the rows after a table screen, for each view, with and without head-to-head ranks. Four
  failures without the put-back.
- With clicks on the real screen: 2014/15, Croatia, Russia, Poland, a game of its own, 17 May 2015, Druga HNL, View, Away Record, then
  holiday. The 2nd is Cibalia. Main's engine draws Segesta, the 2nd of the Away table; the branch draws Cibalia, as main does with no look.

### Reviewer verdict (23 December 2026): Fixed (5ebb959f)

- **Running game.** A test build of 5ebb959f takes a Home and an Away look at every league before and after each of its updates, with the branch's own copy and put-back around the two steps of the screen. From three saves of 10 April 2015 (Italy and Spain; Portugal and Greece; Croatia, Russia and Poland), played 60 or 80 days, the saves at the end hold the same clubs, players, contracts, tables and results as with no look. What differs is memory addresses, and fields that nothing had filled (a date of some fixtures, +0x24, holds 0 in one save and an old address in the other). In the third game the play-offs are the same too: NK NASK, and in Russia the same four clubs. The same looks without the put-back draw NK Mladost Molve, the champion.
- **Loads.** Four saves with the Druga HNL left in the Away order (days 127 to 140): the rows go back at each load, and the two from before the draw then draw NK NASK. 37 ordinary saves: no table touched.
- **The game's own sort during a load.** Forced for all 250 groups with matches in eight saves: no error. It left the order as it was in all but one, a group of 16 clubs. An ordinary load does not sort that group. Only if an older build saved it in the Home or Away order would it get the sort's order instead of its own.
- With clicks on the real screen (Druga HNL and Prva HNL, View, Away Record, 16 and 20 May 2015, then holiday): the Away table shows, and NK NASK is drawn.

## C290: a look before a tie-break match is played stops the game

**Where:** `season_split.c:788` and `season_change.c:941`: the restore waits for the next league update or season update.

**What goes wrong:** the matches of a day come before the updates. When two clubs of the Prva HNL end level, they play a tie-break match, and its result (0x7ebc40) looks for the two clubs in neighbouring rows (0x7ebcbe..0x7ebccb, 0x7ebce2..0x7ebcf3), swaps them and settles their status. In the Away order they are not neighbours, so nothing is settled. In the next update the restore puts the rows back, too late, and the season cannot close: the box "Error v3.9.68 league..cpp 1868" (0x684a7e).

**Run:** the same save. The Prva HNL's 6th and 7th have 44 points each and play on day 139:

| Away order on | restore on (branch) | restore off (as main) |
|---|---|---|
| day 134 | goes on | not run |
| day 135 | goes on | **error box** |
| day 136 | goes on | **error box** |
| days 137, 138 | goes on | not run |
| day 139, before the match | **error box** | **error box** |
| day 139, rows put back at once after the sort | goes on | |

My clicks on Ok did not take the game further, in either column (six clicks in 20 seconds, then 24 seconds more). The save of before can still be loaded.

**Severity:** P2. The game stops, but it needs Croatia in the game, level clubs that must play, and a look at that table; on the branch only on the day of the match, on main in the days before it too. Main's players can meet it today.

**How sure:** certain for the box and for what sets it off. Same test build as in C289, no clicks on the table screen. Other leagues with a tie-break match: not looked for.

**Fix:** put the rows back right after the screen is built (the wrap of 0x491380 is already there), not at the next update. The last row of the table shows that this is enough.

### Fix agent answer

Taken; the same change answers it: the rows are in the league's order again before the next click, so before any match. My game has such a
match too (Prva HNL, Hajduk and Slaven Belupo, 56 points each), but the two are neighbours in the Home and the Away order as well, so it
cannot show the box; it goes on in both engines. Please run your save once more on the new head.

The base game (no changing rules) stays as the original: there the look still sorts the rows (Q152).

Later the same day, on the orchestrator's question: branch `claude/table-view-rules-off` does the same with changing rules off, the load of a
save too. A look changes no game there either, and a game with no look is the same as before.

Runs of that branch with changing rules off (Croatia, Russia, England, Scotland, Italy, Germany, Argentina; the starts 2001 and 2014, 110 days
over the season's end, every league sorted for a view at each update):

| Start | Look, no put-back | Look, with the put-back |
|---|---|---|
| 2001 | Home: cro_a2b..cpp 446; Away: league..cpp 1868 | both to the end, no box |
| 2014 | Home and Away: league..cpp 1868 | both to the end, no box |

With the put-back the players, staff, contracts, clubs, news and finances are those of the game with no look. What differs is memory
addresses and bytes that the game never sets: in a fixture the date +0x24 of a friendly and the bits of +0x4e above the lowest three.
### Reviewer verdict (23 December 2026): Fixed (5ebb959f)

The 10 April 2015 save, looks at every league on days 138 to 140, one engine: without the put-back the box "league..cpp 1868" comes (three runs of three); with it the game goes on and draws NK NASK. With clicks, on the morning of the second leg (Hajduk v Cakovec, 20 May): the Away table shows and the game goes on to June. The head before went on after those clicks as well, because an update comes between the morning and the match; so the clicks alone do not show the fault, the test build does.

## Small points (no answer needed)

- `docs/faults/faults.tsv` conflicts with main now. With claude/sco-pyramid 0d420669 there is no conflict.
- The view that a player chose is kept by the screen, not by the league, so putting the league back to overall does not change the choice on the screen.

## What can a player no longer see or do after it?

Nothing. The Home and Away tables stay, and show the same rows.
