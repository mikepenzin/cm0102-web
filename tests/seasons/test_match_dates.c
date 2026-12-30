/* ctest match_dates (C468): the list of match days in a season game (season_match_dates.c). A cup whose stages the season code
 * plays has the days of the stages that are made, of those that are planned, and of its own rounds. Another competition has the
 * days of its drawn tables where the class now says others, and else keeps its list, as the base game does. A qualifying
 * competition has the days of its matches (F177). */
#include "win.h"
#include "season_match_dates.h"
#include "../host.h"

#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>
#include <string.h>

static uint8_t memory[0xc00000];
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
#define STORE 0xa10000u         /* two year blocks */
#define NODES 0xa20000u
#define TODAY 0xae2c90u

static int fails, own, freed;
static int start = 2027;
int season_code_on(void) { return 1; }
int season_start_year(void) { return start; }
int season_changing_rules(void) { return 0; }
int season_cup_forms_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
int season_cup_groups_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
int season_chain_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
static long chain_draw;
long season_chain_draw_day(uint32_t c, int stage) { (void)c, (void)stage; return chain_draw; }
int season_cc26_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
int season_nl_waits(uint32_t comp) { (void)comp; return 0; }
int season_wc48(uint32_t comp) { (void)comp; return 0; }
int season_wc48_dates(uint32_t comp, long end, SeasonDates *d) { (void)comp, (void)end, (void)d; return 0; }
int season_nl_dates(uint32_t comp, SeasonDates *d) { (void)comp, (void)d; return 0; }
long season_nl_draw_abs(uint32_t comp) { (void)comp; return 0; }
void season_nl_march_dates(uint32_t comp, int now, SeasonDates *d) { (void)comp, (void)now, (void)d; }
int season_club_world_dates(uint32_t c, int now, SeasonDates *d) { (void)c, (void)now, (void)d; return 0; }
static int qualifier = 1;
int season_fifa_qualifier(uint32_t r, uint32_t h, uint32_t a) { (void)r, (void)h, (void)a; return qualifier; }
/* The plan puts every match day two days later, and the second leg one. */
static long plan_made[2];
void season_fifa_plan_days(int r, long made, const long *own, int n, long *plan) { (void)r, plan_made[0] = made; for (int i = 0; i < n; i++) plan[i] = own[i] + 2; }
void season_fifa_plan_legs(int r, long made, long a, long b, long *one, long *two) { (void)r, plan_made[1] = made, *one = a, *two = b + 1; }
static const char *file = "x";
const char *season_change_file(uint32_t c) { (void)c; return file; }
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

/* A match of stage s on day doy of 2027 + next. */
static int matches;
static void match(int s, int next, int doy)
{
    uint32_t n = NODES + 0x100u * (uint32_t)matches++, slot = STORE + 0x2000u * (uint32_t)next + 12u * (uint32_t)doy;
    wr32(g_mem, slot, n), wr32(g_mem, n, n + 0x10), wr32(g_mem, n + 0x12, n + 0x20), wr32(g_mem, n + 0x20, n + 0x40);
    wr32(g_mem, n + 0x26, 0), wr32(g_mem, n + 0x40 + 0x14, RECORD), g_mem[n + 0x40 + 0x42] = (uint8_t)s;
    wr16(g_mem, n + 0x40 + 0x2c, 2027), wr16(g_mem, n + 0x40 + 0x30, (uint16_t)(s < 0 || s == 2 ? 13 : 0));
}
static void empty_store(void)
{
    remove("fixtures_2028.tmp");
    memset(g_mem + STORE, 0, 0x4000), memset(g_mem + NODES, 0, 0x4000), matches = 0;
    for (uint32_t b = 0; b < 2; b++) {
        wr32(g_mem, STORE + 0x2000 * b + 0x112c, STORE + 0x2000 * (1 - b)), wr16(g_mem, STORE + 0x2000 * b + 0x1130, (uint16_t)(2027 + b));
    }
    wr32(g_mem, 0xae2a58, STORE), g_mem[0xb64738] = 1;
}

