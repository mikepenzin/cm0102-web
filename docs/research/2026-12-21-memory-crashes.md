# "Memory access out of bounds": the engine crashes in the admin error list

21 December 2026. Branch `claude/memory-crashes` from main 5ae9103. The reports of state `claude`, read through the support
token; no save was fetched. No player id, email, save or file name is copied here. The engine builds of the reports, by
time: mxnuztk8 = 232df5f, mxqry8pk = ddee36f, mxv0lrg0 = 0f1a983. The live build at the time was mxx51fmo = cf494dc.
None of the faults below was fixed on main.

## Summary

| Report | Fault | Whose | Proof | Fix |
|---|---|---|---|---|
| 18 Dec 14:52 (twice), at a save | A Portuguese game lost most nations of our tables, so the Gold Cup had 6 teams of 12, and its quarter-finals took clubs from behind the short tables | ours | reproduced with the report's log lines | yes, three commits |
| 17 Dec 17:16, at a save, the same device | the same trap in the same function | ours | same address and language; its short log does not name the cup | the same |
| 20 Dec 02:59, competition screen | The table screen reads the rounds of a group that its class does not know | ours | reproduced at Série C's group 13 | yes |
| 15 Dec 00:01, competition screen | very likely the same as the line above | ours | the same call stack; the offset in that build not checked | the same |
| 20 Dec 15:09, season change with France | The French lower division has fewer clubs than places | the original's | arithmetic from the code and the log; not reproduced in a game | yes |
| 17 Dec 22:46 and 19 Dec 22:39, Firefox on Mac | "the engine's run ended with undefined and no error" | not known | none | no |

## 1. A game in another language loses the nations of our tables

**The trap.** 0x524093 in the save of a cup stage 0x523eb0: `mov ecx, [ecx]` on a club of the stage's list (+0xa7). The save
handles an empty place (0 at 0x52408f writes -1), so the club was no 0 and no club. The original cannot come here this way:
its Gold Cup groups always have 4 teams.

**Where the club came from.** The report's log says "season gold cup 2003: only 6 teams of 12", with one team in groups A and
C. `knockout16` (season_intl_copa.c) took the second row of each group with no look at the group's size, so "2A" and "2C"
were whatever lies in memory behind a table of one row.

**Why 6 teams.** `season_nl_nation_by_name` looked for the English names of our tables among the names in memory, and those
are in the language of the game. 64 of the 66 nations that the log calls "cannot field" have another name in Portuguese
(Mexico, "México"; Brazil, "Brasil"); the six teams that did play are the ones whose name is the same in both.
season_intl.c already had a second look for the hosts of the finals; the Nations League, the qualifying, the Gold Cup,
the Copa América and the European World Cup pool had none. So every game in one of the nine other languages played these
competitions with nations missing, from the first season on, crash or no crash.

**Fix 1.** `season_lng_nation_is` (season_lng.c): a nation has a table's name when its name in memory is that name, or, in a
game in another language, its row of `eng.lng`. That file is copied and fitted at a new game and comes back with a save,
so the rows are those of the game that runs. An English game never opens it: its decisions are the same as before.
A saved game is helped from its next draw on; a draw already made stays.

**With changing rules off** this changes one thing. A new game in one of the nine other languages now finds the hosts of its
Gold Cup rows (`gold_host_rows`), where it found none before. Saved games keep the rows they have.

**The names and a load (C228).** The load looks nations up itself, so the names kept from the game before it are now
forgotten when a load starts, and again when it ends. Test: `season_lng_load` (ctest), fails without the first.

**The European World Cup qualifying (C227).** `europe_group_size` counted the pool again at each question. A Portuguese game
that the old build drew with Russia in it holds one nation more than the new count. A group's size is now that of its own
teams once it is drawn (+0x3e, with the flag +0x45 set at 0x91a743), and before the draw it comes from the pool that the
draw deals (+0xf2, saved with the game).
After the draw the size serves the screens only: the table screen (0x492380), the Schedule tab (0x48d5c4), and the look-up of
a start date (0x48f38a), which asks for group A, always one of 4. Before the draw it is more: with the new count, a
save from between the pool and the draw would have left one nation in no group.
Run: a Portuguese game of 2024 drawn by the old build (51 nations), saved, then loaded. The table screen got 6 rounds for
group J, a group of 5, with the count, and 10 with the fix. Test: `season_wcq26_groups` (ctest), fails without the fix.

