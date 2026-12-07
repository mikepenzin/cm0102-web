/* The proportional split of a league that holds fewer clubs than its row (season_split_share.c, item X20). */
#include "season_split.h"

#include <stdio.h>

static int failed;

static void check(int n, int a, int b, int want_a, int want_b)
{
    int size[2] = {a, b}, out[2] = {0, 0}, ok = season_split_share(n, size, 2, a + b, out);
    if (ok == (want_a > 0) && (!ok || (out[0] == want_a && out[1] == want_b))) return;
    fprintf(stderr, "FAIL %d of %d+%d: got %d (%d+%d), want %d+%d\n", n, a, b, ok, out[0], out[1], want_a, want_b);
    failed = 1;
}

int main(void)
{
    check(13, 8, 8, 7, 6);      /* K League 2011/12 in a 2005 start */
    check(10, 8, 8, 5, 5);      /* ... in a 2001 start */
    check(13, 7, 7, 7, 6);
    check(10, 6, 6, 5, 5);
    check(11, 6, 6, 6, 5);
    check(12, 6, 6, 0, 0);      /* the row's own count is no share */
    check(13, 6, 6, 0, 0);      /* nor are more clubs */
    check(3, 6, 6, 0, 0);
    check(8, 6, 4, 5, 3);
    if (failed) return 1;
    printf("season_split_share: all checks pass\n");
    return 0;
}