/* The same in the file of 2028: a match of the cup, or of another competition. */
static void file_match(int doy, int other)
{
    static uint8_t rows[8 * 0x4f + 4];
    static int n;
    uint8_t *r = rows + 4 + 0x4f * n++;
    r[0] = (uint8_t)other, r[0x2a] = (uint8_t)doy, r[0x2b] = (uint8_t)(doy >> 8), r[0x2c] = 2027 & 255, r[0x2d] = 2027 >> 8, rows[0] = (uint8_t)n;
    FILE *f = fopen("fixtures_2028.tmp", "wb");
    fwrite(rows, 0x4f, (size_t)n, f), fwrite(rows + 0x4f * n, 4, 1, f);
    fclose(f);
}

/* F177. The list before: rounds on days 200 and 230, a stage of match days on 250 and 257. */
static void qualifiers(void)
{
    wr32(g_mem, CUP + 0x45, 1), wr32(g_mem, CUP + 0xa3, 0), wr16(g_mem, CUP + 0x3c, 0);
    wr16(g_mem, TODAY, 100), wr16(g_mem, TODAY + 2, 2027);
    empty_store();
    if (run(0, -1) != LIST) fails++, printf("FAIL no match in the store: its list changed\n");
    match(0, 0, 250), match(0, 0, 257);
    if (run(0, -1) != LIST || freed) fails++, printf("FAIL the matches on the days of the list: its list changed\n");
    empty_store(), match(0, 0, 260), match(0, 0, 264);
    want("moved to another window", run(0, -1), "-1.0 200/2027 0:10, -1.1 230/2027 0:20, 0.0 260/2027 1152:0, 0.1 264/2027 1152:0");
    qualifier = 0;
    if (run(0, -1) != LIST) fails++, printf("FAIL matches of clubs: the list changed\n");
    qualifier = 1, wr32(g_mem, RECORD + 0x5d, RECORD);
    if (run(0, -1) != LIST) fails++, printf("FAIL a competition of one nation: the list changed\n");
    wr32(g_mem, RECORD + 0x5d, 0);
    empty_store(), match(0, 0, 252), match(0, 0, 258), match(0, 1, 3);
    want("a round on two days", run(0, -1), "-1.0 200/2027 0:10, -1.1 230/2027 0:20, 0.0 252/2027 1152:0, 0.1 258/2027 1152:0, 0.1 3/2028 1152:0");
    /* 2028 is not in memory (the second block holds 2026): its matches are in its file. */
    empty_store(), match(0, 0, 252), match(0, 0, 258), wr16(g_mem, STORE + 0x2000 + 0x1130, 2026);
    file_match(3, 0), file_match(200, 1), file_match(9, 1);
    want("a year in its file", run(0, -1), "-1.0 200/2027 0:10, -1.1 230/2027 0:20, 0.0 252/2027 1152:0, 0.1 258/2027 1152:0, 0.1 3/2028 1152:0");
    empty_store(), match(-1, 0, 204), match(0, 0, 260);
    want("the second round is not made", run(0, -1), "-1.0 204/2027 0:10, -1.1 230/2027 0:20, 0.1 260/2027 1152:0");
    wr16(g_mem, TODAY, 256);
    want("days that are over and had no match", run(0, -1), "-1.0 204/2027 0:10, 0.1 260/2027 1152:0");
    start = 2028;
    want("the same before the career", run(0, -1), "-1.0 204/2027 0:10, -1.1 230/2027 0:20, 0.0 250/2027 1152:0, 0.1 260/2027 1152:0");
    start = 2027;
    /* A stage without a match: the days that its draw will give. */
    file = "wc_asia_league", wr16(g_mem, TODAY, 100), empty_store(), match(0, 0, 250), match(0, 0, 257);
    row(0, -1, 0, 200, 2027, 0, 0), row(1, 1, 0, 230, 2027, 0, 23), row(2, 0, 0, 250, 2027, 0x480, 0), row(3, 1, 0, 237, 2027, 0, 24);
    own = freed = 0, wr32(g_mem, CUP + 0x30, 0xffffffffu), wr32(g_mem, COUNT, 4);
    wr16(g_mem, CUP + 0xb6, 120), wr16(g_mem, CUP + 0xb8, (uint16_t)(2027 - (int16_t)rd16(g_mem, CUP + 0x40)));
    uint32_t drawn = rd32(g_mem, CUP + 0x45);
    wr32(g_mem, CUP + 0x45, 0);
    want("before the draw", season_match_dates(CUP, LIST, COUNT), "-1.0 202/2027 0:0, 1.0 230/2027 0:23, 1.0 238/2027 0:24, 0.0 250/2027 1152:0, 0.0 257/2027 1152:0");
    /* The groups are drawn on day 120, and the ties are made on the day after the stage before them ends (its day is 202 now). */
    long season_abs_day(int y, int m, int d), jan = season_abs_day(2027, 1, 1);
    if (plan_made[0] != jan + 120 || plan_made[1] != jan + 203) fails++, printf("FAIL the days of the draws: %ld %ld\n", plan_made[0] - jan, plan_made[1] - jan);
    /* A round of the cup's own table is drawn on the day of its record. */
    uint32_t rounds = rd32(g_mem, CUP + 0xa3), at = NODES + 0x3000;
    uint16_t many = rd16(g_mem, CUP + 0x3c);
    wr32(g_mem, CUP + 0xa3, at), wr16(g_mem, CUP + 0x3c, 1), wr16(g_mem, at, 210), g_mem[at + 2] = 0, wr16(g_mem, at + 7, 20);
    row(0, -1, 0, 230, 2027, 0, 23), row(1, -1, 0, 237, 2027, 0, 24), own = 0, wr32(g_mem, COUNT, 2), wr32(g_mem, CUP + 0x45, 1);
    season_match_dates(CUP, LIST, COUNT);
    if (plan_made[1] != season_abs_day((int16_t)rd16(g_mem, CUP + 0x40), 1, 1) + 210) fails++, printf("FAIL the draw of a round: %ld\n", plan_made[1] - jan);
    wr32(g_mem, CUP + 0xa3, rounds), wr16(g_mem, CUP + 0x3c, many), wr32(g_mem, CUP + 0x45, drawn);
    /* A chain draws its groups on its own day, not today. */
    file = "new_goldcup_qual", chain_draw = jan + 240, empty_store();
    run(0, -1);
    if (plan_made[0] != jan + 240) fails++, printf("FAIL the draw day of a chain: %ld\n", plan_made[0] - jan);
    chain_draw = 0;
    /* The play-off of Asia with Oceania after a stage that ends late: 8 and 12 days after that end's next day (the plan adds 1). */
    file = "wc_asia_league", row(0, 11, 0, 291, 2027, 0, 23), row(1, 11, 0, 294, 2027, 0, 24), row(2, 12, 0, 282, 2027, 0, 3), row(3, 12, 0, 317, 2027, 0, 4);
    own = 0, wr32(g_mem, COUNT, 4), wr32(g_mem, CUP + 0x30, 0xffffffffu);
    want("a play-off after a late stage", season_match_dates(CUP, LIST, COUNT), "11.0 291/2027 0:23, 11.0 295/2027 0:24, 12.0 304/2027 0:3, 12.0 309/2027 0:4");
    file = "x";
    /* Asia: the class's table has the groups in stage 0 to come, and the first ties of stage 2 lie on their own days (no move). */
    wr16(g_mem, TODAY, 100), wr32(g_mem, CUP + 0x45, 0), empty_store(), match(2, 1, 31), match(2, 1, 32);
    want("ties on their own days before the draw", run(0, 2), "-1.0 200/2027 0:10, -1.1 230/2027 0:20, 0.0 250/2027 1152:0, 0.1 257/2027 1152:0, "
                                                              "1.0 300/2027 1055:0, 1.1 5/2028 1055:0, 2.0 31/2028 0:130, 2.0 32/2028 0:130");
    /* A start in the middle of a cycle: the days of matches that this career never makes do not stay ahead. */
    file = "wc_oceania_league", wr32(g_mem, CUP + 0x45, 1), wr16(g_mem, TODAY, 240), empty_store();
    want("an edition that is never played", run(0, -1), "-1.0 200/2027 0:10, -1.1 230/2027 0:20");
    file = "euro_champ_qual", start = 2028, wr16(g_mem, TODAY, 305), match(2, 1, 31), match(2, 1, 32);      /* two groups, on days 300 and 5 */
    want("groups that are never played, before play-offs that are", run(0, 2), "-1.0 200/2027 0:10, -1.1 230/2027 0:20, 1.0 300/2027 1055:0, 0.0 300/2027 1152:0, "
                                                                               "2.0 31/2028 0:130, 2.0 32/2028 0:130");
    /* Every match of the edition was played before the career: the stage after them is never made. */
    file = "wc_oceania_league", wr16(g_mem, TODAY, 240), empty_store(), match(-1, 0, 201), match(-1, 0, 229);
    want("a stage after an edition that is over before the career", run(0, -1), "-1.0 201/2027 0:10, -1.1 229/2027 0:20");
    start = 2027;
    want("the same in a running career", run(0, -1), "-1.0 201/2027 0:10, -1.1 229/2027 0:20, 0.0 252/2027 1152:0, 0.1 259/2027 1152:0");
    /* The first group is the competition's own table (stage -1). */
    file = "euro_champ_qual", start = 2028, wr16(g_mem, TODAY, 256), empty_store(), match(0, 0, 260), match(0, 0, 264);
    own = 0, wr32(g_mem, COUNT, 4), wr32(g_mem, CUP + 0x30, 0xffffffffu);
    row(0, -1, 0, 200, 2027, 0x43d, 0), row(1, -1, 1, 270, 2027, 0x43d, 0), row(2, 0, 0, 260, 2027, 0x480, 0), row(3, 0, 1, 264, 2027, 0x480, 0);
    want("the first group is never played", season_match_dates(CUP, LIST, COUNT), "-1.0 200/2027 1085:0, 0.0 260/2027 1152:0, 0.1 264/2027 1152:0");
    start = 2027;
    file = "x";
    wr16(g_mem, TODAY, 256);
    /* Asia: no draw, no list, but a stage of ties that are made. */
    wr32(g_mem, CUP + 0x45, 0), wr32(g_mem, COUNT, 1000), wr32(g_mem, CUP + 0x30, 2), own = 0;
    empty_store();
    if (season_match_dates(CUP, 0, COUNT) || season_match_dates_found()) fails++, printf("FAIL no draw and no match: a list\n");
    match(2, 1, 36), match(2, 1, 40);
    want("ties before the draw", season_match_dates(CUP, 0, COUNT),
         "0.0 300/2027 1055:0, 0.1 5/2028 1055:0, 2.0 36/2028 0:130, 2.0 40/2028 0:130");
    if (!season_match_dates_found()) fails++, printf("FAIL no draw: its matches are not seen\n");
    start = 2001;
    if (season_match_dates(CUP, 0, COUNT) || season_match_dates_found()) fails++, printf("FAIL the base game: a list\n");
    start = 2027;
    /* Oceania's first ties: a stage of the year before the competition's, and its matches have that year too. Before the draw
     * the class has two days for each match day of a group, and the matches will be on the first. */
    file = "wc_oceania_league", wr16(g_mem, TODAY, 20), wr16(g_mem, CUP + 0x40, 2028), wr32(g_mem, CUP + 0x30, 0);
    uint32_t group = rd32(g_mem, ARRAY);
    wr32(g_mem, ARRAY, KNOCKOUT), empty_store(), match(0, 1, 36), match(0, 1, 40);
    for (int i = 0; i < 2; i++) wr16(g_mem, NODES + 0x100u * (uint32_t)i + 0x40 + 0x30, 130);
    own = 0, wr32(g_mem, COUNT, 4);
    row(0, -1, 0, 200, 2028, 0x43d, 0), row(1, -1, 0, 201, 2028, 0x43d, 0), row(2, -1, 1, 205, 2028, 0x43d, 0), row(3, -1, 1, 207, 2028, 0x43d, 0);
    want("Oceania's first ties before the draw", season_match_dates(CUP, LIST, COUNT), "0.0 36/2028 0:130, 0.0 40/2028 0:130, -1.0 202/2028 1085:0, -1.1 207/2028 1085:0");
    if (!season_match_dates_found()) fails++, printf("FAIL Oceania's first ties are not seen\n");
    /* The draw frees the stage, and the ties stay in the list. */
    wr32(g_mem, ARRAY, group), wr32(g_mem, CUP + 0x30, 0xffffffffu), wr32(g_mem, CUP + 0x45, 1), wr16(g_mem, TODAY, 60), wr16(g_mem, TODAY + 2, 2028);
    match(-1, 1, 202), match(-1, 1, 207);
    for (int i = 2; i < 4; i++) wr16(g_mem, NODES + 0x100u * (uint32_t)i + 0x40 + 0x2c, 2028), wr16(g_mem, NODES + 0x100u * (uint32_t)i + 0x40 + 0x30, 0);
    wr32(g_mem, COUNT, 4);
    want("Oceania's first ties after the draw", season_match_dates(CUP, LIST, COUNT), "0.0 36/2028 0:130, 0.0 40/2028 0:130, -1.0 202/2028 1085:0, -1.1 207/2028 1085:0");
    file = "x", wr16(g_mem, CUP + 0x40, 2027);
}

