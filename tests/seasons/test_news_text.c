/* ctest news_text (F151): the fate text of a group for a class that takes Comp's own text (0x48c6d0). A season gives
 * the UEFA Cup a group stage; its item with fate 6 wrote "ERROR: No league fate yet for UEFA Cup". The group fates
 * without a tie go to the group text 0x4b4590; a tie, the other fates and the base game keep the original. */
#include "news_text.h"
#include "season_intl.h"
#include "win.h"
#include "../rt.h"

#include <stdio.h>
#include <string.h>

static uint8_t memory[0x2000];
uint8_t *g_mem = memory;
Cpu cpu;
int rt_unwinding;

static int season = 1, original, group_calls, fails;
static uint32_t group[6];

int season_intl_on(void) { return season; }
void o_0048c6d0(void) { original++, cpu.esp += 0x2cu; }
void f_0048c6d0(void);

uint32_t rt_callback(uint32_t address, int count, const uint32_t *args)
{
    if (address == 0x004b4590u && count == 6) group_calls++, memcpy(group, args, sizeof group);
    cpu.eax = cpu.ecx = cpu.edx = 0xdeadu;                          /* what a call may change */
    return 0;
}

static void check(int ok, const char *what)
{
    if (!ok) fails++, printf("FAIL %s\n", what);
}

/* One call of slot 18: 1 when the group text took it, 0 for the original's; -1 when the stack is wrong. */
static int call(int fate, uint32_t fixture, uint32_t full)
{
    uint32_t args[10] = {77, (uint32_t)fate, 3, 0x10422u, fixture, 0, 5, 0, full, 0x900};
    cpu.esp = 0x1000u, cpu.ecx = 0x200u, original = group_calls = 0;
    wr32(g_mem, 0x204u, 0x300u);                                    /* the record of the competition */
    for (int i = 0; i < 10; i++) wr32(g_mem, cpu.esp + 4u + 4u * (uint32_t)i, args[i]);
    f_0048c6d0();
    if (cpu.esp != 0x102cu || original + group_calls != 1) return -1;
    return group_calls;
}

int main(void)
{
    static const int in_group[] = {6, 7, -2}, others[] = {0, 1, 2, 3, 5, 4, -1};
    for (int i = 0; i < 3; i++) {
        check(call(in_group[i], 0, 1) == 1, "a group fate takes the group text");
        check(group[0] == 77 && group[1] == 0x422u && group[2] == 0x300u && group[3] == (uint32_t)in_group[i] &&
              group[4] == 1 && group[5] == 0x900u, "the arguments of the group text");
        check(call(in_group[i], 0x500, 1) == 0, "an item with a tie keeps the original");
    }
    check(call(6, 0, 0) == 1 && group[4] == 0, "the headline of a group");
    for (int i = 0; i < 7; i++) check(call(others[i], 0, 0) == 0, "another fate keeps the original");
    season = 0;
    check(call(6, 0, 1) == 0, "the base game keeps the original");
    printf(fails ? "news_text: %d failed\n" : "news_text: ok\n", fails);
    return fails != 0;
}
