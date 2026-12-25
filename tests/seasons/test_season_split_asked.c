/* F169: a league that splits after its table is asked for its match dates (Comp::build_match_date_list 0x48d500: the Schedule
 * tab, a scout). The question must not set the league up again, and a save made after such a question in an older build must
 * not split again. Every league and season of the rules table with a split, on a game memory of its own: season_sizes.c and
 * season_split.c, with the rules table (argument 1); what else they link to stays unresolved, as these paths do not reach
 * it (CMakeLists.txt). */
#include "win.h"
#include "season_league.h"
#include "season_rules.h"
#include "season_sizes.h"
#include "season_split.h"
#include "season_template.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define OBJ 0x20000u
#define REC 0x21000u
#define ROWS 0x22000u
#define PLACES 0x24000u
#define COUNT_AT 0x28000u
#define DATES 0x30000u
#define BLOCK 0x40000u      /* the year block of the fixtures */
#define LISTS 0x42000u
#define LIST 0x42100u
#define NODE 0x42200u
#define FIXTURE 0x42300u
#define CLUB_TABLE 0x50000u
#define HEAP 0x100000u
#define TOP 0x900000u
#define NODES 0x60000u      /* the matches of a whole table */
#define CLASS 0x68000u      /* the vtable */
#define SCHEDULE 0x700000u  /* its create_schedule */
#define HAVE 44            /* the dates of the class: enough for every league */

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
static uint32_t heap;
static const char *file;
static int start;

uint32_t rt_heap_top(void) { return 0xb70000u; }
const char *season_change_file(uint32_t obj) { return obj == OBJ ? file : "other"; }
int season_game_changes(void) { return 1; }
int season_changing_rules(void) { return 0; }
int season_change_is_creating(void) { return 0; }
int season_start_year(void) { return start; }
int season_arg_cal_row_season(const char *f, const SeasonRule *r) { (void)f; return r->season; }
int season_move_split_allowed(uint32_t obj, const char *f, int calendar) { (void)obj, (void)f, (void)calendar; return 1; }
static int set_ups;         /* the A-League's club exchange, a step of a new season */
void season_closed_rules(uint32_t obj) { (void)obj, set_ups++; }
int season_ita_cap(uint32_t obj, int cap) { (void)obj; return cap; }
int season_sizes_asia_meetings(const char *f, int season, int m) { (void)f, (void)season; return m; }
int season_arg_second_meetings(uint32_t obj, int m) { (void)obj; return m; }
int season_arg_second_join(uint32_t obj, uint32_t count) { (void)obj, (void)count; return 0; }
int season_arg_second_zones(uint32_t obj, int n, int *a, int *b, int *d) { (void)obj, (void)n, (void)a, (void)b, (void)d; return 0; }
int season_jap_vision_regions(uint32_t obj, int n, int *a, int *b) { (void)obj, (void)n, (void)a, (void)b; return 0; }
int season_den2_dates(uint32_t obj, const char *f, int *m) { (void)obj, (void)f, (void)m; return 0; }
int season_sizes_irl_class_meetings(const char *f, int n, int m) { (void)f, (void)n, (void)m; return 0; }
int season_sizes_bra_extra(uint32_t obj, const char *f) { (void)obj, (void)f; return 0; }
int season_sizes_bra_earlier(const char *f) { (void)f; return 0; }
int season_sizes_asia_earlier(const char *f) { (void)f; return 0; }
int season_calendar_template(uint32_t obj, const char *f, int base, int *days, int n, int *cut) { (void)obj, (void)f, (void)base, (void)days, (void)n; *cut = 0; return 0; }
int season_gre_po_cut(uint32_t obj, const char *f, int base) { (void)obj, (void)f, (void)base; return 0; }
int season_move_template(uint32_t obj, const char *f, int base, const int *days, int n, int rounds, int more, int mode, int earlier,
                         int probe, int *od, int *of, int *count, SeasonTemplateDate *plan)
{
    (void)obj, (void)f, (void)base, (void)days, (void)n, (void)rounds, (void)more, (void)mode, (void)earlier, (void)probe, (void)od, (void)of, (void)plan;
    *count = 0;
    return 0;
}
void season_arg_update(uint32_t o) { (void)o; }
void season_subgroups_update(uint32_t o) { (void)o; }
void season_den_update(uint32_t o) { (void)o; }
void season_bel_po_update(uint32_t o) { (void)o; }
void season_bel_third_update(uint32_t o) { (void)o; }
uint32_t rt_host_fn(const char *name, RtFn fn) { (void)name, (void)fn; return 0x63000000u; }

