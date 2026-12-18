"""Contract Back (option contract_back, src/recomp_rt/win/contract_back.c; docs/specs/2026-12-18-contract-back.md).

staff_screens_build_profile_screen 0x870700 adds Offer Contract (item 0xc, the bid's slot as its data) to the Action
menu of a player the human bids for only while the bid (ecx, from the slot at 0x872171) is accepted: state +0x2c 5 at
0x872173, else the jump at 0x872177 leaves it out. The contract offer moves the bid to 7 (0x8c1f80), so after it only
Withdraw Transfer Bid is left. With the option on, a bid in state 7 whose contract offer still waits for the player's
answer keeps the item; the rest of the original's test (no future transfer, 0x87218a) is unchanged."""

INSNS = {
    0x872177: ("jne 0x87227e", "if (!cc_e(F) && !rt_contract_back(ecx)) goto L_87227e;"),
}
