/* The .lng files fitted to a season database whose short names are its own (C463, F163). The October 2021 set gives the
 * retired records "Tampa Bay Mutiny" and "Miami Fusion FC" to Seattle and Inter Miami, by their short names only. The
 * fitted files had the short names of the 3.9.68 data, eng.lng too, so a German career had "Tampa Bay" and "Miami" in
 * memory, took both for the clubs that folded in 2001, and the MLS of 2021 began with 25 clubs, not 27. */
#include "win.h"
#include "season_english.h"
#include "../host.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

void season_lng_fit_temp(void);
Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
char win_user_dir[1024] = ".";
int season_comps_added_records(void) { return 0; }

#define CLUBS 0x1000u
enum { CLUB = 0x245, LONG = 4, SHORT = 0x38, N = 5 };

static int failures, listed;
static const char *const files[] = {"eng.lng", "ger.lng"};
HostDir *host_opendir(const char *path) { return (void)path, listed = 0, (HostDir *)&listed; }
const char *host_readdir(HostDir *d) { return (void)d, listed < 2 ? files[listed++] : NULL; }
void host_closedir(HostDir *d) { (void)d; }
FILE *host_fopen(const char *path, const char *mode) { return fopen(path, mode); }
int host_replace(const char *from, const char *to) { return rename(from, to); }
int host_unlink(const char *path) { return remove(path); }

/* 4 clubs and no other record: the data has 5, so the files do not fit it. */
static void file(const char *name, const char *const t[4][2])
{
    int32_t head[8] = {4};
    FILE *f = fopen(name, "wb");
    if (!f) exit(2);
    fwrite(head, sizeof head, 1, f);
    for (int i = 0; i < 4; i++) {
        uint8_t e[0x4f] = {0};
        strcpy((char *)e, t[i][0]);
        strcpy((char *)e + 52, t[i][1]);
        fwrite(e, sizeof e, 1, f);
    }
    fclose(f);
}

static void entry(const char *name, int i, char out[2][52])
{
    FILE *f = fopen(name, "rb");
    uint8_t e[0x4f] = {0};
    if (!f || fseek(f, 32 + i * 0x4f, SEEK_SET) || fread(e, sizeof e, 1, f) != 1) failures++, printf("FAIL no row %d in %s\n", i, name);
    if (f) fclose(f);
    memcpy(out[0], e, 51), out[0][51] = 0;
    memcpy(out[1], e + 52, 26), out[1][26] = 0;
}

static void is(const char *file_name, int i, const char *name, const char *brief)
{
    char have[2][52];
    entry(file_name, i, have);
    if (strcmp(have[0], name) || strcmp(have[1], brief))
        failures++, printf("FAIL %s row %d: %s / %s, not %s / %s\n", file_name, i, have[0], have[1], name, brief);
}

int main(void)
{
    static const char *const eng[4][2] = {{"Tampa Bay Mutiny", "Tampa Bay"}, {"Miami Fusion FC", "Miami"},
        {"1.FC K\xf6ln", "1.FC K\xf6ln"}, {"Bayern Munich", "Bayern"}};
    static const char *const ger[4][2] = {{"Tampa Bay Mutiny", "Tampa Bay"}, {"Miami Fusion FC", "Miami"},
        {"1.FC K\xf6ln", "K\xf6ln (D)"}, {"Bayern M\xfcnchen", "Bayern M."}};
    static const char *const data[N][2] = {{"Bayern Munich", "Bayern"}, {"Tampa Bay Mutiny", "Seattle"},
        {"Miami Fusion FC", "Inter Miami"}, {"1.FC K\xf6ln", "K\xf6ln"}, {"RB Leipzig", "Leipzig"}};
    g_mem = calloc(1, 0xb00000);
    if (!g_mem) return 2;
    file("eng.lng", eng);
    file("ger.lng", ger);
    wr32(g_mem, 0xae23b4u, CLUBS);
    wr32(g_mem, 0xae235cu, N);
    wr32(g_mem, 0xae2378u, 0x7f);
    for (uint32_t i = 0; i < N; i++) {
        wr32(g_mem, CLUBS + i * CLUB, i);
        strcpy((char *)g_mem + CLUBS + i * CLUB + LONG, data[i][0]);
        strcpy((char *)g_mem + CLUBS + i * CLUB + SHORT, data[i][1]);
    }
    season_lng_fit_temp();
    for (int i = 0; i < N; i++) is("eng.lng", i, data[i][0], data[i][1]);      /* the English names are the data's */
    is("ger.lng", 0, "Bayern M\xfcnchen", "Bayern M.");
    is("ger.lng", 1, "Tampa Bay Mutiny", "Seattle");                            /* a retired record of a newer club */
    is("ger.lng", 2, "Miami Fusion FC", "Inter Miami");
    is("ger.lng", 3, "1.FC K\xf6ln", "K\xf6ln (D)");                              /* a translation stays */
    is("ger.lng", 4, "RB Leipzig", "Leipzig");
    if (!failures) printf("season_lng_fit: ok\n");
    return failures != 0;
}
