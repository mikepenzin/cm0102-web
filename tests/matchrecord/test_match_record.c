/* The notes on the match of the match screen (src/recomp_rt/win/match_record.c): which ticks they have. The two managers of a network game
 * who meet step one engine in turn, and the main loop calls the step once more without a match after each pass (0x7fd561, 0x5d61bc). */
#include "../../src/recomp_rt/win/match_record.c"

static int failed;
#define CHECK(c) do { if (!(c)) { printf("FAIL line %d: %s\n", __LINE__, #c); failed = 1; } } while (0)

static uint8_t memory[0xc00000 + 0x40000];
uint8_t *g_mem = memory;
Cpu cpu;
uint32_t rt_heap_top(void) { return sizeof memory; }
void o_006bd930(void) {}
void o_006d6f70(void) {}
void o_00801c70(void) {}
static int online;
int net_session_joined(void) { return online == 1; }
int net_session_hosting(void) { return online == 2; }

enum { ENTRY = 0xc00000, OTHER_ENTRY = 0xc00100, ENGINE = 0xc01000, OTHER = 0xc11000, FIX = 0xc30000, OTHER_FIX = 0xc30100, STACK = 0xc31000 };
static void put32(uint32_t a, uint32_t v) { memcpy(memory + a, &v, 4); }
static void put16(uint32_t a, uint16_t v) { memcpy(memory + a, &v, 2); }

/* One pass of the main loop for a player slot: the step, a tick of the match with an event in it, the step without a match. */
static void pass(int slot, uint32_t entry, uint32_t engine_at, int clock)
{
    put16(PLAYER_SLOT, (uint16_t)slot);
    match_record_step(entry);
    put16(engine_at + 0x8ed0, (uint16_t)clock);
    cpu.ecx = engine_at; f_006bd930();
    cpu.esp = STACK; put32(STACK + 4, 8191); put32(STACK + 8, engine_at); f_006d6f70();
    put16(PLAYER_SLOT, 0);
    match_record_step(0);
}

int main(void)
{
    on = 1;
    put32(ENTRY + 0x57, ENGINE); put32(ENGINE + FIXTURE, FIX);
    put32(OTHER_ENTRY + 0x57, OTHER); put32(OTHER + FIXTURE, OTHER_FIX);
    put16(ENGINE + 0x8ed4, 495);
    /* The host and the friend play each other: no tick is missed. */
    for (int i = 0; i < 50; i++) pass(i & 1, ENTRY, ENGINE, 20 + i);
    CHECK(notes.ticks == 50);
    CHECK(notes.events == 50);
    CHECK(notes.match == 1);
    CHECK(notes.tick[0].end == 495);
    /* The friend plays another club: that match is not noted. */
    for (int i = 0; i < 10; i++) pass(1, OTHER_ENTRY, OTHER, 20 + i);
    CHECK(notes.ticks == 50 && notes.events == 50);
    /* The host's own goes on, from half time on with the end of the second half. */
    put16(ENGINE + 0x8ed4, 990);
    pass(0, ENTRY, ENGINE, 496);
    CHECK(notes.ticks == 51 && notes.match == 1 && notes.tick[50].end == 990);
    printf(failed ? "match record: FAILED\n" : "match record: all ok\n");
    /* The hold: the pause after the line on the bar (+0x109 of the state [entry+0x5b]) is ours while it is asked for, 0 again after. */
    enum { STATE = 0xc32000 };
    put32(ENTRY + 0x5b, STATE); memory[STATE] = 8;
    setenv("RECOMP_MATCH_HOLD", "1", 1);
    online = 1; match_hold_step(ENTRY); CHECK(rd32(g_mem, STATE + 0x109) == 0);
    online = 2; match_hold_step(ENTRY); CHECK(rd32(g_mem, STATE + 0x109) == 0);
    online = 0; put16(PLAYER_SLOT, 1); match_hold_step(ENTRY); CHECK(rd32(g_mem, STATE + 0x109) == 0);
    put16(PLAYER_SLOT, 0); match_hold_step(0); match_hold_step(ENTRY); CHECK(rd32(g_mem, STATE + 0x109) == HOLD_MOST);
    online = 2; match_hold_step(ENTRY); CHECK(rd32(g_mem, STATE + 0x109) == 0);      /* let go at once */
    online = 0; put32(STATE + 0x109, 250); match_hold_step(ENTRY); CHECK(rd32(g_mem, STATE + 0x109) == 250);      /* the game's own pause stays */
    put32(STATE + 0x109, 0); memory[STATE] = 0; match_hold_step(ENTRY); CHECK(rd32(g_mem, STATE + 0x109) == 0);      /* no line on the bar */
    return failed;
}
