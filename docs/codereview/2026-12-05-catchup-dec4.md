# Code review, 5 December 2026: catch-up of seven commits pushed to main on 4 December

Reviewed each commit's own diff: 6dae149, 88bed0f, e427184, 822f456, eda529e, 649001f, b85525f. All seven are
ancestors of b328d12 (and of cb18929), so the live engines (JSPI built 09:29:45 UTC, Asyncify 09:39:19 on 5 December)
include the game-code ones (6dae149, 88bed0f, 822f456) whichever of the two they were built from.

Nothing actionable in 6dae149 (the Intertoto fields cleared before `IntertotoCup::IntertotoCup` 0x632fb0, the MLS
main table in every new-form season; addresses cited in the code), 822f456 (`prefs_check`: a pointer is kept only at
the start of a row of its table; idempotent if the wrapper is entered again on a rewind), e427184 (the lazy file's
reopen and server fallback), eda529e (the engine script's second try), 649001f (the last log lines go with a sudden
stop's report only through `stats.report`, which sends nothing unless the statistics mode counts) and b85525f (its
unhandled-rejection case was review N2, fixed since by be88bf4 and tested by a01660f).

## C9: the heap's "freed by" note reads the guest memory at ebp+4 unchecked on every free of a 64-byte block

- Commit: 88bed0f (in the live engines)
- Where: `src/recomp_rt/heap.c:381` (origin/main): `freed[k].callers[n++] = cpu.ebp ? rd32(g_mem, cpu.ebp + 4) : 0;`,
  called from `list_free` for every block of room 64 (`heap.c:416`). `rd32` is a plain `memcpy` from `g_mem + a`
  (`rt.h:31`); in the browser `g_mem` is 0 and the memory is grown only to the guest's heap top plus 64 MB
  (`host/web.c:5-6`, `ensure`, `WEB_SLACK`).
- What goes wrong: `cpu.ebp` at a free is whatever the calling game code holds there. The original is optimised code
  in which many functions use ebp as a general register (no frame pointer), so it can hold a count, a sum of money or
  a negative number. Any value from the grown memory's end up to 0xfffffffb makes `ebp + 4` a read past the
  WebAssembly memory: "memory access out of bounds", and the game stops, in a free that would otherwise have worked.
  Before this commit the same read was made only on the path that stops anyway (`heap.c:407`, the "not a heap block"
  fatal). The runtime already has the check for this (`rt_readable`, `rt.h:64-67`); the new code does not use it. The
  stack words it reads next (`cpu.esp + 4*i`) are safe.
- Failure scenario: a game function that keeps, say, -50000 (0xffff3cb0) in ebp frees a 64-byte block (room 64:
  any object of 49 to 64 bytes). `freed_note` reads 0xffff3cb4; the browser's
  memory is about 2 GB; the engine traps. In the native build the 4 GB reservation makes the same read harmless, so
  the native and same-save runs do not show it. Not reproduced: I did not find a specific caller with such an ebp;
  the risk is in the read itself, on a hot path of every game.
- Severity: P2 (a diagnostic that can turn a working free into a crash, in every live game in the browser; not
  reproduced).
- Suggested fix: `freed[k].callers[n++] = rt_readable(cpu.ebp + 4) ? rd32(g_mem, cpu.ebp + 4) : 0;` (the same
  check for `heap.c:407` costs nothing). Test: a runtime unit test or a smoke run that sets `cpu.ebp` to 0xfffffff0
  before a free of a 64-byte block and checks that the free completes (and, under the browser build, does not trap).

### Fix agent answer

Fixed on `claude/heap-freed-guard` (70ed919), as suggested:

- `freed_note` (`src/recomp_rt/heap.c`) reads `[ebp + 4]` only when `rt_readable(cpu.ebp + 4)`, and otherwise notes
  no caller.
- The not-a-heap-block line in `list_free` uses the same check.
- The stack words are checked with `rt_readable` too. The game's esp always points into the stack, but the heap unit
  tests free with esp 0. Since 88bed0f, `heap` and `heap_zone` crashed in `freed_note`; they pass again.
- Test, failing first: `tests/recomp/test_heap_freed.c` (ctest `heap_freed`). Its guest memory is only the heap's
  arena, as in the browser. A free of a 64-byte block with ebp 0x100, 0xffff3cb0, 0xfffffff0, 0x30000000 (the engine's
  range) or the heap top crashes the test without the fix (segmentation fault). With the fix, each free completes and
  notes no caller. A real frame still gives its caller.
- Checks:
  - ctest `heap`, `heap_big`, `heap_zone` and `heap_freed` pass.
  - Same-save, new game, `--same-save --ref-build` against origin/main (ef87ebd): PASS, 47 ok, `ref-build` the same
    as normal.
