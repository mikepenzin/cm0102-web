/* The search codes of Find, Player and Find, Non-player in any case and with spaces around them
 * (docs/research/2026-12-28-search-codes.md). For everyone, no option.
 *
 * find_staff 0x805310, thiscall (text, non_players), ret 8: it compares the typed text with twelve codes letter by letter
 * ("No Club", "Retired" ...) and searches the names for every other text. The original runs first with the text as
 * typed. Only when that finds nobody and the text without its outer spaces is a code in other letters does it run again with
 * the code as the original writes it. So every search that finds somebody today finds the same people.
 *
 * RECOMP_SEARCH_LOG=1 (a test aid): a line for each search with the number of people, a sum over the list and
 * the number with a current or potential ability of 150 or more (no_club_best, school_search.c). */
#include "win.h"
#include "../rt.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

#define COUNT 0x38u      /* the number of people found */
#define LIST 0x34u       /* their records, a pointer each */
#define PEOPLE 0xae23bcu

static const uint32_t codes[] = {
    0x9ca15c /* No Club */, 0xa7df2c /* Recurring */, 0xa7df24 /* School */, 0xa7df1c /* Retired */,
    0xa7df10 /* Retiring */, 0xa7df04 /* Sedgeford */, 0xa7defc /* awol */, 0xa7def4 /* skive */,
    0xa7dee8 /* big club */, 0xa7dedc /* contract */, 0xa7ded0 /* dislikes */, 0xa7dec4 /* homesick */,
};

/* The code that the text means but does not spell, or 0. */
static uint32_t code_of(const char *text)
{
    const char *from = text + strspn(text, " ");
    size_t n = strlen(from);
    while (n && from[n - 1] == ' ') n--;
    for (size_t i = 0; i < sizeof codes / sizeof codes[0]; i++) {
        const char *code = win_str(codes[i]);
        if (strlen(code) == n && !strncasecmp(from, code, n)) return strcmp(text, code) ? codes[i] : 0;
    }
    return 0;
}

static void log_search(uint32_t self, const char *text, const char *how)
{
    uint32_t n = rd32(g_mem, self + COUNT), list = rd32(g_mem, self + LIST), sum = 2166136261u, good = 0;
    for (uint32_t i = 0; i < n; i++) {
        uint32_t person = rd32(g_mem, list + 4 * i), player = rd32(g_mem, person + 0x61u);
        sum = (sum ^ (person - rd32(g_mem, PEOPLE))) * 16777619u;
        good += rt_readable(player) && ((int16_t)rd16(g_mem, player + 5) >= 150 || (int16_t)rd16(g_mem, player + 7) >= 150);
    }
    fprintf(stderr, "recomp: search \"%s\" %s: %u found, list %08x, %u good\n", text, how, n, sum, good);
}

void o_00805310(void);
RT_WRAP(00805310, find_staff)
{
    uint32_t self = cpu.ecx, back = rd32(g_mem, cpu.esp), text = rt_arg(0), non_players = rt_arg(1);
    uint32_t code = self && text ? code_of(win_str(text)) : 0;
    int log = self && text && getenv("RECOMP_SEARCH_LOG") != NULL;
    o_00805310();
    if (rt_unwinding) return;
    if (!code || rd32(g_mem, self + COUNT)) {
        if (log) log_search(self, win_str(text), "as typed");
        return;
    }
    cpu.esp -= 12;
    wr32(g_mem, cpu.esp, back);
    wr32(g_mem, cpu.esp + 4, code);
    wr32(g_mem, cpu.esp + 8, non_players);
    cpu.ecx = self;
    o_00805310();
    if (log && !rt_unwinding) log_search(self, win_str(text), win_str(code));
}
