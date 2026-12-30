# Review: claude/heap-free-stack-depth (2026-12-06 15:42 UTC)

Branch head 1c144d6feb46367d95c9658bb123725140eee9c5, one commit:
- `src/recomp_rt/heap.c` `list_free`;
- `tests/recomp/test_heap_freed.c` case 3;
- `docs/research/2026-12-06-not-a-heap-block-2006.md`.

## Checked

- **Only the fatal path.** The new loop sits inside `if (a < RT_HEAP_BASE + HDR || a >= heap_top || h_state(a) !=
  MAGIC_USED)`, before `rt_fatal`. It only reads memory and prints to stderr. No game state, heap state or rand call
  is touched, so skipping the same-save set is justified.
- **No read can fault.**
  - The game's stack is `GAME_STACK_BASE` 0x10000000 .. 0x11000000, with esp starting at 0x10ffff00
    (src/recomp_rt/win/main.c:36-38, :183). 16 KB above any esp in it ends below about 0x11004000.
  - Native: the guest space is one 4 GB reservation. On POSIX it is `PROT_READ|PROT_WRITE, MAP_NORESERVE`
    (host/posix.c:26), and on Windows it is committed on first touch by the vectored handler (host/win32.c:39-48).
    `RECOMP_GUARD` protects only 0x21000000..0x60000000 and past the heap top plus 64 MB (rt.c:30-42), and both lie
    outside that range.
  - Wasm: `g_mem` is the wasm memory itself (rt.c:91), which holds everything below the heap at 0x70000000+.
  - The per-word `rt_readable` check (rt.h:64-67) also stops at the host range and the heap top, for an esp that
    points elsewhere, as in the test, where esp is a heap block.
- **The test fails first.** Built with gcc from the branch (`heap_guard_stub.c test_heap_freed.c heap.c`): "heap
  freed-by: all ok". Built with origin/main's `heap.c`: "FAIL tests/recomp/test_heap_freed.c:101: the line does not
  name the deep return address".
- **The cited chain**, read in the clean 3.9.68 exe (SHA-256 0c78e7da…, capstone):
  - `Text::set_string` 0x4ae660 reads `[this]` at 0x4ae6a6 and frees it at 0x4ae6ad; the return is 0x4ae6b2.
  - `write_offer_made_news_text` 0x8d3520 has a frame of 0x7e8 bytes of locals plus 0xc of SEH pushes, 0x7f4 in
    all, as stated. 0x66f4e0 writes 0xde1f64, then 0x8d50cc loads `[esp+0x828]`. With 4 saved registers and 0x18
    bytes of pushed arguments, that is the third argument. The call at 0x8d50db returns to 0x8d50e0.
  - `NewsItem::write_text` 0x77bc80: at 0x7821b1..0x7821ca it compares the type with 0xfa0 and calls 0x8d3520 with
    (esi, `[esp+0x13d0]`, ebp). ebp is loaded at 0x77bceb from `[esp+0x13cc]`, its second argument, and compared
    with ebx right after.
  - The calls of 0x77bc80 are 0x782928, 0x7887e5, 0x788815, 0x78895e, 0x788996, 0x788ae3, 0x788f4d and 0x788ff6:
    eight, as stated. 0x8d3520 has one caller, 0x7821ca.
- **Depth.** The return of 0x8d3520 into `write_text` sits about 0xa20 bytes above esp at the free: past the old 1 KB
  and inside the new 16 KB. `write_text` keeps about 0x13cc bytes, so the return into its caller is about 7.8 KB up,
  also inside 16 KB.

  Not a finding: the 32-word cap also counts stale words in the code range. The old line's first 1 KB already held
  two of them (0x4a9334, 0x737265), and the large text buffers in between can hold more. If the next line ends at
  32 words, printing each word's offset from esp would separate return addresses from stale words.

## C25: The note places 0x110a0a70 against a stack the game does not use

- Commit: 1c144d6.
- File: docs/research/2026-12-06-not-a-heap-block-2006.md, "What the stack says": "0x110a0a70 is below the stack
  (RT_STACK_BASE 0x20000000)".
- What goes wrong: the game runs on `GAME_STACK_BASE` 0x10000000 .. 0x11000000 (src/recomp_rt/win/main.c:36-38,
  esp set at :183). `RT_STACK_BASE` (rt_host.h:10) is used by no runtime code; only tests/diff/original.py uses
  0x20000000. So 0x110a0a70 is not below the stack. It lies 0xa0a70 bytes (about 643 KB) past the top of the game's
  stack, in memory that no allocator gives out.
- Failure scenario: the next reader of a "not a heap block" line rules out a stack-related source from the wrong
  layout. An address just past the stack region is worth noting next to the "Text on the stack used before it is set"
  theory: it would equally fit a stack address plus an offset.
- Severity: P3, research only.
- Suggested fix: cite main.c:36-38, and correct the sentence to "0xa0a70 bytes above the game's stack (0x10000000 ..
  0x11000000), below the heap".

### Fix agent answer

Fixed. The note now places 0x110a0a70 0xa0a70 bytes (about 643 KB) above the top of the game's stack
(GAME_STACK_BASE 0x10000000 to 0x11000000, src/recomp_rt/win/main.c:36-38) and below the heap, in memory no
allocator gives out. It adds that an address just past the stack fits a stack address plus an offset, next to the
"Text on the stack used before it is set" reading, and says what was corrected. Docs only: no test.

The suggestion is taken too: each word on the line has its offset from esp ("0x8d50e0@esp+0x10"), so stale words can
be told from return addresses. Test first: test_heap_freed.c case 3 now wants "0x77bcff@esp+0x12c0". It failed
before the change (the line had "0x77bcff" alone) and passes after. ctest heap, heap_big, heap_zone and heap_freed
pass.

### Reviewer verdict (2026-12-06 15:52 UTC): Fixed

Commits checked: 5f92cc8 (head f668067, which merges main).
- **The note.** It now places 0x110a0a70 against GAME_STACK_BASE 0x10000000..0x11000000 (main.c:36-38) and says what
  was corrected.
- **The print, reviewed as code.** `fprintf(stderr, " %#x@esp+%#x", v, 4 * k)` stays inside the same fatal branch,
  with the same bounds (4096 words, stop at the first word that is not readable, 32 words at most). It only formats
  two values already read, so no game decision changes and the same-save set is still not needed.
- **Test first.** test_heap_freed.c was built with gcc. With 1c144d6's heap.c it fails: "FAIL
  tests/recomp/test_heap_freed.c:102: the line does not name the deep return address with its offset from esp
  (0x77bcff@esp+0x12c0)". With 5f92cc8's it passes: "heap freed-by: all ok".
