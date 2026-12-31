# Review: claude/table-no-rounds at acfde39b (2026-12-22 04:57 UTC)

Head acfde39b3050366bc3d48a46ab8dded380cf7576, one commit on main 46d47797. Game code, small. No findings.

Run here:
- stage_schedule (ctest): ok. With main's stage_schedule.c it gives 3 FAIL lines (the three cases with an array).
- Not run here (the author's): group_no_rounds_run, group_tables_run, same-save, test_crashguards, start.sav.

Read in the original: 0x492331..0x492460 and 0x492900..0x49297b (the table screen 0x491380).

1. **The jump to 0x492912.**
   - Stack: create_schedule (+0x3c) is called with 4 pushes at 0x492376..0x49237d and no add esp after it (0x492385
     goes on). The callee pops its arguments, so at 0x492383 esp is the same as at 0x492352, where the original jumps to
     0x492912 for a table without fixtures.
   - esi: nothing between 0x492352 and 0x492380 writes it. The hook jumps before "esi = t0", so 0x49291e and 0x492951
     (the scroll place, slot 7) see the same esi as on the original's path.
   - ebx: set at 0x492349, before both paths.
   - edi and ebp: rewritten at 0x492364 and 0x492368, but after 0x492912 they are only popped (0x49296a..0x49296c).
   - The exception state byte at esp + 0x1214 is first set at 0x4923a6, after the hook, so it is unchanged.
   - Nothing is allocated before the hook on this path. The fixture list (0x49241c) and slot 5 (0x492457) come after it.
2. **The array.**
   - It is given back and freed at 0x492415 only on the success path.
   - none() frees a given array once and returns 0, so the jump path, which skips 0x492415, does not free it twice.
   - After a good copy the old array is freed in rt_stage_schedule as before, and the copy is freed at 0x492415.
   - A count above 0 with an array returns at once, as before.
3. **Later readers.** Slot 5 is left as the original leaves it for any table of more than 8 clubs: the same path, with no
   new state. So the readers 0x496e51 and 0x4985ef, scrolling, clicks, a second visit, and going from a group with rounds
   to one without and back see what they see for a big table. I did not open them in a game; the author's run drew all 37
   tables, 4 of them with no rounds.
4. **Unwinding.** When rt_unwinding is set after the malloc, the hook's RT_AFTER_CALL (rt.h:296) returns before the
   "if (!t0) goto", so a frame being unwound does not jump. The given array is then not freed, the same as before the
   change.
5. **A group with rounds** takes the same path as before. What can a player no longer see or do? Nothing. A group with no
   rounds at all now shows its standings with no fixtures under them, where before the screen crashed or showed dates
   from any memory.
