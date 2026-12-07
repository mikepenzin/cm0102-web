/* The board's "offer unrealistic" veto (option board_allows_any_fee, off by default), as the DontRejectOffersV2 patch of
 * the CM0102 Patcher community. TRANSFER_MANAGER::check_board_veto 0x8cdb80 returns 1 at 0x8cdc55 when the board of a
 * human's club finds a fee unrealistic (reason 0x17); with the option on it returns 0 and the deal goes on. The board's
 * confidence drops as before (0x696b10). tools/recomp/board_veto.py; docs/research/2026-12-05-board-veto.md.
 * Each time the game reaches the branch the log says whether the veto stands: the check of the option reads it.
 * Since 0.8.1 the Bosman Edition's rule option fewer_rejections (RULE_FEWER_REJECTIONS, a rule of each game) lifts the
 * same veto at the same instruction (tools/recomp/rule_transfers.py): the veto is lifted when either is on. */
#include "win.h"
#include "options.h"
#include "rules.h"

#include <stdio.h>

uint32_t rt_board_veto_unrealistic(void)
{
    int lifted = rule_on(RULE_FEWER_REJECTIONS) || options_bool(OPT_BOARD_ALLOWS_ANY_FEE);
    fprintf(stderr, "recomp: board veto, offer unrealistic: %s\n", lifted ? "lifted" : "stands");
    return lifted ? 0u : 1u;
}
