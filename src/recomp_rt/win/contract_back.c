/* Contract Back (option contract_back, off by default): a player you are buying keeps Offer Contract in his Action menu
 * while his answer to your contract is still to come. docs/specs/2026-12-18-contract-back.md;
 * tools/recomp/contract_back.py.
 *
 * staff_screens_build_profile_screen 0x870700 adds Offer Contract (item 0xc) for the human's bid only while the bid is
 * accepted (state +0x2c 5, 0x872173). The contract offer moves it to 7 (TRANSFER_MANAGER::note_terms_offered_to_main_player
 * 0x8c1f80, from add_contract_offer 0x4cc7c4), and the item is gone. With the option on, rt_contract_back also lets
 * state 7 through while the offer is pending: the offer for the bid's player (+0xc) and the human's club, in neither
 * state 1 nor 4, as the Offer Contract screen tests it for its Cancel button (0x4dff53..0x4dff6d). The item then opens
 * the original's screens (0x4dd0f0), which fill in the pending offer (0x4ded0f) and update it (0x4cc490).
 *
 * The offer is found as CONTRACT_MANAGER::find_contract_offer 0x4cc9e0 finds it, without its write: that function
 * resets the list's cursor (+0xa, 0x4cc9ef) and walks with LLIST::get_next 0x68d1b0. Here the list (contract manager
 * +0x34) is read from its head (+2) along each node's next (+6), and nothing is written. With the option off nothing
 * is read at all. */
#include "win.h"
#include "options.h"

#include <stdio.h>

#define CONTRACT_MANAGER 0xae1050u   /* the CONTRACT_MANAGER pointer (ecx of 0x4cc9e0 at 0x4ded08) */
#define OFFER_LIST 0x34u             /* its LLIST* of contract offers (0x4cc9e5) */
#define LIST_HEAD 2u                 /* LLIST: first node (0x4cc9ec) */
#define NODE_NEXT 6u                 /* node: next node (0x68d1b9); +0 is the item */
#define OFFER_STAFF 0u               /* contract offer: staff id (0x4cca06) */
#define OFFER_CLUB 4u                /* contract offer: club id (0x4cca0a) */
#define OFFER_WAGE 0xcu              /* contract offer: the weekly wage (+8 is the signing-on fee, kept under the
                                      * board's limit at 0x4dee49) */
#define OFFER_STATE 0x50u            /* contract offer: 1 and 4 answered (0x4dff60) */
#define BID_STAFF 0xcu               /* transfer offer: the main player's staff id (0x4e52da) */
#define BID_STATE 0x2cu              /* transfer offer: 5 accepted, 7 terms offered (0x872173, 0x8c2040) */
#define MANAGERS 0xb74c26u           /* screen manager rows of 0x300 bytes: the human manager of each (0x4dec41) */
#define CURRENT 0xb77c7au            /* int16: the row of the human playing now */
#define MANAGER_CLUB 0x39u           /* staff record: his club (0x4dec47) */

/* The first offer for the player and club, as 0x4cc9e0 finds it; *count gets how many there are (one: add_contract_offer
 * 0x4cc490 updates the entry it finds). */
static uint32_t pending_offer(uint32_t staff_id, uint32_t club_id, uint32_t *count)
{
    uint32_t list = rd32(g_mem, rd32(g_mem, CONTRACT_MANAGER) + OFFER_LIST), first = 0;
    *count = 0;
    if (!list)
        return 0;
    for (uint32_t node = rd32(g_mem, list + LIST_HEAD); node; node = rd32(g_mem, node + NODE_NEXT)) {
        uint32_t offer = rd32(g_mem, node);
        if (offer && rd32(g_mem, offer + OFFER_STAFF) == staff_id && rd32(g_mem, offer + OFFER_CLUB) == club_id) {
            if (!first)
                first = offer;
            ++*count;
        }
    }
    return first;
}

uint32_t rt_contract_back(uint32_t bid)
{
    if (!options_bool(OPT_CONTRACT_BACK) || rd8(g_mem, bid + BID_STATE) != 7)
        return 0;
    uint32_t manager = rd32(g_mem, MANAGERS + 0x300u * (uint32_t)(int32_t)(int16_t)rd16(g_mem, CURRENT));
    uint32_t club = manager ? rd32(g_mem, manager + MANAGER_CLUB) : 0;
    uint32_t count = 0;
    uint32_t offer = club ? pending_offer(rd32(g_mem, bid + BID_STAFF), rd32(g_mem, club), &count) : 0;
    uint32_t state = offer ? rd8(g_mem, offer + OFFER_STATE) : 0;
    int open = offer && state != 1 && state != 4;
    fprintf(stderr, "recomp: contract back: %s (offer state %u, wage %u, offers %u)\n", open ? "offer contract" : "answered",
            state, offer ? rd32(g_mem, offer + OFFER_WAGE) : 0u, count);
    return open ? 1u : 0u;
}
