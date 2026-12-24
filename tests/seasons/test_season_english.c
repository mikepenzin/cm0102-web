/* The English names of the records of a game in another language (C463, F161). The tables of the season code write
 * "German Second Division"; a German game holds "2. Bundesliga" there, and 1 of 45 divisions of 2024/25 got its clubs.
 * The test gives season_english.c clubs, competitions, a city and an award with an eng.lng, a ger.lng and an esp.lng. */
#include "win.h"
#include "season_english.h"
#include "../host.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
char win_user_dir[1024] = ".";

#define LANGUAGE 0x9b5984u
#define ROW_TABLE 0xae23fcu
#define CLUBS 0x1000u
#define COMPS 0x3000u
#define CITIES 0x5000u
#define AWARDS 0x6000u
#define MAP 0x7000u
enum { CLUB = 0x245, COMP = 0x6b, CITY = 0x38, AWARD = 0x65, LONG = 4, SHORT = 0x38 };

static int failures, opened;

static int listed;
static const char *const files[] = {"Eng.lng", "ger.lng", "esp.lng"};
HostDir *host_opendir(const char *path) { return (void)path, listed = 0, (HostDir *)&listed; }
const char *host_readdir(HostDir *d) { return (void)d, listed < 3 ? files[listed++] : NULL; }
void host_closedir(HostDir *d) { (void)d; }
FILE *host_fopen(const char *path, const char *mode) { opened++; return fopen(path, mode); }

static void entry(FILE *f, size_t size, const char *name, const char *brief)
{
    uint8_t e[0x53] = {0};
    strcpy((char *)e, name);
    e[51] = 2;                          /* the article: not a part of the name */
    if (size >= 0x4f) strcpy((char *)e + 52, brief), e[78] = 1;
    fwrite(e, size, 1, f);
}

/* 2 clubs, 1 nation competition, 1 city, 1 award, 2 club competitions. */
static void file(const char *name, const char *const t[7][2])
{
    int32_t head[8] = {2, 0, 1, 0, 1, 2, 0, 1};
    FILE *f = fopen(name, "wb");
    if (!f) exit(2);
    fwrite(head, sizeof head, 1, f);
    entry(f, 0x4f, t[0][0], t[0][1]);
    entry(f, 0x4f, t[1][0], t[1][1]);
    entry(f, 0x53, t[2][0], t[2][1]);
    entry(f, 0x34, t[3][0], "");
    entry(f, 0x4f, t[4][0], t[4][1]);
    entry(f, 0x53, t[5][0], t[5][1]);
    entry(f, 0x53, t[6][0], t[6][1]);
    fclose(f);
}

static void put(uint32_t at, const char *name) { strcpy((char *)g_mem + at, name); }

static void is(const char *have, const char *want, const char *what)
{
    if (strcmp(have, want)) failures++, printf("FAIL %s: %s, not %s\n", what, have, want);
}

