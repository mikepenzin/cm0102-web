/* ctest competition_tabs (F162): the draw flag +0x45 that the rounds tab 0x492980 and the schedule tab 0x4947a0 see. The
 * schedule tab of a league, of a competition with groups and of a cup has its dates; Friendly, which makes no schedule and has
 * no rounds, has neither. */
#include "win.h"
#include "../rt.h"

#include <stdio.h>

static uint8_t memory[0xb00000];
uint8_t *g_mem = memory;
Cpu cpu;
int rt_unwinding;

#define OTHER 0xa03800u
#define SLOTS 0xa04000u
static int fails;

int season_code_on(void) { return 0; }
int season_changing_rules(void) { return 0; }
int season_start_year(void) { return 2001; }
void o_004b4850(void) {}
const char *season_uefa_stage_name(uint32_t obj, int season, int code) { (void)obj, (void)season, (void)code; return NULL; }

/* What the other names and wraps of the file need. */
void o_0048cab0(void) {}
void o_00491380(void) {}
void o_00493ee0(void) {}
void o_00495050(void) {}
void o_004bfa30(void) {}
void o_00586fa0(void) {}
void o_007d8120(void) {}
uint32_t rt_callback(uint32_t a, int n, const uint32_t *v) { (void)a, (void)n, (void)v; return 0; }
void season_arg_second_averages_draw(uint32_t c) { (void)c; }
const char *season_arg_stage_name(uint32_t c, int code) { (void)c, (void)code; return NULL; }
const char *season_bel_third_name(int code) { (void)code; return NULL; }
const char *season_bra_third_name(int code) { (void)code; return NULL; }
const char *season_change_file(uint32_t c) { (void)c; return ""; }
const char *season_cup_phases_name(int code) { (void)code; return NULL; }
const char *season_mls_stage_name(uint32_t c, int code) { (void)c, (void)code; return NULL; }
const char *season_round_name(const char *f, int code, int s, int set) { (void)f, (void)code, (void)s, (void)set; return NULL; }
const char *season_sizes_period_name(int code, int a) { (void)code, (void)a; return NULL; }
const char *season_swe_groups_name(int code) { (void)code; return NULL; }
void table_gd_end(void) {}

/* The two tabs: the draw flag that each one's original sees. */
static uint32_t seen;
void o_00492980(void) { seen = rd32(g_mem, rd32(g_mem, cpu.esp + 4u) + 0x45u); }
void o_004947a0(void) { o_00492980(); }
void f_00492980(void);
void f_004947a0(void);

static void tabs(const char *what, uint32_t vtable, uint32_t create_schedule, uint32_t rounds,
                 uint32_t want_rounds, uint32_t want_schedule)
{
    wr32(g_mem, OTHER, vtable), wr32(g_mem, vtable + 0x3cu, create_schedule);
    wr32(g_mem, OTHER + 0x45u, 1), wr32(g_mem, OTHER + 0xa3u, rounds);
    cpu.esp = 0x8000u, wr32(g_mem, cpu.esp + 4u, OTHER);
    f_00492980();
    if (seen != want_rounds) fails++, printf("FAIL %s: the rounds tab sees %u, not %u\n", what, seen, want_rounds);
    f_004947a0();
    if (seen != want_schedule) fails++, printf("FAIL %s: the schedule tab sees %u, not %u\n", what, seen, want_schedule);
    if (rd32(g_mem, OTHER + 0x45u) != 1) fails++, printf("FAIL %s: the flag is not put back\n", what);
}

int main(void)
{
    /* The vtable of each class and its slot +0x3c in the original. */
    tabs("a league (ItaSerA)", 0x96c3ccu, 0x6409b0u, 0, 0, 1);
    tabs("a cup with groups (ItaCup)", 0x96c318u, 0x63ec50u, 0, 0, 1);
    tabs("a cup (EngFaCup)", 0x969b28u, 0x56f320u, SLOTS, 1, 1);
    tabs("Friendly", 0x96ae7cu, 0x48c6a0u, SLOTS, 0, 0);
    printf(fails ? "competition_tabs: %d failed\n" : "competition_tabs: ok\n", fails);
    return fails != 0;
}
