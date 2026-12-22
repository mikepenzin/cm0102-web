/* The rounds of a group on the table screen (tools/recomp/stage_schedule.py, docs/research/2026-12-21-memory-crashes.md).
 *
 * create_schedule of a class gives the rounds of the stages of the class's own form, 0 for any other stage. The groups
 * that the season code adds (Serie C's groups 13 to 16, the groups of the J.League Cup, the EFL Trophy, the Scottish
 * League Cup and others) are League_Stages, and a League_Stage keeps its own copy of its rounds: the count at +0xa9,
 * the rounds at +0xba, 0x41 bytes each (League_Stage ctor 0x68b100, the copy 0x68b26f..0x68b2d9). The table screen gets
 * a copy of those: it frees the array it was given (0x492415).
 *
 * With no rounds from either, or no memory for the copy, the answer is 0 and the screen leaves the fixtures out
 * (0x492912). An array with no rounds in it is freed here, as the Schedule tab does (0x48d5e8, 0x48d9b4). */
#include "win.h"
#include "season_sizes.h"

#include <stdio.h>
#include <string.h>

#define COMP_STAGES 0xcu
#define COMP_STAGE_COUNT 0x2cu
#define COMP_TYPE 0x43u             /* 2: a League or a League_Stage */
#define COMP_ROUNDS 0xa9u           /* s16 */
#define COMP_TEMPLATE 0xbau
#define ROUND_SIZE 0x41u

static uint32_t none(uint32_t rounds, uint32_t count_at)
{
    if (rounds) season_sizes_game_free(rounds);
    wr16(g_mem, count_at, 0);
    return 0;
}

uint32_t rt_stage_schedule(uint32_t comp, uint32_t stage, uint32_t rounds, uint32_t count_at)
{
    int k = (int8_t)stage, count = (int16_t)rd16(g_mem, count_at);
    if (rounds && count > 0) return rounds;
    uint32_t array = rt_readable(comp) ? rd32(g_mem, comp + COMP_STAGES) : 0;
    uint32_t st = k < 0 ? comp : rt_readable(array) && k < (int32_t)rd32(g_mem, comp + COMP_STAGE_COUNT) ?
                                 rd32(g_mem, array + 4u * (uint32_t)k) : 0;
    uint32_t own = rt_readable(st) && g_mem[st + COMP_TYPE] == 2 ? rd32(g_mem, st + COMP_TEMPLATE) : 0;
    int n = rt_readable(own) ? (int16_t)rd16(g_mem, st + COMP_ROUNDS) : 0;
    if (n <= 0) {
        fprintf(stderr, "recomp: table screen: stage %d of %.51s has no rounds, from its class or its own\n", k,
                rt_readable(comp) && rt_readable(rd32(g_mem, comp + 4)) ? win_str(rd32(g_mem, comp + 4) + 4u) : "?");
        return none(rounds, count_at);
    }
    uint32_t copy = season_sizes_game_malloc((uint32_t)n * ROUND_SIZE);
    if (rt_unwinding) return 0;
    if (!copy) return none(rounds, count_at);
    memcpy(g_mem + copy, g_mem + own, (size_t)n * ROUND_SIZE);
    if (rounds) season_sizes_game_free(rounds);
    wr16(g_mem, count_at, (uint16_t)n);
    return copy;
}
