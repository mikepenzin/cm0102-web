/* Euro qualifying with every European nation (src/recomp_rt/win/season_intl_euroq.c, season_wcq26.c). The original's
 * collect_entrants 0x57f600 takes 51 nations less the hosts in the order of the nation table, so the last of the
 * table stayed out, whatever their strength; its group sizes 0x57d9d0 hold 48 with one host and 49 with two, so a
 * pool of 50 lost its two weakest. With changing rules on the pool is every European nation less the hosts, and the
 * groups hold it. With changing rules off, and for a campaign of an old save's shape, nothing changes. */
#include "win.h"
#include "season_intl.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

#define MEM 0xb80000u
#define SELF 0x10000u
#define NATIONS_AT 0x20000u
#define TEAMS_AT 0x30000u
#define CONTINENT 0x40000u
#define ELSEWHERE 0x40100u
#define STACK 0x50000u
#define HEAP 0x60000u
#define EURO_KEY 0x9cf7a4u
#define NAT 0x122u

static int rules_on = 1, old_shape, teams_of_euro, n_hosts, hosts_at[2], frees, count;
static uint32_t heap_top = HEAP;

int season_intl_on(void) { return 1; }
int season_changing_rules(void) { return rules_on; }
int season_intl_old_shape(uint32_t self) { (void)self; return old_shape; }
int season_nl_in_ctor(void) { return 0; }
int season_intl_host_ids(uint32_t key, int y, int out[6])
{
    if (key != 77 || y != (int16_t)rd16(g_mem, SELF + 0x40u) + 2) return 0;
    for (int k = 0; k < n_hosts; k++) out[k] = hosts_at[k];
    return n_hosts;
}
const SeasonIntlEdition *season_intl_edition(const char *f, int y)
{
    static SeasonIntlEdition e;
    (void)y;
    if (strcmp(f, "euro_champ")) exit(5);
    e.teams = teams_of_euro;
    return &e;
}
const SeasonIntlEdition *season_intl_rule_edition(const char *f, int y) { return season_intl_edition(f, y); }
/* Row 3 is Yugoslavia, the last row Serbia when `superseded` is set. `spanish`: the data has one record, row 3, which the
 * game has renamed to Serbia, and eng.lng still names it Yugoslavia, its name in Spanish too. */
static int superseded, spanish;
int season_lng_nation_is(int id, const char *name)
{
    if (spanish) return id == 3 && (!strcmp(name, "Yugoslavia") || !strcmp(name, "Serbia"));
    return superseded && ((id == 3 && !strcmp(name, "Yugoslavia")) || (id == count - 1 && !strcmp(name, "Serbia")));
}

static uint32_t team(int id) { return TEAMS_AT + 0x100u * (uint32_t)id; }

static int stronger_first(const void *a, const void *b)
{
    int x = (int)rd16(g_mem, *(const uint32_t *)a + 0x80u), y = (int)rd16(g_mem, *(const uint32_t *)b + 0x80u);
    return y - x;
}

uint32_t rt_callback(uint32_t fn, int nargs, const uint32_t *args)
{
    (void)nargs;
    if (fn == 0x0053b3d0u) return TEAMS_AT + 0x100u * ((args[0] - NATIONS_AT) / NAT);
    if (fn == 0x00944e46u) {
        uint32_t p = heap_top;
        heap_top += (args[0] + 15u) & ~15u;
        return p;
    }
    if (fn == 0x009452cau) { frees++; return 0; }
    if (fn == 0x00945333u) {
        qsort(g_mem + args[0], args[1], 4, stronger_first);
        return 0;
    }
    fprintf(stderr, "callback %#x\n", fn);
    exit(4);
}

int season_intl_euroq_pool(uint32_t self);
uint32_t rt_euroq_group_size(uint32_t self, uint32_t group, uint32_t original);

static int fails;
#define CHECK(c, ...) do { if (!(c)) { printf("FAIL " __VA_ARGS__); printf("\n"); fails++; } } while (0)

