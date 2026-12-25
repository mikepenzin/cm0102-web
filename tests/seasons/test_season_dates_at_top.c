/* The dates of a league that lie at the end of the heap (docs/research/2026-12-23-mls-new-game.md). A new game with all
 * nations and the data of October 2021 stopped at "usa_mls..cpp 95": the class's 32 dates of the MLS were the last
 * block, and season_sizes_build_template asked whether the byte after them can be read. The test runs that function of
 * season_sizes.c; what else the file links to stays unresolved, as this path does not reach it (CMakeLists.txt). */
#include "win.h"
#include "season_sizes.h"
#include "season_template.h"

#include <stdio.h>
#include <stdlib.h>

#define OBJ 0x20000u
#define DATES 0x30000u
#define BLOCK 0x40000u
#define DATE_SIZE 0x41u
#define MANY 32

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
static uint32_t top = 0x100000u;

uint32_t rt_heap_top(void) { return top; }
int season_sizes_bra_earlier(const char *file) { (void)file; return SEASON_TEMPLATE_EARLIER; }

/* The one call of the path: malloc 0x944e46. The new block lies past the old top, as a block of the heap does. */
uint32_t rt_callback(uint32_t fn, int n, const uint32_t *args)
{
    if (fn != 0x944e46u || n != 1) return 0;
    top = BLOCK + args[0];
    return BLOCK;
}

static int build(uint32_t heap_top)
{
    top = heap_top;
    return season_sizes_build_template(OBJ, "usa_mls", DATES, MANY, 38, SEASON_TEMPLATE_SEQUENTIAL) == BLOCK;
}

int main(void)
{
    g_mem = calloc(1, 0xb00000);        /* up to the club table's address, 0xae23b4 */
    if (!g_mem) return 2;
    wr16(g_mem, OBJ + 0x40u, 2021);
    for (int k = 0; k < MANY; k++) wr16(g_mem, DATES + (uint32_t)k * DATE_SIZE, (uint16_t)(79 + 7 * k));
    uint32_t end = DATES + MANY * DATE_SIZE;
    int fails = 0;
    if (!build(0x100000u)) fails++, printf("FAIL the dates with other blocks after them are not taken\n");
    if (!build(end)) fails++, printf("FAIL the dates at the end of the heap are not taken\n");
    if (build(end - 1)) fails++, printf("FAIL dates past the end of the heap are taken\n");
    if (!fails) printf("season_dates_at_top: ok\n");
    return fails != 0;
}
