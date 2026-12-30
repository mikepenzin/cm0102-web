/* Rule option "Basque clubs sign any player" (RULE_BASQUE_ANY_PLAYER, docs/research/2026-12-22-patch-rules-small.md).
 *
 * database_is_basque_club 0x53d7f0, cdecl (club), has three callers. TRANSFER_MANAGER::can_club_bid_for_player 0x8ce990
 * (0x8ceba5) refuses a player who is foreign to the Basque Country (code 0x19): there the option answers 0. The
 * transfer budget (0x5975d2) and the Basque button of the player search (0x81489f) keep the original's answer. */
#include "win.h"
#include "rules.h"

void o_0053d7f0(void);
RT_WRAP(0053d7f0, is_basque_club)
{
    if (rd32(g_mem, cpu.esp) == 0x8cebaau && rule_on(RULE_BASQUE_ANY_PLAYER)) {
        rt_ret_cdecl(0);
        return;
    }
    o_0053d7f0();
}
