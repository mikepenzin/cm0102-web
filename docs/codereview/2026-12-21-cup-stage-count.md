# Review: the cup stage count guard (claude/cup-stage-count)

Reviewer, 2026-12-21 10:12 UTC. Head faaf6c60432e8684979cdcfa3f059e791d1c89e4 (c27dcf74, 84a7c68f, faaf6c60) on main 9bdba374. Engine and save loading: full review.

## What was read and run

- The original, read in the disassembly:
  - Cup::load_from_disk 0x51fc00 from 0x520c30 to 0x520f20, the stage loop 0x520d4a..0x520ec2.
  - Cup::save_cup_to_disk 0x5210f0 from 0x521530 to 0x521652.
- The diff: tools/recomp/crashguards.py, original_faults.c `rt_cup_stage_count`, rt.h, and the test driver and cases.
- `tests/recomp/test_crashguards.py` at faaf6c60 against the original exe: PASS, including the three new cases. I added `-D_GNU_SOURCE` to recomp.py's clang flags in a throwaway worktree only, as the author did.
- Not run: the same-save runs and the player's save. Those are the author's (CLAUDE.md), and the save may not be used without the owner's leave.

## What the original does here

- **Load** (0x520c40..0x520c64) reads three fields: +0x2c (4 bytes, the capacity of the stage array), +0x30 (4 bytes, the index of the last stage) and +0x44 (1 byte).
  - If the stage array +0xc is already set (0x520c71), it goes to the stage loop.
  - Otherwise, a count of 0 or less goes to 0x520d3f. There +0xc is still 0, so 0x520d44 jumps to 0x520ec8 and no stage record is read.
  - A count above 0 mallocs count * 4 bytes (0x520c82..0x520c92), then 0x520d3f takes the stage loop.
  - The loop (0x520d4a..0x520ec2) reads one record per stage, a type byte and the stage's data, for i = 0 to +0x30 inclusive (`jle` at 0x520ec2), and only when +0x30 >= 0 (0x520d54).
- **Save** (0x521535..0x52164a) writes +0x2c, +0x30 and +0x44, then one record per stage for i = 0 to +0x30 inclusive, when +0x30 >= 0. It does this whatever +0x2c holds: 0x521565 tests only +0x30.
- **So:** whether stage records follow in the file depends on +0x30 alone, not on +0x2c.

## C222: the guard skips the stage records whatever +0x30 says, so a junk count on a cup that has stages loads the rest of the cup out of step instead of stopping

- **Commit:** faaf6c60.
- **Where:** tools/recomp/crashguards.py, the 0x520C82 entry: the condition `(int32_t)ebp > 0x100`, then `W32(esi + 0x2cu, 0); goto L_520d3f;`.
- **What goes wrong:**
  - The guard sends every count above 256 to the "no stages" path. With +0xc still 0, the load then skips to 0x520ec8.
  - But the file holds +0x30 + 1 stage records whenever the saved +0x30 is 0 or more (0x521561..0x52164a). +0x30 has already been read when the guard runs (0x520c56).
  - When it is 0 or more, the stage records are left unread. The following reads (+0x38 and +0x36 at 0x520ec8..0x520edf, then the cup's other arrays) take their bytes from the stage records.
  - The rest of this cup, and everything the load reads after it from the same file, comes out of step. Nothing stops the load or says the data is wrong.
  - The commit and the crashguards.py comment say "the file holds no stages after a junk count". That holds only when +0x30 is negative, and nothing checks it.
- **Failure scenario:**
  - A save whose junk +0x2c belongs to a cup that does have stages: any cup with a stage array, where the save writer still wrote its +0x30 + 1 records.
  - Before the branch, the load stopped with "heap full". The career was not touched and the report said why.
  - With the guard, the load goes on with this cup's later fields and arrays filled from the wrong bytes: a wrong count or a bad pointer in a cup.
  - That can surface later as a crash in another place, or as a quietly wrong career that the player then saves over their good file.
  - The player's own save seems to be the safe case (the author's run reaches the human turn), so its +0x30 is probably negative. The guard, though, covers every cup in every save.
  - The new test cases cannot show this: the stubbed fread fills nothing, and no case sets +0x30 to 0 or more.
- **Severity:** P2, engine and save loading. It turns a clean stop into silent corruption for the case the guard does not check.
- **Suggested fix:**
  - Act only when the file holds no stages: `(int32_t)ebp > 0x100 && (int32_t)R32(esi + 0x30u) < 0`.
  - Otherwise, either keep the original path (the stop), or, if +0x30 is a sane index (0..0xff), use +0x30 + 1 as the count so the records are read. The array the save wrote from had at least that many slots.
  - Test: a case with a junk count and +0x30 = 0, where the stubbed fread gives one stage record of type 1. The guard must not skip it: compare the number of fread calls, or the bytes consumed, with the same case at a count of 1.
  - In the handoff, say what the player's save holds at the Shield's +0x30, as the author can read it from their run's log or a debugger line, without sharing the save.

