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

## Catch-up of two more (additional-dev session): 40d9b77, b328d12 — nothing actionable

- 40d9b77 (engine code, `src/recomp_rt/win/options_screen.c`, in the live engines): the options box's column weights
  change; both tables still sum to 120 as before, so the row width (`ROW_X1`..`ROW_X2`) is unchanged. A layout change
  of the box only; no game data.
- b328d12 (engine code, in the live engines; it is the commit `deploy/engine` will start from): with
  `chairman_attributes` on, the jump at 0x4617c4 in `club_screen_draw_info_tab` 0x460590 takes the button path for a
  chairman too, the same developers' bit (0x4617bf) the profile's jump 0x87b11c reads; addresses cited in
  `tools/recomp/chairman_attributes.py` and `chairman_attributes.c`, as CLAUDE.md asks. Off, the original runs. The
  option is already behind early access (`web/features.js` `chairman-attributes`, its row in `web/settings.js`), and
  the commit's checks (patch_options_run.py chairman-club and chairman-club-days, same-save runs) cover on and off.