**Fix 2.** Short groups can still come from a database that lacks a nation. `knockout16` and `knockout12` now leave a place
empty when the group has no such row (rule L28). `knockout12` also went to the original's draw 0x5e18a0 for a group of one,
and that reads row 2 of every group unchecked (0x5e1944, 0x5e1ad4).

**Tests.** `tests/seasons/gold_cup_language_run.py`: old build 6 teams in Portuguese, new build 12 in both languages, and
the save works. One old-build run also stopped at a bad address with the browser's limits on (`RECOMP_GUARD=1`), after the
report's own log lines. `season_copa_knockout` (ctest): fails without fix 2.

**Fix 3: a cup with an empty place.** Fix 2 alone ended the crash, but not the trouble. Runs of the 6-team cup of 2003 (fix 1
switched off, a temporary log of the ties at each human turn, not in the code) show what an empty place did with fix 2 alone:

- **Fixtures: none.** An entry with no club moves the whole round on by a day (0x51c4e9, 0x51c9ab). On day 192 the
  quarter-finals stood on day 201, on day 202 on day 202, and so on to the end of the run on day 36 of 2004. None of the four was
  drawn or played, also not the two that had both teams, and the cup never ended.
- **Prize money: none, for any team.** The pay for a round (0x522240) was never reached. With fix 3 it is reached six
  times, for the winners of the two quarter-finals, the two semi-finals, the final and the third-place match. This cup's own
  prize fund (+0x28) is 0, in a full cup too.

So `season_intl_copa.c` now does three things, before the cup starts:

- A place that a short group leaves open goes to the best team left over (points, goal difference, goals, per match). A cup
  of 8 teams or more has no empty place.
- With fewer than 8 teams, the empty entry counts as out and leaves its tie. The other team is through with no match (L28).
- No tie is left with two empty places.

The same run with fix 3: two quarter-finals played and two teams through, then both semi-finals, the final and the
third-place match; places 1 to 4 are given and the cup ends by day 208 of 2003; the game went on for 560 days and saved. A full
cup (English) has no empty place, so nothing of this runs there. `season_copa_knockout` (ctest) fails without fix 3.

A live save cannot hold such a stopped cup: before fix 2 the short groups gave a wrong club, not an empty place.

## 2. The table of a group that the season code added

**The trap.** 0x4923d3 in the table screen 0x491380. For a table of 8 clubs or fewer (0x491b12) whose clubs meet at all
(0x491b1c) it asks the competition's `create_schedule` (vtable +0x3c, called at 0x492380) for the rounds, and reads the
first and the last with no test for "none". The original skips Major League Soccer by name (0x491b2c), the one class of
its own that gives none.

**Whose fault.** Ours. The classes know the stages of their own form only; Série C's (0x42d620) knows 11 groups, our form of
2001/02 has 16. For a group it does not know the class gives no rounds and does not write the count, so the screen used
a leftover number from the stack. By chance that gave wrong dates or the crash, which is why such a common screen gave
so few reports. Windows would stop at 0x492385.

**How far it goes.** A probe of new games from 2002 to 2026 found it in Série C, the J.League Cup, the Copa Norte, Copa
Centro-Oeste, Copa do Nordeste and Primeira Liga, the Carioca and three other state championships, the EFL Trophy, the
Scottish League Cup, the Finnish Cup and the Polish League Cup.

**Fix.** At 0x492383 (`tools/recomp/stage_schedule.py`) `rt_stage_schedule` gives the rounds that the group itself holds
(+0xa9, +0xba, copied by its constructor at 0x68b26f). A class's own rounds are used as before.

