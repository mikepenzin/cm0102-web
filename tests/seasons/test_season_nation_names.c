/* The renamed nations in a game in another language (F159). The renames were found by the names in memory and gave the
 * English name: in German Yugoslavia stayed "Jugoslawien" to the end and Swaziland became Eswatini with the adjective
 * "Swazi", in Spanish Yugoslavia became "Serbia and Montenegro". The test runs the renames of season_intl.c at the start
 * of a game (season_intl_at_create) and the wrap of nation_get_nationality_adjective 0x6181d0. Linked as
 * season_lng_find: what this path does not reach stays unresolved.
 *
 * And the nations that only the season databases have (C465): Kosovo had its English name in every language.
 * With a folder, the names are compared with those of the game's own files too:
 *     season_nation_names_test <folder with ger.lng, fra.lng ...> */
#include "win.h"
#include "season.h"
#include "season_change.h"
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
static const char *english[8], *original_word;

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

/* match_nation_key_id 0x60d810: the name that the original compares with its key nations. */
static char asked[64];
void o_0060d810(void) { snprintf(asked, sizeof asked, "%s", win_str(rd32(g_mem, cpu.esp + 4))); }
void f_0060d810(void);

static const char *key_name(const char *name)
{
    asked[0] = 0;
    strcpy((char *)g_mem + OUT, name);
    cpu.esp = STACK;
    wr32(g_mem, STACK + 4, OUT);
    f_0060d810();
    return asked;
}

/* The nations of the sets that no .lng file of the game has. */
static const char *const SET[] = {
    "China", "Comoros", "Montenegro", "Cura\347ao", "Serbia", "South Sudan", "Gibraltar", "Great Britain", "Martinique",
    "Guadeloupe", "Bonaire", "French Guiana", "Saint-Martin", "Sint Maarten", "R\351union", "Northern Mariana Islands",
    "North Macedonia", "eSwatini", "Kosovo"};
enum { SETS = sizeof SET / sizeof SET[0] };
static const char *const FILES[] = {"fra", "ger", "ita", "esp", "dan", "hol", "nor", "por", "swe"};

static const char *shown(const SeasonIntlLocalName *n) { return n->short_name ? n->short_name : n->name; }

/* Every nation has a name in every language, it fits, and no two are the same. */
static void check_set(void)
{
    for (int l = 2; l <= 10; l++)
        for (int i = 0; i < SETS; i++) {
            const SeasonIntlLocalName *n = season_intl_set_name(SET[i], l);
            if (!n || !n->name || !n->name[0] || !n->adjective || !n->adjective[0]) {
                fails++, printf("FAIL language %d: no name for %s\n", l, SET[i]);
                continue;
            }
            if (strlen(n->name) > 50 || strlen(shown(n)) > 19 || strlen(n->adjective) > 25)
                fails++, printf("FAIL language %d: %s does not fit: %s, %s, %s\n", l, SET[i], n->name, shown(n), n->adjective);
            for (int k = 0; k < i; k++) {
                const SeasonIntlLocalName *o = season_intl_set_name(SET[k], l);
                if (o && (!strcasecmp(o->name, n->name) || !strcasecmp(shown(o), shown(n)) || !strcasecmp(o->adjective, n->adjective)))
                    fails++, printf("FAIL language %d: %s and %s have the same name\n", l, SET[k], SET[i]);
            }
            /* The renames give the same name (Eswatini, North Macedonia). */
            const SeasonIntlLocalName *r = season_intl_local_name(!strcmp(SET[i], "eSwatini") ? "Eswatini" : SET[i], l);
            if (r && (strcmp(r->name, n->name) || r->gender != n->gender)) fails++, printf("FAIL language %d: two names for %s\n", l, SET[i]);
        }
    if (season_intl_set_name("Kosovo", 0) || season_intl_set_name("Kosovo", 11) || season_intl_set_name("France", 3))
        fails++, printf("FAIL a name that is not of a set\n");
}

/* The names of the game's own files (the layout: season_lng.c): none may be a set's name in that language, but China's,
 * which the files have as China PR. It prints the article bytes of some nations. */