/* The original's pool: 51 less the hosts, in nation order. The last nations of the table are the strongest here. */
static int original_pool(void)
{
    int n = 0, cap = 51 - n_hosts;
    wr32(g_mem, SELF + 0xeeu, heap_top);
    for (int id = 0; id < count && n < cap; id++) {
        if (rd32(g_mem, NATIONS_AT + NAT * (uint32_t)id + 0x71u) != CONTINENT) continue;
        if ((n_hosts > 0 && hosts_at[0] == id) || (n_hosts > 1 && hosts_at[1] == id)) continue;
        wr32(g_mem, heap_top + 4u * (uint32_t)n++, team(id));
    }
    qsort(g_mem + heap_top, (size_t)n, 4, stronger_first);      /* 0x57f8fe */
    heap_top += 256;
    wr32(g_mem, SELF + 0xf2u, (uint32_t)n);
    wr8(g_mem, SELF + 0xf6u, (uint32_t)n_hosts);
    return n;
}

static void make(int nations, int euro, int format_teams, int hosts)
{
    count = nations + 2;                        /* two rows of another continent */
    teams_of_euro = format_teams;
    n_hosts = hosts;
    hosts_at[0] = 5, hosts_at[1] = 9;
    wr32(g_mem, 0xae2350u, (uint32_t)count);
    for (int id = 0; id < count; id++) {
        wr32(g_mem, NATIONS_AT + NAT * (uint32_t)id + 0x71u, id == 1 || id == 20 ? ELSEWHERE : CONTINENT);
        wr32(g_mem, team(id) + 0x53u, NATIONS_AT + NAT * (uint32_t)id);
        wr16(g_mem, team(id) + 0x80u, (uint32_t)(100 + id));
    }
    wr16(g_mem, SELF + 0x40u, (uint32_t)(euro - 2));
    wr32(g_mem, SELF, 0x0096a0d4u);
    wr8(g_mem, SELF + 0xffu, 7);
    rt_euroq_rules(SELF);                       /* the last group stage +0xff of the format */
}

/* Plays the pool and adds up the groups. wanted: the nations of the pool and the places of the groups. */
static void play(const char *what, int wanted, int changed)
{
    int before = original_pool();
    season_intl_euroq_pool(SELF);
    int n = (int)rd32(g_mem, SELF + 0xf2u), groups = (int8_t)rd8(g_mem, SELF + 0xffu) + 2, places = 0;
    uint32_t pool = rd32(g_mem, SELF + 0xeeu);
    CHECK(n == wanted, "%s: %d nations, not %d (the original's %d)", what, n, wanted, before);
    char seen[128] = {0};
    for (int k = 0; k < n; k++) {
        int id = (int)((rd32(g_mem, pool + 4u * (uint32_t)k) - TEAMS_AT) / 0x100u);
        CHECK(id >= 0 && id < count && !seen[id], "%s: place %d holds nation %d", what, k, id);
        if (id >= 0 && id < count) seen[id] = 1;
        CHECK(id != 1 && id != 20, "%s: a nation of another continent", what);
        for (int h = 0; h < n_hosts; h++) CHECK(id != hosts_at[h], "%s: host %d in the pool", what, id);
        if (changed && k)
            CHECK(rd16(g_mem, rd32(g_mem, pool + 4u * (uint32_t)(k - 1)) + 0x80u) >=
                  rd16(g_mem, rd32(g_mem, pool + 4u * (uint32_t)k) + 0x80u), "%s: the pool is not by strength", what);
    }
    if (changed && !superseded) CHECK(seen[count - 1], "%s: the last nation of the table is out", what);
    for (int g = 0; g < groups; g++) {
        int original = n_hosts == 2 ? (g == 1 || g == 3 || g == 6 || g == 8 ? 6 : 5) : (g == 1 || g == 3 || g == 6 ? 6 : 5);
        int size = (int)rt_euroq_group_size(SELF, (uint32_t)(g - 1), (uint32_t)original);
        CHECK(size == 5 || size == 6, "%s: group %d of %d", what, g, size);
        places += size;
    }
    if (changed) CHECK(places == n, "%s: %d places for %d nations", what, places, n);
}

