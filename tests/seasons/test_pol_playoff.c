/* ctest pol_playoff (F152): PolSecond::create_play_off_stage 0x7cc290 with changing rules off. It takes the I liga's rows
 * of status 1 and the rows of status 2 of the Ekstraklasa's last stage into four places; with a place empty the play-off
 * is never drawn and both leagues stop. season_pol_playoff.c acts then only: it waits while the last stage still has
 * matches, and gives the statuses from the final tables when it has none. */
#include "season_pol_playoff.h"
#include "season_names.h"
#include "win.h"
#include "../rt.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

uint8_t *g_mem;
Cpu cpu;
int rt_unwinding;
static int changes, code = 1, made, fails;

int season_game_changes(void) { return changes; }
int season_code_on(void) { return code; }
int season_pol_first_own_playoff(uint32_t c) { (void)c; return 0; }
void season_pol_first_playoff_round(uint32_t s, uint32_t t) { (void)s, (void)t; }
void o_007cc1c0(void) {}
void o_007cb4a0(void) {}

#define FIRST 0x20000u
#define STAGE 0x21000u
#define SECOND 0x22000u
#define STAGES 0x23000u
#define OBJECTS 0x24000u
#define ROWS(l) ((l) + 0x400u)

static void check(const char *what, int got, int want)
{
    if (got != want) fails++, printf("FAIL %s: %d, not %d\n", what, got, want);
}

/* A finished league of n clubs, all statuses open; zones as at +0xbe: up, play-off up, play-off down, down. */
static void league(uint32_t l, int n, int matches, int up, int po_up, int po_down, int down)
{
    memset(g_mem + l, 0, 0x1000);
    wr16(g_mem, l + 0x3eu, (uint16_t)n), wr16(g_mem, l + 0xa7u, (uint16_t)matches);
    wr32(g_mem, l + 0x45u, 1), wr32(g_mem, l + 0xb1u, ROWS(l));
    g_mem[l + 0xbeu] = (uint8_t)up, g_mem[l + 0xbfu] = (uint8_t)po_up;
    g_mem[l + 0xc0u] = (uint8_t)po_down, g_mem[l + 0xc1u] = (uint8_t)down;
    for (int i = 0; i < n; i++) {
        uint32_t r = ROWS(l) + 0x3bu * (uint32_t)i;
        wr32(g_mem, r, 0x30000u + (uint32_t)i), g_mem[r + 0x11u] = (uint8_t)matches, g_mem[r + 0x37u] = 0xfe;
    }
}
static uint8_t *status(uint32_t l, int place) { return &g_mem[ROWS(l) + 0x3bu * (uint32_t)(place - 1) + 0x37u]; }

static void set_up(void)
{
    league(FIRST, 8, 14, 0, 0, 0, 0);
    league(STAGE, 16, 14, 0, 0, 2, 2);
    league(SECOND, 20, 38, 2, 2, 0, 6);
    *status(SECOND, 1) = 5, *status(SECOND, 2) = 0, *status(SECOND, 3) = *status(SECOND, 4) = 1;
    *status(STAGE, 13) = *status(STAGE, 14) = 2, *status(STAGE, 15) = *status(STAGE, 16) = 3;
    wr32(g_mem, 0xadadfcu, OBJECTS), wr32(g_mem, 0xadadf8u, 8), wr32(g_mem, 0x9cf858u, 1);
    wr32(g_mem, OBJECTS + 4u, FIRST), wr32(g_mem, FIRST + 0xcu, STAGES), wr32(g_mem, STAGES + 4u, STAGE);
    wr32(g_mem, SECOND + 0x2cu, 1);
    changes = 0;
}

/* The wrap of 0x7cc290 (season_pol_first.c) asks first, after +0x30 went from -1 to 0 (0x7cc27a). */
static void call(void)
{
    wr32(g_mem, SECOND + 0x30u, 0);
    made = !season_pol_playoff_waits(SECOND);
}

int main(void)
{
    g_mem = calloc(1, 0xc00000);
    if (!g_mem) return 2;
    set_up();
    uint8_t before[0x1000];
    memcpy(before, g_mem + SECOND, sizeof before);
    call();
    check("all four places known: made", made, 1);
    check("all four places known: the I liga as it was", !memcmp(before, g_mem + SECOND, 0x30) &&
          !memcmp(before + 0x34, g_mem + SECOND + 0x34, sizeof before - 0x34), 1);

    /* F036: a match of the last stage to come, so its place 13 is open. */
    set_up();
    *status(STAGE, 13) = 0xff, g_mem[ROWS(STAGE) + 0x3bu * 12 + 0x11u] = 13;
    call();
    check("a match to come: not made", made, 0);
    check("a match to come: asked again the next day", (int32_t)rd32(g_mem, SECOND + 0x30u), -1);
    g_mem[ROWS(STAGE) + 0x3bu * 12 + 0x11u] = 14, *status(STAGE, 13) = 2;
    call();
    check("after the match: made", made, 1);

    /* A match to come, but the four places are known: the original's play-off, on the original's day. */
    set_up();
    g_mem[ROWS(STAGE) + 0x11u] = 13;
    call();
    check("a match to come that decides nothing: made", made, 1);

    /* F035: places 2 and 3 both took "promoted" while they were level. */
    set_up();
    *status(SECOND, 3) = 0;
    call();
    check("two promoted: made", made, 1);
    check("two promoted: place 2 goes up", *status(SECOND, 2), 0);
    check("two promoted: place 3 plays off", *status(SECOND, 3), 1);
    check("two promoted: place 4 plays off", *status(SECOND, 4), 1);
    check("two promoted: the champion", *status(SECOND, 1), 5);

    /* The same in the last stage: places 14 and 15 both down. */
    set_up();
    *status(STAGE, 14) = 3;
    call();
    check("three down: place 13", *status(STAGE, 13), 2);
    check("three down: place 14", *status(STAGE, 14), 2);
    check("three down: place 15", *status(STAGE, 15), 3);

    /* Changing rules on: this wrap does nothing (the I liga's step waits before it). */
    set_up();
    changes = 1, *status(SECOND, 3) = 0;
    call();
    check("changing rules on: the original", made == 1 && *status(SECOND, 3) == 0, 1);
    set_up();
    code = 0, *status(SECOND, 3) = 0;
    call();
    check("season code off: the original", made == 1 && *status(SECOND, 3) == 0, 1);
    if (!fails) printf("pol_playoff: ok\n");
    return fails != 0;
}
