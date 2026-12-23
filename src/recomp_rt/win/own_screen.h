/* Whether the screen that is being built, or whose click is handled, is this computer's own. The host of an online game
 * builds the screens of its guests too, each in the slot of that guest (display.c, "A plain joiner's screen"): the slot's
 * Display is 0xb77c94 for this computer and Display 1, 0xca72f5, for a guest. An option that changes how a screen looks or
 * asks is the choice of the person at this computer, so a guest gets the original's screen, not the host's choice. */
#ifndef RECOMP_OWN_SCREEN_H
#define RECOMP_OWN_SCREEN_H
#include "win.h"

/* The Display of the slot that has the turn (s16 0xb77c7a; the slots' records are 0x300 bytes apart). */
static inline uint32_t slot_display(void)
{
    return rd32(g_mem, 0xb74c4cu + (uint32_t)(int32_t)(int16_t)rd16(g_mem, 0xb77c7au) * 0x300u);
}

static inline int own_screen(void) { return slot_display() == 0xb77c94u; }
#endif