/* 1 when the pool holds the last nation (Serbia) and not row 3 (Yugoslavia). */
static int superseded_out(void)
{
    int serbia = 0, yugoslavia = 0;
    for (uint32_t k = 0; k < rd32(g_mem, SELF + 0xf2u); k++) {
        uint32_t t = rd32(g_mem, rd32(g_mem, SELF + 0xeeu) + 4u * k);
        serbia |= t == team(count - 1), yugoslavia |= t == team(3);
    }
    return serbia && !yugoslavia;
}

int main(void)
{
    g_mem = calloc(MEM, 1);
    if (!g_mem) return 2;
    wr32(g_mem, 0xae23a8u, NATIONS_AT);
    wr32(g_mem, 0x9cfa10u, 7);
    wr32(g_mem, CONTINENT, 7);
    wr32(g_mem, ELSEWHERE, 8);
    wr32(g_mem, EURO_KEY, 77);
    cpu.esp = STACK;

    make(51, 2004, 16, 1), play("Euro 2004, one host, 51 nations", 50, 1);
    make(52, 2008, 16, 2), play("Euro 2008, two hosts, 52 nations", 50, 1);
    make(53, 2012, 16, 2), play("Euro 2012, two hosts, 53 nations", 51, 1);
    make(54, 2016, 24, 1), play("Euro 2016, one host, 54 nations", 53, 1);
    make(55, 2020, 24, 0), play("Euro 2020, no host, 55 nations", 55, 1);
    make(55, 2024, 24, 1), play("Euro 2024, one host, 55 nations", 54, 1);
    make(60, 2012, 16, 2), play("nine groups hold 54 of 58", 54, 1);

    /* An old record that a later record of the data replaces stays out. */
    superseded = 1;
    make(55, 2020, 24, 0), play("the dead record of Yugoslavia", 54, 1);
    make(52, 2020, 24, 0), play("as many as the original's, but not the same", 51, 1);
    CHECK(superseded_out(), "Yugoslavia is in the pool, or Serbia out");
    superseded = 0;
    spanish = 1;
    make(55, 2020, 24, 0), play("Serbia, renamed in a Spanish game", 55, 1);
    spanish = 0;

    /* What keeps the original's pool. */
    rules_on = 0;
    make(55, 2024, 24, 1), play("changing rules off", 50, 0);
    make(51, 2004, 16, 1), play("changing rules off, 16 teams", 50, 0);
    CHECK(rt_euroq_group_size(SELF, 0xffffffffu, 5) == 5, "changing rules off: the original's group A");
    rules_on = 1;
    old_shape = 1;
    make(55, 2024, 24, 1), play("a campaign of an old save's shape", 50, 0);
    old_shape = 0;
    /* A pool of the Nations League copy of the class, and hosts that the host rows do not name. */
    make(55, 2024, 24, 1);
    wr32(g_mem, SELF, 0x12345u);
    play("another class", 50, 0);
    make(55, 2024, 24, 1);
    original_pool();
    n_hosts = 0;
    season_intl_euroq_pool(SELF);
    CHECK(rd32(g_mem, SELF + 0xf2u) == 50, "the count of hosts differs: the pool stays");

    /* A drawn campaign has no pool (+0xf2 0, 0x57ff71): the sizes are the original's again. */
    make(51, 2004, 16, 1), play("before the draw", 50, 1);
    wr32(g_mem, SELF + 0xf2u, 0);
    CHECK(rt_euroq_group_size(SELF, 3, 5) == 5 && rt_euroq_group_size(SELF, 0, 6) == 6, "after the draw");

    printf(fails ? "season_euro_pool: FAILED\n" : "season_euro_pool: ok\n");
    return fails != 0;
}