/* malloc 0x944e46 and free 0x9452ca; the class's create_schedule (the dates of the sections) gives dates only where `gives` is set. */
static int gives;
static void class_dates(uint32_t count_at);
uint32_t rt_callback(uint32_t fn, int n, const uint32_t *args)
{
    if (fn == SCHEDULE && gives) {
        class_dates(args[1]);
        season_sizes_schedule(OBJ, -1, args[1]);
        return cpu.eax;
    }
    if (fn != 0x944e46u || n != 1 || heap + args[0] > TOP) return 0;
    uint32_t p = heap;
    heap += (args[0] + 15u) & ~15u;
    return p;
}

void o_006847c0(void) {}
void f_006847c0(void);
static void next_day(void) { cpu.ecx = OBJ, f_006847c0(); }

static int fails;
static void check(int ok, const char *what, int season)
{
    if (!ok && fails++ < 40) printf("FAIL %s %d: %s\n", file, season, what);
}

static void class_dates(uint32_t count_at)
{
    memset(g_mem + DATES, 0, HAVE * 0x41);
    for (int k = 0; k < HAVE; k++) {
        int day = 210 + 7 * k;
        wr16(g_mem, DATES + (uint32_t)k * 0x41u, (uint16_t)(day % 365)), wr16(g_mem, DATES + (uint32_t)k * 0x41u + 2, (uint16_t)(day / 365));
    }
    wr16(g_mem, count_at, HAVE);
    cpu.eax = DATES;
}

static uint32_t ask(void)
{
    heap = HEAP;
    class_dates(COUNT_AT);
    season_sizes_schedule(OBJ, -1, COUNT_AT);
    return cpu.eax;
}

static int s16(uint32_t at) { return (int16_t)rd16(g_mem, OBJ + at); }

/* A match in the store `ahead` days from today, of the record and the stage. */
static void fixture(int ahead, uint32_t rec, int stage)
{
    memset(g_mem + BLOCK, 0, 0x2400);
    wr16(g_mem, BLOCK + 0x1130u, (uint16_t)start), wr32(g_mem, BLOCK + 0x112cu, BLOCK);
    wr32(g_mem, BLOCK + 4u * (uint32_t)(3 * (100 + ahead) + 1), LISTS);
    wr32(g_mem, LISTS + 4u, LIST), wr32(g_mem, LIST + 2u, NODE), wr32(g_mem, NODE, FIXTURE), wr32(g_mem, NODE + 6u, 0);
    wr32(g_mem, FIXTURE + 0x14u, rec), g_mem[FIXTURE + 0x42u] = (uint8_t)stage;
}

static void played(int n, int first, int others)
{
    for (int i = 0; i < n; i++) g_mem[ROWS + 0x3bu * (uint32_t)i + 0x11u] = (uint8_t)(i ? others : first);
}

/* The store with a table of n matches, all on one day of the edition. */
static void table_on(int day, int n)
{
    int off, doy;
    season_template_split(start, day, &off, &doy);
    memset(g_mem + BLOCK, 0, 0x2400);
    wr16(g_mem, BLOCK + 0x1130u, (uint16_t)(start + off)), wr32(g_mem, BLOCK + 0x112cu, BLOCK);
    wr32(g_mem, BLOCK + 4u * (uint32_t)(3 * doy), LISTS);
    wr32(g_mem, LISTS + 4u, LIST), wr32(g_mem, LIST + 2u, NODES);
    for (int i = 0; i < n; i++) wr32(g_mem, NODES + 10u * (uint32_t)i, FIXTURE), wr32(g_mem, NODES + 10u * (uint32_t)i + 6u, i + 1 < n ? NODES + 10u * (uint32_t)(i + 1) : 0);
    wr32(g_mem, FIXTURE + 0x14u, REC), g_mem[FIXTURE + 0x42u] = 0xff;
}

