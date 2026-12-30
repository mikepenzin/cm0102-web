/* Rule option "No foreign player limits" (RULE_NO_FOREIGN_LIMITS, 0.8.0 slice 7, issue 73).
 * Research: docs/research/2026-12-02-foreign-limits-0.8.0.md.
 *
 * - Match squads: season_kind_nation.c empties the foreign and non-EU slots of the record of 0x8cf6b0. Every reader
 *   (team sheet check, computer clubs' picks, Next Match tab, "Fgn" status, violet names) takes its limit from there.
 * - Clubs: in the signing and offer checks 0x53d980 (is this person foreign to the nation) answers 0, so no player
 *   is refused and none is counted. The transfer windows and the other tests of these checks stay. Everywhere else
 *   0x53d980 answers as the original.
 *
 * Rule option "No foreign limits in" (RULE_FOREIGN_LIMITS_LIFTED, docs/research/2026-12-22-patch-rules-small.md): the
 * same in one nation, or in every nation of the EU (nation +0x7f of 2, as 0x53d7d0 reads it).
 * Work permits, loan rules, age limits and the clubs of one region stay. */
#include "win.h"
#include "foreign_limits.h"
#include "rules.h"

#include <stdio.h>
#include <stdlib.h>

#define NATIONS 0xae23a8u
#define NATION_COUNT 0xae2350u
#define NATION_SIZE 0x122u           /* 0x5c1f07..0x5c1f15: 145 x 2 */
#define NATION_REGION 0x7fu

static const uint32_t lifted_key[] = {0, 0, 0x9cf2e4u, 0x9cf430u, 0x9cf434u, 0x9cf4dcu, 0x9cf4f8u};

int foreign_limits_off(uint32_t nation)
{
    if (rule_on(RULE_NO_FOREIGN_LIMITS)) return 1;
    int lifted = rule_value(RULE_FOREIGN_LIMITS_LIFTED);
    if (!lifted || !rt_readable(nation)) return 0;
    return lifted == LIFTED_EU ? g_mem[nation + NATION_REGION] == 2 : rd32(g_mem, nation) == rd32(g_mem, lifted_key[lifted]);
}

int foreign_limits_off_id(uint32_t id)
{
    return id < rd32(g_mem, NATION_COUNT) && foreign_limits_off(rd32(g_mem, NATIONS) + id * NATION_SIZE);
}

void foreign_limits_log(uint32_t nation)
{
    static uint32_t seen[256];
    if (!getenv("RECOMP_PATCH_RULES_LOG") || !rt_readable(nation)) return;
    uint32_t id = rd32(g_mem, nation);
    if (id >= 256 || seen[id]++) return;
    fprintf(stderr, "recomp: patch rules: no foreign limits in a match of %s\n", win_str(nation + 4u));
}

/* database_is_staff_foreign 0x53d980, cdecl (person, nation, 1). It only reads. */
void o_0053d980(void);
RT_WRAP(0053d980, is_staff_foreign)
{
    if (foreign_limit_call(rd32(g_mem, cpu.esp)) && foreign_limits_off(rt_arg(1))) {
        rt_ret_cdecl(0);
        return;
    }
    o_0053d980();
}
