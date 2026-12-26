/* The merged files of the club records (season_records.c) and the memory that the merge takes (26 December 2026).
 *
 * The merge once held two whole copies of the database for the length of a load (113 to 227 MB with the real ones), and
 * the browser never gives that memory back. It now reads staff.dat and staff_history.dat a block at a time and lists
 * what changes. This test makes two small databases of its own (made-up numbers and names), merges two new clubs into
 * the first, one with a squad from the second, and compares each merged file with the bytes that the copying merge
 * wrote (the hashes below come from the code before the change), read in pieces of odd sizes too. The memory must
 * stay under a third of the database.
 *
 * The test includes season_records.c with a malloc that counts, and stubs what the file calls. */
#include <dirent.h>
#include <malloc.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

static size_t live, peak;
static void counted(size_t less, size_t add) { live = live - less + add; if (live > peak) peak = live; }
static void *t_malloc(size_t n) { void *p = malloc(n); counted(0, p ? malloc_usable_size(p) : 0); return p; }
static void *t_calloc(size_t a, size_t b) { void *p = calloc(a, b); counted(0, p ? malloc_usable_size(p) : 0); return p; }
static void t_free(void *p) { counted(p ? malloc_usable_size(p) : 0, 0); free(p); }
static void *t_realloc(void *p, size_t n)
{
    size_t was = p ? malloc_usable_size(p) : 0;
    void *q = realloc(p, n);
    counted(was, q ? malloc_usable_size(q) : was);
    return q;
}
#define malloc t_malloc
#define calloc t_calloc
#define realloc t_realloc
#define free t_free
#include "../../src/recomp_rt/win/season_records.c"
#undef malloc
#undef calloc
#undef realloc
#undef free

#include <stdarg.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
char win_game_dir[1024];
/* season_records.c picks the squad around a match (squad_size.c); the name rows do not need it. */
void squad_size_pick_before(uint32_t club) { (void)club; }
void squad_size_pick_after(uint32_t club, uint32_t players) { (void)club; (void)players; }
uint32_t rt_callback(uint32_t t, int n, const uint32_t *a) { (void)t; (void)n; (void)a; return 0; }
void rt_fatal(const char *fmt, ...)
{
    va_list ap;
    va_start(ap, fmt);
    vfprintf(stderr, fmt, ap);
    va_end(ap);
    exit(2);
}
uint32_t rt_heap_top(void) { return 0; }
int season_changing_rules(void) { return 1; }
int season_closed_abroad(const char *l, const char *n, const char *s) { (void)l; (void)n; (void)s; return 0; }
int season_closed_club(const char *l, const char *n, const char *s) { (void)l; (void)n; (void)s; return 0; }
const char *season_closed_league(const char *d) { (void)d; return NULL; }
int season_closed_row(const char *l, const char *n) { (void)l; (void)n; return 0; }
int season_code_on(void) { return 1; }
void season_data_path(const char *g, const char *n, char *o, size_t s) { (void)g; (void)n; if (s) o[0] = 0; }
int season_dates_career_kept(const SeasonDateShifts *s, uint32_t r) { (void)s; (void)r; return 0; }
int season_lng_fitted(void) { return 0; }
int season_next_rules(void) { return 1; }
int season_start_year(void) { return 2006; }
SeasonsPrepareStatus seasons_db_prepare(int y, SeasonsPrepare *r) { (void)y; (void)r; return (SeasonsPrepareStatus)0; }
void o_005267c0(void) {}
void o_006db500(void) {}
void o_0090d2f0(void) {}
void o_0090dae0(void) {}
void season_national_sizes(uint32_t f) { (void)f; }
void season_national_fill(uint32_t f) { (void)f; }
void season_national_prefill(uint32_t f) { (void)f; }


