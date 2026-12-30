/* The club moves of a new game leave no class and no cup short of the clubs that it must have
 * (docs/research/2026-12-23-later-data-earlier-start.md). The test runs the real move_clubs of season_clubs.c, by its
 * wrap of 0x524d70, on a small club table. What the moves ask of the other season files is off (the stubs below). */
#include "win.h"
#include "season_clubs.h"
#include "season_closed.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

/* The other season files: no rule of theirs has a say here. */
static int year;
uint32_t rt_heap_top(void) { return 0xb00000u; }
uint32_t win_static_alloc(uint32_t n) { (void)n; return 0x20000u; }
FILE *host_fopen(const char *path, const char *mode) { return fopen(path, mode); }
void rt_fatal(const char *f, ...) { printf("fatal: %s\n", f); exit(3); }
void o_00524d70(void) {}
void f_00524d70(void);
char season_arg_zone_of(int s, int id, const char *n) { (void)s, (void)id, (void)n; return 0; }
int season_bel_barred(uint32_t c, uint32_t d) { (void)c, (void)d; return 0; }
int season_bel_third_class_size(const char *d, int s) { (void)d, (void)s; return -1; }
int season_bra_third_clubs(int s) { (void)s; return -1; }
int season_changing_rules(void) { return 0; }
int season_closed_abroad(const char *l, const char *n, const char *s) { (void)l, (void)n, (void)s; return 0; }
int season_closed_all_star(uint32_t c) { (void)c; return 0; }
int season_closed_club(const char *l, const char *n, const char *s) { (void)l, (void)n, (void)s; return -1; }
const char *season_closed_league(const char *d) { (void)d; return NULL; }
int season_closed_waits(const char *n, const char *s, int y) { (void)n, (void)s, (void)y; return 0; }
void season_data_path(const char *g, const char *n, char *o, size_t z) { (void)g, (void)n; if (z) *o = 0; }
int season_den2_sized(void) { return 0; }
int season_divisions_class_size(const char *d, int s) { (void)d, (void)s; return -1; }
uint32_t season_divisions_leaver_division(uint32_t d, int s) { (void)d, (void)s; return 0; }
int season_divisions_list_on(const char *d, int s) { (void)d, (void)s; return 1; }
int season_divisions_new_record(const char *d) { (void)d; return 0; }
int season_divisions_real_least(const char *d, int s) { (void)d, (void)s; return -1; }
void season_divisions_real_total(int s, int t) { (void)s, (void)t; }
int season_esp_barred(uint32_t c, uint32_t d, uint32_t (*p)(uint32_t)) { (void)c, (void)d, (void)p; return 0; }
void season_esp_second_moves(void) {}
int season_fin_barred(uint32_t c, uint32_t d) { (void)c, (void)d; return 0; }
int season_fin_first_class_size(const char *n, int s) { (void)n, (void)s; return -1; }
uint32_t season_fin_first_leaver(uint32_t d, int s) { (void)d, (void)s; return 0; }
int season_fin_first_list_on(const char *d, int s) { (void)d, (void)s; return 1; }
int season_game_changes(void) { return 1; }
int season_mls_division_size(const char *d, int s) { (void)d, (void)s; return -1; }
int season_pol_first_clubs(int s) { (void)s; return -1; }
int season_records_club(int s, const char *r) { (void)s, (void)r; return -1; }
void season_records_fill(int s) { (void)s; }
int season_second_barred(uint32_t c, uint32_t d) { (void)c, (void)d; return 0; }
void season_sizes_cro_new_game(int s) { (void)s; }
int season_sizes_edition(const char *f, int y) { (void)f; return y; }
int season_sizes_on(void) { return 1; }
int season_sizes_plays_short(const char *f) { (void)f; return 0; }
int season_start_year(void) { return year; }
void season_tur_groups_scan(void) {}
int season_tur_groups_tagged(uint32_t c) { (void)c; return 0; }
/* The rows of the test's season: 16 clubs in the two Portuguese leagues and the Russian Premier Division, 12 in the Irish
 * Premier Division. */