static int first_day(int (*day)[2]) { return season_template_day(start, day[0][0] - start, day[0][1]); }

/* C468: the days after the split are in the list, before it and after it; a split that came late moved them on. */
static void days_of(int meetings, int marker, int matches, int after, int n, int season)
{
    int plan[64][2], made[64][2];
    gives = 1, heap = HEAP;
    wr32(g_mem, OBJ, CLASS), wr32(g_mem, CLASS + 0x3cu, SCHEDULE);
    wr16(g_mem, OBJ + 0x3cu, (uint16_t)meetings), wr16(g_mem, OBJ + 0xa7u, (uint16_t)matches), wr32(g_mem, OBJ + 0xa3u, 0);
    uint8_t was[0xe0];
    memcpy(was, g_mem + OBJ, sizeof was);
    season_sizes_listing(1);
    int before = season_split_days(OBJ, plan, 64);
    check(before >= matches - after, "no days after the split", season);
    check(!memcmp(was, g_mem + OBJ, sizeof was), "the days after the split change the league", season);
    wr16(g_mem, OBJ + 0x3cu, (uint16_t)marker);
    int first = first_day(plan);
    table_on(first - 5, n * after / 2);
    check(season_split_days(OBJ, made, 64) == before && !memcmp(plan, made, (size_t)before * sizeof *plan), "a split in time moves its days", season);
    table_on(first + 2, n * after / 2);
    check(season_split_days(OBJ, made, 64) == before && first_day(made) == first + 3, "the days of a late split are not after it", season);
    season_sizes_listing(0);
    gives = 0;
}

