"""The schedule of a group on the table screen (docs/research/2026-12-21-memory-crashes.md).

comp_screens_draw_league_table_tab 0x491380 shows the matches under a table of 8 clubs or fewer that play each other
more than 0 times (0x491b12, 0x491b21), from the first to the last round of the stage: it asks the competition's
create_schedule (vtable +0x3c, the call at 0x492380) for the stage's rounds and reads the first (0x492385) and the
last (0x4923d3, count * 0x41 - 0x41 behind it) with no test. The classes know the stages of their own form only; for a
group that the season code added they give 0 and leave the count on the stack as it was, so the read of the last
round went to any address: "memory access out of bounds" in the browser. rt_stage_schedule (stage_schedule.c) then
gives the rounds that the group itself holds. The object is in edi, the stage in ebp, the count at esp + 0x56.

With no rounds it gives 0, and the screen goes on at 0x492912, where the original goes for a table without fixtures
(0x492350..0x492352, the flag at esp + 0x58 set to 0 at 0x491bc4 for a table of more than 8 clubs and others). The state
is the same there: the call's arguments are off the stack; esi is still the table's widget (0x491c36), which 0x492912
gives its scroll place and keeps in slot 7; the exception state is still -1 (0x49165c); nothing is allocated yet (the
fixture list at 0x492424, slot 5 at 0x492457, comes later), and edi, ebp and ebx are not read again (0x49296a). The
table's own height was set for its rows (0x491b9b), so the place of the fixtures stays empty.
"""

INSNS = {
    0x492383: ("mov esi, eax", "SYNC(); t0 = rt_stage_schedule(edi, ebp, eax, esp + 0x56u); LOAD(); RT_AFTER_CALL(); "
               "if (!t0) goto L_492912; esi = t0;"),
}
