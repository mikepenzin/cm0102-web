/* The Copa America of a career begun in 2019 with changing rules off (F201, docs/faults/faults.tsv). Such a career keeps the
 * two zones of six of 2020, whose object has two stages. The real cup of 2024 had 16 teams, and with those the knockout went
 * to the fourth stage: it was never made, and the career stopped in August 2024. The test makes the knockout
 * (copa_america::create_knockout_stage 0x5e18a0) for the zones in 2020, 2024, 2028 and 2032, and for 16 teams. What else the
 * file links to stays unresolved, as this path does not reach it (CMakeLists.txt). */
#include "win.h"
#include "season.h"
#include "season_intl.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define COPA 0x20000u
#define STAGES 0x21000u
#define GROUP 0x22000u                  /* groups B to D */
#define ROWS 0x24000u                   /* the tables of the groups */
#define VTABLE 0x96b400u
#define TEMPLATE_FN 0x1234u
#define CUP 0x30000u
#define HEAP 0x40000u

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
static int start_year, changing, stage_made, teams_right;
static uint32_t heap = HEAP;

uint32_t rt_heap_top(void) { return 0xfff000u; }
int season_code_on(void) { return 1; }
int season_start_year(void) { return start_year; }
int season_changing_rules(void) { return changing; }
int season_change_is_creating(void) { return 0; }
int season_gold_cup_of(uint32_t self) { (void)self; return 0; }
double season_chain_row_score(uint32_t league, uint32_t row) { (void)league, (void)row; return 0; }
void f_005e18a0(void);
void o_005e18a0(void) { stage_made = 2; }           /* the original's knockout, for 12 teams */

/* The club of place `row` of a group: 1000 for the winner of group A, 1001 for the next, 1100 for the winner of B. */
static uint32_t club_of(int group, int row) { return 1000u + 100u * (uint32_t)group + (uint32_t)row; }

uint32_t rt_callback(uint32_t fn, int n, const uint32_t *args)
{
    if (fn == 0x944e46u && n == 1) {                /* malloc */
        uint32_t p = heap;
        heap += (args[0] + 15u) & ~15u;
        return p;
    }
    if (fn == 0x944cf1u) return CUP;                /* operator new */
    if (fn == TEMPLATE_FN) return heap;             /* the template of the knockout (vtable +0x3c) */
    if (fn == 0x522e00u && n == 15) {               /* the Cup_Stage: 8 teams, its place among the stages */
        stage_made = (int)args[7];
        teams_right = args[1] == 8;
        for (uint32_t k = 0; k < 8 && teams_right; k++) {
            uint32_t club = rd32(g_mem, args[2] + 4u * k), top = args[7] == 1 ? 4 : 2;
            teams_right = club >= 1000 && club % 100 < top;
            for (uint32_t j = 0; j < k; j++) teams_right &= rd32(g_mem, args[2] + 4u * j) != club;
        }
        return cpu.ecx;
    }
    return 0;
}

static void knockout(int start, int rules, int year, int groups)
{
    int size = groups == 2 ? 6 : 4;
    start_year = start, changing = rules;
    memset(g_mem + COPA, 0, HEAP - COPA);
    heap = HEAP, stage_made = -1, teams_right = 0;
    wr32(g_mem, COPA, VTABLE);
    wr32(g_mem, VTABLE + 0x3cu, TEMPLATE_FN);
    wr16(g_mem, COPA + 0x40u, (uint32_t)year);
    wr32(g_mem, COPA + 0xcu, STAGES);
    wr32(g_mem, COPA + 0x2cu, (uint32_t)groups);    /* the groups after A, and the knockout */
    for (int g = 0; g < groups; g++) {
        uint32_t group = g ? GROUP + 0x200u * (uint32_t)g : COPA, table = ROWS + 0x400u * (uint32_t)g;
        if (g) wr32(g_mem, STAGES + 4u * (uint32_t)(g - 1), group);
        wr16(g_mem, group + 0x3eu, (uint32_t)size);
        wr32(g_mem, group + 0xb1u, table);
        for (int row = 0; row < size; row++) wr32(g_mem, table + 0x3bu * (uint32_t)row, club_of(g, row));
    }
    cpu.ecx = COPA;
    cpu.esp = 0x1000u;
    f_005e18a0();
}

static int fails;
static void check(int start, int rules, int year, int groups)
{
    knockout(start, rules, year, groups);
    int ok = stage_made == groups - 1 && teams_right && rd32(g_mem, STAGES + 4u * (uint32_t)(groups - 1)) == CUP;
    printf("%s  start %d, changing rules %s, Copa America %d: the knockout of %d groups is made\n", ok ? "ok  " : "FAIL", start,
           rules ? "on" : "off", year, groups);
    fails += !ok;
}

int main(void)
{
    g_mem = calloc(1, 0x1000000);
    if (!g_mem) return 2;
    for (int year = 2020; year <= 2032; year += 2) check(2019, 0, year, 2);
    check(2019, 0, 2024, 4);            /* C618: a save of 0.7.3, which had no zones and made four groups */
    check(2019, 0, 2028, 4);
    check(2019, 1, 2020, 2);
    check(2019, 1, 2024, 4);
    check(2015, 0, 2016, 4);
    check(2020, 0, 2024, 4);
    check(2023, 0, 2024, 4);
    check(2023, 0, 2028, 4);
    free(g_mem);
    return fails != 0;
}
