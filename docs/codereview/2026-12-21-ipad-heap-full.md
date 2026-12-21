# Review: heap full names the game code (claude/ipad-heap-full)

Reviewer, 2026-12-21 07:35 UTC. Head 9bdba3749e622eb80a2c7329862aa245ff3abea3, one commit: src/recomp_rt/heap.c and tests/recomp/test_heap.c. Engine runtime, fatal path only.

## What was checked

- **Game decisions.** All the new code sits inside `if (!a) { ... rt_fatal("heap full"); }` in list_alloc (heap.c:359..376).
  - That branch is reached only after every retry, including the `want > size` retry at 357, has failed. rt_fatal (rt.c:333..343) always ends in exit(70).
  - No register, heap state or game memory is written. It only reads `cpu.esp`, `g_mem` and the heap's own counters.
  - Before and after the change, the same calls return the same values, so no game decision can change.
- **Allocation on the fatal path.**
  - The size text goes into a 40-byte buffer on the C stack with snprintf, at most " (-2147483648 as an int)", 24 bytes.
  - The rest is fprintf to stderr, as the old line and rt_fatal already did. Nothing is taken from the game's heap, which is the one that is full.
- **The stack scan on wasm (JSPI and Asyncify).**
  - It is the same loop as the bad-free line (heap.c:429..433), which has been live in both builds.
  - Each word's address passes `rt_readable` (rt.h:65..68) before `rd32`: it must be at least 0x10000, below the heap top, and outside RT_HOST_FROM..RT_HOST_TO (0x01000000..0x10000000 in the browser layout, rt_layout.h:47..48), so the engine's own data is never read.
  - The game stack starts at RT_HOST_TO, below the heap, in linear memory under both JSPI and Asyncify. A scan that walks off it stops at the first address rt_readable refuses. It is bounded at 4096 words and 32 entries.
  - A read that starts just below the heap top can reach 3 bytes above it. That is still memory the browser build has, the same case as the bad-free scan.
- **Privacy.** The new line holds the size and up to 32 words of the stack that fall between 0x401000 and 0x960000, each with its offset.
  - A word in that range can be a game value rather than a return address. A save's number of 4.2 to 9.8 million is the most it can show, which is not personal data.
  - It holds no names, text, ids or addresses outside the game's code range. Report logs also pass through stats.mjs `withoutNames` (stats.mjs:334).
- **Tests run in a worktree at 9bdba374** (cmake/ninja, Linux):
  - heap_test: all checks pass.
  - heap_big_test, heap_zone_test, heap_freed_test: all ok.
  - Fail-first: with main's heap.c put back, case 7 fails at both new checks (no negative size, no game callers).
  - The author's same-save new game is theirs (CLAUDE.md) and was not re-run.

## Findings

None.

## Notes (not findings)

1. **The report cuts each log line at 400 characters** (web/report.js:16 and 156, stats.mjs:334). With 32 entries of about 20 characters, the stack line can reach about 700 characters, so a report keeps about the first 18 entries. Those nearest esp, where the CRT malloc's caller is, are the ones kept, which is what this change is for. If a deeper caller is needed, 16 entries would fit whole.
2. **The season tools count the new line as another fatal.** tests/seasons/box_report.py:52..56 (FATAL, `^recomp: heap full`) and sweep.py:260 (`"heap full" in line`) match "recomp: heap full: stack:".
   - A heap-full stop then shows as one more fatal event, keyed by its first address. The bad-free line already does this today ("recomp: free of ... stack:").
   - Grouping in those reports may show the stop twice. This only affects the reports, not players.
