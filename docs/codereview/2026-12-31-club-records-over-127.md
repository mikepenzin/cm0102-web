# Goals and assists records of 128 or more (F213)

Branch `claude/club-records-over-127`, against main b84ac7ec. Game code.

## Head `863ce933`

READY, no finding. Native and Web are green on this head. Same-save against a build of main: PASS from start.sav and for a new game, run and reported by the author. From `619850a7` to this head only the check and a comment change.

What can a player no longer see or do? Nothing. A record of 128 to 254 is shown as a number instead of "-", and stays with its holder. Below 128 nothing changes. One total differs on purpose: a player's 255th goal of a season is no longer counted, where the original started again from 0 at the 256th.

**For the merge:** `docs/faults/faults.tsv` conflicts with main, where F212 was added at the same place. Keep both rows.

### Read in the original

- All 39 replaced instructions, each with the code around it: 25 reads, 10 jumps, 4 additions. Registers and stack offsets are the original's, also at 0x44f2ab, 0x4a9e0b and 0x4aa2f9, after two pushes. No code reads the flags of the four additions.
- The other accesses to the goals and assists records of a club and a competition, searched by offset over the whole program: they copy the byte, clear it, or compare it with 0xff. The two news writers sign-extend it, but only its low byte is used later, as the author says.
- A club's goals come from the player's own row of all matches (0x7c2150 reads one row, unsigned), not from a sum over competitions. So the limit of 254 holds there too.

### What I ran

Native engine of `619850a7`; the later head has the same code.

- The author's cases: with the fix 0 of 62 clubs with a record of 130 lose one, with the original's reading 47.
- The same state for 75 days: fix 0 of 62, original 53. In competitions 0 and 8 of 12.
- **The news,** which the author had only read: with a club of nine seasons and a new holder, the Records news says "Nwankwo Kanu's 131 goals for Arsenal this season is a new record."
- **A change of season:** played on to August 2002. The all-time records keep 154 goals, 146 league goals and 137 assists, this season's are empty again, and Arsenal's Records page shows "Nwankwo Kanu - 154 2001/02". The player's own history has 154 and 137.
- The player's profile shows 133 league goals, 134 in all and 131 assists.

### Not checked

The case `recover` of the new head (the author ran it), the news of a competition's record above 127, the league's list of scorers with such a total, the browser engine, and same-save.
