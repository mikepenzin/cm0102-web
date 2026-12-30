/* Rule option "No foreign player limits" (foreign_limits.c): the calls it acts on, without game memory. */
#ifndef RECOMP_FOREIGN_LIMITS_H
#define RECOMP_FOREIGN_LIMITS_H

#include <stdint.h>

/* 1 when the return address of a call of 0x53d980 is in a club limit check: a check whose only use of the answer
 * is to refuse a foreign or non-EU player, or to count those a club holds. The same functions hold no other call. */
static inline int foreign_limit_call(uint32_t ret)
{
    return (ret > 0x8e8560u && ret < 0x8e8a60u)      /* TRANSFER_RULES::can_sign_player, can_make_offer 0x8e8800 */
        || (ret > 0x666d40u && ret < 0x667090u)      /* Japan: can_sign_player, can_make_offer 0x666e20 */
        || (ret > 0x7d3ef0u && ret < 0x7d43c0u)      /* Portugal: can_sign_player, can_make_offer 0x7d4040 */
        || (ret > 0x859780u && ret < 0x859ab0u)      /* Spain: can_sign_player, can_make_offer 0x859850 */
        || ret == 0x8cec80u;                         /* can_club_bid_for_player 0x8ce990: Turkey's lower divisions */
}

/* The nations of the rule option "No foreign limits in" (no_foreign_limits_in), in the order of its words. */
enum { LIFTED_EU = 1, LIFTED_ENGLAND, LIFTED_POLAND, LIFTED_PORTUGAL, LIFTED_TURKEY, LIFTED_USA };

int foreign_limits_off(uint32_t nation);      /* 1 when the game has no foreign limits in this nation (its record) */
int foreign_limits_off_id(uint32_t nation_id);
void foreign_limits_log(uint32_t nation);     /* RECOMP_PATCH_RULES_LOG=1: a line for the first match without limits */

#endif