struct HostDir { DIR *d; };
static struct HostDir open_dir;
HostDir *host_opendir(const char *p) { open_dir.d = opendir(p); return open_dir.d ? &open_dir : NULL; }
const char *host_readdir(HostDir *d) { struct dirent *e = readdir(d->d); return e ? e->d_name : NULL; }
void host_closedir(HostDir *d) { closedir(d->d); }
static const char *broken;      /* the end of a path whose file loses its bytes after its size was read */
FILE *host_fopen(const char *p, const char *m)
{
    static int opened;
    size_t l = strlen(p), b = broken ? strlen(broken) : 0;
    if (broken && l >= b && !strcmp(p + l - b, broken) && opened++) { opened = 0; return fopen("/dev/null", m); }
    return fopen(p, m);
}
int season_clubs_list_season(const char *d, int s) { (void)d; return s; }
static const SeasonKnownDb source_db = {.name = "Made up", .season = 2006};
const SeasonKnownDb *seasons_db_identify(const char *f) { return strstr(f, "source") ? &source_db : NULL; }
const SeasonKnownDb *seasons_db_known(const char *n) { return strcmp(n, "Made up") ? NULL : &source_db; }
int season_dates_plan(const char *f, int n, SeasonShiftPlan *o)
{
    memset(o, 0, sizeof *o);
    o->D = 2001;
    o->N = n;
    o->birth = strstr(f, "source") ? 1 : 2;
    o->careers = 1;
    return 1;
}

static int failures;
#define CHECK(c, ...) do { if (!(c)) { failures++; printf("FAIL %s:%d: ", __FILE__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)

/* --- A made-up database --- */

static uint32_t seed;
static uint32_t next(uint32_t n) { seed = seed * 1103515245u + 12345u; return (seed >> 8) % n; }

static const struct { const char *file; int table, n; } made[] = {
    {"club.dat", T_CLUB, 300}, {"nat_club.dat", T_NAT_CLUB, 20}, {"colour.dat", T_COLOUR, 3}, {"nation.dat", T_NATION, 20},
    {"stadium.dat", T_STADIUM, 100}, {"staff.dat", T_STAFF, 40000}, {"staff.dat", T_NON_PLAYER, 50},
    {"staff.dat", T_PLAYER, 40000}, {"club_comp.dat", T_CLUB_COMP, 4}, {"first_names.dat", T_FIRST, 700},
    {"second_names.dat", T_SECOND, 900}, {"common_names.dat", T_COMMON, 40}, {"staff_history.dat", T_HISTORY, 90000},
    {"club_comp_history.dat", T_COMP_HISTORY, 400}, {"nation_comp_history.dat", T_NATION_HISTORY, 60},
    {"city.dat", T_CITY, 80}, {"staff.dat", T_PREFS, 40000}};
#define MADE (int)(sizeof made / sizeof *made)

/* format 1: the staff rows are 0x9d bytes and hold their preferences; 2: 0x6e bytes, and staff.dat has the table of
 * preferences too. */
