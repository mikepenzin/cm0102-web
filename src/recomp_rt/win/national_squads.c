/* Rule option "Bigger national squads" (RULE_NATIONAL_SQUADS, docs/research/2026-12-22-patch-rules-squads.md).
 *
 * national_teams_get_squad_size_limits 0x76d430 gives the most players of a squad and a second size, which the top-up
 * of short sides 0x90dae0 reads (0x775520): 23 and 23 in a finals tournament (0x76d4b0), 24 and 22 for the B squad
 * (0x76d4cf), 26 and 22 for the others (0x76d4df). With the rule: 26 and 26, 26 and 24, 30 and 26.
 *
 * select_squad 0x76c120 then lays out one position mask a place on its stack (esp + 0x70): 26 masks, 24, or 23 for any
 * other size. rt_national_masks (tools/recomp/squad_rules.py, 0x76c76b) lays out 30. */
#include "win.h"
#include "rules.h"
#include "../rt.h"

#include <stdio.h>
#include <stdlib.h>

/* The original's 26 (0x76c771..0x76c84c) and four more: a centre back, two midfielders and a forward. The low bits are
 * the place (1 goalkeeper, 2 sweeper, 4 defender, 8 defensive, 0x10 and 0x20 attacking midfield, 0x40 attack), the high
 * ones the side (0x80 left, 0x200 centre, 0x800 right). There is room: the next local of the frame is at esp + 0xd4. */
static const uint16_t masks[30] = {
    1, 1, 1, 0x202, 0x202, 0x204, 0x204, 0x204, 0x84, 0x804, 0x88, 0x808, 0xc, 0x210, 0x210, 0x210, 0x220, 0x90, 0x810,
    0xa0, 0x820, 0x240, 0x240, 0x240, 0x240, 0x240, 0x204, 0x210, 0x220, 0x240};

uint32_t rt_national_masks(uint32_t out, uint32_t size)
{
    if (size != 30) return 0;
    for (uint32_t i = 0; i < 30; i++) wr16(g_mem, out + 2 * i, masks[i]);
    return 1;
}

/* stdcall (fixture or 0, slot, byte *most, byte *second), ret 0x10 */
void o_0076d430(void);
RT_WRAP(0076d430, national_sizes)
{
    uint32_t most = rt_arg(2), second = rt_arg(3);
    int slot = (int8_t)rt_arg(1);
    o_0076d430();
    if (rt_unwinding || !rule_on(RULE_NATIONAL_SQUADS)) return;
    int size = g_mem[most];
    g_mem[most] = size == 26 ? 30 : 26;
    g_mem[second] = size == 24 ? 24 : 26;
    if (getenv("RECOMP_SQUAD_RULES_LOG"))
        fprintf(stderr, "recomp: national squad: kind %d, %d becomes %d and %d\n", slot, size, g_mem[most],
                g_mem[second]);
}
