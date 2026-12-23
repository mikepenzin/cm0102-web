"""A player's complaint about his asking price, left out with the option no_price_complaints
(src/recomp_rt/win/price_complaints.c; docs/research/2026-12-23-asking-price.md).

game_daily_staff_update 0x5ce2d0, the block 0x5d0e27..0x5d10df: esi is the contract, ebp the staff row, [esp+0x1c] his
club, ebx the most he accepts. The jump at 0x5d108e parts a player who complains already (flag 8 of contract +0x40) from
one who does not. The one who does not draws 1 in temperament + 5 at 0x5d10ca, and the jump at 0x5d10d4 lets the draw 0
through to set_flags(8) at 0x5d10da, the only place that sets that flag.

With the option on and a human's club, both end at 0x5d10e5, the block's end: at 0x5d108e the complaint is taken back
first, at 0x5d10d4 it is not made. The draw at 0x5d10ca is made as before, so a player who would not have complained
that day leaves the random numbers as they were. With the option off both jumps are the original's.
"""

INSNS = {
    0x5D108E: ("je 0x5d10b7", "if (cc_e(F)) goto L_5d10b7; SYNC(); t0 = rt_no_price_complaints(R32(esp + 0x1cu), esi); "
               "RT_AFTER_CALL(); if (t0) goto L_5d10e5;"),
    0x5D10D4: ("jne 0x5d10e5", "if (!cc_e(F)) goto L_5d10e5; SYNC(); t0 = rt_no_price_complaints(R32(esp + 0x1cu), esi); "
               "RT_AFTER_CALL(); if (t0) goto L_5d10e5;"),
}
