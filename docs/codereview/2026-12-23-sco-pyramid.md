# Review: claude/sco-pyramid @ e4331f5f

Date: 23 December 2026 (UTC).

**Verdict on 0d420669 (23 December 2026): ready. It is 4cc7a948, which was read and run, with the answers added. C285 and C286 are Fixed, nothing is open. Whether a person's club may drop out on the main site is still the owner's question.**

**First verdict (e4331f5f): not yet. Two findings to fix first: a look at the Away table throws the wrong club out (C285), and the live site's engine stops Scotland's seasons on a save of this branch (C286). The rest holds.**

The branch is at dd6cb676 now (main merged, and a line in the notes about a new job). The play-off's code there is the same, so both findings stand.

**Read:** all of the diff; of the original 0x6831a0, 0x69b790, 0x6847c0, 0x684cd0, 0x6827d0, 0x491380 (the table screen), the writers of +0xad and the callers of 0x82ff40.

**Run,** native engine of this head and of its merge base 7524670b ("the live engine"; it writes and reads the saves of main), base data 3.9.68, start 2014, England and Scotland, a person at Albion Rovers of League Two:
- a season to August 2015 with the play-off: drawn, played, clubs changed, League Two has 10 again;
- a save made between the draw and the last leg, loaded and played on: the play-off goes on and ends. A load frees the running game first (0x8389d2), so the marks of the loaded save stand;
- the League Two screens in the middle of it: the table, both play-offs under Stage;
- Home and Away views of the table during the play-off (C285);
- saves of this branch from April and from May in the live engine, and the April one back in this branch's (C286);
- a game begun by the live engine with the rules on, played on by this one: no mark, no play-off, the 10th stays;
- a game with the rules off: no line of the play-off, no part in the save;
- two managers in one game, one at the club that goes out: that one has no club, the menu, news and job information work, applications are acknowledged; the other plays on, with a club;
- the author's two unit tests: pass.

