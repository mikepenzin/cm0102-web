/* No complaint about the asking price (option no_price_complaints, off by default).
 *
 * game_daily_staff_update 0x5ce2d0 judges a player's asking price (staff +0x52) at 0x5d0e27..0x5d10df when he is
 * unsettled: he wants to leave (0x866f60), his happiness (contract +0x44) is below -25, or he complains already. A price
 * above 250,000 and above a limit made from his value, his grievances, his ambition, loyalty, age and squad status sets
 * the flag 8 of "Club Unhappiness" (contract +0x40) at 0x5d10da, by a chance of 1 in temperament + 5 each time he is
 * looked at: "Thinks the clubs valuation of him is unrealistic" on his profile. No other code sets that flag.
 *
 * With the option on, a player of a club a human manages never gets the flag, and one who has it loses it the next time
 * he is looked at. What the flag leads to (a transfer request at 0x867637, a lower price at 0x4d3f38) does not come from
 * the price any more; every other complaint stays, and so does a transfer request already made. A computer's club keeps
 * the original's rule. tools/recomp/price_complaints.py; docs/research/2026-12-23-asking-price.md. */
#include "win.h"
#include "options.h"

#include <stdio.h>

#define HUMAN_CLUB 0x600a50u    /* human_manager_is_human_club, cdecl (club, ignore_holiday, quick, manager, any) */
#define CLUB_FLAGS 0x40u        /* contract: "Club Unhappiness" (get_flags 0x8676f0, clear_flags 0x8676d0) */
#define FLAG_VALUATION 8u       /* its bit for the asking price (0x5d10d6) */

/* 1 when the player keeps quiet about his price: the option on and his club managed by a human, also one on holiday
 * (ignore_holiday 1, as 0x4c7f82 asks before it touches the price). A complaint he has is taken back then. */
uint32_t rt_no_price_complaints(uint32_t club, uint32_t contract)
{
    if (!club || !options_bool(OPT_NO_PRICE_COMPLAINTS))
        return 0;
    uint32_t args[5] = {club, 1, 1, 0, 0};
    Cpu saved = cpu;
    uint32_t human = rt_callback(HUMAN_CLUB, 5, args);
    cpu = saved;
    if (!human)
        return 0;
    uint32_t flags = rd32(g_mem, contract + CLUB_FLAGS);
    if (flags & FLAG_VALUATION)
        wr32(g_mem, contract + CLUB_FLAGS, flags & ~FLAG_VALUATION);
    fprintf(stderr, "recomp: price complaint of staff %u %s\n", rd32(g_mem, contract),
            flags & FLAG_VALUATION ? "taken back" : "not made");
    return 1;
}
