/* What season_intl_euroq.c links to and test_season_euro_pool.c does not reach (see season_wcq26_stubs.c). */
#include <stdio.h>
#include <stdlib.h>

#define STUB(name) void name(void) { fprintf(stderr, "stub called: " #name "\n"); exit(3); }
STUB(o_0057ed10) STUB(o_0057ec60)
