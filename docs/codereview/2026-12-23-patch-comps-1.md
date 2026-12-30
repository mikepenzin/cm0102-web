# Review: claude/patch-comps-1 @ e92132cf

23 December 2026 (UTC), by the fourth reviewer (findings from C400). With changing rules on: every European nation enters Euro qualifying, and the Polish
Cup's rounds follow the season. Against origin/main (30b37853).

**Verdict (23 December 2026): ready to merge.** C401 is Accepted. The head 29b606df adds only the played games of 2019, 2024 and 2026 to a note; the review holds for it.

**Read:** the whole diff and both notes; season_cup_engine.c and season_cup_phases.c where the Polish Cup goes through them; in the original 0x57f600,
0x57d9d0 and its three callers, 0x57dab0, 0x57fd80 to 0x57ff71, 0x5210f0 (what a cup saves), 0x51f890, 0x5d5cc6 (the season change), 0x7c8040.

**Run** (native build, games of my own, changing rules on; no error box in any of them; no write outside in those with `RECOMP_GUARD=1`, which are all but the making of main's own
save and the two of 420 days in C401):

| Game | Result |
|---|---|
| Data set of October 2019, start 2022, 420 days | 54 drawn for Euro 2024 (55 less Germany): Andorra, San Marino, Gibraltar and North Macedonia are in |
| Data set of October 2026, start 2026, 420 days | 55 drawn for Euro 2028, the same four are in; five groups of six, five of five |
| Data set of October 2024, start 2026, 240 days | 55 drawn for Euro 2028, the same four are in; five groups of six, five of five |
| The 2026 save with the campaign drawn, 150 days more to 29 January 2028, in this branch and in main's engine | the qualifying and its play-offs end; all 125 parts of the two saves are the same, byte for byte |
| Polish Cup 2004/05, new game to 12 November 2004 | 52 clubs, eight groups of four |
| That save, 300 days more in this branch | the knockout is built after the groups, the cup ends, 2005/06 starts with no groups |
| A 2004/05 made by main, saved in November, 300 days in this branch | keeps its seven rounds, ends, 2005/06 starts |
| The save in the groups, 300 days in main's engine | C401 |

`ctest`: season_lng_load, season_euro_pool, season_cups, season_cups_table pass. **season_lng_load** passes on main too, 40 of 40 runs each (GNU ld 2.42, glibc 2.39), with the
linker's warning on both: "relocation against `season_comp_class_count' in read-only section `.text'". The test links with unresolved symbols, so "unexpected PLT reloc type" most likely comes from the author's toolchain; this branch does not touch it.

**Not run:** GitHub has no CI run for this head. The browser build, a network game, the finals of 2024 and 2028, a season of the Polish Cup after 2005/06.

## C401: The live site's engine leaves the Polish Cup of 2004/05 without an end

- Where: src/recomp_rt/win/season_cups_table.c, the 2004 row of `pol_cup` (the only one with groups); what is missing is in the older engine, which has no such row.
- What goes wrong: a career played on the preview (this branch) in the 2004/05 group stage, then opened on the live site. The live engine loads the groups and plays them, but has
  no row to build the knockout from. The cup stays at its eighth group, is never complete, and the season change in June passes over it (0x5d5ccb).
- Run: a save of 12 November 2004 from this branch, 300 days in main's engine (the same src and tools as `deploy/engine`), then 420 more in each engine. No error box in any.
  - Main's engine: on 6 September 2005 and still in October 2006 the cup stands at 2004/05 with no knockout, no winner and no match. No edition of 2005/06 or 2006/07.
  - Back in this branch from September 2005: the knockout of 2004/05 is built late and ends in the season 2005/06. The next edition starts in July 2006 but as that of 2005/06, a year behind,
    with its dates in the past: its matches come one by one, and in the middle of October it is still in the second round.
- What it does to a player: no Polish Cup from 2005 on while the career is played on the live site, and a cup a year
  behind after it. Only a career with changing rules on, Poland in the game, in
  the season 2004/05, that goes from the preview to the live site. Today that is admins only; no player's career is at risk once both sites run this engine.
- Severity: P2 while the two sites differ, nothing after. How sure: run.
- Fix: an engine that is already out cannot learn it, so it is a matter of the deploy: put this engine on the live site together with the preview or soon after it, and until then no admin
  carries a Polish career of 2004/05 from the preview to the live site. The Euro qualifying has no such problem (the table above).

### Reviewer verdict (23 December 2026): Accepted

On the orchestrator's decision, which takes the deploy way above: the branch goes to the preview; the owner is told not to carry a Polish career of 2004/05 with changing rules from the preview to
the main site; and this engine goes to the main site in one step with the preview's. It holds as long as that step is made: until then the case stays as described.

## Points looked at, no finding

- **Old saves, Euro qualifying.** The pool is made once, on the draw day, and freed after it; nothing of it is saved. Before the draw: the new pool. After: the drawn groups, which a save holds as stages. All three callers
  of the group size 0x57d9d0 run at the draw, so `spread_self`, which a load does not bring back, is not asked again.
- **Old saves, Polish Cup.** A cup saves its round table (0x68 bytes a round, 0x521439), so an edition that has started keeps its rounds in any season; the row counts from the next.
- **Room.** The pool block is made for the count; the grid has six places a group, and the pool is cut to that (60 in ten groups, 54 in nine).
- **Match dates of groups of six.** Ten match days, as in the original's own groups of six. In the 2026 game each nation has its 8 or 10 matches. The shortest gap between two matches
  of a nation is two days, and always with a Nations League match on one side (53 times in the 2026 game, 44 in the 2024 one). Main's engine has the same with its own pool: 41 times in
  the 2026 game, none under two days. So it is not new.
- **Changing rules off:** `season_cup_engine_lookup` gives the Polish Cup no row, and the pool stays the original's.

## What can a player no longer see or do after it?

With changing rules on the Polish Cup loses second legs in most seasons (2002/03 on in the round of 16, 2006/07 on in the final, 2018/19 on in all). The note
calls it the owner's decision of 22 December; the orchestrator says it is part of "Implement all patches features" of that day, not a decision of its own, and puts it to the owner before the main site. Nothing else goes.
