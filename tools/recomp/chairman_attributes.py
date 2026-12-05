"""A chairman's attributes on his profile (src/recomp_rt/win/chairman_attributes.c).

The Profile tab 0x87a510 draws its chairman part 0x87b12c..0x87b844 for a staff member with a non-player record
(+0x69, 0x87b0fc), bit 0x40 of byte +0xb of his row in the per-staff table [0xae2d0c] (0x87b117, je 0x87b844 at
0x87b11c) and job 1, Chairman (0x87b122). Only the debug file player_setup.cfg (keyword ARSE, 0x7a3be6..0x7a3c1c) sets
that bit; a game's creation clears it (0x4c7675). With the option chairman_attributes on, 0x87b11c does not jump, so
every chairman's lines show; the other two tests stay.

The same bit makes a chairman's name a link on the club screen's Finances & Info tab, General Info view
(club_screen_draw_info_tab 0x460590, the Non-Playing Staff rows 0x461760..0x461934): a staff member with job 1
(0x4617a6) and without bit 0x40 (0x4617bf, jne 0x46185e at 0x4617c4) gets a plain label (0x804100 at 0x4617ff or
0x46184e); every other one gets a button with the profile action (0x8040a0 with id 0x7dc at 0x461898, 0x7d7 at
0x4618ed). With the option on, 0x4617c4 jumps for a chairman too, so his name opens his profile.
docs/research/2026-12-04-jobs-and-chairman-options.md.
"""

INSNS = {
    0x87B11C: ("je 0x87b844", "if (!rt_chairman_attributes() && cc_e(F)) goto L_87b844;"),
    0x4617C4: ("jne 0x46185e", "if (rt_chairman_attributes() || !cc_e(F)) goto L_46185e;"),
}
