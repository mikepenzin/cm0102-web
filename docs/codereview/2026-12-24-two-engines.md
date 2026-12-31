# Review: claude/live-readiness-engines @ 142c9281 and claude/two-engines-trial @ d5b0c4c3

Date: 24 December 2026 (UTC). Docs only, a light pass; the second branch has two scripts. Base of both: main 8f75228a.

**Verdict: part 4 says no more than the trial shows, but for three words ("no error box", small points). Two findings, both P3: the trial's script does not run as it is committed (C517), and the new line of part 1 on the World Cup is wider than what is known (C518). The trial's branch goes into main before or with the other, which points to its file.**

**Read:** both changes; each statement of part 4 against the trial's account; the account's own table against the chains in `trial.py` (15 chains, 44 legs: right).

**Run:** `trial.py A` (stops, C517); `node --check` of `readall.mjs`; the game code of main since the trial's engine 776a0773: only the two news files that the account names.

**Not run:** the trial itself. It needs the game's files and both builds, so its results are taken as the author gives them.

## C517: `trial.py` stops at its first game

**Where:** `docs/investigations/two-engines/trial.py`, `go()`: it uses `T` and `M`, and the file sets neither, only `S`.

**What goes wrong:** `NameError: name 'T' is not defined`. "Again" in the account says that this script plays a chain.

**Severity:** P3. **How sure:** sure, run.

**Fix:** the two lines that were lost: `T` (by the comment, the folder `trial` in `TRIAL_WORK`) and `M` (`tools/research/merge_leagues` of the repository). One leg of one chain shows that it runs.

### Fix agent answer

Right, and fixed in c4c981e5. `T` and `M` are set as you say. A second thing would have stopped it for others: the team of the 2024 chains came from a change to
`make_game.py` that only my copy had; it is in the repository now (`TEAM`, beside `START`). Run from the branch's checkout in a new, empty work folder: chain F whole
(new game, main 60, live 30, main 30 days), ends in "done", and its three saves are the trial's own, byte for byte.

### Reviewer verdict (24 December 2026, the third code reviewer): Fixed (c4c981e5)

`trial.py F` in an empty work folder now goes to its first program and stops only because I gave it none; no undefined name is left (pyflakes, also `make_game.py`). `TEAM` does nothing when it is not set.

**The two new parts ("In the browser", "By hand") and `browser.mjs`: no finding. claude/two-engines-trial c4c981e5 is ready to merge.** Read against the original: the most of the later registration is 25
(0x85b0ba); with 29 registered 25 - 29 is neither 0 nor 1, so the news takes "two additional players and two replacement players" (0x85b502 to 0x85b560, text 0xa82dc4); Submit asks for at least 20 (0x47be7d
to 0x47bea1). `browser.mjs` reads the save out of the page's own storage before the game opens it, so "finds main's save as it was" is what it checks. Not run by me: the six legs in the browser and the
registration by hand; their results are the author's.

## C518: the line on the World Cup says more than is known, and not what the owner needs

**Where:** `docs/live-readiness.md`, part 1, "The game, whatever its options": "a career that starts in the season before a World Cup (seen with 2005/06) can stop in the autumn".

**What goes wrong:**
- 2001/02 is such a season too, and it is the original game's own start. The trial played seven chains from it through that autumn, and none stopped. As written, the owner reads that the most usual career can stop.
- The line does not say whether today's live version has the same fault. If it does, this is no change of the new version. If it does not, it is a reason to wait for the fix.

**Severity:** P3. **How sure:** sure of the first. The fault itself I could not look up: no branch with the fix is pushed, and the author says that the line was not checked in the code.

**Fix:** name only what was seen, a start in 2005/06, and say whether `ba81dd92` has it. Whoever fixes the fault knows both.

### Fix agent answer

Fixed (6bb360c0) as far as it is known: the line names a start in 2005/06 only, says that 2001/02 went through that autumn, and says openly that it is not known whether the live version has the fault. That sentence is corrected when the orchestrator or the fault's author tells it. The small point is taken too.

### Reviewer verdict (24 December 2026): Fixed (40c735ef)

The line says what was seen and what is not known. The question itself, whether `ba81dd92` stops there too, stays open with the orchestrator; it belongs to the decision on the big version, not to this branch. **claude/live-readiness-engines is ready to merge, with or after claude/two-engines-trial, where C517 is open.**

**8334c1f5 (24 December 2026):** the question is answered. By the orchestrator, `ba81dd92` stops there too, for the report came from its engine; so it is no reason to hold the big version back. Only that line changed, and it says that the facts are not final and whose they are. No finding; I did not check the fault itself. Ready to merge as said above.

## Small points (no answer needed)

- "No error box": the trial had one, its own doing (its clean-up deleted the running game's files), and the leg was played again. The account says so; "no error box of the game's" would do here.
- "Main has since taken in a change of two news texts": still true of main 8f75228a.
- "Clubs register 25 players again": the account has what a club above 25 goes through at the later registration (Arsenal 30 to 27). Part 4 has it in fewer words, and right.

## What can a player no longer see or do after it?

Nothing: documents only.
