/* Where each region of guest memory sits. Two layouts (docs/web-port/memory-reserve.md):
 *
 * - the desktop layout (RT_LAYOUT_COMPACT 0): the layout of every desktop build since 0.5.0, and of the browser build
 *   up to 0.8.1. The heap starts at 0x70000000, so a browser's memory had to reach 1,920 MB before the game's first
 *   instruction, most of it never written.
 * - the compact layout (RT_LAYOUT_COMPACT 1), the browser build's: the same regions, moved down to just above the game
 *   stack, and the browser build's own data moved below the stack. The browser's memory starts at 704 MB and grows
 *   with the heap. Each block of the game keeps its place inside its region, so every address of the static block, the
 *   zone and the heap differs from the desktop's by one constant per region, and the game is the same (Q152: tested
 *   natively, the doc's section 5, and tests/smoke/smoke_run.py --ref-moved).
 *
 *                              desktop                      compact
 *   the low page (fs:[0])      0x00000000                   same
 *   the PE image               0x00400000 to 0x00DE7000     same
 *   the browser build's own    0x21000000 to 0x60000000     0x01000000 to 0x10000000   RT_HOST_FROM, RT_HOST_TO
 *   the game stack, 16 MB      0x10000000                   same (win/main.c)
 *   the static block, 32 MB    0x60000000                   0x11000000                 RT_STATIC_BASE, RT_STATIC_SIZE
 *   the zone                   0x50000000, 256 MB           0x13000000, RT_ZONE_SIZE   RT_ZONE_BASE
 *   host function names        0x63000000                   after the zone             RT_HOST_FN_BASE
 *   the heap                   0x70000000                   16 MB after the zone       RT_HEAP_BASE
 *
 * Which layout: the browser build has the compact one, every other build the desktop one. The CMake option
 * CM0102_COMPACT_LAYOUT (ON or OFF) says otherwise: ON in a desktop build is the test build that plays the browser's
 * layout natively (same-save runs against a desktop-layout build), OFF in a browser build is the engine of 0.8.1.
 *
 * In the desktop layout the zone lies inside RT_HOST_FROM to RT_HOST_TO (rt_readable refuses its addresses, and
 * RECOMP_GUARD protects them): a fault found by the memory research of December 2026, left as it is there, because the
 * desktop's layout and answers must not change. The compact layout has the zone outside that range. */
#ifndef RECOMP_RT_LAYOUT_H
#define RECOMP_RT_LAYOUT_H

#ifndef RT_LAYOUT_COMPACT
#ifdef __EMSCRIPTEN__
#define RT_LAYOUT_COMPACT 1
#else
#define RT_LAYOUT_COMPACT 0
#endif
#endif

#define RT_STATIC_SIZE 0x02000000u

#if RT_LAYOUT_COMPACT

#define RT_HOST_FROM 0x01000000u
#define RT_HOST_TO 0x10000000u            /* the game stack (win/main.c GAME_STACK_BASE) */
#define RT_STATIC_BASE 0x11000000u        /* the end of the game stack */
#define RT_ZONE_BASE (RT_STATIC_BASE + RT_STATIC_SIZE)
/* The size of the player search's zone: the one number to change for a smaller zone (0x04000000u: 64 MB). The host
 * function names and the heap follow it, and with them the browser's memory at the start: 704 MB with 256 MB, 512 MB
 * with 64 MB. web/web.cmake (-sINITIAL_MEMORY) and web/memcheck.js (ENGINE_NEED_PAGES) hold that start size too;
 * web/test/memcheck.test.js fails when the three do not agree. */
#define RT_ZONE_SIZE 0x10000000u
#define RT_HOST_FN_BASE (RT_ZONE_BASE + RT_ZONE_SIZE)     /* names in the 16 MB between the zone and the heap */
#define RT_HEAP_BASE (RT_HOST_FN_BASE + 0x01000000u)

#else

#define RT_HOST_FROM 0x21000000u
#define RT_HOST_TO 0x60000000u            /* the static block */
#define RT_STATIC_BASE 0x60000000u
#define RT_ZONE_BASE 0x50000000u
#define RT_ZONE_SIZE 0x10000000u
#define RT_HOST_FN_BASE 0x63000000u
#define RT_HEAP_BASE 0x70000000u

#endif

#endif