static void check_files(const char *folder)
{
    static const uint32_t before[][2] = {{0, 0x4f}, {1, 0xba}, {2, 0x53}};
    int32_t head[8];
    static char eng[1024][52];
    static const char *const SAMPLE[] = {"Seychelles", "Philippines", "Sudan", "Switzerland", "Gabon", "Guyana"};
    char path[1200];
    static uint8_t e[1024][0x6d];
    for (int l = 1; l <= 10; l++) {
        snprintf(path, sizeof path, "%s/%s.lng", folder, l == 1 ? "eng" : FILES[l - 2]);
        FILE *f = fopen(path, "rb");
        if (!f || fread(head, sizeof head, 1, f) != 1) { fails++, printf("FAIL no %s\n", path); if (f) fclose(f); continue; }
        long at = sizeof head;
        for (int k = 0; k < 3; k++) at += (long)head[before[k][0]] * (long)before[k][1];
        int n = head[3];
        if (n < 1 || n > 1024 || fseek(f, at, SEEK_SET) || fread(e, 0x6d, (size_t)n, f) != (size_t)n) {
            fails++, printf("FAIL %s: no nations\n", path);
            fclose(f);
            continue;
        }
        fclose(f);
        for (int i = 0; i < n; i++) {
            e[i][50] = e[i][77] = 0;
            if (l == 1) strcpy(eng[i], (char *)e[i]);
            for (size_t k = 0; k < sizeof SAMPLE / sizeof SAMPLE[0]; k++)
                if (!strcmp(eng[i], SAMPLE[k]))
                    printf("%s: %s is \"%s\", \"%s\", bytes %d, %d\n", path, eng[i], (char *)e[i], (char *)e[i] + 52, e[i][51], e[i][78]);
            if (season_intl_set_name(eng[i], l)) continue;      /* Guyana in French gets another name */
            for (int k = 1; l > 1 && k < SETS; k++) {           /* 0 is China */
                const SeasonIntlLocalName *s = season_intl_set_name(SET[k], l);
                if (!strcasecmp((char *)e[i], s->name) || !strcasecmp((char *)e[i] + 52, shown(s)))
                    fails++, printf("FAIL %s: nation %d (%s) is \"%s\", \"%s\": the name of %s\n", path, i, eng[i],
                                    (char *)e[i], (char *)e[i] + 52, SET[k]);
            }
        }
    }
}

extern const SeasonRuleKind season_kind_intl;
#define CLUBS 0x30000u
#define CLUB_SIZE 0x245u
static const char *side(int i, uint32_t at) { return (const char *)g_mem + CLUBS + (uint32_t)i * CLUB_SIZE + at; }