**No rounds at all (22 December 2026).** If a group has none of either, or the copy gets no memory, the screen shows the
standings and leaves the fixtures out. The first version still went on to the reads that crash. Now `rt_stage_schedule` gives 0
and the hook goes on at 0x492912, where the original itself goes for a table without fixtures (0x492352, more than 8 clubs).
Nothing is allocated at that point, and the table's widget is still in esi, so the scroll place and slot 7 are the
table's. Slot 5, the fixture list, stays empty, as for those tables; its readers test for that (0x496e51, 0x4985ef). A class's array with no rounds in it is freed, as the
Schedule tab does (0x48d5e8, 0x48d9b4). The log says "table screen: stage n of X has no rounds". No run with the real data
came here; the tests force it.

**Test.** `tests/seasons/group_tables_run.py` opens the table of every group. The old build stops at Série C stage 11 (2001)
and at the Carioca (2016); the new one draws all. `stage_schedule` (ctest) has the cases with no rounds, a leftover count
and no memory. `tests/seasons/group_no_rounds_run.py` sets the own count of each group to 0 in a game of Brazil: the version before
stopped at Série C stage 11, the new one draws its four added groups with the standings and no fixtures, and all other
tables as before.

**Left as it is.** The Schedule tab asks the same way (0x48d5c4) but skips a group with no rounds (0x48d5cd), so those groups
are missing there. No crash.

## 3. The French lower division with too few clubs

**The trap.** 0x5be2db in `FraLower::create_table` 0x5be230. The constructor 0x5bd600 puts the clubs of the National and at
most 20 lower clubs (0x5bd71d) into an uncleared stack array and makes two tables of 20 from it. The report shows the box
fra_third 469 (0x5c093f) just before, and 0x5c05d0 leads there only when the National has fewer than 20 clubs (0x5c0692
to 0x5c06be). 19 + 20 is 39, so at least one of the 40 places was a stack value. **The original has the same fault.**

**Why our earlier fix did not act.** `fill_french_league` (4da38da) fills the missing places, but only in a game with the
season rules. The report's log has no "cup sizes: French Lower Division" line, so that game ran with the original's rules.

**Fix.** The fill now runs in every game. A full array is not touched, so a game that was sound stays the same. The unit
test `season_cup_west` said "the base game keeps the count" and now says that a short base-game array is filled.

**Reproduced (25 December 2026).** The live site's engine, a new game of 2001/02 with every league, changing rules off, seed 1.
A test page moved one club of the National to the lower division in the game's memory, before the leagues are made: 19 clubs.
A database with 19 is no way there, since the new game fills the National up to 20 itself.

| Engine, 19 clubs in the National | Result |
|---|---|
| the fill off (`RECOMP_LEAGUE_SIZES=off`, which also leaves out the other league and cup sizes) | memory access out of bounds in 0x5be230, called from 0x5bd600, as in the report: Chrome 159 (JSPI) and Chrome 109 (Asyncify) |
| as shipped | "French Lower Division: 39 clubs, 1 more from below the National", and the new game is made |

With 20 clubs and the fill off the game is made too. The report's stop came at a season change, this one in a new game: the
same constructor. Playwright's headless shell 159 crashes at this error, where Chrome 159 shows it: use the whole Chromium.

**Not known.** Why that game's National was short, and what database it had. The box fra_third 469 still comes.

## 4. Firefox: "the engine's run ended with undefined and no error"

Not solved, and nothing changed. At the 17 December stop the engine held 1224 MB, the game's heap had reached 318 MB. That is
no sign of a full heap in the game. The idea of docs/research/2026-12-10-report-triage.md 3a (Firefox ends the engine for
memory) stays unproven. What would settle it: whether the engine still answers after the end. In `loader.js`, where the line
is logged, call one small export (`_rt_web_progress`) and log its result or error, and log the seconds since the last frame.
An answer means that the promise ended without the engine (Firefox's or ours to work round); an error names the cause.

## Also found, not fixed (no crash)

In a game that is not in English, `nation_named` and `season_intl_uefa_from` (season_intl.c) also look at the names in memory:
the renames (Yugoslavia, FYR of Macedonia, Czech Republic, Swaziland, Netherlands Antilles) and Kazakhstan's move to UEFA
do not happen. With a rename the new name would be English in a translated game, so this needs a decision, not only the
same look-up. `dead_records` uses the same look-up and may keep the old record of a renamed nation in the draws.
