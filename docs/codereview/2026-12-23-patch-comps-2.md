# Review: claude/patch-comps-2 @ 2ae3dc66

23 December 2026 (UTC), by the fourth reviewer (findings from C400). With changing rules on: Wembley stays closed until 17 March 2007, and the ground a club
needs in the top division of Scotland follows the season. Against origin/main (merge base 2f7e2fff; the branch does not hold patch-comps-1).

**Verdict (23 December 2026): ready to merge.** C402 is Accepted.

**Read:** the whole diff and both notes; in the original 0x85b820, 0x85c300 to 0x85c5a4, 0x85c8f0 to 0x85ca20, 0x85da00, all uses of [0xa835a4], 0x6830b0, 0x599e00 to 0x59a320.

**Run** (native build, games of my own, changing rules on, no error box in any):

| Game | Result |
|---|---|
| New game of 2006/07, England and Scotland, 110 days | Wembley closed from the first day; England's home matches at Villa Park and Old Trafford |
| Its save, 260 days more in this branch (`RECOMP_GUARD=1`) | opens on day 75 of 2007; League Cup final in Cardiff, FA Cup final, the three play-off finals and the next Community Shield at Wembley; St. Johnstone go up with 10,673 seats and keep them |
| The same save, 260 days in main's engine, then back here | C402 |
| New game of 2005/06 with the data set of September 2005 (Wembley has 90,000 places there), 150 days | closed; Community Shield in Cardiff, England under-21 at Old Trafford |
| A 2003 start made by main (Wembley open), 60 days here | stays open |
| New game of 2017/18, Scotland, 350 days (`RECOMP_GUARD=1`) | St. Johnstone go up in 2018 and the ground stays as it is (10,673) |

`ctest`: season_wembley, season_sco_ground, season_lng_load pass. The closed Wembley sends finals to the national stadium of Wales with no test for "none" (0x85c3eb to 0x85c3f5): the data
sets of 2001, 2003, 2005, 2006 and 2007 on the site all hold it (stadium 1221).

**Not run:** GitHub has no CI run for this head. The browser build, a network game, a promotion in Scotland from 2005 on with a ground under the demand (the author played Forfar), a shared ground.

## C402: The live site's engine never opens Wembley again in a save from the preview

- Where: src/recomp_rt/win/season_wembley.c; the original's own step in the older engine opens it only on 1 July 2003 (0x85b8bb).
- What goes wrong: a save made here after 1 July 2003 with Wembley closed keeps the id of the closed stadium (Stadium.tmp). The live engine loads it, and its one opening day has gone by.
- Run: the save of November 2006 in main's engine. On day 78 of 2007 (three days after the opening here) the stadium is still held back and England has none; the run went on to day 198.
  That save in this branch: Wembley opens at once ("open again on day 199 of 2007"), so nothing was lost.
- What it does to a player: while the career is played on the live site, England have no home ground and the finals stay in Cardiff. No error box. Only a career with changing rules on that goes from the preview
  to the live site after July 2003.
- Severity: P3 while the two sites differ, nothing after. How sure: run.
- Fix: as C401, the deploy: both sites on this engine at the same time or soon after each other.

### Reviewer verdict (23 December 2026): Accepted

On the orchestrator's decision, the same as for C401: this engine goes to the main site in one step with the preview's. Until then the case stays as described.

## Points looked at, no finding

- **Old saves.** The held id is the whole state and is in the save. Open stays open; closed before July 2003 stays closed until 2007.
- **The hold.** The id is -1 only during 0x85b820; that day's list of grounds (0x85dfc0) reads the nation's link, which is 0. It is put back also when the call is cut short.
- **Scotland.** The numbers of the competition are put back after the call, so nothing stays in the object or a save. With the ground counted by its seats, 0x599e00 adds the missing seats once, and the club pays for these alone.
- **Changing rules off:** both take the original's own step.

## What can a player no longer see or do after it?

With changing rules on, no match at Wembley between July 2003 and March 2007. The note calls it the owner's decision of 22 December; the orchestrator says that this and the Scottish rule are part of "Implement all patches features" of that day, and asks the owner about each before the main site. In Scotland nothing goes; the seats cost a club less from 2005.
