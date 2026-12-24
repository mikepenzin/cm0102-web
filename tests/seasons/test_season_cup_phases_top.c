/* The class's round table at the end of the heap (F155): straight after a load it can be the last block, and plan_on of
 * season_cup_phases.c asked whether the byte after it can be read, so the next phase of the cup was not built. The test
 * includes the file, as plan_on is its own; what else it links to stays unresolved (CMakeLists.txt). */
#include "season_cup_phases.c"

#define TABLE 0x30000u
#define ROUNDS 6

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;
static uint32_t top;

uint32_t rt_heap_top(void) { return top; }
int season_cup_engine_readable(uint32_t p) { return rt_readable(p); }
int season_cup_engine_ko_rounds(const SeasonCupRow *row) { return row->rounds; }
int season_cup_engine_source(int rounds, int class_rounds, int r) { return (void)rounds, (void)class_rounds, r; }
int season_cup_engine_when_of(uint32_t rec, uint32_t at, int year) { return (void)rec, (void)at, (void)year, 0; }
int season_cups_apply(char type, SeasonCupRound *round) { return (void)type, (void)round, 1; }
int season_cup_phase_when(const SeasonCupWhen *tmpl, int class_rounds, const SeasonCupRow *row, int year, int *span,
                          SeasonCupWhen *ko, int (*day)[SEASON_CUP_GROUP_DAYS])
{
    return (void)tmpl, (void)class_rounds, (void)row, (void)year, (void)span, (void)ko, (void)day, 1;
}

static int plan(uint32_t heap_top)
{
    static Plan P;
    static SeasonCupRow row = {.rounds = ROUNDS, .types = "KKKKKK"};
    Layout L = {.row = &row};
    top = heap_top;
    return plan_on(TABLE, ROUNDS, &L, 2025, &P);
}

int main(void)
{
    g_mem = calloc(1, 0x100000);
    if (!g_mem) return 2;
    uint32_t end = TABLE + ROUNDS * ROUND_SIZE;
    int fails = 0;
    if (!plan(0x100000u)) fails++, printf("FAIL the table with other blocks after it is not taken\n");
    if (!plan(end)) fails++, printf("FAIL the table at the end of the heap is not taken\n");
    if (plan(end - 1)) fails++, printf("FAIL a table past the end of the heap is taken\n");
    if (!fails) printf("season_cup_phases_top: ok\n");
    return fails != 0;
}
