/* The rounds of a group on the table screen (rt_stage_schedule, stage_schedule.c). The caller 0x492383 reads the first
 * and the last round of what it gets, so the answer is an array with at least one round, or 0 for "leave the fixtures
 * out" (tools/recomp/stage_schedule.py); an array with no rounds is freed, as the Schedule tab does (0x48d9b4). */
#include "win.h"
#include "season_sizes.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

#define COMP 0x10000u
#define RECORD 0x11000u
#define STAGES 0x12000u
#define GROUP 0x13000u
#define OWN 0x14000u
#define CLASS_ROUNDS 0x15000u
#define COPY 0x16000u
#define COUNT_AT 0x17000u

static int mallocs, frees, no_memory;
static uint32_t freed;
uint32_t season_sizes_game_malloc(uint32_t size) { (void)size; mallocs++; return no_memory ? 0 : COPY; }
void season_sizes_game_free(uint32_t p) { frees++; freed = p; }

static int failures;
/* The class gives `rounds` with `count`; the group holds `own` rounds. want: the answer, want_count with an array. */
static void check(const char *name, uint32_t rounds, int count, int own, int memory, uint32_t want, int want_count)
{
    memset(g_mem, 0, 0x20000);
    mallocs = frees = 0;
    no_memory = !memory;
    wr32(g_mem, COMP + 4u, RECORD);
    wr32(g_mem, COMP + 0xcu, STAGES);
    wr32(g_mem, COMP + 0x2cu, 1);
    wr32(g_mem, STAGES, GROUP);
    g_mem[GROUP + 0x43u] = 2;
    wr16(g_mem, GROUP + 0xa9u, (uint16_t)own);
    wr32(g_mem, GROUP + 0xbau, OWN);
    memset(g_mem + OWN, 7, 2 * 0x41);
    wr16(g_mem, COUNT_AT, (uint16_t)count);
    uint32_t got = rt_stage_schedule(COMP, 0, rounds, COUNT_AT);
    int n = (int16_t)rd16(g_mem, COUNT_AT), want_frees = rounds && want != rounds;
    int ok = got == want && (!got || n == want_count) && frees == want_frees && (!frees || freed == rounds) &&
             (got != COPY || !memcmp(g_mem + COPY, g_mem + OWN, 2 * 0x41));
    if (ok) return;
    failures++;
    fprintf(stderr, "FAIL %s: got %#x with %d rounds, not %#x with %d; %d freed, not %d\n", name, got, n, want, want_count,
            frees, want_frees);
}

int main(void)
{
    g_mem = calloc(1, 0x20000);
    if (!g_mem) return 2;
    check("the class's rounds", CLASS_ROUNDS, 6, 2, 1, CLASS_ROUNDS, 6);
    check("the group's own rounds", 0, 0x3f88, 2, 1, COPY, 2);
    check("the group's own rounds, the class's array empty", CLASS_ROUNDS, 0, 2, 1, COPY, 2);
    check("no rounds, a leftover count", 0, 0x3f88, 0, 1, 0, 0);
    check("no rounds, the class's array empty", CLASS_ROUNDS, 0, 0, 1, 0, 0);
    check("no rounds, a negative count", CLASS_ROUNDS, -1, -1, 1, 0, 0);
    check("no memory for the copy", 0, 0x3f88, 2, 0, 0, 0);
    check("no memory for the copy, the class's array empty", CLASS_ROUNDS, 0, 2, 0, 0, 0);
    if (!failures) printf("stage_schedule: ok\n");
    return failures != 0;
}