static void make_database(const char *dir, uint32_t from, int format, size_t *total)
{
    seed = from;
    mkdir(dir, 0755);
    uint8_t index[8 + 32 * 0x43] = {0};
    size_t at = 8;
    for (int m = 0; m < MADE; m++) {
        int t = made[m].table, n = made[m].n, rs = t == T_STAFF && format == 1 ? STAFF_FILE_SIZE : rec_size[t];
        if (t == T_PREFS && format == 1) continue;
        char path[1200];
        snprintf(path, sizeof path, "%s/%s", dir, made[m].file);
        FILE *f = fopen(path, m && t != T_CLUB && !access(path, F_OK) ? "ab" : "wb");
        if (!f) { perror(path); exit(2); }
        fseek(f, 0, SEEK_END);
        memcpy(index + at, made[m].file, strlen(made[m].file));
        put32(index + at + 0x33, (uint32_t)t);
        put32(index + at + 0x37, (uint32_t)n);
        put32(index + at + 0x3b, (uint32_t)ftell(f));
        put32(index + at + 0x3f, (uint32_t)(t == T_STAFF ? format : 0));
        at += 0x43;
        for (int i = 0; i < n; i++) {
            uint8_t r[0x245];
            for (int k = 0; k < rs; k++) r[k] = (uint8_t)next(256);
            put32(r, (uint32_t)i);
            /* A club id of a reference: none, a club, or (often) a national team, whose id moves. */
#define CLUB_REF(p) put32((p), next(3) ? next(320) : next(2) ? 300 + next(20) : 0xffffffffu)
            char name[52] = "";
            if (t == T_CLUB || t == T_NAT_CLUB) {
                if (t == T_NAT_CLUB) put32(r, (uint32_t)(300 + i));
                snprintf(name, sizeof name, "Club %d", i);
                memset(r + 4, 0, 51 + 1 + 26);
                memcpy(r + 4, name, strlen(name));
                memcpy(r + 0x38, name, strlen(name));
                put32(r + 0x53, (uint32_t)i % 20);
                put32(r + 0x57, next(4));
                put32(r + 0x69, next(100));
                put16(r + 0x80, (int)next(9000));
                for (int k = 0xb3; k <= 0xbb; k += 4) CLUB_REF(r + k);
            } else if (t == T_COLOUR || t == T_NATION || t == T_CLUB_COMP) {
                const char *colours[3] = {"Red 1", "Blue 4", "White"};
                snprintf(name, sizeof name, "%s %d", t == T_NATION ? "Nation" : "Division", i);
                memset(r + 4, 0, 51);
                memcpy(r + 4, t == T_COLOUR ? colours[i] : name, strlen(t == T_COLOUR ? colours[i] : name));
                if (t == T_CLUB_COMP) put32(r + 0x5d, (uint32_t)i);
            } else if (t == T_FIRST || t == T_SECOND || t == T_COMMON) {
                snprintf(name, sizeof name, "%s%u", from == 1 ? "Name" : "Other", next(3) ? next(1000) : (uint32_t)i);
                memset(r, 0, 51);
                memcpy(r, name, strlen(name));
                put32(r + 0x33, (uint32_t)i);
            } else if (t == T_STAFF) {
                put32(r + 4, next(700));
                put32(r + 8, next(900));
                put32(r + 12, next(4) ? 0xffffffffu : next(40));
                put16(r + 0x10, (int)next(366));
                put16(r + 0x12, 1960 + (int)next(25));
                put32(r + 0x1a, next(20));
                put32(r + 0x1e, 0xffffffffu);
                CLUB_REF(r + 0x24);
                CLUB_REF(r + 0x39);
                put16(r + 0x48, 2001 + (int)next(6));
                if (format == 1) for (int k = 0; k < 6; k++) CLUB_REF(r + 0x61 + 4 * k);
                else put32(r + 0x61, next(8) ? next(40000) : 0xffffffffu);
            } else if (t == T_HISTORY) {
                put32(r + 4, next(40000));
                put16(r + 8, 1990 + (int)next(14));
                CLUB_REF(r + 0x0a);
            } else if (t == T_COMP_HISTORY || t == T_NATION_HISTORY)
                for (int k = 0; k < 4; k++) CLUB_REF(r + 0x0a + 4 * k);
            else if (t == T_PREFS)
                for (int k = 0; k < 6; k++) CLUB_REF(r + 4 + 4 * k);
            fwrite(r, 1, (size_t)rs, f);
        }
        if (t == T_PLAYER && format == 1) fwrite("the tail of the file", 1, 20, f);     /* bytes after the last table */
        *total += (size_t)rs * (size_t)n;
        fclose(f);
    }
    char path[1200];
    snprintf(path, sizeof path, "%s/index.dat", dir);
    FILE *f = fopen(path, "wb");
    fwrite(index, 1, at, f);
    fclose(f);
}

static uint64_t hash(uint64_t h, const uint8_t *b, size_t n)
{
    for (size_t i = 0; i < n; i++) h = (h ^ b[i]) * 1099511628211ull;
    return h;
}

