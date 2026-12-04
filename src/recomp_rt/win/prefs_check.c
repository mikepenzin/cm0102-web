/* The preferences of staff point only at real clubs and staff (crash reports of 4 December 2026).
 *
 * A preferences record (the table [0xae23c8], 52 bytes, count [0xae2370]) holds after its id six club pointers
 * (+0x04..+0x18) and six staff pointers (+0x1c..+0x30). The load links their ids with no upper bound (the loop at
 * 0x532314, src/cm3/database_links.c: ANY), so an id past the end of its table gives a pointer past the end of the
 * table, and the save (save_database 0x52dad0, 0x52e1db..0x52e32a) turns each pointer back into an id by reading the
 * first word it points at (0x52e1fa). A player's game of 2010 held such ids in record 1595: its staff[0] read the text
 * "borg" as an id and its staff[4] pointed at 0x9b04e776, so each save wrote more such ids, and in the browser, whose
 * memory ends there, the save stopped with "Out of bounds memory access" (four reports of one player on Safari; the
 * native game with RECOMP_GUARD=1 stops the same way).
 *
 * Here, after the load of a game or a database (load_database 0x528540, season_comps.c) and before each save, a club
 * or staff pointer of a preferences record that is not a record of its table (the club table [0xae23b4], 581 bytes,
 * count [0xae235c]; the staff table [0xae23bc], 110 bytes, count [0xae2364]) becomes 0, which the save writes as -1
 * and the load reads as none (0x52e1f6, 0x532314). A valid game has none such, so nothing changes in it.
 * RECOMP_PREFS_CHECK=keep turns this off. */
#include "win.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define PREFS 0xae23c8u
#define PREF_COUNT 0xae2370u
#define PREF_SIZE 52u
#define CLUBS 0xae23b4u
#define CLUB_COUNT 0xae235cu
#define CLUB_SIZE 581u
#define STAFF 0xae23bcu
#define STAFF_COUNT 0xae2364u
#define STAFF_SIZE 110u

static int is_row(uint32_t p, uint32_t base, int32_t count, uint32_t size)
{
    return count > 0 && p >= base && p - base < (uint32_t)count * size && (p - base) % size == 0;
}

void prefs_check(const char *when)
{
    const char *v = getenv("RECOMP_PREFS_CHECK");
    if (v && !strcmp(v, "keep")) return;
    uint32_t prefs = rd32(g_mem, PREFS), clubs = rd32(g_mem, CLUBS), staff = rd32(g_mem, STAFF);
    int32_t n = (int32_t)rd32(g_mem, PREF_COUNT), nc = (int32_t)rd32(g_mem, CLUB_COUNT),
            ns = (int32_t)rd32(g_mem, STAFF_COUNT);
    if (!prefs || n <= 0 || n > 1000000) return;
    int cleared = 0, first = -1;
    for (int32_t i = 0; i < n; i++) {
        uint32_t rec = prefs + (uint32_t)i * PREF_SIZE;
        for (uint32_t k = 0; k < 12; k++) {
            uint32_t at = rec + 4 + 4 * k, p = rd32(g_mem, at);
            if (!p) continue;
            int ok = k < 6 ? is_row(p, clubs, nc, CLUB_SIZE) : is_row(p, staff, ns, STAFF_SIZE);
            if (ok) continue;
            wr32(g_mem, at, 0);
            if (first < 0) first = i;
            cleared++;
        }
    }
    if (cleared)
        fprintf(stderr, "recomp: preferences %s: %d club or staff pointers that are no record of their table cleared "
                "(the first in record %d)\n", when, cleared, first);
}

void o_0052dad0(void);

/* save_database 0x52dad0: the preferences are checked before the save turns their pointers into ids. */
RT_WRAP(0052dad0, prefs_save)
{
    prefs_check("at the save");
    o_0052dad0();
}
