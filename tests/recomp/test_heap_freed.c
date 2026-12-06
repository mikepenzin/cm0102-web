/* The heap's note of who freed a 64-byte block (heap.c, freed_note; the coaches-panel guard, 88bed0f). The note
 * reads the caller at [ebp + 4], but the game's optimised code often uses ebp as a plain register, so it can hold a
 * count or a sum of money at a free. In the browser, guest memory ends a little above the heap's top, and reading
 * there traps ("memory access out of bounds"): review finding C9 of 5 December 2026. Here the guest memory is only
 * the heap's arena, as in the browser, so a read of [ebp + 4] for an ebp outside it faults the test. The free of a
 * 64-byte block with such an ebp must work and note no caller; with a real frame it still notes [ebp + 4]. */
#include "rt.h"
#include "rt_host.h"

#include <setjmp.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

Cpu cpu;
uint8_t *g_mem;
static jmp_buf fatal_jump;
static char fatal_text[256];

void rt_fatal(const char *fmt, ...)
{
    va_list ap;
    va_start(ap, fmt);
    vsnprintf(fatal_text, sizeof fatal_text, fmt, ap);
    va_end(ap);
    longjmp(fatal_jump, 1);
}

static int failures;
#define CHECK(c, ...) do { if (!(c)) { failures++; printf("FAIL %s:%d: ", __FILE__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)

#define ARENA (4u << 20)

int main(void)
{
    uint8_t *mem = calloc(1, ARENA + (1u << 20));
    if (!mem) return 1;
    g_mem = mem - RT_HEAP_BASE;
    rt_heap_set_arena(ARENA);
    if (setjmp(fatal_jump)) {
        printf("FAIL: rt_fatal: %s\n", fatal_text);
        return 1;
    }
    uint32_t stack = rt_alloc(1024);                     /* the game's stack: inside the arena, no return addresses */
    memset(g_mem + stack, 0, 1024);
    cpu.esp = stack + 512;

    /* 1. ebp holds no frame: values the game may keep there (a small count, a negative sum, the engine's own range,
     *    one past the heap's top). Each free works, and the note has no caller. */
    const uint32_t odd[] = { 0x100u, 0xffff3cb0u, 0xfffffff0u, 0x30000000u, 0 };
    uint32_t values[5];
    memcpy(values, odd, sizeof odd);
    for (int i = 0; i < 5; i++) {
        uint32_t a = rt_alloc(64);
        if (i == 4) values[i] = rt_heap_top();          /* the top after this block: [ebp + 4] lies past it */
        cpu.ebp = values[i];
        rt_free(a);
        uint32_t callers[5] = { 1, 1, 1, 1, 1 };
        int n = rt_heap_freed_by(a, callers, 5);
        CHECK(n == 5 && callers[0] == 0, "ebp %#x: the free notes caller %#x (n %d), not none", values[i], callers[0], n);
        CHECK(rt_heap_live(a) == 0, "ebp %#x: the block is not free", values[i]);
    }

    /* 2. ebp is a real frame: [ebp + 4] is the caller of free, and the note keeps it. */
    uint32_t frame = stack + 768;
    wr32(g_mem, frame + 4, 0x52dad5u);
    uint32_t a = rt_alloc(64);
    cpu.ebp = frame;
    rt_free(a);
    uint32_t callers[5] = { 0 };
    rt_heap_freed_by(a, callers, 5);
    CHECK(callers[0] == 0x52dad5u, "a real frame: caller %#x, not 0x52dad5", callers[0]);

    /* 3. A free of a pointer that is no heap block names the return addresses on the stack (list_free). The callers
     *    sit deeper than 256 words when a frame is large: the offer news 0x8d3520 keeps 0x7f4 bytes, so the line of
     *    a 2006/07 run (6 December 2026, "free of 0x110a0a70") named only 0x8d50e0 and no caller of it. A return
     *    address 1200 words up the stack is in the line, with its offset from esp (review suggestion, 6 December 2026):
     *    a word far above the frames of the stop may be a stale word, not a caller. */
    {
        uint32_t big = rt_alloc(8192);
        memset(g_mem + big, 0, 8192);
        cpu.esp = big;
        wr32(g_mem, big + 4 * 1200, 0x77bcffu);         /* a return address in the code's range, far up */
        fflush(stderr);
        FILE *log = tmpfile();
        int saved = dup(2);
        dup2(fileno(log), 2);
        volatile int fatal = 0;
        if (setjmp(fatal_jump)) fatal = 1;
        else rt_free(0x110a0a70u);
        fflush(stderr);
        dup2(saved, 2);
        close(saved);
        char text[2048] = {0};
        rewind(log);
        size_t got = fread(text, 1, sizeof text - 1, log);
        text[got] = 0;
        fclose(log);
        CHECK(fatal, "the free of no heap block did not stop");
        CHECK(strstr(text, "0x77bcff@esp+0x12c0") != NULL, "the line does not name the deep return address with its offset from esp (0x77bcff@esp+0x12c0): %s", text);
    }

    if (failures) return 1;
    printf("heap freed-by: all ok\n");
    return 0;
}