/* --- What the load gets --- */

static struct { char name[64]; size_t size; int id; } given[MAX_FILES + 1];
static int ngiven;
void win_memory_files_clear(void) { ngiven = 0; }
void win_memory_file(const char *p, size_t size, int id)
{
    snprintf(given[ngiven].name, sizeof given[0].name, "%s", strrchr(p, '/') + 1);
    given[ngiven].size = size;
    given[ngiven++].id = id;
}

typedef struct { const char *name; size_t size; uint64_t hash; } Want;

static void check_merge(const char *dir, int year, const Want *want, int nwant, size_t most)
{
    win_memory_files_clear();
    size_t before = live;
    peak = live;
    season_records_before_load(dir, year);
    CHECK(peak - before < most, "%d: the merge took %zu bytes, more than %zu", year, peak - before, most);
    CHECK(ngiven == nwant, "%d: %d merged files, not %d", year, ngiven, nwant);
    for (int i = 0; i < ngiven; i++) {
        const Want *w = NULL;
        for (int k = 0; k < nwant; k++) if (!strcmp(want[k].name, given[i].name)) w = &want[k];
        /* In pieces of 4,096 bytes as the game reads, then of 1 to 9,973. */
        for (int odd = 0; odd < 2; odd++) {
            static uint8_t b[9973];
            uint64_t h = 1469598103934665603ull;
            size_t at = 0, got, step = odd ? 1 : 4096;
            while ((got = season_records_read(given[i].id, at, b, step))) {
                h = hash(h, b, got);
                at += got;
                if (odd) step = step * 7 % 9973 + 1;
            }
            if (getenv("PRINT")) printf("        {\"%s\", %zu, 0x%016llxull},\n", given[i].name, at, (unsigned long long)h);
            CHECK(w && at == given[i].size && at == w->size && h == w->hash, "%d %s: %zu bytes, hash %016llx", year,
                  given[i].name, at, (unsigned long long)h);
        }
    }
    season_records_after_load();
    CHECK(live == before, "%d: %zu bytes stay after the load", year, live - before);
}