int season_sizes_clubs(const char *f, int s) { (void)s; return !strncmp(f, "por_", 4) || !strcmp(f, "rus_prm") ? 16 : !strncmp(f, "bel_", 4) ? 18 : -1; }
int season_sizes_data_clubs(const char *f, int s) { (void)s; return !strcmp(f, "ire_prm") ? 12 : -1; }
void season_closed_plan(const char *l, int s, int w, const ClosedClub *c, int n, int *a, ClosedResult *r)
{ (void)l, (void)s, (void)w, (void)c, (void)n, (void)a, (void)r; }
int season_closed_places(const ClosedClub *c, const int *a, const unsigned *f, const int *p, int n, unsigned *t)
{ (void)c, (void)a, (void)f, (void)p, (void)n, (void)t; return 0; }
/* 0x540a50, the linked club: here a club whose byte +0x244 is set is a second team. */
uint32_t rt_callback(uint32_t fn, int n, const uint32_t *a) { return fn == 0x540a50u && n == 3 && g_mem[a[0] + 0x244u]; }

#define CLUB_AT 0x100000u
#define COMP_AT 0x80000u
#define NATION_AT 0x90000u
#define CLUB 0x245u
#define COMP 0x6bu
#define NATION 0x122u
enum { IRE, BEL, POR, RUS, NATIONS };
enum { IRE_PRM, IRE_FIRST, BEL_1, BEL_2, BEL_A, BEL_B, BEL_4, POR_PRM, POR_2, POR_N, POR_C, POR_S, POR_3, LOWER, RUS_PRM, RUS_WEST, COMPS };
static const struct { const char *name; int nation, rank; uint32_t key; } COMP_ROW[COMPS] = {
    {"Irish Premier Division", IRE, 10, 0}, {"Irish First Division", IRE, 8, 0},
    {"Belgian First Division", BEL, 15, 0}, {"Belgian Second Division", BEL, 10, 0},
    {"Belgian Third Division A", BEL, 6, 0}, {"Belgian Third Division B", BEL, 6, 0},
    {"Belgian Fourth Division  A", BEL, 4, 0},
    {"Portuguese Premier League", POR, 15, 0x9cf60cu}, {"Portuguese Second League", POR, 13, 0x9cf610u},
    {"Portuguese Second Division B North", POR, 8, 0x9cf614u},
    {"Portuguese Second Division B Central", POR, 8, 0x9cf618u},
    {"Portuguese Second Division B South", POR, 8, 0x9cf61cu},
    {"Portuguese Third Division", POR, 4, 0x9cf620u}, {"A Lower Division", -1, 0, 0x9cf764u},
    {"Russian Premier Division", RUS, 1, 0}, {"Russian Second Division - West", RUS, 3, 0},
};
static int clubs;

static uint32_t club_at(int i) { return CLUB_AT + (uint32_t)i * CLUB; }
static uint32_t comp_at(int k) { return COMP_AT + (uint32_t)k * COMP; }

static void fresh(void)
{
    memset(g_mem, 0, 0xb00000);
    clubs = 0;
    for (int k = 0; k < COMPS; k++) {
        wr32(g_mem, comp_at(k), (uint32_t)k);
        strcpy(win_str(comp_at(k) + 4), COMP_ROW[k].name);
        if (COMP_ROW[k].nation >= 0) wr32(g_mem, comp_at(k) + 0x5du, NATION_AT + (uint32_t)COMP_ROW[k].nation * NATION);
        wr16(g_mem, comp_at(k) + 0x69u, (uint16_t)COMP_ROW[k].rank);
        if (COMP_ROW[k].key) wr32(g_mem, COMP_ROW[k].key, (uint32_t)k);
    }
    for (int n = 0; n < NATIONS; n++) wr32(g_mem, NATION_AT + (uint32_t)n * NATION, (uint32_t)n);
    wr32(g_mem, 0x9cf434u, POR);
    wr32(g_mem, 0x9cf7c0u, 0xffffffffu);        /* the record of all three groups: no club of the data has it */
    wr32(g_mem, 0x9cf6b8u, 0xffffffffu);
    wr32(g_mem, 0x9cf2c0u, 100);                /* Denmark: not here */
}

