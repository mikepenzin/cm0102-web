# Review: claude/heap-oob-fix (2026-12-16 15:38 UTC)

Branch head 0c49df5c2d3c7dfdfc094bb5789ac6460632c48a: 3f7e8ec1 (the test, first) and 0c49df5c (the fix), on
859a3bd. The bug is G3b: "memory access out of bounds" in list_alloc after the Coaches panel. Full review, game code
risk.

No findings.

Addresses read in the binary (orig.dis):
- Slot address: `0x7ff010` takes the node from the stack's current index: [+0x382a], ×0x300, [+0x7e2]
  (0x7ff010..0x7ff023). It returns [node + 8n + 0x14] for n in 0..0x3b (0x7ff0b2). `slot_addr()` computes the same.
- Who is "current" during a draw and an event: the screen manager's draw loop sets [+0x382a] to the node it draws
  (0x7fc60d), then calls that node's draw (0x7fc648). So `slot(1)` in the draw wrapper reads the panel's own node,
  as the original's read at 0x8ba9a2 does.
- The draw writes into the copy: 0x8baa1b stores -1 into the row's first dword, and 0x8baa22 stores 0 into the next
  dword. The address comes from the slot-1 copy read at 0x8ba9a2. This matches the stated mechanism: the free-list link
  is the first dword of a freed small block.
- The draw's calling convention: 0x8ba940 ends with a plain `ret` (0x8bae83), so it is cdecl. eax there is the row loop
  counter, which ends at 0 (0x8bae66..0x8bae73). `rt_ret_cdecl(0)` matches.
- Frees and returns: Cancel calls free at 0x8bb08f and returns -9 (0x8bb097). OK calls `set_coach_record` 0x8b0ce0
  (0x8bb0cf), then free (0x8bb0d5), then returns -9 (0x8bb0dd). Nothing allocates between the free and the return, so
  no new block can take the copy's address before the wrapper clears the slot.

Slot 1 set to 0: no leak, and no needed free skipped:
- The Coaches button sets slot 1 with `0x7ff270(1, copy, 0)` (0x8b952b..0x8b9535). 0x7ff270 frees a slot's old value
  only when its flag dword (+0x18) is set (0x7ff31b..0x7ff326).
- The node's close frees a slot's value only when both the value and its flag are non-zero (0x7fcf07..0x7fcf1a).
- With flag 0, the close never freed the copy. OK and Cancel free it themselves. So 0 in the slot loses no free,
  and `free` is never called with the stale pointer.
- The wrapper writes 0 only when the slot still holds the copy (`rd32(at) == copy`), and only after the handler's own
  call freed it.

What a player can no longer see or do: nothing found.
- A draw is skipped only when slot 1 is 0 or not a block in use. Then the panel is closing (-9 was already returned),
  and the original would have drawn from freed memory.
- A panel whose copy is in use runs both wrappers unchanged. The "plain" run of coaches_panel_run.py asserts that no
  "coaches panel" line appears, so the draw wrapper never skips a normal draw.
- RECOMP_COACHES_PANEL=keep and RECOMP_TEST_COACHES_FREED are test switches, not options a player sees.

Same game (Q152): neither wrapper allocates or frees anything. `slot()` calls 0x7ff010, which allocates nothing on
the path taken (a node exists). The author's same-save runs (new game, and --save start.sav, --ref-build main) are
theirs under CLAUDE.md.

Tests: CI does not run coaches_panel_run.py. The native build used by the smoke tests is not in this container, so
the engine runs are the author's (coaches_panel_run all ok, same-save PASS).
CI at 0c49df5c: Native and Web still running at writing.

Notes, not findings:
- The draw-keep check accepts any non-zero exit (coaches_panel_run.py, the last check). The positive "draw" run pins
  the fix, but a stricter draw-keep would also look for the heap's stop line.
- The 2 and 3 December reports, where other code freed the copy while the panel was open, are still covered only by
  the earlier `rt_heap_live` close. If that freed block were reallocated at once, it would read as live, and the draw
  would still write into it. That gap was there before this branch; the triage's freed-by line is what finds it.
