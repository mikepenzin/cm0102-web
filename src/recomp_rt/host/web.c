/* The browser host (Emscripten): the parts of the runtime that differ from host/posix.c when the recompiled game runs
 * as WebAssembly in a page (web/README.md). The rest of posix.c serves the browser as it is: files are Emscripten's
 * file system, which the page fills with the game files before the game starts.
 *
 * Memory. Natively rt.c reserves 4 GB at some host address and adds it to every guest address (g_mem). WebAssembly
 * (wasm32) has one memory of at most 4 GB, so here a guest address IS a memory address: g_mem is 0. The guest uses
 * the low page (fs:[0]), the PE image from 0x400000, the game stack at 0x10000000 (main.c), and above the stack the
 * static block (kernel32.c), the player search's zone and the heap (rt_layout.h, the compact layout: 0x11000000,
 * 0x13000000 and 0x30000000). The host functions' addresses (RT_HOST_FN_BASE) and the standard handles at 0xF0000000
 * are names, never memory. The browser build's own data, its C stack and its malloc heap start at GLOBAL_BASE
 * (RT_HOST_FROM 0x01000000, the link options in web/web.cmake), in the gap between the PE image and the game stack,
 * and must stay below the stack: 240 MB. A game with changing rules had 176 MB of it in use from its new game on (the
 * runtime's copies of the data set's tables; 61 MB without changing rules), the same after a season. malloc takes its
 * memory from sbrk alone, and each sbrk passes __wrap_sbrk below (the link option -Wl,--wrap=sbrk), which stops the
 * game with a message before a block could ever lie in the game's stack or beyond it.
 *
 * The memory starts at WEB_START (896 MB: the heap's base and twice WEB_SLACK), which is also the engine's
 * -sINITIAL_MEMORY and what the page asks of the browser before it downloads anything (web/memcheck.js), and it
 * grows with the heap (rt_web_heap_top). Up to 0.8.1 the browser build had the desktop's layout (the heap at
 * 0x70000000, its own data from 0x21000000), and with it 1,920 MB of memory from the start, most of it never written;
 * Chrome on Windows counted all of it against the tab (docs/web-port/memory-reserve.md). In the compact layout each
 * block keeps its place inside its region, so an address differs from the desktop's by one constant per region, and
 * the game is the same (rule Q152; the doc's section 5). -DCM0102_COMPACT_LAYOUT=OFF builds the old layout.
 *
 * Time. The page draws and takes input only while the game gives it time. The game never returns from its screen
 * loop, so the browser build is linked with JSPI (or Asyncify) and the runtime sleeps through emscripten_sleep: at
 * each idle sleep (user32.c) and, through rt_web_yield, at least every YIELD_MS while the game polls for input. */
#ifdef __EMSCRIPTEN__

#include "../rt.h"
#include "../rt_host.h"
#include "../host.h"

#include <emscripten.h>
#include <emscripten/heap.h>
#include <emscripten/stack.h>
#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/stat.h>

#define WEB_GLOBAL_BASE RT_HOST_FROM     /* the link option -sGLOBAL_BASE (web/web.cmake) */
/* Where the engine's own heap stops: the end of its region in the compact layout (each sbrk is checked, __wrap_sbrk);
 * in the layout of 0.8.1 16 MB before the static block, as then. */
#define WEB_HOST_LIMIT (RT_LAYOUT_COMPACT ? RT_HOST_TO : RT_HOST_TO - (16u << 20))
#define WEB_SLACK (64u << 20)           /* grow the memory this far past what the guest needs, to grow less often */
#define WEB_START ((uint64_t)RT_HEAP_BASE + 2 * WEB_SLACK)   /* the memory before the game's first instruction */
#define WEB_MEMORY_MAX 0xFFFF0000u      /* 4 GB less one page: the largest wasm32 memory */
#define YIELD_MS 12.0

static size_t memory_size;               /* the memory as last grown: emscripten_get_heap_size is a call into JS */

int host_web_page_call;                  /* host.h */

static void ensure(uint64_t top)
{
    if (top <= memory_size) return;
    uint64_t want = top + WEB_SLACK;
    if (want > WEB_MEMORY_MAX) want = WEB_MEMORY_MAX;
    if (top > want || !emscripten_resize_heap((size_t)want))
        rt_fatal("the browser gave no more memory: the game needs %llu MB", (unsigned long long)(top >> 20));
    memory_size = emscripten_get_heap_size();
}

/* Every growth of the engine's own heap (Emscripten's malloc takes memory from sbrk only; -Wl,--wrap=sbrk in
 * web/web.cmake sends its calls here). Past WEB_HOST_LIMIT lie the game's stack, static block, zone and heap: a block
 * of malloc there would be the game's memory at the same time, and nothing would say so until the game or a save broke.
 * So the game stops here, with its message, before such a block exists. */
void *__real_sbrk(intptr_t increment);
void *__wrap_sbrk(intptr_t increment)
{
    if (increment > 0) {
        uintptr_t brk = (uintptr_t)__real_sbrk(0);
        if (brk >= WEB_GLOBAL_BASE && (uint64_t)brk + (uint64_t)increment > WEB_HOST_LIMIT) {
            static int told;
            if (!told) {
                told = 1;
                rt_fatal("the browser build's own heap is full: %lu MB more at %#lx would pass its end at %#x",
                         (unsigned long)((uintptr_t)increment >> 20), (unsigned long)brk, WEB_HOST_LIMIT);
            }
            errno = ENOMEM;
            return (void *)-1;
        }
    }
    return __real_sbrk(increment);
}