static void add(int n, int nation, int comp, const char *name)
{
    for (int k = 0; k < n; k++, clubs++) {
        uint32_t c = club_at(clubs);
        wr32(g_mem, c, (uint32_t)clubs);
        snprintf(win_str(c + 4), 52, "%s %d", name, k);
        wr32(g_mem, c + 0x53u, NATION_AT + (uint32_t)nation * NATION);
        if (comp >= 0) wr32(g_mem, c + 0x57u, comp_at(comp));
        wr16(g_mem, c + 0x80u, (uint16_t)(5000 - clubs));
    }
}

static void moves(const char *list)
{
    int n = 0;
    for (const char *p = list; *p; p++) n += *p == '\n';
    FILE *f = fopen("clubs_short_test.tsv", "wb");
    fprintf(f, "#bosman-clubs\t1\t%d\nseason\tdivision\tclub_id\tclub\treal\n%s", n, list);
    fclose(f);
    if (!season_clubs_load("clubs_short_test.tsv")) printf("FAIL the list does not load\n"), exit(2);
    remove("clubs_short_test.tsv");
    wr32(g_mem, 0xae23b4u, CLUB_AT);
    wr32(g_mem, 0xae235cu, (uint32_t)clubs);
    wr32(g_mem, 0xae23d0u, COMP_AT);
    wr32(g_mem, 0xae2378u, COMPS);
    wr32(g_mem, 0xae23a8u, NATION_AT);
    f_00524d70();
}

static int holds(int comp)
{
    int n = 0;
    for (int i = 0; i < clubs; i++) n += rd32(g_mem, club_at(i) + 0x57u) == comp_at(comp);
    return n;
}

static int fails;
static void check(const char *what, int got, int want)
{
    if (got != want) fails++, printf("FAIL %s: %d, not %d\n", what, got, want);
}

/* The place of a listed club that the data lacks, and no club of the nation without a division. */
static void test_no_free_club(void)
{
    char list[4096], *p = list;
    fresh();
    year = 2016;
    add(12, IRE, IRE_PRM, "Prem");
    add(10, IRE, IRE_FIRST, "First");
    for (int k = 0; k < 11; k++) p += sprintf(p, "2016\tIrish Premier Division\t%d\tPrem %d\tPrem %d\n", k, k, k);
    p += sprintf(p, "2016\tIrish Premier Division\t-1\tGone\tGone\n");
    /* The twelfth of the data plays below that year, as in the data of 2026. */
    p += sprintf(p, "2016\tIrish First Division\t11\tPrem 11\tPrem 11\n");
    moves(list);
    check("Irish Premier Division (its class takes 10 or 12)", holds(IRE_PRM), 12);

    fresh();
    year = 2010;
    add(16, BEL, BEL_A, "A");           /* clubs 0 to 15 */
    add(16, BEL, BEL_B, "B");
    add(18, BEL, BEL_1, "Top");
    add(18, BEL, BEL_2, "Next");
    add(20, BEL, BEL_4, "Fourth");
    p = list;
    for (int k = 0; k < 16; k++) p += sprintf(p, "2010\tBelgian Third Division A\t%d\t%s %d\tx\n", k, k < 14 ? "A" : "B", k < 14 ? k : k - 14);
    for (int k = 2; k < 16; k++) p += sprintf(p, "2010\tBelgian Third Division B\t-1\tB %d\tx\n", k);
    p += sprintf(p, "2010\tBelgian Third Division B\t-1\tGone\tGone\n2010\tBelgian Third Division B\t-1\tLost\tLost\n");
    moves(list);
    check("Belgian Third Division B (its class takes 16)", holds(BEL_B), 16);
}

