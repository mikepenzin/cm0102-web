/* Unit test of the day order of a moved match (fixture_search_day.h, F172). */
#include "fixture_search_day.h"

#include <stdio.h>
#include <string.h>

static int bad;

static void order(const char *what, int fy, int f, int ly, int l, int gap, const char *want)
{
    char got[256] = "";
    int y, d;
    for (int k = 0; k < 400 && search_day(fy, f, ly, l, gap, k, &y, &d); k++)
        snprintf(got + strlen(got), sizeof got - strlen(got), "%s%d/%d", k ? " " : "", d, y);
    if (strcmp(got, want)) printf("FAIL %s: got \"%s\", want \"%s\"\n", what, got, want), bad = 1;
}

int main(void)
{
    order("season change: latest first", 2015, 350, 2015, 353, 0, "352/2015 351/2015 350/2015");
    order("next round: the day before it last", 2015, 353, 2015, 356, 1, "354/2015 353/2015 355/2015");
    order("next round tomorrow", 2015, 117, 2015, 118, 1, "117/2015");
    order("no day", 2015, 118, 2015, 118, 1, "");
    order("no day after the bound", 2015, 120, 2015, 118, 0, "");
    order("over the new year", 2015, 363, 2016, 2, 1, "0/2016 364/2015 363/2015 1/2016");
    order("over a leap year's end, the bound on 1 January", 2016, 364, 2017, 0, 1, "364/2016 365/2016");
    printf(bad ? "fixture search day: FAILED\n" : "fixture search day: ok\n");
    return bad;
}
