/* Wembley is closed until 17 March 2007 with changing rules on (season_wembley.c). */
#include "season_wembley.h"

#include <stdio.h>

static int failures;
#define CHECK(c, ...) do { if (!(c)) { failures++; printf("FAIL line %d: ", __LINE__); printf(__VA_ARGS__); puts(""); } } while (0)

/* Plays the days from a start to an end as daily_update does. Returns whether it is closed at the end. */
static int play(int rules, int creating, int closed, int year, int day, int end_year, int end_day, int *opened)
{
    *opened = 0;
    for (; year < end_year || (year == end_year && day <= end_day); day++) {
        if (day >= 365 + (year % 4 == 0)) { day = 0; year++; }
        WembleyStep s = season_wembley_step(rules, creating, closed, day, year);
        if (s == WEMBLEY_CLOSE) closed = 1;
        if (s == WEMBLEY_OPEN) { closed = 0; *opened = year * 1000 + day; }
        /* the original, 0x85b83d and 0x85b8bb */
        if (year < 2003) closed = 1;
        if (year == 2003 && day == 181 && closed && s != WEMBLEY_HOLD) { closed = 0; *opened = year * 1000 + day; }
    }
    return closed;
}

int main(void)
{
    int at;
    CHECK(!play(0, 0, 0, 2001, 0, 2010, 0, &at) && at == 2003181, "rules off: 1 July 2003, as the original, not %d", at);
    CHECK(play(1, 0, 0, 2001, 0, 2007, 74, &at), "rules on: closed on 16 March 2007");
    CHECK(!play(1, 0, 0, 2001, 0, 2010, 0, &at) && at == 2007075, "rules on: open on 17 March 2007, not %d", at);
    CHECK(!play(1, 0, 0, 2004, 100, 2010, 0, &at) && !at, "a saved game in which it is open: it stays open");
    CHECK(!play(1, 0, 1, 2003, 10, 2010, 0, &at) && at == 2007075, "a saved game of January 2003: open in 2007");
    CHECK(play(1, 1, 0, 2004, 0, 2004, 200, &at), "a new game of 2004: closed");
    CHECK(!play(1, 1, 0, 2007, 0, 2007, 200, &at), "a new game of 2007: open at the start");
    CHECK(!play(1, 1, 0, 2008, 0, 2008, 200, &at) && !at, "a new game of 2008: never closed");
    CHECK(!play(0, 1, 0, 2004, 0, 2004, 200, &at) && !at, "a new game of 2004 with the rules off: open");
    for (int day = 0; day < 365; day++)
        CHECK(season_wembley_step(1, 0, 1, day, 2003) == WEMBLEY_HOLD, "held on day %d of 2003", day);
    CHECK(season_wembley_step(1, 0, 1, 100, 2002) == WEMBLEY_KEEP, "2002: the original's own step");
    if (failures) return printf("%d failures\n", failures), 1;
    puts("season wembley: ok");
    return 0;
}
