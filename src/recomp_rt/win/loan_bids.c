/* No bids for players on loan (option no_bids_on_loan, off by default; docs/research/2026-12-30-no-bids-on-loan.md).
 *
 * The original lets any club buy a player who is out on loan. TRANSFER_MANAGER::can_club_bid_for_player 0x8ce990, thiscall
 * (player, club, short *reason, ignore_open), ret 0x10, answers for people (Approach To Buy 0x889284, Approach To Sign
 * 0x8891fd, the same two of Compare Players) and for the computer's clubs (their shortlists 0x840601, 0x842fed, 0x843956,
 * their bids 0x84a31f, the papers' rumours 0x754baa) and asks nothing about a loan. With the option on its yes becomes a no
 * with a reason of ours while the player has a loan contract (get_loan_contract 0x4cf6d0: row +4 of his 79 bytes at
 * [0xae2d0c]), for every club: the one he plays for too. The original's code runs first, so its own reasons and what it
 * clears on the way stay. The loan over, for whatever reason, the row is gone and so is the no.
 *
 * What stays open:
 * - A free transfer at the end of his contract: get_expiry_band 0x867d30 is not 0 (the last six months, or a contract with
 *   no fixed term) and his club's country lets him go free (0x8d0a70). That is when the original offers Approach To Sign
 *   for it (0x87291c, 0x872a43). A bid with money is still a no then: at 0x8e9350, which opens the bid screen, and for a
 *   computer's club at build_bid 0x8e5d60, whose offer has +0x2f set when it is a contract and not a bid (0x84b6f0).
 * - Bids and deals from before the loan: 0x8ce990 is asked for new ones only. The bid screen opens for such a bid (its
 *   news, Re-Negotiate 0x8f1c04), and not for one that is closed (transfer_offer_is_closed 0x8d0d90).
 *
 * The refusal is the original's dialog (0x8f0e40, drawn by 0x8f0f90) with the original's own sentence 0xa179c8, "... is
 * currently on loan to ...", so it is there in every language of the game. Nothing goes into the save. */
#include "win.h"
#include "options.h"

#include <stdio.h>

#define CLUBS 0xae23b4u
#define STAFF_STATE 0xae2d0cu       /* 79 bytes a person: +0 the row of his contract, +4 of his loan's, -1 none */
#define STAFF_COUNT 0xae2364u
#define CONTRACTS 0xae1050u
#define TRANSFERS 0xde1f54u
#define SCRATCH_TEXT 0xde1f64u      /* the dialog's line, drawn at 0x8f162c */
#define GET_CONTRACT 0x4cf5a0u      /* thiscall (player) */
#define EXPIRY_BAND 0x867d30u       /* thiscall on a contract, al: 0 it does not end soon */
#define USES_BOSMAN 0x8d0a70u       /* thiscall (player): his club's country has free transfers */
#define OFFER_CLOSED 0x8d0d90u      /* stdcall (offer) */
#define CANNOT_SIGN 0x8f0e40u       /* cdecl (player, club, reason, 0 buy|1 loan|2 trial|3 sign) */
#define SPRINTF 0x66f4e0u           /* cdecl, langlib_sprintf */
#define ON_LOAN_TO 0xa179c8u        /* "<%s - player> is currently on loan to {}<%s - Club Name(e.g.Hearts)>{}." */
#define AFTER_AI_BID 0x84a713u      /* the return address of make_club_bids' build_bid */
#define PLAYS_FOR 0x39u             /* staff: the club he plays for, on loan the one that has him */
#define REASON_ON_LOAN 0x60u        /* no reason of the original's (0x8f10b2 on); 9 would let a computer's club bid (0x84a328) */

static int on_loan(uint32_t player)
{
    if (!player || !options_bool(OPT_NO_BIDS_ON_LOAN)) return 0;
    uint32_t id = rd32(g_mem, player);
    return id < rd32(g_mem, STAFF_COUNT) && (int32_t)rd32(g_mem, rd32(g_mem, STAFF_STATE) + id * 79u + 4u) >= 0;
}

/* A function of the game with the registers put back. */
static uint32_t ask(uint32_t fn, uint32_t self, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, n, args);
    if (!rt_unwinding) cpu = saved;
    return r;
}

/* 1 when he may sign for another club for the end of his contract. */
static int leaves_free(uint32_t player)
{
    uint32_t contract = ask(GET_CONTRACT, rd32(g_mem, CONTRACTS), 1, &player);
    if (rt_unwinding || !contract || !(ask(EXPIRY_BAND, contract, 0, NULL) & 0xffu) || rt_unwinding) return 0;
    return ask(USES_BOSMAN, rd32(g_mem, TRANSFERS), 1, &player) != 0;
}

void o_008ce990(void);
RT_WRAP(008ce990, can_club_bid_for_player)
{
    uint32_t player = rt_arg(0), reason = rt_arg(2);
    o_008ce990();
    if (rt_unwinding || !cpu.eax || !on_loan(player)) return;
    int free_transfer = leaves_free(player);
    if (rt_unwinding || free_transfer) return;
    if (reason) wr16(g_mem, reason, REASON_ON_LOAN);
    cpu.eax = 0;
}

/* A computer's club: only the contract of a free transfer goes on, no bid with money. */
void o_008e5d60(void);
RT_WRAP(008e5d60, build_bid)
{
    uint32_t offer = cpu.ecx, player = rt_arg(0), from = rd32(g_mem, cpu.esp);
    o_008e5d60();
    if (rt_unwinding || from != AFTER_AI_BID || !cpu.eax || g_mem[offer + 0x2f]) return;
    if (on_loan(player)) cpu.eax = 0;
}

/* transfer_screens_open_bid_screen_for_player, cdecl (player, his open offer's slot or 0). */
void o_008e9350(void);
RT_WRAP(008e9350, open_bid_screen)
{
    uint32_t player = rt_arg(0), slot = rt_arg(1), offer = slot ? rd32(g_mem, slot) : 0;
    if (on_loan(player)) {
        int closed = !offer || ask(OFFER_CLOSED, 0, 1, &offer);
        if (rt_unwinding) return;
        if (closed) {
            uint32_t manager = rd32(g_mem, 0xb74c26u + (uint32_t)(int16_t)rd16(g_mem, 0xb77c7au) * 0x300u);
            uint32_t args[4] = {player, rd32(g_mem, manager + PLAYS_FOR), REASON_ON_LOAN, 0};
            ask(CANNOT_SIGN, 0, 4, args);
            if (rt_unwinding) return;
            rt_ret_cdecl(0);
            return;
        }
    }
    o_008e9350();
}

/* The dialog's reason (tools/recomp/loan_bids.py, at 0x8f10ba): ours gets its sentence; the name is the dialog's own. */
void rt_loan_bid_reason(uint32_t reason, uint32_t player, uint32_t name)
{
    uint32_t club = rd32(g_mem, player + PLAYS_FOR);
    if ((reason & 0xffffu) != REASON_ON_LOAN || !club) return;
    uint32_t form = (uint32_t)(int32_t)(int8_t)g_mem[club + 0x52];
    uint32_t args[6] = {SCRATCH_TEXT, ON_LOAN_TO, form, form, name, club + 0x38};
    ask(SPRINTF, 0, 6, args);
    if (rt_unwinding) return;
    fprintf(stderr, "recomp: no bid for player %u, he is on loan\n", rd32(g_mem, player));
}
