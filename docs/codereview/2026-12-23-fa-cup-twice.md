# Review: claude/fa-cup-twice @ d3935b9e

Date: 23 December 2026 (UTC).

**Verdict: right, no findings. It can merge.**

**Read:** all of the diff; the original's EngFaCup::collect_entrants 0x56fab0 to 0x570383, EngAutoCup::select_section_clubs 0x56b730 to 0x56ba6f and its two callers (0x56aaf5, 0x56b59d), and the call of the first at 0x57070c. The addresses and causes in the comments and in F141 and F142 are as the code has them.

**Run** (this engine, the 3.9.68 data, England with the Conference, changing rules on; in my own copy of the engine a log of both lists, a switch that turns the fix off, and FA Trophy finalists that I name):
- the fix off, start in 2011, a League One finalist: "Cup..cpp 1187" in February 2012. Two clubs were twice in the EFL Trophy's list and one in the FA Cup's. The fix on, the same start: no box to August 2012, no club twice;
- the EFL Trophy's list of the starts in 2011, 2013 and 2022: 56 clubs, none twice. With the fix off: 2 twice in 2011, 1 in 2013;
- the FA Cup's list with finalists of League One, the Championship, the Premier Division and League Two, with a Conference club in its first 22 and after them, a Conference of 22 (2005) and of 24 (2008, 2011, 2022), one and two such finalists: 152 clubs each time, none twice, none empty. The Premier clubs that the original left out are back in the last places;
- the start in 2011 with nothing named, 500 days: the second season's two lists are right too, and there the fix has nothing to do;
- the branch's unit test: passes.

**With the option off, or no club twice:** by the code nothing changes. With the sizes off both wraps return with the original's result. With them on and no club twice the lists are not written, and the clubs' last division and place are changed only when the original would go round.

**Not run:** the author's same-save set and the 23 databases (taken from the handoff; CI does not run on branches for this code), the copy of the data of October 2026, a browser.

**Beside the live page, on the same store:** a save holds only the drawn lists, in the original's form. The live engine plays on from it.

## Small points (no answer needed)

- An English club in the Club World Championship is put behind all others by the original (0x570320), and the last places are its byes (+0xb3). With one League finalist it comes back to the last place. With two at once, it and the Premier club that was left out go back in table order, so the wrong one of them can have the bye. Read, not run: no start I tried had such a club.
- A career saved after the double draw still stops, as the author says. The fix helps only before the next draw. If a player reports it, an older save from before the draw is the way out.

## What can a player no longer see or do after it?

Nothing.
