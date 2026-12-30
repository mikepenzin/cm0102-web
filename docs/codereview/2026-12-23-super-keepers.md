# claude/super-keepers 4941db03: the super keepers patch, measured and left out

Reviewed: 4941db03 against origin/main 1d766285. Documents only: a light pass, no browser run.

**No finding.**

- The code is as the note says. Read in the original 3.9.68: the number at 0x96d808 is 71 (float); 0x706d1b and 0x706dec compare the share with it and go on to the goal above it; these are its only two readers. So a lower number means more goals against every keeper.
- The conclusion follows from the table for what was measured: matches between the computer's clubs, numbers 70, 69 and 68. The note says so itself, and that a human manager's matches, other databases and the patched program were not measured. The measurements were not repeated here (the trial build is not in the branch).
- COUNT.md adds up: 41 already there, 24 built, 6 left out, 71 rows, none to do.

For the owner: this leaves a wish of the players' list out. The complaint comes from human managers' matches, and those are the ones not measured. If players ask for it, that is the measurement to make first.

**Verdict:** 4941db03 is ready to merge.
