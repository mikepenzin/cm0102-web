/* A cup of the cup engine loaded between its season change and its draw (F181, docs/faults/faults.tsv). After a knockout
 * season the save holds a stage count of 1 and no stage, and the load makes an array of one slot (0x688e53). The draw
 * writes the class's slots, 20 for the Dutch Cup, so without the class's array it wrote over the next object, the Dutch
 * Super Cup, and the game stopped on 22 June 2005 ("bad call to 0 from 0x5cd322"). The test runs what follows the
 * constructor (season_cup_engine_after_constructor); what else the file links to stays unresolved, as this path does not
 * reach it (CMakeLists.txt). */
#include "win.h"
#include "season_cup_engine.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CUP 0x20000u
#define OLD 0x30000u
#define NEW 0x40000u
#define KO 0x50000u
#define TABLE 0x60000u
#define TOP 0x100000u

#define STAGES (CUP + 0xcu)
#define COUNT (CUP + 0x2cu)
#define NOW (CUP + 0x30u)

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
static uint32_t size_old, size_new, freed;

uint32_t rt_heap_top(void) { return TOP; }
int rt_is_block(uint32_t p) { return p == OLD || (p == NEW && size_new); }
uint32_t rt_block_size(uint32_t p) { return p == OLD ? size_old : p == NEW ? size_new : 0; }
int season_code_on(void) { return 1; }
int season_cup_phases_owns(uint32_t obj) { (void)obj; return 0; }
const char *season_change_file(uint32_t obj) { (void)obj; return "cup"; }

/* malloc 0x944e46 and free 0x9452ca: one new block, filled as used memory is. */
uint32_t rt_callback(uint32_t fn, int n, const uint32_t *args)
{
    if (n != 1) return 0;
    if (fn == 0x9452cau) freed = args[0];
    if (fn != 0x944e46u) return 0;
    size_new = args[0];
    memset(g_mem + NEW, 0xbb, size_new);
    return NEW;
}

/* The cup as the load leaves it. */
static void loaded(uint32_t vtable, uint32_t slots, int count, int now)
{
    memset(g_mem + CUP, 0, 0x200);
    memset(g_mem + OLD, 0, 0x1000);
    size_old = 4 * slots, size_new = freed = 0;
    wr32(g_mem, CUP, vtable);
    wr32(g_mem, STAGES, OLD);
    wr32(g_mem, COUNT, (uint32_t)count);
    wr32(g_mem, NOW, (uint32_t)now);
    wr32(g_mem, CUP + 0xb1u, TABLE);
    wr16(g_mem, CUP + 0x40u, 2005);
    if (now >= 0) wr32(g_mem, OLD, KO);
    cpu.eax = 0x1234;
    season_cup_engine_after_constructor(CUP);
}

static int fails;
static void check(const char *what, int ok)
{
    printf("%s  %s\n", ok ? "ok  " : "FAIL", what);
    fails += !ok;
}

int main(void)
{
    static const struct { const char *file; uint32_t vtable, slots, ko; } cups[] = {
        {"ita_cup", 0x0096c318u, 8, 7},     {"hol_cup", 0x0096b7b8u, 20, 19},      {"ita_c_cup", 0x0096c264u, 16, 15},
        {"gre_cup", 0x0096b4b4u, 11, 10},   {"wel_lge_cup", 0x00971034u, 6, 5},    {"kor_league_cup", 0x0096ce84u, 2, 1},
    };
    g_mem = calloc(1, 0xb00000);
    if (!g_mem) return 2;
    char what[120];
    for (size_t i = 0; i < sizeof cups / sizeof cups[0]; i++) {
        uint32_t n = cups[i].slots;
        loaded(cups[i].vtable, 1, 1, -1);
        int empty = size_new >= 4 * n;
        for (uint32_t s = 0; s < n && empty; s++) empty = !rd32(g_mem, NEW + 4 * s);
        snprintf(what, sizeof what, "%s before its draw: %u empty slots", cups[i].file, n);
        check(what, rd32(g_mem, STAGES) == NEW && empty && freed == OLD);
        snprintf(what, sizeof what, "%s before its draw: the count, the stage and eax stay", cups[i].file);
        check(what, rd32(g_mem, COUNT) == 1 && rd32(g_mem, NOW) == 0xffffffffu && cpu.eax == 0x1234);

        loaded(cups[i].vtable, n, (int)n, -1);
        snprintf(what, sizeof what, "%s before its draw with the class's slots: nothing changes", cups[i].file);
        check(what, rd32(g_mem, STAGES) == OLD && !size_new && !freed);

        loaded(cups[i].vtable, 1, 1, 0);
        snprintf(what, sizeof what, "%s after its draw: the knockout in both slots", cups[i].file);
        check(what, rd32(g_mem, STAGES) == NEW && size_new >= 4 * n && rd32(g_mem, NEW) == KO &&
                        rd32(g_mem, NEW + 4 * cups[i].ko) == KO);
    }
    loaded(0x0096b9d4u, 1, 1, -1);          /* HolSuper: not a cup of the engine */
    check("the Dutch Super Cup is left as it is", rd32(g_mem, STAGES) == OLD && !size_new);
    printf("season_cup_load_before_draw: %s\n", fails ? "FAILED" : "ok");
    return fails != 0;
}