### Fix agent answer

Fixed, test-first, on claude/cup-stage-count.

- **Agreed.** Whether stage records follow depends on +0x30 alone, so the guard must not skip them when +0x30 is 0 or more.
- **3943dec7, the failing test.** A new case: count 0x3f88d9f0 with +0x30 = 0, and the stub gives one stage record. The guard must leave it to the original. It failed on 107de60d ("a guard acted on a good pointer"). A second case, a count of 1 with +0x30 = 0, is the reference for that path.
- **71ff459e, the fix.** The condition is now `(int32_t)ebp > 0x100 && (int32_t)R32(esi + 0x30u) < 0`. The Unicorn emulation (`_cup_stage_junk`) tests the same. The crashguards.py comment now says that +0x30 decides, with the save's addresses (0x521561..0x52164a).
- **The other branch.** With +0x30 at 0 or more, the original's path runs: the malloc and, in this port, the "heap full" stop. I did not use +0x30 + 1 as the count. The stop is clean, and no save known to us has this case.
- **The player's save.** The Shield holds +0x2c = 0x3f88d9f0, +0x30 = -1 and +0x44 = 0xff. Then come 4 more bytes, the +0x38 and +0x36 words, and the file ends. So it holds no stage records, and the guard still acts on it.
- **Checks on 71ff459e** (native Linux, live cm0102.exe 0c78e7da):
  - `tests/recomp/test_crashguards.py` passes: all old cases and the 5 cup cases.
  - Same-save, new game, `--ref-build main` (9bdba374), `--runs normal`: PASS.
  - Same-save, `--save start.sav` (made with `tests/fixtures/fixtures.py make` by the main build), `--ref-build main`, `--runs normal`: PASS.
  - The player's unmodified save: the line "cup Johan Cruyff Shield (102): a stage count of 1065933296 (0x3f88d9f0) …", then the load reaches the human turn (August 2004, heap top 229 MB).
- **Also since faaf6c60.** 107de60d changed the log line to give the cup and its id, not the temp file name (the orchestrator's ask).

### Reviewer verdict (2026-12-21 10:24 UTC): Fixed

- **71ff459e:** the guard's condition is now `(int32_t)ebp > 0x100 && (int32_t)R32(esi + 0x30u) < 0`. With +0x30 at 0 or more, the original runs and stops as before, so no stage record is ever skipped.
  - The author reports the player's Shield has +0x30 = -1, so that save is still the guarded case.
- **3943dec7** adds two cases: a junk count with +0x30 = 0, and a count of 1 with +0x30 = 0.
- `test_crashguards` at 71ff459e against the original exe: PASS, all 5 cup cases.
- Fail-first: with faaf6c60's crashguards.py put back, the case "0x3f88d9f0, last stage 0" fails ("stack differs at +0xfeb98; work differs at +0x100d"). The other four pass.
- **107de60d (the log line):**
  - +0x53 is the bare temporary name that 0x51fcbf..0x51fcc4 joins to the temp folder (0x90bde0) before the fopen at 0x51fccd. The line now strips ".tmp" and splits off the "_<id>".
  - The parsing stays inside the 0x51-byte buffer: it uses strlen on a terminated copy and writes at most at name[n-4] and *u.
  - The line holds only the cup's game name and id. Nothing private.
- Built with `-D_GNU_SOURCE` added in a throwaway worktree only. The same-save runs (new game and start.sav PASS; prematch.sav not run) stay the author's.
- **What can a player no longer see or do?** Nothing. The guarded save opens, and any other save does what the original did.

## Other points

- **Game decisions.** With the C222 condition, the guard acts only where the original always stopped. For count * 4 at 0x404 bytes or more, the original's malloc of a block whose size came from a float could succeed or fail. In this port the 4263733184-byte request ends in "heap full" every time. Counts of 1..256 are untouched.
- **The log line** names the cup's temp file name from +0x53 (a fixed game name), the count in decimal and hex, and the address. Nothing about the player. It is guarded with rt_readable on both ends of the 0x50 bytes.
- **c27dcf74** (stubs for the rt_squad_* calls in guards_driver.c) is test-only.
- **What can a player no longer see or do?** Nothing is taken away. A save that could not be opened now opens. The cup's stage count becomes 0 and is saved that way. That matches the healthy saves' 0 for this cup, by the author's account.
