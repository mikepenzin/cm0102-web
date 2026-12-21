/* The English names of the nations at a data load (C228, docs/codereview/2026-12-21-memory-crashes.md). The load itself
 * looks nations up (the host rows of the Gold Cup, gold_host_rows), so the names of the game before it must be forgotten
 * when database_load 0x528540 starts, and those read during it when it ends. The test runs the wrap of season_comps.c;
 * what else that file links to stays unresolved, as the wrap does not reach it (CMakeLists.txt). */
#include "win.h"

#include <stdio.h>
#include <stdlib.h>

Cpu cpu;
uint8_t *g_mem;
int rt_unwinding;

static int cached = 1, stale = -1;      /* 1: the names of an earlier game are kept */

void season_lng_forget(void) { cached = 0; }
void season_lng_fit_temp(void) {}
void prefs_check(const char *when) { (void)when; }
void o_00528540(void)
{
    stale = cached;                     /* what a look-up of the load would read */
    cached = 1;                         /* and it fills the names again */
    cpu.eax = 1;
}
void f_00528540(void);

int main(void)
{
    g_mem = calloc(1, 0x20000);
    if (!g_mem) return 2;
    cpu.esp = 0x10000;
    f_00528540();
    if (stale) printf("FAIL a load reads the English names of the game before it\n");
    if (cached) printf("FAIL the names read during the load stay after it\n");
    if (!stale && !cached) printf("season_lng_load: ok\n");
    return stale || cached;
}