static int splits;
static void season_of(const SeasonLeagueRule *r, int season)
{
    int n = 0, most = 0, rounds;
    for (int k = 0; k < SEASON_LEAGUE_PARTS && r->split_size[k] > 0; k++) {
        n += r->split_size[k];
        if (r->split_meetings[k] > most) most = r->split_meetings[k];
    }
    int after = r->split_after, meetings = r->meetings, marker = meetings + most;
    start = season;
    memset(g_mem + OBJ, 0, 0x10000);
    wr32(g_mem, OBJ + 4u, REC), wr16(g_mem, OBJ + 0x40u, (uint16_t)season), wr16(g_mem, OBJ + 0x3eu, (uint16_t)n);
    wr16(g_mem, OBJ + 0x3cu, (uint16_t)meetings), wr32(g_mem, OBJ + 0xb1u, ROWS);
    wr32(g_mem, 0xae23b4u, CLUB_TABLE), wr32(g_mem, 0xae235cu, (uint32_t)n);
    for (int i = 0; i < n; i++) wr32(g_mem, CLUB_TABLE + 0x245u * (uint32_t)i + 0x57u, REC);
    for (int i = 0; i < n; i++) wr32(g_mem, ROWS + 0x3bu * (uint32_t)i + 9u, PLACES + 0x80u * (uint32_t)i);
    /* The set-up of the season; +0xa9 is the count of set_up_rules. */
    ask();
    rounds = meetings * (n + (n & 1) - 1);
    if (s16(0x3c) != meetings || s16(0xa7) <= after) {
        printf("no split in this game: %s %d, %d clubs, meetings %d, matches %d, the table %d\n", file, season, n, s16(0x3c), s16(0xa7), after);
        return;
    }
    splits++;
    int matches = s16(0xa7);
    wr16(g_mem, OBJ + 0xa9u, (uint16_t)rounds);

    /* Asked before the split and after it: every field of the league stays, and the dates are the same. */
    uint8_t was[0xe0];
    memcpy(was, g_mem + OBJ, sizeof was);
    wr32(g_mem, 0xae2a58u, BLOCK), g_mem[0xb64738u] = 3;
    set_ups = 0;
    season_sizes_listing(1);
    ask();
    int dates = (int16_t)rd16(g_mem, COUNT_AT);
    check(!memcmp(was, g_mem + OBJ, sizeof was), "asked before the split, the league changes", season);
    wr16(g_mem, OBJ + 0x3cu, (uint16_t)marker), memcpy(was, g_mem + OBJ, sizeof was);
    uint32_t list = ask();
    season_sizes_listing(0);
    check(!memcmp(was, g_mem + OBJ, sizeof was), "asked after the split, the league changes", season);
    check(!set_ups, "a question runs a step of a new season", season);
    check(dates == rounds && (int16_t)rd16(g_mem, COUNT_AT) == rounds && list, "the dates are not those of the table", season);

    days_of(meetings, marker, matches, after, n, season);
    wr32(g_mem, OBJ, 0);

    /* The ordinary split comes when every club has played its table, whatever other matches there are. */
    wr16(g_mem, 0xae2c90u, 100), wr16(g_mem, 0xae2c92u, (uint16_t)season);
    wr16(g_mem, OBJ + 0x3cu, (uint16_t)meetings);
    fixture(3, REC, -1), played(n, after - 1, after), next_day();
    check(s16(0x3c) == meetings && s16(0xa7) == matches, "the split comes before the end of the table", season);
    static const struct { int ahead; uint32_t rec; int stage; const char *what; } OTHER[] = {
        {0, REC, -1, "no split: a match of today"}, {3, REC + 0x100u, -1, "no split: another league's match"},
        {3, REC, 4, "no split: a match of another stage"}};
    for (int k = 0; k < 3; k++) {
        wr16(g_mem, OBJ + 0x3cu, (uint16_t)meetings), wr16(g_mem, OBJ + 0xa7u, (uint16_t)matches);
        fixture(OTHER[k].ahead, OTHER[k].rec, OTHER[k].stage), played(n, after, after), next_day();
        check(s16(0xa7) == after, OTHER[k].what, season);       /* split() ran: no dates here, so the table ends */
    }

    /* A save of an older build, asked after its split: +0x3c says "not split", but the sections are there. */
    for (int k = 0; k < 2; k++) {
        wr16(g_mem, OBJ + 0x3cu, (uint16_t)meetings), wr16(g_mem, OBJ + 0xa7u, (uint16_t)matches), wr32(g_mem, OBJ + 0xa3u, 0);
        fixture(3, k ? REC + 0x100u : REC, -1), played(n, after + k, after), next_day();
        check(s16(0x3c) == marker && s16(0xa7) == matches && rd32(g_mem, OBJ + 0xa3u) != 0,
              k ? "it splits again after a section's first match" : "it splits again with its sections to come", season);
    }
}

int main(int argc, char **argv)
{
    g_mem = calloc(1, 0xb80000);
    if (!g_mem || argc != 2 || season_rules_load(argv[1]) <= 0) return 2;
    freopen("/dev/null", "w", stderr);
    int seasons = 0;
    for (int k = 0; k < season_grown_count; k++)
        for (int y = 2002; y <= 2030; y++) {
            file = season_grown[k].file;
            const SeasonRule *e = season_league_edition_row(file, y);
            const SeasonLeagueRule *r = e ? season_league_row(file, e->season) : NULL;
            if (!r || r->split_after <= 0 || r->split_size[1] <= 0) continue;
            season_of(r, y);
            seasons++;
        }
    if (splits < 100) fails++, printf("FAIL only %d of %d seasons with a split\n", splits, seasons);
    printf(fails ? "season_split_asked: %d failed\n" : "season_split_asked: ok (%d seasons)\n", fails ? fails : splits);
    return fails != 0;
}
