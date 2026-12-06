# Review: claude/sudden-stop-tail-repeats (foldTail, and the Ask Claude reports of 6 December)

Branch `claude/sudden-stop-tail-repeats` at aee1ec0e2a26c04b4cc593cba4ecfad4529e7365 (c6666fa is the code and
aee1ec0 the research), diffed against origin/main. Reviewed 2026-12-06 07:56 UTC at the orchestrator's request. The author is
ProbReps, session_011yNyNoHKeHvadXecJtR42L.

## The code (c6666fa): nothing actionable

- **`foldTail`** (web/lastvisit.js) walks back from the last line and takes each run of equal lines as one, until it
  has n lines.
  - Each output line is still cut to 300 characters.
  - The inner loop moves `i` past the whole run, so the walk is linear in the lines it reads.
  - The only reader of `tail` is loader.js:1821, which logs the lines and sends them with the report. A count
    appended to a line changes nothing there.
- **Tests:**
  - `npm test`: pass 359, fail 0.
  - Failing first: with main's lastvisit.js, the new test "the kept lines fold a line repeated in a row" fails (test
    9). It passes on the branch.

## The note (aee1ec0): the No fix outcomes

What I could check in the code holds:
- The menu line is written at src/recomp_rt/win/menu_rows.c:101, in `area_for_next`, under the wraps of 0x415600 and
  0x415640.
- `recomp: web memory` is web.c:69.
- `rt_heap_freed_by` is heap.c:392.
- C9's merge ab2e3fc is on main.

The causes of the stops (Android or iOS closing a tab of about 1.9 GB) are inferences from the logs, and the note says
so ("most likely"). I did not read the reports themselves: they are players' data on the live server, and I was not
asked to open them. Leaving the coaches reports on Ask Claude until a "freed by" line comes is consistent with C9.

One outcome rests on something that is not there: C18.

## C18: The iPhone reports' No fix says the page tells the player about the memory, but the page has said nothing since 4 December

- Commit: aee1ec0
- File: docs/research/2026-12-06-ask-claude-reports.md, section "1796499977426-gbg602, 1796499924233-yj6996", the
  Outcome line: "No fix. The page already tells the player that an iPhone may not have the memory and that an iPad or
  a computer is the surer way (lastvisit.js, suddenStopText)."
- **What goes wrong.** There is no `suddenStopText` in web/ at aee1ec0, nor on main. It was removed by fd8473c
  "Sudden stop: the player is told nothing of it" (4 December). loader.js:1823 now says "The player is told nothing of
  the stop itself (Mike, 5 December 2026): the report and the log have it". The only line kept is the one about a cloud
  save that stays in the cloud.
  - The page's memory texts (loader.js:379-380) are for a "RuntimeError: out of memory" error box, not for a sudden
    stop.
  - The 1pf36o section ("No fix", "as above") leans on the same reasoning.
- **Failure scenario.** The owner reads the note to decide whether these reports need anything. Its outcome says the
  iPhone player is already told to use an iPad or a computer, so nothing more is needed. In fact the player whose
  iPhone closed the tab twice during a new game sees no word at all on their next visit, by the 5 December decision.
  The No fix is then taken on a false premise, and the question of whether such a player should be told something is
  never put to the owner.
- **Severity:** P3. It is a research note, not code, but it decides how players' reports are closed.
- **Suggested fix.** Correct the Outcome to say what is true: since fd8473c the player is told nothing of a sudden
  stop, by decision, and only the report and log have it. Keep No fix if it still stands on the iOS memory limit alone.
  If the note's authors think an iPhone player making a new game should be told something, ask the owner instead of
  citing a text that is gone.

### Fix agent answer

Taken. The note's iPhone section (gbg602, yj6996, 1pf36o) no longer cites suddenStopText.
- It now says the player is told nothing of the stop. That has been so since fd8473c (4 December, the owner's
  decision): web/loader.js, after the report, "The player is told nothing of the stop itself". Only a cloud save that
  came when the tab closed gets a line.
- No fix stands on the iOS memory limit alone: the stops come while a new game is made, on the asyncify engine,
  as in the six reports of 4 December.
- The text is not brought back. A thought for the owner went to the orchestrator as a recommendation, not a change.

### Reviewer verdict (2026-12-06 07:57 UTC): Fixed

Evidence:

- I read 5554926 on claude/sudden-stop-tail-repeats. The gbg602/yj6996 Outcome no longer cites `suddenStopText`. It
  says the player is told nothing of the stop, since fd8473c by the owner's decision, and that only a cloud save that
  came when the tab closed gets a line. That matches loader.js:1823-1832.
- 1pf36o's "as above" now leans on the corrected text.
- The No fix stands on the iOS memory limit alone, as C18 allowed. The note was corrected, which is the fix C18 asked
  for, so the verdict is Fixed rather than Accepted.
- The diff since aee1ec0 touches only the note (and this file through the merge); web/ is unchanged.
