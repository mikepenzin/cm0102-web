/* Rule option "Loans can be ended at any time" (RULE_LOANS_END_ANY_TIME, docs/research/2026-12-22-patch-rules-small.md).
 *
 * TRANSFER_MANAGER::can_end_loan 0x8d0530, thiscall (club, player, message, date, flag), ret 0x14, asks the rules of
 * the nation when both clubs are of it. The base rules say yes (0x40a610). France and Ireland want an open window
 * (0x5c1ed0, 0x63c530), Finland (0x5a9ba0) and Italy (0x6618f0) have months, Germany (0x5e0210) waits for the end.
 * With the option on the answer is yes everywhere, for a player sent back, for a recall and for computer's clubs. */
#include "win.h"
#include "rules.h"

void o_008d0530(void);
RT_WRAP(008d0530, can_end_loan)
{
    if (rule_on(RULE_LOANS_END_ANY_TIME)) {
        rt_ret_stdcall(1, 5);
        return;
    }
    o_008d0530();
}