/* A game on a set: its own records, with the English names that every language had. */
static void check_game(void)
{
    count = 0;
    put(0, "Jugoslawien", "Yugoslavia", "YUG", "Jugoslawisch");
    put(1, "Serbia", "Serbia", "SRB", "Serbian");
    put(2, "Kosovo", "Kosovo", "KVX", "Kosovar");
    put(3, "eSwatini", "eSwatini", "SWZ", "Swazi");
    put(4, "Northern Mariana Islands", "Northern Mariana Islands", "NMI", "Northern Marianan");
    put(5, "Comoros", "Comoros", "COM", "Comoran");
    put(6, "Frankreich", "France", "FRA", "Franz\366sisch");
    put(7, "My Country", "Montenegro", "MNE", "Mine");
    start(3, 2023);
    is("set, the dead record", field(0, 4), "Jugoslawien");
    is("set, Serbia", field(1, 4), "Serbien");
    is("set, a Serb", field(1, 0x57), "Serbisch");
    is("set, the code stays", field(1, 0x53), "SRB");
    is("set, Kosovo", field(2, 0x57), "Kosovarisch");
    if (g_mem[TABLE + 2 * NATION_SIZE + 0x37]) fails++, printf("FAIL set, the article of Kosovo\n");
    is("set, Eswatini", field(3, 4), "Eswatini");
    is("set, the Marianas", field(4, 4), "N\366rdliche Marianen");
    is("set, France", field(6, 4), "Frankreich");
    is("set, a name that is not the set's", field(7, 4), "My Country");
    /* A load asks with the names of eng.lng: the key nation Yugoslavia is Serbia, and the dead record is none. */
    is("set, the key of Serbia", key_name("Serbia"), "Yugoslavia");
    is("set, no key for the dead record", key_name("Yugoslavia"), "");

    /* The sides: two for each nation, after the clubs. */
    int sides = 2 * count;
    memset(g_mem + CLUBS, 0, (size_t)sides * CLUB_SIZE);
    for (int i = 0; i < sides; i++) {
        uint8_t *c = g_mem + CLUBS + (uint32_t)i * CLUB_SIZE;
        strcpy((char *)c + 4, english[i / 2]);
        strcpy((char *)c + 0x38, english[i / 2]);
        c[0x37] = c[0x52] = 9;
        wr32(g_mem, CLUBS + (uint32_t)i * CLUB_SIZE + 0x53, TABLE + (uint32_t)(i / 2) * NATION_SIZE);
    }
    wr32(g_mem, 0xae23b4u, CLUBS);
    wr32(g_mem, 0xae235cu, (uint32_t)sides);
    season_kind_intl.new_game(2023);
    is("set, the side of Serbia", side(3, 4), "Serbien");
    is("set, the side of the Marianas", side(8, 0x38), "N\366rdliche Marianen");
    is("set, the side of the dead record", side(0, 4), "Yugoslavia");
    if (side(4, 0)[0x37]) fails++, printf("FAIL set, the article of the side of Kosovo\n");

    /* The game's own French name of Guyana is that of French Guiana. */
    count = 0;
    put(0, "Guyane Fran\347aise", "Guyana", "GUY", "Guyanais");
    put(1, "French Guiana", "French Guiana", "GUF", "French Guianan");
    put(2, "Gibraltar", "Gibraltar", "GIB", "Gibraltarian");
    start(2, 2023);
    is("French, Guyana", field(0, 4), "Guyana");
    is("French, Guyana, short", field(0, 0x38), "Guyana");
    is("French, French Guiana", field(1, 0x38), "Guyane");
    if (g_mem[TABLE + 0x37] != 2) fails++, printf("FAIL le Guyana\n");
    for (int l = 3; l <= 10; l++)
        if (season_intl_set_name("Guyana", l)) fails++, printf("FAIL language %d: Guyana has a right name\n", l);

    /* A plural has an article of its own. */
    count = 0;
    put(0, "French Guiana", "French Guiana", "GUF", "French Guianan");
    put(1, "Comoros", "Comoros", "COM", "Comoran");
    start(2, 2023);
    is("set, French", field(1, 4), "Comores");
    if (g_mem[TABLE + NATION_SIZE + 0x37] != 3 || g_mem[TABLE + NATION_SIZE + 0x52] != 3) fails++, printf("FAIL set, les Comores\n");
    is("set, French Guiana is not the game's own Guyane fran\347aise", field(0, 4), "Guyane");
    put(1, "Comoros", "Comoros", "COM", "Comoran");
    start(3, 2023);
    if (g_mem[TABLE + NATION_SIZE + 0x37] != 4 || g_mem[TABLE + NATION_SIZE + 0x52] != 4) fails++, printf("FAIL set, die Komoren\n");
    /* The short name has the long one's article; in German and Italian a short form of its own has none (C538). */
    count = 0;
    put(0, "Kosovo", "Kosovo", "KVX", "Kosovar");
    put(1, "Northern Mariana Islands", "Northern Mariana Islands", "NMI", "Northern Marianan");
    start(4, 2023);
    if (g_mem[TABLE + 0x37] != 1 || g_mem[TABLE + 0x52] != 1) fails++, printf("FAIL set, il Kosovo\n");
    is("set, Italian, a short form", field(1, 0x38), "Marianne Settentr.");
    if (g_mem[TABLE + NATION_SIZE + 0x37] != 7 || g_mem[TABLE + NATION_SIZE + 0x52]) fails++, printf("FAIL set, le Marianne\n");

    /* English: every byte stays. */
    static uint8_t was[4 * NATION_SIZE];
    count = 0;
    put(0, "Kosovo", "Kosovo", "KVX", "Kosovar");
    put(1, "Serbia", "Serbia", "SRB", "Serbian");
    put(2, "Comoros", "Comoros", "COM", "Comoran");
    put(3, "eSwatini", "eSwatini", "SWZ", "Swazi");
    memcpy(was, g_mem + TABLE, sizeof was);
    start(0, 2023);
    if (memcmp(was, g_mem + TABLE, sizeof was)) fails++, printf("FAIL set, English changed\n");
}

int main(int argc, char **argv)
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
    check_set();
    check_game();
    if (argc > 1) check_files(argv[1]);
    if (!fails) printf("season_nation_names: ok\n");
    return fails != 0;
}