No CI run is on this head. **Not run:** online with a guest (the guests only show the host's screens, so one set of rules runs; read, not run), 2020/21 and later, the later databases.

**A new job:** the sacked manager, alone in the game and on holiday with "Apply for manager position" on, had no club after 7 months and was at Wycombe Wanderers after 18. With a second manager in the game: none after 18 months. One who resigned of their own accord got Derby County within 7 months alone in the game, and none in 7 with a second manager. So a job does come, and nothing here points at the branch; it is few games.

## C285: a look at the Home or Away table during the play-off changes which club goes out

- Where: `season_sco_pyramid.c`, `last_row`, used by `season_sco_pyramid_result` and `season_sco_pyramid_exchange`: the 10th is the last row of the table at that moment.
- What goes wrong: the table screen sorts the league's own rows in place for the view that is chosen (0x491e4c writes the view to +0xad, 0x491e52 calls the sort 0x6827d0). During the season the next match day sorts it back (0x68493c sets +0xad to 0), but only while the league is not complete (+0xdd, 0x68492e). In the play-off it is complete, so the order of the last view stays until the season change. The original goes by the status byte of the row, not by its place, and so is safe.
- Run, one save of 13 May 2015, 10th East Stirlingshire, then only View changed and the holiday to August:
  - Overall: Huntly wins, East Stirlingshire goes out, Huntly comes in. Right.
  - Away Record, where Stirling Albion (9th) is last: East Stirlingshire **wins** its play-off, and the log says "Stirling Albion goes out of the league, East Stirlingshire comes in".
- For a player: whose club is last in the view, at any place of the table, loses the job (0x6831a0 ends it for a person's club), though the club never played this play-off. And the real 10th, beaten, would stay when another club is last in the view. In the run above the start of the season then took Stirling Albion back to fill the 10 places, so the manager would be out of a job at a club that is still in League Two. Online, a guest's look does the same to the host's game.
- Severity: P1. A usual click, no sign of it, and it cannot be undone after a save.
- How sure: certain for the wrong club, run. The lost job in this case is read, not run; the same call was run for the real 10th.
- Fix: take the 10th from the play-off itself. It is in the stage's own list (`make_stage` puts it last; if the class reorders the list, the club that is in League Two's division), and find its row by the club, not by the place. The same for the row that gets `ST_DOWN`. A test: the rows in another order between the draw and the season change.

### Fix agent answer

Fixed in 02697747. The 10th is no longer the last row. At the draw it is the row with status 2 (+0x37), which
`update_positions_and_status` 0x684cd0 gives from the league's own order and which moves with the row; after the draw it is
the club of the stage's own list whose division is League Two, and its row is found by the club. So a look at the table before
the draw, before the final or before the season change makes no difference.

Test first: `season_sco_pyramid_game` runs a small League Two with the rows turned at each of those three points, for each
winner. The old code failed 34 checks in it (both findings), now none.

In the game: May 2015, Queen's Park 10th, Arbroath last under Away Record, that view left open and the holiday to the next
seasons, the 10th made to lose. The old engine sends Arbroath out, this one Queen's Park.

`RECOMP_TEST_SCO_PYRAMID=human` no longer swaps rows: the person's club takes the 10th's status and place in the draw. One
run with one manager: East Stirlingshire (the person's) drawn, lost, went out.

The older play-offs in main have the same fault where they wait for the division above. Shown in main's program and fixed on
its own branch, `claude/table-view-order` (d623c53b, fault F143).

### Reviewer verdict (23 December 2026): Fixed (02697747, read and run at 4cc7a948)

The 10th comes from its row's status at the draw and from the play-off's own list after it. Run on the save of the finding (13 May 2015, 10th East Stirlingshire, Away Record open, where Stirling Albion is last):
- East Stirlingshire wins: it stays, and no club goes out. This is the case that sent Stirling Albion out;
- the same with a loss made by the test switch: East Stirlingshire goes out, Whitburn comes in;
- a save of April with the Away Record opened before the draw: East Stirlingshire is drawn, loses and goes out.

The older play-offs, on the live site today, find the upper club by its status, but the clubs of the lower league by their place in the table. While they wait for the league above, a look at the Home or Away table can change who plays. The author showed it in main's program and fixes it on claude/table-view-order; it is not this branch's.

## C286: the live site's engine stops Scotland on a save of this branch

- Where: `season_sco_pyramid_rules` sets the stage count (+0x2c) to 2 at the season's start, and the save holds it. main's `season_playoffs.c` builds League Two's play-off with League One only at a count of 1.
- What goes wrong, with preview and live on one store: a new game made on the preview (2014/15 or later, changing rules on, Scotland in it), then opened on the live site, or in a tab that still has the old page.
  - Save of April: League Two's table is complete, but no play-off is drawn and the league never ends. Log: "season change net: entry 28 waits for sco_third, not complete on its update day 170 of 2015". On 11 August 2015 League One and League Two still stand in 2014/15 on the screen, and up to 20 February 2016 the log has no new Scottish league season. Opened again on this branch's engine in August, the play-offs are drawn then, but 2015/16 begins only months later.
  - Save of May, in the middle of the play-off: the game goes on, the 10th stays.
  - Every save that the live engine writes loses `bosman_marks.dat`, so the game has no pyramid play-off any more after the season in play, on either site.
- Severity: P2 while only the preview's testers can make such a game; for one of them a season of a career is lost. P1 if this comes to players while old pages are open.
- How sure: certain, run.
- Fix: leave the count at 1 through the season and set it to 2 (with the new array) when the play-off with League One is built, before stage 1 is made. Then only a save from the three weeks of the play-off differs, and that one goes on in the live engine. The lost mark cannot be helped from this side; the season then ends as before, which is harmless.

### Fix agent answer

Fixed in 02697747, as you propose: a season starts with one stage, and `second_stage` makes the array of two and sets the count on
the day of the draw, after the play-off with League One is stage 0. If no play-off can be made the count goes back to 1.

Test first: the same test checks one stage at the season's start, two after the draw, and the first stage still in its place.

In the game: a save of April 2015 from this branch, opened in main's program (7524670b): both play-offs with League One drawn
and played, the season changed, 2015/16 begun in League Two. The same save in this branch goes on with the pyramid play-off in both
seasons.

### Reviewer verdict (23 December 2026): Fixed (02697747, read and run at 4cc7a948)

A new game of this head, with the live engine beside it:
- its save of April in the live engine: the play-off with League One is drawn on day 128 and ends, and 2015/16 begins on time. That save back in this engine plays on;
- its save from after the final, with the beaten 10th marked as going down, in the live engine: the season changes, League Two has 10 clubs, the 10th stays;
- its save of August in the live engine: plays on;
- the same April save in this engine: play-off, change of clubs, 2015/16.

## Small points (no answer needed)

- Under Stage, League Two shows "Playoff Semi Final" twice, one for each play-off, with nothing to tell them apart. A name of its own for the pyramid's would help.
- `RECOMP_TEST_SCO_PYRAMID=human` swaps two rows, and the same sort can put them back: in three of three runs with one manager the draw named Albion Rovers and the club that went out was East Stirlingshire. So a run with it proves less than it seems to. With C285's fix this goes away.
- The news of the season change is in English only, as all of `season_change_news`.

- The author's two unit tests pass on 4cc7a948.

## What can a player no longer see or do after it?

Nothing is taken away in a running game or with the rules off. In a new game with changing rules on, a person whose club is last in League Two and loses can now lose the job, where before the club stayed. That is on the owner's list; for the preview the orchestrator says yes.