int win_existing_file(const char *path, char *out, size_t room)
{
    FILE *f = fopen(path, "rb");
    if (f) fclose(f), snprintf(out, room, "%s", path);
    return f != NULL;
}
int host_open(const char *path, int flags, int mode) { return open(path, flags, mode); }
long host_read(int fd, void *buf, uint32_t n) { return read(fd, buf, n); }
int host_close(int fd) { return close(fd); }

int main(void)
{
    cpu.esp = 0x8000u;
    wr32(g_mem, 0xae23d0, RECORD), wr32(g_mem, CUP + 4, RECORD), wr32(g_mem, RECORD, 7), wr32(g_mem, CUP + 0xc, ARRAY);
    wr16(g_mem, CUP + 0x40, 2027), wr16(g_mem, CUP + 0x3c, 1);              /* one round of its own is played */
    for (uint32_t g = 0; g < 2; g++) {                                      /* Group A and B, on the same two days */
        uint32_t st = GROUPS + 0x100 * g;
        wr32(g_mem, ARRAY + 4 * g, st), wr32(g_mem, st, 0x96d0f0), wr16(g_mem, st + 0x3a, (uint16_t)(0x43d + g));
        wr16(g_mem, st + 0xa9, 2), wr32(g_mem, st + 0xba, DAYS);
    }
    wr16(g_mem, DAYS, 300), wr16(g_mem, DAYS + 0x41, 5), wr16(g_mem, DAYS + 0x41 + 2, 1);
    wr32(g_mem, ARRAY + 8, KNOCKOUT), wr32(g_mem, KNOCKOUT, 0x969468), wr16(g_mem, KNOCKOUT + 0x3c, 1), wr16(g_mem, KNOCKOUT + 0x40, 2027), wr32(g_mem, KNOCKOUT + 0xa3, ROUNDS);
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
    qualifiers();
    remove("fixtures_2028.tmp");
    printf(fails ? "" : "match_dates: ok\n");
    return fails != 0;
}
