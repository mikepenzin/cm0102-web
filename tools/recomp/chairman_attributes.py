"""A chairman's attributes on his profile (src/recomp_rt/win/chairman_attributes.c).

The Profile tab 0x87a510 draws its chairman part 0x87b12c..0x87b844 for a staff member with a non-player record
(+0x69, 0x87b0fc), bit 0x40 of byte +0xb of his row in the per-staff table [0xae2d0c] (0x87b117, je 0x87b844 at
0x87b11c) and job 1, Chairman (0x87b122). Only the debug file player_setup.cfg (keyword ARSE, 0x7a3be6..0x7a3c1c) sets
that bit; a game's creation clears it (0x4c7675). With the option chairman_attributes on, 0x87b11c does not jump, so
every chairman's lines show; the other two tests stay. docs/research/2026-12-04-jobs-and-chairman-options.md.
"""

INSNS = {
    0x87B11C: ("je 0x87b844", "if (!rt_chairman_attributes() && cc_e(F)) goto L_87b844;"),
}
