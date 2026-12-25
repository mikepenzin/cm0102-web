/* The test for a fixture of a stage that a competition does not have (season_stage_fixture_missing, season_load.c) and
 * the stages past the stage count (docs/faults/faults.tsv F160). The Eerste Divisie with six periods (2005/06 to
 * 2008/09) keeps the count +0x2c 6 and plays its play-off at stages 6 and 7 of an array of eight; its results were
 * dropped, the play-off never ended and both Dutch leagues stayed in that season for good. */
#include "win.h"
#include "season_load.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

#define MEM 0x100000u
#define COMP 0x10000u
#define ARRAY 0x11000u
#define FIXTURE 0x12000u
#define RECORD 0x13000u
#define OTHER_RECORD 0x14000u
#define STAGE(i) (0x20000u + 0x1000u * (uint32_t)(i))

static uint32_t array_bytes;
int rt_is_block(uint32_t p) { return p == ARRAY && array_bytes; }
uint32_t rt_block_size(uint32_t p) { return p == ARRAY ? array_bytes : 0; }

static int lost_leg;                    /* what season_ned_playoff.c says of the fixture (F160) */
void season_ned_playoff_count(uint32_t fx) { (void)fx; }
int season_ned_playoff_lost_leg(uint32_t obj, uint32_t fx) { return obj == COMP && fx == FIXTURE && lost_leg; }

static int fails;

static void check(const char *what, int stage, int missing)
{
    g_mem[FIXTURE + 0x42u] = (uint8_t)stage;
    int got = season_stage_fixture_missing(COMP, FIXTURE, "test");
    printf("%s  %s: stage %d %s\n", got == missing ? "ok  " : "FAIL", what, stage, got ? "missing" : "there");
    fails += got != missing;
}

/* A competition with `made` stages up to the current one, the count and the room of its array. */
static void comp(int made, int count, uint32_t room)
{
    memset(g_mem + ARRAY, 0, 64);
    for (int i = 0; i < made; i++) {
        wr32(g_mem, ARRAY + 4u * (uint32_t)i, STAGE(i));
        wr32(g_mem, STAGE(i) + 4u, RECORD);
        wr16(g_mem, STAGE(i) + 0x40u, 2005);
    }
    wr32(g_mem, COMP + 4u, RECORD);
    wr32(g_mem, COMP + 0xcu, ARRAY);
    wr32(g_mem, COMP + 0x2cu, (uint32_t)count);
    wr32(g_mem, COMP + 0x30u, (uint32_t)(made - 1));
    wr16(g_mem, COMP + 0x40u, 2005);
    g_mem[COMP + 0x44u] = 0xff;
    array_bytes = 4u * room;
}

int main(void)
{
    g_mem = calloc(MEM, 1);
    if (!g_mem) return 2;
    comp(8, 6, 8);
    check("six periods and two brackets", 5, 0);
    check("six periods and two brackets", 6, 0);
    check("six periods and two brackets", 7, 0);
    check("past the array", 8, 1);
    lost_leg = 1;
    check("a second leg whose first leg was dropped", 6, 1);
    check("the same answer within the count is not asked", 5, 0);
    lost_leg = 0;
    comp(7, 6, 8);
    wr32(g_mem, ARRAY + 28u, STAGE(7));
    check("past the current stage", 7, 1);
    comp(8, 6, 8);
    wr16(g_mem, STAGE(7) + 0x40u, 2004);
    check("a stage of last season", 7, 1);
    comp(8, 6, 8);
    wr32(g_mem, STAGE(6) + 4u, OTHER_RECORD);
    check("a stage of another competition", 6, 1);
    comp(8, 6, 6);
    check("an array of six", 6, 1);
    comp(8, 6, 0);
    check("an array that is no block of the heap", 6, 1);
    comp(0, 0, 8);
    check("the stages are lost (the Gold Cup's reports)", 0, 1);
    comp(3, 4, 4);
    check("within the count", 2, 0);
    check("not made yet", 3, 1);
    check("the competition's own", -1, 0);
    printf(fails ? "%d FAILED\n" : "all ok\n", fails);
    return fails != 0;
}