/* The data of September 2022 ranks the Russian Premier Division below the zones, so no division is below it (F146, C439). */
static void test_nothing_below(void)
{
    fresh();
    year = 2008;
    add(14, RUS, RUS_PRM, "Prem");      /* clubs 0 to 13 */
    add(12, RUS, RUS_WEST, "West");     /* clubs 14 to 25, the best first */
    strcpy(win_str(club_at(15) + 4), "West II");
    moves("2008\tRussian Premier Division\t0\tPrem 0\tPrem 0\n");
    check("Russian Premier Division with nothing below it", holds(RUS_PRM), 16);
    check("the zone", holds(RUS_WEST), 10);
    check("the zone's best club goes up", rd32(g_mem, club_at(14) + 0x57u) == comp_at(RUS_PRM), 1);
    check("a second team stays", rd32(g_mem, club_at(15) + 0x57u) == comp_at(RUS_WEST), 1);
    check("the next first team goes up", rd32(g_mem, club_at(17) + 0x57u) == comp_at(RUS_PRM), 1);     /* 16, "West 2", counts as a second team */
}

/* A listed club that the data has under the name of another season (season_club_names). */
static void test_other_names(void)
{
    fresh();
    year = 2004;
    add(16, RUS, RUS_PRM, "Prem");      /* clubs 0 to 15 */
    add(4, RUS, RUS_WEST, "West");      /* clubs 16 to 19 */
    strcpy(win_str(club_at(16) + 4), "Zenit St. Petersburg");
    strcpy(win_str(club_at(17) + 4), "Dynamo Moscow");
    strcpy(win_str(club_at(18) + 4), "Zenit 2 St. Petersburg");
    moves("2004\tRussian Premier Division\t-1\tZenith St. Petersburg\tZenith St. Petersburg\n"
          "2004\tRussian Premier Division\t-1\tDinamo Moscow\tDinamo Moscow\n");
    check("Zenit under its other name", rd32(g_mem, club_at(16) + 0x57u) == comp_at(RUS_PRM), 1);
    check("Dynamo Moscow under its other name", rd32(g_mem, club_at(17) + 0x57u) == comp_at(RUS_PRM), 1);
    check("the second team stays", rd32(g_mem, club_at(18) + 0x57u) == comp_at(RUS_WEST), 1);
    check("the Premier Division keeps its count", holds(RUS_PRM), 16);

    /* Two clubs of the data have a name of the club: neither is taken. */
    fresh();
    add(16, RUS, RUS_PRM, "Prem");
    add(4, RUS, RUS_WEST, "West");
    strcpy(win_str(club_at(16) + 4), "Zenit St. Petersburg");
    strcpy(win_str(club_at(17) + 4), "Zenit St. Petersburg");
    moves("2004\tRussian Premier Division\t-1\tZenith St. Petersburg\tZenith St. Petersburg\n");
    check("two clubs with the name", rd32(g_mem, club_at(16) + 0x57u) == comp_at(RUS_PRM), 0);

    /* The club of the name is another listed club of the season: it keeps its own place. */
    fresh();
    add(16, RUS, RUS_PRM, "Prem");
    add(4, RUS, RUS_WEST, "West");
    strcpy(win_str(club_at(16) + 4), "Zenit St. Petersburg");
    moves("2004\tRussian Premier Division\t-1\tZenith St. Petersburg\tZenith St. Petersburg\n"
          "2004\tRussian Second Division - West\t16\tZenit St. Petersburg\tZenit St. Petersburg\n");
    check("a club that another row has", rd32(g_mem, club_at(16) + 0x57u) == comp_at(RUS_WEST), 1);

    /* C440: a small club has the list's name but for a word such as "FC", and the club itself is there under another
     * name: the list's club is the second. "Feyenoord" of 2006 is "Feyenoord Rotterdam", not "SC Feyenoord". */
    fresh();
    add(16, RUS, RUS_PRM, "Prem");
    add(4, RUS, RUS_WEST, "West");
    strcpy(win_str(club_at(16) + 4), "FC Zenith St. Petersburg");
    strcpy(win_str(club_at(17) + 4), "Zenit St. Petersburg");
    moves("2004\tRussian Premier Division\t-1\tZenith St. Petersburg\tZenith St. Petersburg\n");
    check("the club, not the one with a like name", rd32(g_mem, club_at(17) + 0x57u) == comp_at(RUS_PRM), 1);
    check("the one with a like name stays", rd32(g_mem, club_at(16) + 0x57u) == comp_at(RUS_PRM), 0);

    /* The other name is that of another listed club: the like name counts as before. */
    fresh();
    add(16, RUS, RUS_PRM, "Prem");
    add(4, RUS, RUS_WEST, "West");
    strcpy(win_str(club_at(16) + 4), "FC Zenith St. Petersburg");
    strcpy(win_str(club_at(17) + 4), "Zenit St. Petersburg");
    moves("2004\tRussian Premier Division\t-1\tZenith St. Petersburg\tZenith St. Petersburg\n"
          "2004\tRussian Second Division - West\t17\tZenit St. Petersburg\tZenit St. Petersburg\n");
    check("the like name, when a row has the other", rd32(g_mem, club_at(16) + 0x57u) == comp_at(RUS_PRM), 1);

    /* More listed clubs than places: a club with another name puts out no club that the list finds by its own. */
    static char list[2048];
    int n = snprintf(list, sizeof list, "2004\tRussian Premier Division\t-1\tZenith St. Petersburg\tZenith St. Petersburg\n");
    for (int i = 0; i < 16; i++)
        n += snprintf(list + n, sizeof list - (size_t)n, "2004\tRussian Premier Division\t%d\tPrem %d\tPrem %d\n", i, i, i);
    fresh();
    add(16, RUS, RUS_PRM, "Prem");
    add(4, RUS, RUS_WEST, "West");
    strcpy(win_str(club_at(16) + 4), "Zenit St. Petersburg");
    moves(list);
    check("the listed clubs found by name stay", rd32(g_mem, club_at(15) + 0x57u) == comp_at(RUS_PRM), 1);

    /* C442: of two clubs with another name, the one that the data has in the division stays. */
    n = snprintf(list, sizeof list, "2004\tRussian Premier Division\t-1\tDinamo Moscow\tDinamo Moscow\n"
                                    "2004\tRussian Premier Division\t-1\tZenith St. Petersburg\tZenith St. Petersburg\n");
    for (int i = 0; i < 15; i++)
        n += snprintf(list + n, sizeof list - (size_t)n, "2004\tRussian Premier Division\t%d\tPrem %d\tPrem %d\n", i, i, i);
    fresh();
    add(16, RUS, RUS_PRM, "Prem");
    add(4, RUS, RUS_WEST, "West");
    strcpy(win_str(club_at(15) + 4), "Zenit St. Petersburg");
    strcpy(win_str(club_at(16) + 4), "Dynamo Moscow");
    moves(list);
    check("a club that is there stays", rd32(g_mem, club_at(15) + 0x57u) == comp_at(RUS_PRM), 1);
}

