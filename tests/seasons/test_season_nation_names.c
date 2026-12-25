/* The renamed nations in a game in another language (F159). The renames were found by the names in memory and gave the
 * English name: in German Yugoslavia stayed "Jugoslawien" to the end and Swaziland became Eswatini with the adjective
 * "Swazi", in Spanish Yugoslavia became "Serbia and Montenegro". The test runs the renames of season_intl.c at the start
 * of a game (season_intl_at_create) and the wrap of nation_get_nationality_adjective 0x6181d0. Linked as
 * season_lng_find: what this path does not reach stays unresolved. */
#include "win.h"
#include "season.h"
#include "season_intl.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define NATIONS 0xae23a8u
#define NATION_COUNT 0xae2350u
#define TABLE 0x20000u
#define NATION_SIZE 0x122u
#define STACK 0x40000u
#define OUT 0x41000u

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
static int language, season, count, fails;
static const char *english[4], *original_word;

int season_code_on(void) { return 1; }
int season_start_year(void) { return season; }
int season_changing_rules(void) { return 1; }
uint32_t win_static_alloc(uint32_t n) { return n ? 0x50000u : 0; }
void season_change_news(const char *fmt, ...) { (void)fmt; }

int season_lng_language(void) { return language; }
const char *season_lng_nation_english(int id) { return english[id]; }
const char *season_lng_club_english(uint32_t club) { return (const char *)g_mem + club + 4; }
static const char *field(int id, uint32_t at) { return (const char *)g_mem + TABLE + (uint32_t)id * NATION_SIZE + at; }
int season_lng_nation_is(int id, const char *name) { return !strcmp(field(id, 4), name) || !strcmp(english[id], name); }
int season_lng_nation_find(const char *name, int (*live)(int id, const char *name))
{
    for (int memory = 0; memory < 2; memory++)
        for (int id = 0; id < count; id++)
            if (!strcasecmp(memory ? field(id, 4) : english[id], name) && live(id, name)) return id;
    return -1;
}

static void put(int id, const char *name, const char *in_english, const char *code, const char *adjective)
{
    uint8_t *r = g_mem + TABLE + (uint32_t)id * NATION_SIZE;
    memset(r, 0, NATION_SIZE);
    strcpy((char *)r + 4, name);
    strcpy((char *)r + 0x38, name);
    strcpy((char *)r + 0x53, code);
    strcpy((char *)r + 0x57, adjective);
    r[0x37] = r[0x52] = 9;
    english[id] = in_english;
    count = id + 1;
}

static void is(const char *what, const char *got, const char *want)
{
    if (strcmp(got, want)) fails++, printf("FAIL %s: \"%s\", not \"%s\"\n", what, got, want);
}

static void start(int in_language, int in_season)
{
    language = in_language;
    season = in_season;
    wr32(g_mem, NATIONS, TABLE);
    wr32(g_mem, NATION_COUNT, (uint32_t)count);
    season_intl_at_create();
}

void o_006181d0(void) { strcpy((char *)g_mem + OUT, original_word); }
void f_006181d0(void);

static const char *word(int id, const char *of_the_program)
{
    original_word = of_the_program;
    cpu.esp = STACK;
    wr32(g_mem, STACK + 4, TABLE + (uint32_t)id * NATION_SIZE);
    wr32(g_mem, STACK + 8, OUT);
    wr32(g_mem, STACK + 12, 200);
    wr32(g_mem, STACK + 16, 1);
    f_006181d0();
    return (const char *)g_mem + OUT;
}

int main(void)
{
    g_mem = calloc(1, 0xb00000);
    if (!g_mem) return 2;

    put(0, "Jugoslawien", "Yugoslavia", "YUG", "Jugoslawisch");
    put(1, "Swaziland", "Swaziland", "SWZ", "Swazil\xe4ndisch");
    put(2, "Tschechien", "Czech Republic", "CZE", "Tschechisch");
    start(3, 2003);
    is("German 2003", field(0, 4), "Serbien und Montenegro");
    is("German 2003, short", field(0, 0x38), "Serbien-Montenegro");
    is("German 2003, code", field(0, 0x53), "SCG");
    is("German 2003, Swaziland", field(1, 4), "Swaziland");
    start(3, 2017);
    is("German 2017", field(0, 4), "Serbien");
    is("German 2017, short", field(0, 0x38), "Serbien");
    is("German 2017, code", field(0, 0x53), "SRB");
    is("German 2017, adjective", field(0, 0x57), "Serbisch");
    is("German 2017, Swaziland", field(1, 4), "Eswatini");
    is("German 2017, its adjective stays", field(1, 0x57), "Swazil\xe4ndisch");
    is("German 2017, Tschechien stays", field(2, 4), "Tschechien");

    put(0, "Yugoslavia", "Yugoslavia", "YUG", "Yugoslavo");
    is("Spanish 2001, a Yugoslav", (start(5, 2001), word(0, "Yugoslavos")), "Yugoslavos");
    start(5, 2004);
    is("Spanish 2004", field(0, 4), "Serbia y Montenegro");
    if (g_mem[TABLE + 0x37] != 5 || g_mem[TABLE + 0x52] != 5) fails++, printf("FAIL Spanish 2004: the article\n");
    is("Spanish 2004, Serbs", word(0, "Yugoslavos"), "Serbios");
    put(0, "Serbia and Montenegro", "Yugoslavia", "SCG", "Serbian");
    start(5, 2004);
    is("Spanish, a career of a build before", field(0, 4), "Serbia y Montenegro");

    /* A database with its own Serbia: Yugoslavia is a dead record and keeps its name. */
    put(0, "Jugoslawien", "Yugoslavia", "YUG", "Jugoslawisch");
    put(1, "Serbia", "Serbia", "SRB", "Serbian");
    start(3, 2023);
    is("German, two records", field(0, 4), "Jugoslawien");

    put(0, "Yugoslavia", "Yugoslavia", "YUG", "Yugoslavian");
    start(0, 2017);
    is("English 2017", field(0, 4), "Serbia");
    is("English 2017, a word", word(0, "Jugoslav"), "Jugoslav");
    /* The tables show the short name and leave out the words that do not fit ("Serbien und"): 20 letters do. */
    for (int l = 2; l <= 10; l++)
        for (int i = 0; i < season_intl_rename_count; i++) {
            const SeasonIntlLocalName *n = season_intl_local_name(season_intl_renames[i].name, l);
            const char *shown = !n ? "" : n->short_name ? n->short_name : n->name;
            if (strlen(shown) > 20) fails++, printf("FAIL language %d: \"%s\" is too long for a table\n", l, shown);
        }
    /* The header of a match has 277 of 800 pixels before the score: it covers what is longer, and from about 300 pixels
     * the last word goes ("Serbien &"). So no space, and 18 letters at most (C464). */
    for (int l = 2; l <= 10; l++) {
        const SeasonIntlLocalName *n = season_intl_local_name("Serbia and Montenegro", l);
        const char *shown = n->short_name ? n->short_name : n->name;
        if (strlen(shown) > 18 || strchr(shown, ' '))
            fails++, printf("FAIL language %d: \"%s\" does not fit the header of a match\n", l, shown);
    }
    if (!fails) printf("season_nation_names: ok\n");
    return fails != 0;
}
