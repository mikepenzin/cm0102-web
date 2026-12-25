/* C534: the South American World Cup qualifying is asked for its match dates in the season that a game starts in. The set-up of
 * that season keeps the original's day on which the fixtures are made (+0xb6, +0xb8). A question by the Schedule tab or a scout
 * must not move it: a look would change the draw. The set-up of a running season moves it before the first real round
 * (season_intl_qual.c, conmebol_windows), and a set-up from before the first running day gets its days on that day, once (F182,
 * season_intl_conmebol_day). */
#include "win.h"
#include "season.h"
#include "season_intl.h"
#include "season_sizes.h"

#include <stdio.h>
#include <stdlib.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

#define SELF 0x10000u
#define COUNT_AT 0x11000u
#define TEMPLATE 0x12000u
#define STACK 0x50000u
#define ROUNDS 18
#define GAME_DATE 0xae2c90u
#define COMPS 0xadadfcu
#define KEY_SOUTH_AMERICA 0x9cf778u

/* What season_intl_qual.c links to and this test does not reach. */
#define STUB(name) void name(void) { fprintf(stderr, "stub called: " #name "\n"); exit(3); }
STUB(o_00911f00) STUB(o_00914de0) STUB(o_0091def0) STUB(season_cc26_round_table)
STUB(season_wcq26_europe_no_asia)
const char *season_intl_real_tie(int year, int k) { (void)year, (void)k; exit(3); }
uint32_t season_intl_team_named(const char *names) { (void)names; exit(3); }
int season_intl_late_start(const char *file, int year) { (void)file, (void)year; exit(3); }

static int asked, keeps;
int season_sizes_asked(void) { return asked; }
int season_intl_on(void) { return 1; }
uint32_t rt_callback(uint32_t f, int n, const uint32_t *v) { (void)f, (void)n, (void)v; exit(3); }
int season_friendly_keeps_original_now(void) { return keeps; }
int season_intl_finals_busy(int conf, int year, int day) { (void)conf, (void)year, (void)day; return 0; }
int season_wcq26(int year) { (void)year; return 0; }

/* The class's template: a round every 30 days from 1 March 2012. */
void o_00920590(void)
{
    for (int r = 0; r < ROUNDS; r++) {
        int day = 60 + 30 * r;
        wr16(g_mem, TEMPLATE + 0x41u * (uint32_t)r, (uint16_t)(day % 366));
        wr16(g_mem, TEMPLATE + 0x41u * (uint32_t)r + 2u, (uint16_t)(day / 366));
    }
    wr16(g_mem, COUNT_AT, ROUNDS);
    cpu.eax = TEMPLATE;
}

static int fails;
static void ask(const char *what, int question, int day, int offset, int moved)
{
    void f_00920590(void);
    asked = question;
    wr16(g_mem, SELF + 0xb6u, (uint16_t)day), wr16(g_mem, SELF + 0xb8u, (uint16_t)offset);
    cpu.ecx = SELF, cpu.esp = STACK;
    wr32(g_mem, STACK + 4u, 0xffffffffu), wr32(g_mem, STACK + 8u, COUNT_AT);
    f_00920590();
    int now = (int16_t)rd16(g_mem, SELF + 0xb6u), off = (int16_t)rd16(g_mem, SELF + 0xb8u);
    if ((now != day || off != offset) == moved) return;
    fails++, printf("FAIL %s: the make day %d/%d is now %d/%d\n", what, day, offset, now, off);
}

/* F182: a section set up in the start season, on a later day. want: the draw is on that day (day and year offset). */
static void day(const char *what, int campaign, int year, int doy, int made, int want_day, int want_off)
{
    asked = 0;
    o_00920590();
    wr16(g_mem, SELF + 0x40u, (uint16_t)campaign), wr32(g_mem, SELF + 0x45u, (uint32_t)made);
    wr32(g_mem, SELF + 0xbau, TEMPLATE), wr16(g_mem, SELF + 0xa9u, ROUNDS);
    wr16(g_mem, SELF + 0xb6u, 27), wr16(g_mem, SELF + 0xb8u, 0);
    wr16(g_mem, GAME_DATE, (uint16_t)doy), wr16(g_mem, GAME_DATE + 2u, (uint16_t)year);
    for (int twice = 0; twice < 2; twice++) {
        season_intl_conmebol_day();
        int now = (int16_t)rd16(g_mem, SELF + 0xb6u), off = (int16_t)rd16(g_mem, SELF + 0xb8u);
        int first = (int16_t)rd16(g_mem, TEMPLATE), first_off = (int16_t)rd16(g_mem, TEMPLATE + 2u);
        int moved = want_off != 0, first_ok = moved ? first == want_day + 28 && first_off == want_off : first == 60 && !first_off;
        if (now == want_day && off == want_off && first_ok) continue;
        fails++, printf("FAIL %s: made on %d/%d, first round %d/%d\n", what, now, off, first, first_off);
    }
}

int main(void)
{
    g_mem = calloc(1, 0xb80000);
    if (!g_mem) return 2;
    wr16(g_mem, SELF + 0x40u, 2012);                                        /* the qualifying of 2014 */
    wr16(g_mem, GAME_DATE, 212), wr16(g_mem, GAME_DATE + 2u, 2010);         /* 1 August 2010 */
    ask("the set-up of a running season", 0, 27, 0, 1);
    ask("a question", 1, 27, 0, 0);
    wr32(g_mem, COMPS, 0x20000u), wr32(g_mem, KEY_SOUTH_AMERICA, 3), wr32(g_mem, 0x20000u + 12u, SELF);
    day("a start of 2010", 2012, 2010, 181, 0, 251, -1);                    /* first round 7 October 2011, day 279 */
    day("a start of 2023", 2024, 2023, 181, 0, 221, -1);                    /* 7 September 2023, day 249 */
    day("the first real round is over", 2024, 2023, 300, 0, 27, 0);
    day("the fixtures are made", 2012, 2010, 181, 1, 27, 0);
    keeps = 1;
    day("a start season that keeps the original's days", 2012, 2010, 181, 0, 27, 0);
    printf(fails ? "conmebol_asked: FAILED\n" : "conmebol_asked: ok\n");
    return fails != 0;
}
