/* ctest match_dates (C468): the list of match days in a season game (season_match_dates.c). A cup whose stages the season code
 * plays has the days of the stages that are made, of those that are planned, and of its own rounds. Another competition has the
 * days of its drawn tables where the class now says others, and else keeps its list, as the base game does. */
#include "win.h"
#include "season_match_dates.h"

#include <stdio.h>
#include <string.h>

static uint8_t memory[0xb00000];
uint8_t *g_mem = memory;
Cpu cpu;
int rt_unwinding;

#define CUP 0xa00000u
#define RECORD 0xa00100u
#define ARRAY 0xa00200u
#define GROUPS 0xa00300u        /* two groups, 0x100 apart */
#define KNOCKOUT 0xa00500u
#define DAYS 0xa00600u
#define ROUNDS 0xa00800u
#define OWN 0xa00900u           /* the cup's own rounds */
#define LIST 0xa01000u
#define COUNT 0xa02000u
#define HEAP 0xa03000u

static int fails, own, freed;
static int start = 2027;
int season_code_on(void) { return 1; }
int season_start_year(void) { return start; }
int season_changing_rules(void) { return 0; }
int season_cup_forms_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
int season_cup_groups_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
int season_chain_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
int season_club_world_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
static int split_days;          /* a league with a split: two days after it */
int season_split_days(uint32_t c, int (*day)[2], int max)
{
    (void)c, (void)max;
    day[0][0] = day[1][0] = 2028, day[0][1] = 100, day[1][1] = 107;
    return split_days;
}
int season_chain_stage_name(uint32_t c, int s) { (void)c, (void)s; return 0; }
/* The plan: a final in stage 3, over two legs across the end of February of a leap year. */
int season_cup_phases_dates(uint32_t c, int now, SeasonDates *d)
{
    if (c != CUP) return 0;
    if (own && now < 3) season_dates_round(d, 3, 0, 2028, 1, 28, 2, 7, 0, 150);
    return own;
}
uint32_t rt_callback(uint32_t f, int n, const uint32_t *v)
{
    (void)n;
    if (f == 0x9452cau) freed += v[0] == LIST;
    return f == 0x944e46u ? HEAP : 0;
}

static void row(int i, int stage, int round, int day, int year, int first, int code)
{
    uint32_t r = LIST + 0x14u * (uint32_t)i;
    wr32(g_mem, r, (uint32_t)stage), wr32(g_mem, r + 4, (uint32_t)round), wr32(g_mem, r + 8, 7);
    wr16(g_mem, r + 0xc, (uint16_t)day), wr16(g_mem, r + 0xe, (uint16_t)year), wr16(g_mem, r + 0x10, (uint16_t)first);
    wr16(g_mem, r + 0x12, (uint16_t)code);
}

static void want(const char *what, uint32_t at, const char *text)
{
    char out[600] = "";
    for (int i = 0, n = (int)rd32(g_mem, COUNT), o = 0; i < n && o < 500; i++) {
        uint32_t r = at + 0x14u * (uint32_t)i;
        o += snprintf(out + o, sizeof out - (size_t)o, "%s%d.%d %d/%d %d:%d", i ? ", " : "", (int32_t)rd32(g_mem, r), (int32_t)rd32(g_mem, r + 4),
                      rd16(g_mem, r + 0xc), rd16(g_mem, r + 0xe), rd16(g_mem, r + 0x10), rd16(g_mem, r + 0x12));
        if (rd32(g_mem, r + 8) != 7) fails++, printf("FAIL %s: row %d has competition %u\n", what, i, rd32(g_mem, r + 8));
    }
    if (strcmp(out, text)) fails++, printf("FAIL %s:\n  %s\n  not %s\n", what, out, text);
}

static uint32_t run(int engine, int now)
{
    own = engine, freed = 0;
    wr32(g_mem, CUP + 0x30, (uint32_t)now), wr32(g_mem, COUNT, 4);
    row(0, -1, 0, 200, 2027, 0, 10), row(1, -1, 1, 230, 2027, 0, 20), row(2, 0, 0, 250, 2027, 0x480, 0), row(3, 0, 1, 257, 2027, 0x480, 0);
    return season_match_dates(CUP, LIST, COUNT);
}

