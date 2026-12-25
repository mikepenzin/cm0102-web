/* The English name of a record in a game in another language (F161).
 *
 * The tables of the season code name clubs, competitions, cities and awards in English, as the data does. A game in
 * one of the nine other languages loads the English data and then writes the names of <lang>.lng over the records
 * (database_load_language_names 0x5339a0, from Config::apply_and_save 0x5d85bd at 0x8282ec in create_game), before
 * the season code moves a club or makes a competition (0x828389, 0x829640). A comparison with the name in memory
 * then finds nothing: in German 1 of 45 divisions got its clubs, and competitions were not made.
 *
 * So a comparison reads the name with season_english(address), not with win_str(address). It gives the text of the
 * record's row in eng.lng when memory holds the text of that row in the file of the game's language, and else the
 * text in memory. So a name that the season code gave (season_change_rename, a new record) stays as it is, and a
 * file that does not fit the records changes nothing. A game in English reads no file.
 *
 * The files are those of CM3_TEMP: a new game copies them and fits them to the data (season_lng.c), a save brings
 * them back (0x5285f7). Their layout is in season_lng.c. The names of the nations have functions of their own there. */
#include "win.h"
#include "season_english.h"
#include "../host.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

#define NAMES_LANGUAGE 0x9b5984u        /* s32: the language of the names in memory; 0, 1, 11 and 12 read eng.lng */
#define CLUB_ROW_TABLE 0xae23fcu
#define LONG_AT 0x04u
#define SHORT_AT 0x38u
#define LANGUAGES 11                    /* the file of each language number (0x535930) */
static const char *const FILES[LANGUAGES] = {"eng.lng", "eng.lng", "fra.lng", "ger.lng", "ita.lng", "esp.lng",
                                             "dan.lng", "hol.lng", "nor.lng", "por.lng", "swe.lng"};

/* The sections in file order: the entry size, the index of the count in the header, and the records in memory. The
 * comps share one array: club comps, then nation comps, then records with no row. */
enum { CLUBS, CONTINENTS, NATION_COMPS, NATIONS, STADIUMS, CITIES, STAFF_COMPS, CLUB_COMPS, SECTIONS };
static const struct { uint32_t entry; int header; uint32_t array, count, record; } SECTION[SECTIONS] = {
    {0x4f, 0, 0xae23b4u, 0xae235cu, 0x245}, {0xba, 1, 0xae23a4u, 0xae234cu, 0xc6}, {0x53, 2, 0, 0, 0},
    {0x6d, 3, 0xae23a8u, 0xae2350u, 0x122}, {0x34, 6, 0xae23b0u, 0xae2358u, 0x4e}, {0x34, 4, 0xae23acu, 0xae2354u, 0x38},
    {0x4f, 7, 0xae23e0u, 0xae2388u, 0x65}, {0x53, 5, 0xae23d0u, 0xae2378u, 0x6b}};

typedef struct {
    int state;                          /* 0 not read, 1 read, -1 no whole file */
    uint8_t *data;
    int32_t rows[SECTIONS];
    size_t at[SECTIONS];
} Lng;
static Lng lng[LANGUAGES];

void season_english_forget(void)
{
    for (int l = 0; l < LANGUAGES; l++) {
        free(lng[l].data);
        memset(&lng[l], 0, sizeof lng[l]);
    }
}

static int language(void)
{
    int l = (int32_t)rd32(g_mem, NAMES_LANGUAGE);
    return l >= 2 && l < LANGUAGES ? l : 0;
}

static FILE *open_file(const char *name)
{
    char path[1400] = "";
    HostDir *d = host_opendir(win_user_dir);
    if (!d) return NULL;
    for (const char *e; (e = host_readdir(d));)
        if (!strcasecmp(e, name)) { snprintf(path, sizeof path, "%s/%s", win_user_dir, e); break; }
    host_closedir(d);
    return path[0] ? host_fopen(path, "rb") : NULL;
}

