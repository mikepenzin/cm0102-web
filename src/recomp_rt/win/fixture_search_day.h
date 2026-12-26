/* The order of the days that fixture_season_end.c tries for a moved match (F172). Tested by tests/seasons/test_fixture_search_day.c. */
#pragma once

static inline int days_in(int y) { return (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 ? 366 : 365; }
static inline int before(int y1, int d1, int y2, int d2) { return y1 < y2 || (y1 == y2 && d1 < d2); }

/* The day of a search among the days from first (not before) to the day before last: the k-th to try, latest first,
 * but with gap the day just before last comes at the end. 0 when there is no k-th. */
static inline int search_day(int first_year, int first, int last_year, int last, int gap, int k, int *y, int *d)
{
    int n = 0;
    for (int yy = last_year, dd = last - 1; n <= 366; dd--, n++) {
        if (dd < 0) yy--, dd = days_in(yy) - 1;
        if (before(yy, dd, first_year, first)) break;
        if (n == (gap ? k + 1 : k)) return *y = yy, *d = dd, 1;
    }
    if (!gap || !n || k != n - 1) return 0;
    *y = last_year, *d = last - 1;
    if (*d < 0) *y -= 1, *d = days_in(*y) - 1;
    return 1;
}

/* F191: the k-th day to try for a leg of a tie of two nations beside its own day, in days from it, nearest first; 0 when there is no
 * k-th. The first leg goes away from the second and the other way round, at most one day towards it: legs are three days apart or more,
 * so they stay in order. */
#define NEAR_TRIES 5
static inline int near_leg_day(int second, int k)
{
    static const signed char away[NEAR_TRIES] = {1, -1, 2, 3, 4};
    return k < 0 || k >= NEAR_TRIES ? 0 : second ? away[k] : -away[k];
}
