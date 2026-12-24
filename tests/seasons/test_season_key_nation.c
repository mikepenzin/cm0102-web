/* The key nations of a load in another language (F157). set_key_ids 0x601a40 asks match_nation_key_id 0x60d810 about each
 * row with its name, and in a game in another language with its English name of eng.lng. In a game in Spanish the renames
 * made the row Yugoslavia Serbia, as that is its Spanish name too, and eng.lng still says Yugoslavia: the row was taken
 * for a dead record beside a live Serbia, and every load of such a career showed the box index..cpp 5809. The test runs the wrap of
 * season_intl.c; what else the file links to stays unresolved, as this path does not reach it (CMakeLists.txt). */
#include "win.h"
#include "season.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define NATIONS 0xae23a8u
#define NATION_COUNT 0xae2350u
#define TABLE 0x20000u
#define NATION_SIZE 0x122u
#define ASKED 0x30000u
#define STACK 0x40000u

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
static const char *english[4];          /* eng.lng */
static char asked[64];                  /* the name that reached the original */

int season_code_on(void) { return 1; }
int season_start_year(void) { return 2007; }
int season_changing_rules(void) { return 1; }
uint32_t win_static_alloc(uint32_t n) { return n ? 0x50000u : 0; }

int season_lng_nation_is(int id, const char *name)
{
    return !strcmp((char *)g_mem + TABLE + (uint32_t)id * NATION_SIZE + 4, name) || !strcmp(english[id], name);
}

void o_0060d810(void)
{
    snprintf(asked, sizeof asked, "%s", (char *)g_mem + rd32(g_mem, cpu.esp + 4));
    cpu.eax = 1;
}
void f_0060d810(void);

/* The name that the original matches for `name`, "" for none. */
static const char *key(const char *name)
{
    asked[0] = 0;
    strcpy((char *)g_mem + ASKED, name);
    cpu.esp = STACK;
    wr32(g_mem, STACK + 4, ASKED);
    cpu.eax = 0;
    f_0060d810();
    return asked;
}

static void nations(const char *a, const char *a_english, const char *b, const char *b_english)
{
    memset(g_mem + TABLE, 0, 4 * NATION_SIZE);
    wr32(g_mem, NATIONS, TABLE);
    wr32(g_mem, NATION_COUNT, b ? 2 : 1);
    strcpy((char *)g_mem + TABLE + 4, a);
    english[0] = a_english;
    if (b) strcpy((char *)g_mem + TABLE + NATION_SIZE + 4, b), english[1] = b_english;
}

static int fails;
static void is(const char *what, const char *got, const char *want)
{
    if (strcmp(got, want)) fails++, printf("FAIL %s: \"%s\", not \"%s\"\n", what, got, want);
}

int main(void)
{
    g_mem = calloc(1, 0xb00000);
    if (!g_mem) return 2;
    nations("Serbia", "Yugoslavia", NULL, NULL);
    is("Spanish, renamed: Yugoslavia", key("Yugoslavia"), "Yugoslavia");
    nations("Serbia and Montenegro", "Yugoslavia", NULL, NULL);
    is("Spanish, renamed once: Yugoslavia", key("Yugoslavia"), "Yugoslavia");
    nations("Eswatini", "Swaziland", NULL, NULL);
    is("German, renamed: Swaziland", key("Swaziland"), "Swaziland");
    /* As before: English, and a database with its own Serbia beside a dead Yugoslavia. */
    nations("Serbia", "Serbia", NULL, NULL);
    is("English, renamed: Serbia", key("Serbia"), "Yugoslavia");
    nations("Yugoslavia", "Yugoslavia", "Serbia", "Serbia");
    is("two records: the dead Yugoslavia", key("Yugoslavia"), "");
    is("two records: Serbia", key("Serbia"), "Yugoslavia");
    if (!fails) printf("season_key_nation: ok\n");
    return fails != 0;
}