int main(void)
{
    cpu.esp = 0x8000u;
    wr32(g_mem, CUP + 4, RECORD), wr32(g_mem, RECORD, 7), wr32(g_mem, CUP + 0xc, ARRAY);
    wr16(g_mem, CUP + 0x40, 2027), wr16(g_mem, CUP + 0x3c, 1);              /* one round of its own is played */
    for (uint32_t g = 0; g < 2; g++) {                                      /* Group A and B, on the same two days */
        uint32_t st = GROUPS + 0x100 * g;
        wr32(g_mem, ARRAY + 4 * g, st), wr32(g_mem, st, 0x96d0f0), wr16(g_mem, st + 0x3a, (uint16_t)(0x43d + g));
        wr16(g_mem, st + 0xa9, 2), wr32(g_mem, st + 0xba, DAYS);
    }
    wr16(g_mem, DAYS, 300), wr16(g_mem, DAYS + 0x41, 5), wr16(g_mem, DAYS + 0x41 + 2, 1);
    wr32(g_mem, ARRAY + 8, KNOCKOUT), wr32(g_mem, KNOCKOUT, 0x969468), wr16(g_mem, KNOCKOUT + 0x3c, 1), wr32(g_mem, KNOCKOUT + 0xa3, ROUNDS);
    /* A semi-final of one leg on Wednesday 2 February 2028, and on the Tuesday (weekday 1) of that week. */
    wr16(g_mem, ROUNDS + 3, 32), g_mem[ROUNDS + 5] = 1, wr16(g_mem, ROUNDS + 7, 130), wr16(g_mem, ROUNDS + 0xd, 0x100);
    g_mem[ROUNDS + 0x21] = 1, g_mem[ROUNDS + 0x27] = 1, g_mem[ROUNDS + 0x29] = 3, g_mem[ROUNDS + 0x30] = 0xff;

    wr32(g_mem, CUP + 0x45, 1);
    start = 2001;
    if (run(0, 2) != LIST || rd32(g_mem, COUNT) != 4 || freed) fails++, printf("FAIL the base game: its list changed\n");
    start = 2027;
    /* No engine: the days of the tables that the matches were drawn from, with the names of the class's rows. */
    wr32(g_mem, CUP + 0xa3, OWN), wr16(g_mem, CUP + 0x3c, 2);
    wr16(g_mem, OWN + 3, 100), wr16(g_mem, OWN + 7, 10), wr16(g_mem, OWN + 0x68 + 3, 128), wr16(g_mem, OWN + 0x68 + 7, 20);
    want("drawn", run(0, 0), "-1.0 100/2027 0:10, -1.1 128/2027 0:20, 0.0 300/2027 1152:0, 0.1 5/2028 1152:0");
    want("not drawn yet", run(0, -1), "-1.0 100/2027 0:10, -1.1 128/2027 0:20, 0.0 250/2027 1152:0, 0.1 257/2027 1152:0");
    wr32(g_mem, CUP + 0x45, 0);
    if (run(0, 0) != LIST) fails++, printf("FAIL no draw: its list changed\n");
    wr32(g_mem, CUP + 0x45, 1), wr16(g_mem, OWN + 3, 200), wr16(g_mem, OWN + 0x68 + 3, 230);
    if (run(0, -1) != LIST || freed) fails++, printf("FAIL the class says the same days: its list changed\n");
    wr16(g_mem, OWN + 3, 100), wr16(g_mem, CUP + 0x3c, 1);
    if (run(0, -1) != LIST || freed) fails++, printf("FAIL a table with fewer rounds: a round is gone\n");
    split_days = 2;
    want("a split", run(0, -1), "-1.0 200/2027 0:10, -1.1 230/2027 0:20, 0.0 250/2027 1152:0, 0.1 257/2027 1152:0, -1.2 100/2028 0:0, -1.3 107/2028 0:0");
    split_days = 0;
    wr16(g_mem, CUP + 0x3c, 1);
    uint32_t t = run(2, 2);
    if (t != HEAP || freed != 1) fails++, printf("FAIL the list %x, the old one freed %d times\n", t, freed);
    want("all made", t, "-1.0 200/2027 0:10, 0.0 300/2027 1055:0, 0.1 5/2028 1055:0, 2.0 31/2028 0:130, 2.0 32/2028 0:130, "
                        "3.0 58/2028 0:153, 3.0 65/2028 0:154");
    want("the groups made", run(2, 1), "-1.0 200/2027 0:10, 0.0 300/2027 1055:0, 0.1 5/2028 1055:0, 3.0 58/2028 0:153, 3.0 65/2028 0:154");
    want("no own rounds", run(1, -1), "3.0 58/2028 0:153, 3.0 65/2028 0:154");
    own = 1, wr32(g_mem, COUNT, 1000);
    want("no list before", season_match_dates(CUP, 0, COUNT), "3.0 58/2028 0:153, 3.0 65/2028 0:154");
    printf(fails ? "" : "match_dates: ok\n");
    return fails != 0;
}