/* The Portuguese Cup has 164 places (0x7ce234). */
static void portugal(int lower)
{
    fresh();
    year = 2010;
    add(18, POR, POR_PRM, "Prem");
    add(18, POR, POR_2, "Second");
    add(20, POR, POR_N, "North");
    add(20, POR, POR_C, "Central");
    add(20, POR, POR_S, "South");
    add(13, POR, POR_3, "Third");
    add(lower, POR, LOWER, "Lower");
    for (int i = 40; i < 43; i++) g_mem[club_at(i) + 0x244u] = 1;       /* three second teams in the North */
    moves("2010\tPortuguese Premier League\t0\tPrem 0\tPrem 0\n");
}

static void test_por_cup(void)
{
    portugal(57);       /* 32 + 57 + 13 + 57 = 159 without the four that leave the leagues of 16 and 16 */
    check("the Third Division, one club too few", holds(POR_3), 13 + 4);
    portugal(60);
    check("the Third Division, as many as the cup lacks", holds(POR_3), 13 + 2);
    portugal(62);
    check("the Third Division, a cup with its 164", holds(POR_3), 13);
}

int main(void)
{
    g_mem = calloc(1, 0xb00000);
    if (!g_mem) return 2;
    test_no_free_club();
    test_por_cup();
    test_nothing_below();
    test_other_names();
    if (!fails) printf("season_clubs_short: ok\n");
    return fails != 0;
}
