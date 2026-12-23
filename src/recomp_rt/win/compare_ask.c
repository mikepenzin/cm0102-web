/* Compare without the question (option compare_without_asking, off by default;
 * docs/research/2026-12-22-patch-screens-1.md).
 *
 * The two items of a profile's Action menu, Compare Players (0x2f and 0x30, 0x888e7f and 0x888ecc in the profile's
 * input), call 0x8f41b0 (cdecl: the staff record, flag, 1 or 2). It pushes a screen that asks to be sure, whose Yes
 * (0x8f459a..0x8f45c3, 0x8f460c..0x8f462c) calls SCOUT_MANAGER 0x7f7780 (thiscall on [0xb74448]: staff record, 0 for
 * the human manager playing now, 1 or 2) and closes the screen. The profile's input then gives -4 (0x889be0), as after
 * any item that opened a screen.
 *
 * With the option on, that one call is made at once and no screen is pushed: the same player in the same place. With
 * it off the original runs. */
#include "win.h"
#include "options.h"
#include "own_screen.h"

#include <stdio.h>

#define SCOUT_MANAGER 0xb74448u      /* the pointer (ecx of 0x7f7780 at 0x8f45ba) */
#define SET_COMPARED 0x7f7780u

void o_008f41b0(void);

RT_WRAP(008f41b0, compare_ask)
{
    uint32_t staff = rt_arg(0), which = rt_arg(2) & 0xffu;
    if (!options_bool(OPT_COMPARE_WITHOUT_ASKING) || !own_screen() || !staff || (which != 1 && which != 2)) {
        o_008f41b0();
        return;
    }
    Cpu saved = cpu;
    uint32_t a[3] = {staff, 0, which};
    cpu.ecx = rd32(g_mem, SCOUT_MANAGER);
    rt_callback(SET_COMPARED, 3, a);
    if (rt_unwinding) return;
    cpu = saved;
    fprintf(stderr, "recomp: compare without asking: player %u\n", which);
    rt_ret_cdecl(0);
}