int main(void)
{
    static const char *const eng[7][2] = {{"Bayern Munich", "Bayern"}, {"Real B", "Real B"}, {"World Cup", "WC"},
        {"Munich", ""}, {"Player of the Year", "Player"}, {"German Second Division", "Second"}, {"UEFA Cup", "UEFA Cup"}};
    static const char *const ger[7][2] = {{"Bayern M\xfcnchen", ""}, {"", ""}, {"Weltmeisterschaft", "WM"},
        {"M\xfcnchen", ""}, {"Spieler des Jahres", "Spieler"}, {"2. Bundesliga", "Zweite"}, {"UEFA-Pokal", "UEFA-Pokal"}};
    static const char *const esp[7][2] = {{"Bayern de M\xfanich", "Bayern"}, {"Real B", ""}, {"Mundial", "Mundial"},
        {"M\xfanich", ""}, {"Jugador", "Jugador"}, {"Segunda alemana", "Segunda"}, {"Copa UEFA", "UEFA"}};
    g_mem = calloc(1, 0xb00000);
    if (!g_mem) return 2;
    file("Eng.lng", eng);
    file("ger.lng", ger);
    file("esp.lng", esp);
    wr32(g_mem, 0xae23b4u, CLUBS), wr32(g_mem, 0xae235cu, 3);
    wr32(g_mem, 0xae23d0u, COMPS), wr32(g_mem, 0xae2378u, 5);
    wr32(g_mem, 0xae23acu, CITIES), wr32(g_mem, 0xae2354u, 1);
    wr32(g_mem, 0xae23e0u, AWARDS), wr32(g_mem, 0xae2388u, 1);
    for (uint32_t i = 0; i < 3; i++) wr32(g_mem, CLUBS + i * CLUB, i);

    wr32(g_mem, LANGUAGE, 1);
    put(COMPS + LONG, "German Second Division");
    is(season_english(COMPS + LONG), "German Second Division", "an English game");
    if (opened) failures++, printf("FAIL an English game reads a file\n");

    wr32(g_mem, LANGUAGE, 3);
    put(CLUBS + LONG, "Bayern M\xfcnchen"), put(CLUBS + SHORT, "Bayern M\xfcnchen");
    put(CLUBS + CLUB + LONG, "Real B"), put(CLUBS + 2 * CLUB + LONG, "New Club");
    memset(g_mem + COMPS, 0, 5 * COMP);
    put(COMPS + LONG, "2. Bundesliga"), put(COMPS + SHORT, "Zweite");
    put(COMPS + COMP + LONG, "Europa League");
    put(COMPS + 2 * COMP + LONG, "Weltmeisterschaft");
    put(COMPS + 3 * COMP + LONG, "Copa Verde");
    put(CITIES + LONG, "M\xfcnchen"), put(AWARDS + LONG, "Spieler des Jahres"), put(AWARDS + SHORT, "Spieler");
    is(season_english(CLUBS + LONG), "Bayern Munich", "a club");
    is(season_english(CLUBS + SHORT), "Bayern", "a club with no short name in the file");
    is(season_english(CLUBS + CLUB + LONG), "Real B", "a club with no name in the file");
    is(season_english(CLUBS + 2 * CLUB + LONG), "New Club", "a club with no row");
    is(season_english(COMPS + LONG), "German Second Division", "a competition");
    is(season_english(COMPS + SHORT), "Second", "its short name");
    is(season_english(COMPS + COMP + LONG), "Europa League", "a competition that the season code renamed");
    is(season_english(COMPS + 2 * COMP + LONG), "World Cup", "a nation competition");
    is(season_english(COMPS + 3 * COMP + LONG), "Copa Verde", "a competition that the season code added");
    is(season_english(CITIES + LONG), "Munich", "a city");
    is(season_english(AWARDS + LONG), "Player of the Year", "an award");
    is(season_english(AWARDS + SHORT), "Player", "the short name of an award");
    put(0x900, "2. Bundesliga");
    is(season_english(0x900), "2. Bundesliga", "an address of no record");
    is(season_english_text(COMPS + COMP + LONG, "UEFA-Pokal"), "UEFA Cup", "the name before a rename");
    is(season_english_text(COMPS + COMP + LONG, "Copa UEFA"), "UEFA Cup", "that name, kept in a Spanish game");
    is(season_english_text(COMPS + COMP + LONG, "UEFA Cup"), "UEFA Cup", "that name, kept in an English game");
    is(season_english_text(COMPS + 3 * COMP + LONG, "Copa Verde"), "Copa Verde", "that name of an added record");
    /* The game was set to English after the rename, and saved (C532). */
    int32_t language = (int32_t)rd32(g_mem, LANGUAGE);
    wr32(g_mem, LANGUAGE, 0);
    is(season_english_text(COMPS + COMP + LONG, "UEFA-Pokal"), "UEFA Cup", "the German name before a rename, in an English save");
    is(season_english_text(COMPS + COMP + LONG, "Copa UEFA"), "UEFA Cup", "the Spanish one, in an English save");
    is(season_english_text(COMPS + COMP + LONG, "UEFA Cup"), "UEFA Cup", "the English one, in an English save");
    wr32(g_mem, LANGUAGE, (uint32_t)language);

    /* A game that dropped clubs: the row of the file is that of the club's first id (0x545880). */
    wr32(g_mem, ROW_TABLE, MAP);
    wr32(g_mem, MAP, 1), wr32(g_mem, MAP + 4, 0), wr32(g_mem, MAP + 8, 0xffffffffu);
    is(season_english(CLUBS + LONG), "Bayern M\xfcnchen", "a club of another row");
    put(CLUBS + CLUB + LONG, "Bayern M\xfcnchen");
    is(season_english(CLUBS + CLUB + LONG), "Bayern Munich", "a club by the row table");
    is(season_english(CLUBS + 2 * CLUB + LONG), "New Club", "a club that the row table does not know");

    /* A file that does not fit (cut short): the names in memory. */
    season_english_forget();
    file("ger.lng", ger);
    FILE *f = fopen("ger.lng", "ab");
    if (!f || fputc(0, f) || fclose(f)) return 2;
    is(season_english(COMPS + LONG), "2. Bundesliga", "a file of another size");
    if (!failures) printf("season_english: ok\n");
    return failures != 0;
}
