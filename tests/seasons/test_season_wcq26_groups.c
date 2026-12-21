/* The group sizes of the European World Cup qualifying of 12 groups in a save of an older build (C227,
 * docs/codereview/2026-12-21-memory-crashes.md). In a game that is not in English the older build did not know Russia,
 * so its pool had 55 nations: 7 groups of 5, F the first. This build finds Russia and counts 54. A drawn campaign keeps
 * the groups that it holds, and a pool that waits for its draw keeps its size: every nation gets a place. */
#include "win.h"
#include "season_intl.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

#define MEM 0xb00000u               /* the globals of the original lie below it */
#define SELF 0x10000u
#define STAGES 0x11000u
#define STAGE(g) (0x12000u + 0x200u * (uint32_t)(g))
#define ROWS 0x18000u
#define NATIONS_AT 0x20000u
#define TEAMS_AT 0x30000u
#define CONTINENT 0x40000u
#define STACK 0x50000u
#define COUNT 55                    /* European nations, row 0 Russia */

int season_intl_on(void) { return 1; }
int season_intl_old_shape(uint32_t self) { (void)self; return 0; }
int season_intl_host_ids(uint32_t key, int y, int out[6]) { (void)key, (void)y, (void)out; return 0; }
const SeasonIntlEdition *season_intl_rule_edition(const char *f, int y)
{
    static SeasonIntlEdition e;
    (void)f, (void)y;
    e.teams = 48;
    return &e;
}
int season_lng_nation_is(int id, const char *name) { return id == 0 && !strcmp(name, "Russia"); }

/* get_national_team 0x53b3d0 (nation): the team whose +0x53 is the nation. */
uint32_t rt_callback(uint32_t fn, int nargs, const uint32_t *args)
{
    (void)nargs;
    if (fn != 0x0053b3d0u) exit(4);
    return TEAMS_AT + 0x100u * ((args[0] - NATIONS_AT) / 0x122u);
}

void f_00918dd0(void);

static int size_of(int g)
{
    cpu.ecx = SELF;
    cpu.esp = STACK;
    wr32(g_mem, STACK + 4u, (uint32_t)(g - 1) & 0xffu);
    f_00918dd0();
    return (int16_t)cpu.eax;
}

static int fails;

static void check(const char *what, int sum_wanted, int first_of_five)
{
    int sum = 0;
    for (int g = 0; g < 12; g++) {
        int size = size_of(g), wanted = g >= first_of_five ? 5 : 4;
        sum += size;
        if (size == wanted) continue;
        printf("FAIL %s: group %c gives %d, not %d\n", what, 'A' + g, size, wanted);
        fails++;
    }
    if (sum != sum_wanted) printf("FAIL %s: %d places, not %d\n", what, sum, sum_wanted), fails++;
}

int main(void)
{
    g_mem = calloc(MEM, 1);
    if (!g_mem) return 2;
    wr32(g_mem, 0xae23a8u, NATIONS_AT);
    wr32(g_mem, 0xae2350u, COUNT);
    wr32(g_mem, 0x9cfa10u, 7);
    wr32(g_mem, CONTINENT, 7);
    for (uint32_t i = 0; i < COUNT; i++) {
        wr32(g_mem, NATIONS_AT + i * 0x122u + 0x71u, CONTINENT);
        wr32(g_mem, TEAMS_AT + 0x100u * i + 0x53u, NATIONS_AT + i * 0x122u);
    }
    wr32(g_mem, SELF, 0x00970cc4u);         /* wc_europe_league */
    wr16(g_mem, SELF + 0x40u, 2024);
    wr32(g_mem, SELF + 0x2cu, 13);
    wr32(g_mem, SELF + 0xcu, STAGES);

    /* The draw of a new campaign: no groups yet, the pool of this build. */
    memset(g_mem + STAGES, 0xee, 13 * 4);   /* start_new_season 0x919541 does not clear the array */
    wr32(g_mem, SELF + 0xf2u, 54);
    check("the draw of 54", 54, 6);
    /* The older build's pool, loaded before its draw (the save holds +0xf2, 0x91b109). */
    wr32(g_mem, SELF + 0xf2u, 55);
    check("the draw of an older build's 55", 55, 5);

    /* The same campaign drawn by the older build: the pool is gone (0x91a73d), +0x45 is 1 (0x91a743). */
    wr32(g_mem, SELF + 0xf2u, 0);
    wr32(g_mem, SELF + 0x45u, 1);
    for (int g = 0; g < 12; g++) {
        uint32_t st = g ? STAGE(g) : SELF;
        if (g) wr32(g_mem, STAGES + 4u * (uint32_t)(g - 1), st);
        wr16(g_mem, st + 0x3eu, g >= 5 ? 5 : 4);
        wr32(g_mem, st + 0xb1u, ROWS);
    }
    check("a drawn campaign of 55", 55, 5);

    printf(fails ? "season_wcq26_groups: FAILED\n" : "season_wcq26_groups: ok\n");
    return fails != 0;
}