static void web_check_host_heap(void)
{
    uintptr_t brk = (uintptr_t)sbrk(0);
    if (brk >= WEB_HOST_LIMIT)
        rt_fatal("the browser build's own heap reached the game's memory (%#lx)", (unsigned long)brk);
}

uint8_t *rt_web_memory(void)
{
    /* The layout this file relies on: the host's data and stack above GLOBAL_BASE, below the end of its region. */
    static int probe;
    uintptr_t data = (uintptr_t)&probe, stack = emscripten_stack_get_base(), end = emscripten_stack_get_end();
    if (data < WEB_GLOBAL_BASE || stack < WEB_GLOBAL_BASE || end < WEB_GLOBAL_BASE || data >= WEB_HOST_LIMIT)
        rt_fatal("the browser build has its data at %#lx and its stack at %#lx to %#lx, not above %#x: link it with "
                 "-sGLOBAL_BASE=%u (web/web.cmake)", (unsigned long)data, (unsigned long)end, (unsigned long)stack,
                 WEB_GLOBAL_BASE, WEB_GLOBAL_BASE);
    memory_size = emscripten_get_heap_size();
    ensure(WEB_START - WEB_SLACK);                       /* every fixed region and the start of the heap: to WEB_START */
    web_check_host_heap();
    fprintf(stderr, "recomp: web memory %zu MB, host data at %#lx, host heap at %#lx\n", memory_size >> 20,
            (unsigned long)data, (unsigned long)(uintptr_t)sbrk(0));
    /* RECOMP_TEST_HOST_HEAP_MB=n, a test switch (web/test/memory-check.mjs --host-full): the engine asks its own heap
     * for a block of n MB here. One that does not fit below WEB_HOST_LIMIT must stop the game with the message above. */
    const char *test = getenv("RECOMP_TEST_HOST_HEAP_MB");
    if (test && *test) {
        void *block = malloc((size_t)strtoul(test, NULL, 10) << 20);
        fprintf(stderr, "recomp: test: a block of %s MB of the browser build's own heap at %#lx\n", test,
                (unsigned long)(uintptr_t)block);
        free(block);
    }
    return (uint8_t *)0;
}

/* The game's Restart Game (kernel32.c, WinExec): the page saves the user folder and loads again, which starts the game
 * as a visit does. The engine waits here until the page goes. */
void host_restart(char *const argv[])
{
    (void)argv;
    if (!EM_ASM_INT({ return typeof Module.rtRestart === 'function' ? 1 : 0; })) return;
    EM_ASM({ Module.rtRestart(); });
    for (;;) emscripten_sleep(1000);
}

/* heap.c: the guest heap's top moved up. */
void rt_web_heap_top(uint32_t top)
{
    ensure(top);
}

static double last_yield;                 /* when the page last had time */

/* user32.c: at each input poll. Gives the page time to draw and to take input if YIELD_MS passed since the last time. */
void rt_web_yield(void)
{
    double now = emscripten_get_now();
    if (now - last_yield < YIELD_MS) return;
    web_check_host_heap();
    emscripten_sleep(0);
    last_yield = emscripten_get_now();
}

/* user32.c: from inside the game's long work (its random function, which a day's processing calls without end), when
 * BREATHE_MS passed without a poll. A large game's day ran seconds between two input polls on the page, and Chrome
 * then asked the player whether to leave the page ("Page Unresponsive", a player's screenshot, 16 November 2026); the
 * page could not draw its busy sign either. The page's own work while the game waits here (input into SDL's queue,
 * its reads of the game's state, the vault's rounds) is the same as at an input poll. */
#define BREATHE_MS 100.0
void rt_web_breathe(void)
{
    if (emscripten_get_now() - last_yield < BREATHE_MS) return;
    web_check_host_heap();
    emscripten_sleep(0);
    last_yield = emscripten_get_now();
}

/* How far the guest heap has grown: its top (heap.c rt_heap_top, which never comes down) less its base, for the page's
 * memory breadcrumb (web/breadcrumb.js): the next visit's sudden-stop report says how much the game held. */
EMSCRIPTEN_KEEPALIVE uint32_t rt_web_heap_mark(void) { return rt_heap_top() - RT_HEAP_BASE; }

/* The engine's memory (the WebAssembly memory, which grows with the guest heap), and the size of the save that the
 * game loaded last (season.c load_game notes it: rt_web_note_save_loaded), for the same breadcrumb. */
EMSCRIPTEN_KEEPALIVE uint32_t rt_web_memory_size(void) { return (uint32_t)emscripten_get_heap_size(); }
/* The engine's own heap: how far it has grown above the start of its region, and the region's room, for the same
 * breadcrumb: the reports of players' stops then show the margin below WEB_HOST_LIMIT (__wrap_sbrk). */
EMSCRIPTEN_KEEPALIVE uint32_t rt_web_host_top(void) { return (uint32_t)(uintptr_t)sbrk(0) - WEB_GLOBAL_BASE; }
EMSCRIPTEN_KEEPALIVE uint32_t rt_web_host_room(void) { return WEB_HOST_LIMIT - WEB_GLOBAL_BASE; }
static uint32_t save_loaded;
void rt_web_note_save_loaded(const char *host_path)
{
    struct stat st;
    save_loaded = host_path && stat(host_path, &st) == 0 && st.st_size > 0 ? (uint32_t)st.st_size : 0;
}
EMSCRIPTEN_KEEPALIVE uint32_t rt_web_save_loaded(void) { return save_loaded; }

/* Whether the game is saving now: from the start of save_game_data 0x82e430 to its end (season.c's wrap). */
static int saving_now;
void rt_web_note_saving(int on) { saving_now = on; }
EMSCRIPTEN_KEEPALIVE int rt_web_saving(void) { return saving_now; }

#endif
