/* The nations of the season code's tables in a game in another language (C457). The tables write English names
 * ("Germany", "Holland/Netherlands"); a game in Portuguese holds "Alemanha" in memory, and its English names are in
 * eng.lng of the game. Found by the names in memory alone, 1 of the 16 finalists of Euro 2004 was there. The test gives
 * season_lng.c five nations and an eng.lng in the rows of the game, which are not the rows of the game folder. */
#include "win.h"
#include "season_comps.h"
#include "../host.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
char win_user_dir[1024] = ".";

#define NATIONS 0xae23a8u
#define COUNT 0xae2350u
#define LANGUAGE 0x9b5984u
#define TABLE 0x1000u
#define RECORD 0x122u
enum { ROWS = 5, ENTRY = 0x6d };

static int failures, opened;

/* The user folder: eng.lng and nothing else. */
static int listed;
HostDir *host_opendir(const char *path) { return (void)path, listed = 0, (HostDir *)&listed; }
const char *host_readdir(HostDir *d) { return (void)d, listed++ ? NULL : "eng.lng"; }
void host_closedir(HostDir *d) { (void)d; }
FILE *host_fopen(const char *path, const char *mode) { opened++; return fopen(path, mode); }

static void memory(const char *const *names)
{
    memset(g_mem + TABLE, 0, ROWS * RECORD);
    for (int i = 0; i < ROWS; i++) strcpy((char *)g_mem + TABLE + (size_t)i * RECORD + 4, names[i]);
}

static int dead = -1;
static int live(int id, const char *name) { return (void)name, id != dead; }

static void is(const char *names, int want, const char *what)
{
    int id = season_lng_nation_find(names, live);
    if (id != want) failures++, printf("FAIL %s: %s is row %d, not %d\n", what, names, id, want);
}

int main(void)
{
    static const char *const english[ROWS] = {"American Samoa", "Samoa", "Holland", "Germany", "Yugoslavia"};
    static const char *const danish[ROWS] = {"Samoa", "Vestsamoa", "Holland", "Tyskland", "Jugoslavien"};
    g_mem = calloc(1, 0xb00000);
    if (!g_mem) return 2;
    wr32(g_mem, NATIONS, TABLE);
    wr32(g_mem, COUNT, ROWS);
    int32_t head[8] = {0, 0, 0, ROWS};
    static uint8_t body[ROWS * ENTRY];
    for (int i = 0; i < ROWS; i++) strcpy((char *)body + i * ENTRY, english[i]);
    FILE *f = fopen("eng.lng", "wb");
    if (!f || fwrite(head, sizeof head, 1, f) != 1 || fwrite(body, sizeof body, 1, f) != 1 || fclose(f)) return 2;

    memory(english);
    wr32(g_mem, LANGUAGE, 1);
    is("Germany", 3, "an English game");
    is("germany", 3, "without case");
    is("Netherlands/Holland", 2, "the other name");
    is("Tyskland", -1, "no such nation");
    if (opened) failures++, printf("FAIL an English game reads eng.lng\n");

    memory(danish);
    wr32(g_mem, LANGUAGE, 6);
    season_lng_forget();
    is("Germany", 3, "a Danish game");
    is("Serbia/Serbia and Montenegro/Yugoslavia", 4, "the third name");
    is("Samoa", 1, "a name that is another nation's in Danish");
    is("Tyskland", 3, "the name in memory");
    is("Brazil", -1, "no such nation");
    dead = 3;
    is("Germany", -1, "a dead record");
    if (strcmp(season_lng_nation_english(4), "Yugoslavia")) failures++, printf("FAIL the English name of row 4\n");

    remove("eng.lng");
    season_lng_forget();
    is("Germany", -1, "no eng.lng: the names in memory only");
    if (strcmp(season_lng_nation_english(4), "Jugoslavien")) failures++, printf("FAIL no eng.lng: the name in memory\n");
    if (!failures) printf("season_lng_find: ok\n");
    return failures != 0;
}
