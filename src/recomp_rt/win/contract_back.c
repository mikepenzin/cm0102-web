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

/* The squad status (docs/specs/2026-12-18-contract-back-status.md; tools/recomp/contract_back.py). The talks record of a
 * player, a manager and his club (CONTRACT_MANAGER +0x28, 0x15 bytes each, +0x2c of them; written by add_talks_record
 * 0x4c9f60 at 0x4ca11e..0x4ca191) holds the squad status first set in the talks (+0x14) and the day it was set (+0xc).
 * contract_screens_offer_contract_to_staff 0x4dd0f0 locks the talks to it (0x4dd265..0x4dd2c8, 0x4dda2b..0x4dda52):
 * the player who said he has no interest as a squad rotation player can only be offered that status again.
 *
 * fairedinkum's AllowInstantSquadStatusBiddingReset (CM0102Patcher, Misc Patches) lifts it with two bytes, 74 -> EB at
 * 0x4dd265 and 0x4dda31, for every talk. Here, with the option on and while no contract offer of the human's club waits
 * for the player's answer, the record is left out at 0x4dd265 (as when there is none: nothing for 0x4dda31 to lock
 * either) and Set Role At Club opens with every status; the status set there is then written into the record. While an
 * offer waits for his answer, the original's lock stays, on the status of that offer. With the option off nothing is
 * read or written. */
#define TALKS 0x28u                  /* CONTRACT_MANAGER: the talks records (0x4ca2af) */
#define TALKS_COUNT 0x2cu            /* and how many (0x4ca2de) */
#define TALK_SIZE 0x15u              /* each (0x4ca2c6) */
#define TALK_STAFF 0u                /* the player's id (0x4ca11e) */
#define TALK_CLUB 4u                 /* the club's id (0x4ca135) */
#define TALK_MANAGER 8u              /* the manager's id (0x4ca191) */
#define TALK_DATE 0xcu               /* the day the status was set, 8 bytes as Date (0x4ca150, copied by 0x417c10) */
#define TALK_STATUS 0x14u            /* the squad status (0x4ca179) */
#define TODAY 0xae2c90u              /* the game's date (compared at 0x4dd272) */

/* The club of the human manager playing now, or 0; *manager gets his record. */
static uint32_t human_club(uint32_t *manager)
{
    *manager = rd32(g_mem, MANAGERS + 0x300u * (uint32_t)(int32_t)(int16_t)rd16(g_mem, CURRENT));
    return *manager ? rd32(g_mem, *manager + MANAGER_CLUB) : 0;
}

/* 1 when the talks with a player are open to a new squad status: the option on and no offer of the human's club waiting
 * for his answer (as rt_contract_back: an offer in neither state 1 nor 4). The original's lock then stays, on the status
 * of that offer, and Contract Back's first part (the offer filled in) is unchanged. */
static int status_open(uint32_t staff, uint32_t club)
{
    if (!staff || !club)
        return 0;
    uint32_t count = 0, offer = pending_offer(rd32(g_mem, staff), rd32(g_mem, club), &count);
    uint32_t state = offer ? rd8(g_mem, offer + OFFER_STATE) : 0;
    return !offer || state == 1 || state == 4;
}

uint32_t rt_contract_back_status(uint32_t staff)
{
    if (!options_bool(OPT_CONTRACT_BACK))
        return 0;
    uint32_t manager, club = human_club(&manager);
    if (!status_open(staff, club))
        return 0;
    fprintf(stderr, "recomp: contract back: squad status open again\n");
    return 1;
}

void rt_contract_back_status_set(uint32_t staff, uint32_t status)
{
    if (!options_bool(OPT_CONTRACT_BACK))
        return;
    uint32_t manager, club = human_club(&manager);
    if (!manager || !status_open(staff, club))
        return;
    uint32_t cm = rd32(g_mem, CONTRACT_MANAGER), talks = rd32(g_mem, cm + TALKS), n = rd32(g_mem, cm + TALKS_COUNT);
    for (uint32_t i = 0; talks && i < n; ++i) {
        uint32_t t = talks + TALK_SIZE * i;
        if (rd32(g_mem, t + TALK_STAFF) == rd32(g_mem, staff) && rd32(g_mem, t + TALK_CLUB) == rd32(g_mem, club) &&
            rd32(g_mem, t + TALK_MANAGER) == rd32(g_mem, manager)) {
            wr8(g_mem, t + TALK_STATUS, (uint8_t)status);
            wr32(g_mem, t + TALK_DATE, rd32(g_mem, TODAY));
            wr32(g_mem, t + TALK_DATE + 4u, rd32(g_mem, TODAY + 4u));
            fprintf(stderr, "recomp: contract back: squad status set %u\n", status & 0xffu);
            return;
        }
    }
}