int main(void)
{
    char root[] = "/tmp/records-merge-XXXXXX", one[64], two[64], src[64], sources[64], table[64];
    if (!mkdtemp(root)) { perror("mkdtemp"); return 2; }
    snprintf(one, sizeof one, "%s/one", root);
    snprintf(two, sizeof two, "%s/two", root);
    snprintf(sources, sizeof sources, "%s/sources", root);
    snprintf(src, sizeof src, "%s/source", sources);
    snprintf(table, sizeof table, "%s/table.tsv", root);
    mkdir(sources, 0755);
    size_t total = 0, unused = 0;
    make_database(one, 1, 1, &total);
    make_database(two, 1, 2, &unused);
    make_database(src, 2, 2, &unused);
    FILE *f = fopen(table, "wb");
    fprintf(f, "#bosman-club-records\t1\t3\nseason\tdivision\treal\tname\tshort\tcity\tstadium\tcapacity\tcolour1\t"
               "colour2\tsource\tsource_club\n"
               "2005\tDivision 1\tNew A\tNew Club A\tNew A\tA Town\tA Park\t9000\tRed\tBlue\t\t-1\n"
               "2006\tDivision 1\tNew A\tNew Club A\tNew A\tA Town\tA Park\t9000\tRed\tBlue\t\t-1\n"
               "2006\tDivision 2\tNew B\tNew Club B\tNew B\tB Town\tB Park\t0\tBlue\tWhite\tMade up\t7\n");
    fclose(f);
    setenv("RECOMP_RECORDS_SOURCES", sources, 1);
    CHECK(season_records_load(table) == 3, "the table of records does not load");

    static const Want plain[] = {
        {"club.dat", 174881, 0x652e3bc8a0ddf60full},
        {"nat_club.dat", 11620, 0x098fe3280199e7b6ull},
        {"stadium.dat", 7878, 0x2b95617d1b2c51e9ull},
        {"staff.dat", 9083420, 0x9da87206c3ce0c5eull},
        {"staff_history.dat", 1530000, 0x31816450eb439cf7ull},
        {"club_comp_history.dat", 10400, 0x82da408af6a9b2acull},
        {"nation_comp_history.dat", 1560, 0xc80ab5123fc0cd79ull},
        {"city.dat", 4536, 0x076193207eb08f0aull},
        {"index.dat", 1080, 0x29d5e5d4ddfc9321ull},
    }, squad[] = {
        {"club.dat", 175462, 0x42b1331fbc9203e0ull},
        {"nat_club.dat", 11620, 0x3b2b695a604e86b1ull},
        {"stadium.dat", 7956, 0x860986514da90929ull},
        {"staff.dat", 9094770, 0xf5f403b36f849a0bull},
        {"first_names.dat", 44640, 0x64293b9d1c027f09ull},
        {"second_names.dat", 56820, 0x4b814e66fbbad428ull},
        {"common_names.dat", 3120, 0xe7855d681b3a21ddull},
        {"staff_history.dat", 1531071, 0x419dc5e119964822ull},
        {"club_comp_history.dat", 10400, 0x346bdfe694fae29eull},
        {"nation_comp_history.dat", 1560, 0x1aba21221dfeb4d2ull},
        {"city.dat", 4592, 0x7dc7ab4c27f945e3ull},
        {"index.dat", 1080, 0x4bfd5695fb800185ull},
    }, squad2[] = {
        {"club.dat", 175462, 0x42b1331fbc9203e0ull},
        {"nat_club.dat", 11620, 0x3b2b695a604e86b1ull},
        {"stadium.dat", 7956, 0x860986514da90929ull},
        {"staff.dat", 9295000, 0x7bf0bce5b769c82cull},
        {"first_names.dat", 44640, 0xe69c3795509ce376ull},
        {"second_names.dat", 56820, 0x134b05b78d42342cull},
        {"common_names.dat", 3120, 0x8ed0f2e3ec0d5d4bull},
        {"staff_history.dat", 1531071, 0xcf55e5c867431cc5ull},
        {"club_comp_history.dat", 10400, 0x43ecad8e41d3f80cull},
        {"nation_comp_history.dat", 1560, 0xf73ce0100c4205d9ull},
        {"city.dat", 4592, 0x121d7be781b8d7e4ull},
        {"index.dat", 1147, 0x89ea2be971a13660ull},
    };
#define N(a) (int)(sizeof a / sizeof *a)
    check_merge(one, 2005, plain, N(plain), total / 5);         /* no squad: neither names nor people are read */
    check_merge(one, 2006, squad, N(squad), total / 3);
    check_merge(two, 2006, squad2, N(squad2), total / 3);

    /* A file that cannot be read to its end: the game starts without the records, or without that squad. */
    const char *files[] = {"/one/staff.dat", "/one/club.dat", "/one/staff_history.dat"};
    for (int i = 0; i < 3; i++) {
        broken = files[i];
        win_memory_files_clear();
        season_records_before_load(one, 2006);
        CHECK(!ngiven && season_records_club(2006, "New A") < 0, "%s is lost: %d files are merged all the same", broken, ngiven);
        season_records_after_load();
    }
    const char *sources_lost[] = {"/source/staff.dat", "/source/staff_history.dat", "/source/second_names.dat"};
    for (int i = 0; i < 3; i++) {
        broken = sources_lost[i];
        win_memory_files_clear();
        season_records_before_load(one, 2006);
        CHECK(ngiven && result.added == 2 && !result.players, "%s is lost: %d clubs, %d players", broken, result.added, result.players);
        season_records_after_load();
    }
    broken = NULL;

    char rm[96];
    snprintf(rm, sizeof rm, "rm -r %s", root);
    if (system(rm)) return 2;
    if (failures) return 1;
    printf("season records merge: all ok\n");
    return 0;
}
