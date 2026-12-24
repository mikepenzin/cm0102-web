/* The squad status of a computer club's player on his profile (option any_squad_status, off by default).
 *
 * The Contract tab of a profile (0x87cd90) has the row "Squad Status" for a player of a club that the manager in turn
 * controls: human_manager_current_controls_club at 0x87d333, je 0x87d474 at 0x87d33d. The status is the high half of byte
 * +0x4f of his contract; computer clubs keep one for their players too, which Shortlist_Manager::assess_club_squad 0x83cb40
 * sets for the whole squad at the start of a game (0x83a227) and again every few weeks (0x83a730 from 0x5cdd15).
 *
 * With the option on the jump is not taken when that status says something, and the original's own code draws the row, in
 * its own words, as plain text (0x87d46b). It says nothing, and no row shows, when it is 0 (a human's club, 0x83d2c4, or a
 * former one) or when the club was never assessed: 0x83cc68..0x83ccc5 passes over small clubs of leagues that do not run,
 * and their players all keep the 2, First Team, that generate_initial_contract gives everyone (0x85e9c1). An assessed club
 * is known by the index in the first of its 40 shortlist slots (+0x23): 0xff until the first assessment (0x83b082), as
 * the original asks at 0x83cbb4; a save keeps it (0x83b5cd). An assessment passes over a player who has agreed a move to
 * another club (0x83d261), so his 2 may be that first one too, and no row shows. Nor does it for a 2 in the contract that a
 * player was created with: player_regen_sign_for_club 0x7a6f10 corrects the first 2 for a human's club only (0x7a708e), and
 * nothing in the game tells whether his club has assessed him since. On loan, the contract of the tab is the
 * lender's (0x4cf5a0), and so is the status; the lines of the loan follow it (0x87d47b). The club of another human manager
 * shows nothing: that is that manager's own choice, or 0. A tab with more rows than it
 * has room for scrolls, as the original's does. tools/recomp/any_squad_status.py;
 * docs/research/2026-12-23-squad-status-and-facilities.md. */
#include "win.h"
#include "options.h"
#include "own_screen.h"
#include "squad_facilities.h"

#include <stdio.h>

#define HUMAN_CLUB 0x600a50u        /* human_manager_is_human_club, cdecl (club, ignore_holiday, quick, manager, any) */
#define FUTURE_TRANSFER 0x8cca10u   /* TRANSFER_MANAGER::get_future_transfer, thiscall (staff, 0) */
#define STAFF 0xae23bcu             /* the staff, 0x6e bytes each */
#define CLUBS 0xae23b4u             /* the clubs, 0x245 bytes each */
#define CLUB_SIZE 0x245u
#define CONTRACT_CLUB 4u            /* s32: the club's id */
#define CONTRACT_START 0x25u         /* Date; the end is at +0x2d */
#define CONTRACT_END 0x2du
#define CONTRACT_STATUS 0x4fu       /* the high half: 0 none, 1 Key .. 7 Not Needed (0x867ef0) */
#define TRANSFER_MANAGER 0xde1f54u
#define SHORTLISTS 0x856u           /* TRANSFER_MANAGER: its Shortlist_Manager (0x83b370 saves it) */
#define CLUB_ENTRIES 0xdcu          /* Shortlist_Manager: 9 bytes a club, first a pointer to its 40 slots */
#define SLOT_INDEX 0x23u

static int assessed(int32_t club)
{
    uint32_t shortlists = rd32(g_mem, rd32(g_mem, TRANSFER_MANAGER) + SHORTLISTS);
    uint32_t entries = shortlists ? rd32(g_mem, shortlists + CLUB_ENTRIES) : 0;
    uint32_t slots = entries ? rd32(g_mem, entries + (uint32_t)club * 9u) : 0;
    return slots && rd8(g_mem, slots + SLOT_INDEX) != 0xff;
}

/* The test at 0x87d33d. own: his club is the manager's own, and the original's row shows. contract: the one the tab draws.
 * 1 when the row shows. */
uint32_t rt_any_squad_status(uint32_t own, uint32_t contract)
{
    if (own) return 1;
    if (!contract || !options_bool(OPT_ANY_SQUAD_STATUS) || !own_screen()) return 0;
    int32_t club = (int32_t)rd32(g_mem, contract + CONTRACT_CLUB);
    int status = rd8(g_mem, contract + CONTRACT_STATUS) >> 4;
    if (club < 0 || !squad_status_says(status, assessed(club), 0)) return 0;
    uint32_t args[5] = {rd32(g_mem, CLUBS) + (uint32_t)club * CLUB_SIZE, 1, 1, 0, 0};
    Cpu saved = cpu;
    uint32_t hidden = rt_callback(HUMAN_CLUB, 5, args);
    cpu = saved;
    if (!hidden && status == FIRST_TEAM) {
        uint32_t player[2] = {rd32(g_mem, STAFF) + rd32(g_mem, contract) * 0x6eu, 0};
        cpu.ecx = rd32(g_mem, TRANSFER_MANAGER);
        int first = rt_callback(FUTURE_TRANSFER, 2, player) != 0 ||
                    created_contract(rd32(g_mem, contract + CONTRACT_START), rd32(g_mem, contract + CONTRACT_END));
        hidden = !squad_status_says(status, 1, first);
        cpu = saved;
    }
    if (hidden) return 0;
    fprintf(stderr, "recomp: squad status %d of staff %u of club %d\n", status, rd32(g_mem, contract), club);
    return 1;
}