static const Lng *file_of(int l)
{
    Lng *f = &lng[l];
    if (f->state) return f->state > 0 ? f : NULL;
    f->state = -1;
    FILE *in = open_file(FILES[l]);
    if (!in) return NULL;
    fseek(in, 0, SEEK_END);
    long size = ftell(in);
    fseek(in, 0, SEEK_SET);
    int32_t count[8];
    size_t at = sizeof count;
    int whole = size > (long)at && (f->data = malloc((size_t)size)) && fread(f->data, 1, (size_t)size, in) == (size_t)size;
    fclose(in);
    if (whole) memcpy(count, f->data, sizeof count);
    for (int s = 0; whole && s < SECTIONS; s++) {
        f->rows[s] = count[SECTION[s].header];
        f->at[s] = at;
        whole = f->rows[s] >= 0 && (size_t)f->rows[s] <= ((size_t)size - at) / SECTION[s].entry;
        if (whole) at += (size_t)f->rows[s] * SECTION[s].entry;
    }
    if (!whole || at != (size_t)size) {
        free(f->data);
        f->data = NULL;
        return NULL;
    }
    for (int s = 0; s < SECTIONS; s++)              /* the byte after a name (its article) ends the text here */
        for (int32_t i = 0; i < f->rows[s]; i++) {
            uint8_t *e = f->data + f->at[s] + (size_t)i * SECTION[s].entry;
            e[51] = 0;
            if (SECTION[s].entry >= 0x4f) e[78] = 0;
        }
    f->state = 1;
    return f;
}

/* The section, row and field of the name at an address, or 0. */
static int find(uint32_t at, int *section, int32_t *row, int *brief)
{
    for (int s = 0; s < SECTIONS; s++) {
        if (!SECTION[s].array) continue;
        uint32_t base = rd32(g_mem, SECTION[s].array), size = SECTION[s].record;
        int32_t count = (int32_t)rd32(g_mem, SECTION[s].count);
        if (!base || count <= 0 || at < base || (at - base) / size >= (uint32_t)count) continue;
        uint32_t i = (at - base) / size, field = (at - base) % size;
        if (field != LONG_AT && !(field == SHORT_AT && SECTION[s].entry >= 0x4f)) return 0;
        *brief = field == SHORT_AT;
        *section = s;
        *row = (int32_t)i;
        if (s == CLUBS) {                           /* as club_get_english_name 0x545880 */
            uint32_t map = rd32(g_mem, CLUB_ROW_TABLE), id = rd32(g_mem, base + i * size);
            *row = (int32_t)(map ? rd32(g_mem, map + 4u * id) : id);
        }
        return 1;
    }
    return 0;
}

static const char *text_of(const Lng *f, int section, int32_t row, int brief)
{
    if (section == CLUB_COMPS && row >= f->rows[CLUB_COMPS]) section = NATION_COMPS, row -= f->rows[CLUB_COMPS];
    if (row < 0 || row >= f->rows[section]) return NULL;
    const char *e = (const char *)f->data + f->at[section] + (size_t)row * SECTION[section].entry;
    /* 0x5339a0 writes the long name for an empty short name (0x5355eb), and skips an empty long name. */
    return brief && e[52] ? e + 52 : e;
}

const char *season_english_text(uint32_t at, const char *text)
{
    int section, brief;
    int32_t row;
    if (!text || !*text || !find(at, &section, &row, &brief)) return text;
    const Lng *english = file_of(0);
    const char *name = english ? text_of(english, section, row, brief) : NULL;
    if (!name || !*name || !strcmp(name, text)) return text;
    int now = language();
    for (int k = 1; k < LANGUAGES; k++) {           /* the game's language first */
        int l = k == 1 ? now : k == now ? 0 : k;
        const Lng *f = l >= 2 ? file_of(l) : NULL;
        const char *own = f ? text_of(f, section, row, brief) : NULL;
        if (own && !strcmp(own, text)) return name;
    }
    return text;
}

const char *season_english(uint32_t at)
{
    const char *text = win_str(at);
    int l = language(), section, brief;
    int32_t row;
    if (!l || !find(at, &section, &row, &brief)) return text;
    const Lng *f = file_of(l), *english = file_of(0);
    if (!f || !english) return text;
    const char *own = text_of(f, section, row, brief), *name = text_of(english, section, row, brief);
    return own && name && *name && !strcmp(own, text) ? name : text;
}
