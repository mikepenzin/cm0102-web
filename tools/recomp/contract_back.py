"""Contract Back (option contract_back, src/recomp_rt/win/contract_back.c; docs/specs/2026-12-18-contract-back.md,
docs/specs/2026-12-18-contract-back-status.md).

staff_screens_build_profile_screen 0x870700 adds Offer Contract (item 0xc, the bid's slot as its data) to the Action
menu of a player the human bids for only while the bid (ecx, from the slot at 0x872171) is accepted: state +0x2c 5 at
0x872173, else the jump at 0x872177 leaves it out. The contract offer moves the bid to 7 (0x8c1f80), so after it only
Withdraw Transfer Bid is left. With the option on, a bid in state 7 whose contract offer still waits for the player's
answer keeps the item; the rest of the original's test (no future transfer, 0x87218a) is unchanged.

The squad status (the second part, 18 December 2026). contract_screens_offer_contract_to_staff 0x4dd0f0 reads the talks
record of the player, the manager and his club (CONTRACT_MANAGER::find_talks_record 0x4ca2a0, call 0x4dd258, into edi
and [esp+0x24]): with one, the squad status chosen first is locked (straight to the Offer Contract screen on the same
day, 0x4dd267..0x4dd2c8; else Set Role At Club with only that status to pick, 0x4dda2b..0x4dda52). fairedinkum's
AllowInstantSquadStatusBiddingReset makes the je at 0x4dd265 and at 0x4dda31 a jmp (74 -> EB). With the option on and no
contract offer of the human's club waiting for the player's answer, the record is left out (edi and [esp+0x24] 0), as
when there is none: Set Role At Club opens with every status. The Set button of
that screen (0x4de14a, CONTRACT_MANAGER::add_talks_record 0x4c9f60, which keeps an existing record as it is) is
followed by rt_contract_back_status_set, which writes the status just chosen into the record, so the lock that follows
an offer is on the status offered."""

INSNS = {
    0x872177: ("jne 0x87227e", "if (!cc_e(F) && !rt_contract_back(ecx)) goto L_87227e;"),
    0x4DD265: ("je 0x4dd2c9", "if (cc_e(F)) goto L_4dd2c9; "
               "if (rt_contract_back_status(esi)) { edi = 0; W32(esp + 0x24u, 0u); goto L_4dd2c9; }"),
    # After the call of 0x4c9f60 and the push of 7: edi the staff, ebx the status (its low byte, 0x4de126).
    0x4DE151: ("mov ecx, 0xb74450", "rt_contract_back_status_set(edi, ebx); ecx = 0xb74450u;"),
}
