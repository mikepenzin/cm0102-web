/* ctest round_name_news (C446): the group text of a news item, 0x4b4590, names the league phase as the competition's own
 * screens do. The name of a stage (0x4b4850) knows no competition, so 0x4b4590 sets the one of its argument 2.
 * And the draw flag +0x45 that the rounds tab 0x492980 and the schedule tab 0x4947a0 see (F162): the schedule tab of a league,
 * of a competition with groups and of a cup has its dates; Friendly, which makes no schedule and has no rounds, has neither.
 * And the callers that name the round of a fixture (F168). */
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
void o_00586fa0(void) {}
void o_007d8120(void) {}
uint32_t rt_callback(uint32_t a, int n, const uint32_t *v) { (void)a, (void)n, (void)v; return 0; }
void season_arg_second_averages_draw(uint32_t c) { (void)c; }
const char *season_arg_stage_name(uint32_t c, int code) { (void)c, (void)code; return NULL; }
const char *season_bel_third_name(int code) { (void)code; return NULL; }
const char *season_bra_third_name(int code) { (void)code; return NULL; }
static uint32_t named_for;              /* the competition that the name function knows */
const char *season_change_file(uint32_t c) { named_for = c; return ""; }
int season_round_name_code(const char *f, int code) { (void)f; return code == 110 ? 10 : code; }
/* F168: the results screens, the latest scores, the menu of stages and the news of a cup tie ask for the name of round 110. */
static int got;                         /* the code that reaches the original */
void f_004b4850(void);
static void ask(void)
{
    Cpu saved = cpu;
    uint32_t a[4] = {TEXT, 100, 110, 0};
    cpu.esp -= 0x40u;
    for (int i = 0; i < 4; i++) wr32(g_mem, cpu.esp + 4u + 4u * (uint32_t)i, a[i]);
    f_004b4850();
    got = (int)rd32(g_mem, cpu.esp + 12u), cpu = saved;
}
void o_004bffc0(void) { ask(); }
void o_004bfa30(void) { ask(); }
void o_0049d380(void) { ask(); }
void o_004b0b80(void) { ask(); }
void f_004bffc0(void);
void f_0049d380(void);
void f_004b0b80(void);
const char *season_cup_phases_name(int code) { (void)code; return NULL; }
const char *season_mls_stage_name(uint32_t c, int code) { (void)c, (void)code; return NULL; }
static int table_name;                  /* 1: the table has an English name for every round */
const char *season_round_name(const char *f, int code, int s, int set)
{
    (void)f, (void)code, (void)s, (void)set;
    return table_name ? "Round of 16" : NULL;
}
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
int season_match_dates_found(void) { return 0; }
int season_nat_qual_nothing(uint32_t obj) { (void)obj; return 0; }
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

static void round_of(const char *what, void (*call)(void), uint32_t ret, uint32_t want)
{
    named_for = 0, got = 0;
    wr32(g_mem, cpu.esp, ret);
    call();
    if (named_for != want || got != (want ? 10 : 110))
        fails++, printf("FAIL %s: named for %x, not %x, code %d\n", what, named_for, want, got);
}

static void rounds_of_fixtures(void)
{
    uint32_t fixture = RECORD + 0x400u, other = RECORD + 0x500u;
    wr32(g_mem, fixture + 0x14u, RECORD), wr32(g_mem, other + 0x14u, RECORD + 0x100u);
    cpu.esp = 0x8000u, cpu.esi = fixture, cpu.ebx = other;
    round_of("the results of a competition", f_004bffc0, 0x490e93u, OBJECT);
    round_of("the results of a day", f_004bffc0, 0x718609u, OBJECT);
    round_of("the latest scores", f_004bffc0, 0x724815u, OTHER);
    round_of("another call", f_004bffc0, 0x4a5d19u, 0);
    wr32(g_mem, cpu.esp + 4u, OTHER);
    round_of("the menu of stages", f_0049d380, 0, OTHER);
    wr32(g_mem, cpu.esp + 8u, fixture);
    round_of("the news of a cup tie", f_004b0b80, 0, OBJECT);
}

/* C533: the table's names are English. In a German game the calls that are new with F168 leave the original's name, which is
 * German; the first round of a play-off still takes the number 10. The calls from before keep the table's name. */
void f_004bfa30(void);
static void in_german(int language, const char *want_new, const char *what)
{
    uint32_t fixture = RECORD + 0x400u;
    wr32(g_mem, 0x9eb2dcu, (uint32_t)language), table_name = 1;
    wr32(g_mem, fixture + 0x14u, RECORD);
    cpu.esp = 0x8000u, cpu.esi = fixture;
    wr32(g_mem, cpu.esp, 0x490e93u), g_mem[TEXT] = 0, f_004bffc0();
    if (strcmp((char *)g_mem + TEXT, want_new)) fails++, printf("FAIL %s: results \"%s\", not \"%s\"\n", what, (char *)g_mem + TEXT, want_new);
    wr32(g_mem, cpu.esp + 4u, OBJECT), g_mem[TEXT] = 0, f_0049d380();
    if (strcmp((char *)g_mem + TEXT, want_new)) fails++, printf("FAIL %s: menu \"%s\"\n", what, (char *)g_mem + TEXT);
    wr32(g_mem, cpu.esp + 8u, fixture), g_mem[TEXT] = 0, f_004b0b80();
    if (strcmp((char *)g_mem + TEXT, want_new)) fails++, printf("FAIL %s: news \"%s\"\n", what, (char *)g_mem + TEXT);
    wr32(g_mem, cpu.esp + 4u, RECORD), g_mem[TEXT] = 0, f_004bfa30();
    if (strcmp((char *)g_mem + TEXT, "Round of 16")) fails++, printf("FAIL %s: label \"%s\"\n", what, (char *)g_mem + TEXT);
    table_name = 0;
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
    rounds_of_fixtures();
    wr32(g_mem, 0x9eb2dcu, 3), rounds_of_fixtures();
    in_german(-1, "Round of 16", "no language");
    in_german(1, "Round of 16", "English");
    in_german(3, "Group A", "German");      /* the stand-in's text of the original */
    printf(fails ? "round_name_news: %d failed\n" : "round_name_news: ok\n", fails);
    return fails != 0;
}
