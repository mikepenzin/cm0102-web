"""The reason "he is on loan" in the dialog that refuses a bid, with the option no_bids_on_loan
(src/recomp_rt/win/loan_bids.c; docs/research/2026-12-30-no-bids-on-loan.md).

transfer_screens_build_cannot_sign_dialog 0x8f0f90 compares the reason (di) with each it knows, from 0x8f10b2 on, writes the
sentence to 0xde1f64 and draws it at 0x8f162c. One it does not know reaches the drawing with no sentence written. The first
jump, for a reason that is not 7, lets the runtime write ours: ebp is the player, esp+0x84 his name (0x8f1030). Every reason of
the original's goes on as before.
"""

INSNS = {
    0x8F10BA: ("jne 0x8f10db", "if (!cc_e(F)) { SYNC(); rt_loan_bid_reason(edi, ebp, esp + 0x84u); RT_AFTER_CALL(); goto L_8f10db; }"),
}
