/* The European partner of Asia's World Cup play-off (get_asia_play_off_team 0x91def0) while Europe has no play-off
 * (docs/faults/faults.tsv F153). A game that starts in the year before a World Cup is made after Europe's draw day, so
 * Europe never draws: its stage array is memory that nothing has written, and Asia, drawn a year later, plays. The
 * original follows the array's bytes. The first cases stand on such an array. The last one is its twin in our own code:
 * the partner from another section (rt_wcq_asia_partner) whose stage is not built yet. */
#include "win.h"
#include "season_intl.h"
#include "season_nl.h"
#include "season_wcq26.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

#define MEM 0xb00000u
#define SELF 0x10000u
#define STAGES 0x11000u
#define RANKS 0x12000u
#define PLAYOFF 0x13000u
#define OCEANIA 0x14000u
#define COMPS 0x15000u
#define STALE 0x16000u
#define ROWS 0x17000u
#define ASIAN_AT 0x18000u
#define STACK 0x50000u
#define ORIGINAL 0x7777u
#define WINNER 0x8888u
#define RETURN 0x913e47u

static int original_calls;

/* The original: the two stages that it takes from the array (0x91df03, 0x91df07) are read at +0x3e (0x91df0e, 0x91df18). */
void o_0091def0(void)
{
    uint32_t self = cpu.ecx, stages = rd32(g_mem, self + 0xcu);
    original_calls++;
    for (uint32_t f = 0x100u; f <= 0x101u; f++) {
        uint32_t st = rd32(g_mem, stages + 4u * rd8(g_mem, self + f));
        if (st >= MEM) {
            printf("FAIL  the original reads a stage at %#x: memory access out of bounds\n", st);
            exit(1);
        }
    }
    cpu.eax = ORIGINAL;
    cpu.esp += 4;
}

int season_wcq26_europe_no_asia(void) { return 0; }

static int fails;

static void check(const char *what, int stage, int drawn, uint32_t wanted)
{
    wr32(g_mem, SELF + 0x30u, (uint32_t)stage);
    wr32(g_mem, SELF + 0x45u, (uint32_t)drawn);
    cpu.ecx = SELF;
    cpu.esp = STACK;
    wr32(g_mem, STACK, RETURN);
    original_calls = 0;
    void f_0091def0(void);
    f_0091def0();
    if (cpu.eax == wanted && original_calls == (wanted != 0) && cpu.esp == STACK + 4u) {
        printf("ok    %s\n", what);
        return;
    }
    printf("FAIL  %s: gives %#x (wanted %#x), %d calls of the original\n", what, cpu.eax, wanted, original_calls);
    fails++;
}

uint32_t rt_wcq_asia_partner(uint32_t self, uint32_t asian_at, uint32_t original);

/* The partner of 2010 is the winner of Oceania's stage 1. Its slot holds an old Cup round with a winner. */
static void check_twin(const char *what, int stage, uint32_t wanted)
{
    wr32(g_mem, OCEANIA + 0x30u, (uint32_t)stage);
    uint32_t p = rt_wcq_asia_partner(SELF, ASIAN_AT, ORIGINAL);
    if (p == wanted) {
        printf("ok    %s\n", what);
        return;
    }
    printf("FAIL  %s: gives %#x (wanted %#x)\n", what, p, wanted);
    fails++;
}

int main(void)
{
    g_mem = calloc(MEM, 1);
    if (!g_mem) return 2;
    wr32(g_mem, SELF, 0x00970cc4u);         /* wc_europe_league */
    wr16(g_mem, SELF + 0x40u, 2004);
    wr32(g_mem, SELF + 0xcu, STAGES);
    wr8(g_mem, SELF + 0xffu, 7);            /* nine groups: the ranking is stage 8, the play-off stage 9 */
    wr8(g_mem, SELF + 0x100u, 8);
    wr8(g_mem, SELF + 0x101u, 9);

    memset(g_mem + STAGES, 0xee, 10 * 4);   /* the constructor 0x91838c does not clear the array */
    check("Europe not drawn", -1, 0, 0);
    wr32(g_mem, STAGES + 4u * 8u, RANKS);
    check("Europe's groups still play", 8, 1, 0);
    wr32(g_mem, STAGES + 4u * 9u, PLAYOFF);
    check("Europe's play-off is there: the original's team", 9, 1, ORIGINAL);

    wr16(g_mem, SELF + 0x40u, 2008);
    wr32(g_mem, 0xadadfcu, COMPS);
    wr32(g_mem, 0x9cf76cu, 5);              /* the key of Oceania */
    wr32(g_mem, COMPS + 5u * 4u, OCEANIA);
    wr32(g_mem, OCEANIA + 0x2cu, 3);
    wr32(g_mem, OCEANIA + 0xcu, STAGES);
    wr32(g_mem, STAGES + 4u, STALE);
    wr16(g_mem, STALE + 0x3eu, 2);
    wr32(g_mem, STALE + 0xa7u, ROWS);
    wr32(g_mem, ROWS, WINNER);
    wr8(g_mem, ROWS + 5u, 1);
    check_twin("Oceania's final not built: the slot is no stage", 0, ORIGINAL);
    check_twin("Oceania's final is there: its winner", 1, WINNER);

    printf(fails ? "season_asia_partner: FAILED\n" : "season_asia_partner: ok\n");
    return fails != 0;
}
