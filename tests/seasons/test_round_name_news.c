/* ctest round_name_news (C446): the group text of a news item, 0x4b4590, names the league phase as the competition's own
 * screens do. The name of a stage (0x4b4850) knows no competition, so 0x4b4590 sets the one of its argument 2.
 * And the draw flag +0x45 that the rounds tab 0x492980 and the schedule tab 0x4947a0 see (F162): the schedule tab of a league,
 * of a competition with groups and of a cup has its dates; Friendly, which makes no schedule and has no rounds, has neither. */
#include "win.h"
#include "../rt.h"

#include <stdio.h>
#include <string.h>

static uint8_t memory[0xb00000];
uint8_t *g_mem = memory;
Cpu cpu;
int rt_unwinding;

#define RECORD 0xa02000u
#define OBJECT 0xa03000u
#define OTHER 0xa03800u
#define SLOTS 0xa04000u
#define TEXT 0xa05000u

static uint32_t asked;
static int original, fails;

void f_004b4590(void);
void f_004b4850(void);
/* The group text asks for the name of stage 0x41f. */
void o_004b4590(void)
{
    Cpu saved = cpu;
    uint32_t a[5] = {0, TEXT, 0x100, 0x41f, 0};
    cpu.esp -= 0x40;
    for (int i = 0; i < 5; i++) wr32(g_mem, cpu.esp + 4u * (uint32_t)i, a[i]);
    f_004b4850();
    cpu = saved;
    cpu.esp += 4;
}
void o_004b4850(void) { original++, strcpy((char *)g_mem + TEXT, "Group A"); }
const char *season_uefa_stage_name(uint32_t obj, int season, int code)
{
    asked = obj;
    return obj == OBJECT && season == 2024 && code == 0x41f ? "League Phase" : NULL;
}
int season_code_on(void) { return 1; }
int season_changing_rules(void) { return 1; }
int season_start_year(void) { return 2024; }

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
void season_table_view_before(uint32_t l) { (void)l; }
void season_table_view_after(void) {}
void table_gd_end(void) {}

/* The two tabs: the draw flag that each one's original sees. */
static uint32_t seen;
void o_00492980(void) { seen = rd32(g_mem, rd32(g_mem, cpu.esp + 4u) + 0x45u); }
static uint32_t rows;
void f_0048d500(void);
/* The schedule tab asks for its list as at 0x4948d4; here the competition has none (NULL, and the count of 0x48d556). */
static int only_asks, set_ups;      /* F169: the class is asked for its schedule here, and must know that it is only asked */
void season_sizes_listing(int on) { only_asks = on; }
void o_0048f340(void) { set_ups += !only_asks; }
void o_0048d500(void) { set_ups += !only_asks, wr32(g_mem, rd32(g_mem, cpu.esp + 4u), 1000), cpu.eax = 0; }
uint32_t season_match_dates(uint32_t comp, uint32_t list, uint32_t count_at) { (void)comp, (void)count_at; return list; }
static void list(void)
{
    Cpu saved = cpu;
    cpu.esp -= 0x20, wr32(g_mem, cpu.esp + 4u, SLOTS + 0x40u);
    f_0048d500();
    rows = rd32(g_mem, SLOTS + 0x40u), cpu = saved;
}
void o_004947a0(void) { o_00492980(), list(); }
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

static void item(uint32_t record, const char *want)
{
    uint32_t a[6] = {77, 0x41f, record, 6, 1, 0x900};
    cpu.esp = 0x8000u, g_mem[TEXT] = 0;
    for (int i = 0; i < 6; i++) wr32(g_mem, cpu.esp + 4u + 4u * (uint32_t)i, a[i]);
    f_004b4590();
    if (strcmp((char *)g_mem + TEXT, want)) fails++, printf("FAIL \"%s\", not \"%s\"\n", (char *)g_mem + TEXT, want);
}

int main(void)
{
    wr32(g_mem, 0xadadfcu, SLOTS), wr32(g_mem, 0xadadf8u, 2);
    wr32(g_mem, SLOTS, OBJECT), wr32(g_mem, SLOTS + 4u, OTHER);
    wr32(g_mem, RECORD, 0), wr32(g_mem, RECORD + 0x100u, 1);
    wr32(g_mem, OBJECT, 0x96ae7cu), wr32(g_mem, OBJECT + 4u, RECORD), wr16(g_mem, OBJECT + 0x40u, 2024);
    wr32(g_mem, OTHER, 0x96ae7cu), wr32(g_mem, OTHER + 4u, RECORD + 0x100u), wr16(g_mem, OTHER + 0x40u, 2024);
    item(RECORD, "League Phase");
    item(RECORD + 0x100u, "Group A");
    if (original != 1 || asked != OTHER) fails++, printf("FAIL the original's name for a cup with groups\n");
    /* The vtable of each class and its slot +0x3c in the original. */
    tabs("a league (ItaSerA)", 0x96c3ccu, 0x6409b0u, 0, 0, 1);
    tabs("a cup with groups (ItaCup)", 0x96c318u, 0x63ec50u, 0, 0, 1);
    tabs("a cup (EngFaCup)", 0x969b28u, 0x56f320u, SLOTS, 1, 1);
    tabs("Friendly", 0x96ae7cu, 0x48c6a0u, SLOTS, 0, 0);
    if (rows != 0) fails++, printf("FAIL no list: the tab reads %u rows, not 0\n", rows);
    list();
    if (rows != 1000) fails++, printf("FAIL no list: the scout duty's count is %u, not the original's 1000\n", rows);
    void f_0048f340(void);
    f_0048f340();               /* the staff and the board ask for the first day (0x48f340) */
    if (set_ups || only_asks) fails++, printf("FAIL the list of match dates sets the league up again (F169)\n");
    printf(fails ? "round_name_news: %d failed\n" : "round_name_news: ok\n", fails);
    return fails != 0;
}
