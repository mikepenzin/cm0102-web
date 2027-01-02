# Review: claude/pick-best-faults (F221, F222)

Code reviewer 4, 2 January 2027. Commit `abc68d47` against main `0510023f`: `compute` in `src/recomp_rt/win/picker.c`, one new test.

## Head `bb6a3f35`

**Ready.** One commit since `abc68d47`, names only: a comment of the test and the F221 row now say Republic of Ireland. No code, nothing run again.

## Head `abc68d47`

**Ready, no finding.**

What can a player no longer see or do? Nothing. The one thing that goes is the fault itself: the Assistant no longer puts a man who is out on loan into a squad without a
match within 30 days, or into the reserves.

### Looked at

- **Who is taken off the list.** `loaned_out` asks for a loan (0x4cf6d0) and then whether the player's contract (0x4cf5a0, +4) is with this very club. So a man
  on loan **to** the club stays, and a national side loses nobody, as no contract is with a national side.
- **The manager 0.** 0x5fbd00 with 0 takes the manager of the player at the screen (0x5fbd11 to 0x5fbd1e), and opens an error box when there is none. The change asks for him
  first, so the box cannot come. Which tactic it gives is the byte +0x9a69 that the squad screen sets on its way in: 0x5fbe20 writes 4 for an under-21 side (0x5fbea7).
- **Whose under-21 side.** 0x600c90 goes from the under-21 side to the senior one (0x600de1 to 0x600dfe) and asks for the manager at the screen, so another manager's side has no Assistant.
- **The other users of `compute`.** Best XI always gives a formation of its own and is not `limited`: neither change reaches it. The presets' stand-ins have asked for the loan themselves since
  they came (picker.c:749), and `load`, which they share, is unchanged.

### Run

- The author's `assistant_pick_run.py`: all ok here.
- Men on loan to the club: a manager of Huddersfield Town with two of them, made the best of the club in the save. Best team, the most match-fit and the reserves: both are picked each
  time, on this head and on the engine of the presets branch before it.
- Two managers in one game, the first with a club and a national side: the second picks his own club's team, then the first his under-21 side. Each gets 16 players, the under-21 side only its own.
- CI: Native green. Web red in "Unit tests" alone, one test: `web/test/admin-mcp.test.js:828` sets the fixed day 2027-01-01, which has passed (main was green the evening before). Nothing of this change; the browser groups are green.

Not run: same-save, `picker_check` and `squad_presets_run` (the author reports them green), a friend online with a national side (by reading: the slot of the player at the screen is the friend's then).

### A wrong name, for the next commit

F221 in `docs/faults/faults.tsv` and the new test call the sides 2179 and 2392 England's. They are the **Republic of Ireland's** (England is 2147 and 2360). England has a
manager in start.sav, so the test switch gives the job at Ireland; its log line says so. The test checks the right side, only the name is wrong.
