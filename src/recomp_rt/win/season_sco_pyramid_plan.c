/* The clubs and the days of the Scottish pyramid play-off (season_sco_pyramid_plan.h). */
#include "season_sco_pyramid_plan.h"

#include <string.h>

/* The clubs of the Highland League since 1994 (en.wikipedia "Highland Football League", Member clubs and Former
 * members, read 23 December 2026), and the league clubs that would go to it: until the clubs chose for themselves, a club
 * that dropped out north of the middle of the Tay Road Bridge went to the Highland League (en.wikipedia "2020-21 Scottish
 * League Two": Brechin City). Names as the databases of 2001 to 2026 write them, without a closing "FC". */
static const char *const HIGHLAND[] = {
    "Aberdeen", "Arbroath", "Banks O' Dee", "Brechin City", "Brora Rangers", "Buckie Thistle", "Clachnacuddin",
    "Cove Rangers", "Deveronvale", "Elgin City", "Forfar Athletic", "Formartine United", "Forres Mechanics",
    "Fort William", "Fraserburgh", "Huntly", "Invergordon", "Inverness Caledonian Thistle", "Inverurie Loco Works",
    "Keith", "Lossiemouth", "Montrose", "Nairn County", "Peterhead", "Ross County", "Rothes", "Strathspey Thistle",
    "Turriff United", "Wick Academy",
};

int sco_pyramid_highland(const char *name)
{
    size_t n = strlen(name);
    if (n > 3 && !strcmp(name + n - 3, " FC")) n -= 3;
    for (unsigned i = 0; i < sizeof HIGHLAND / sizeof HIGHLAND[0]; i++)
        if (strlen(HIGHLAND[i]) == n && !memcmp(HIGHLAND[i], name, n)) return 1;
    return 0;
}

/* In hundreds: the game's random number has 16 bits (utils_random 0x90cfc0, 0x90cffc), so a sum stays small. */
static int weight(const ScoPyramidClub *c) { return (c->reputation >= 200 ? c->reputation / 100 : 1) + 3 * c->players; }

/* One club of a side (1 Highland, 0 the other, -1 any) but not `not`: drawn by weight among the strongest. -1 for none. */
static int pick_one(const ScoPyramidClub *club, int n, int side, int not, int (*draw)(int))
{
    int best[SCO_PYRAMID_FIELD], k = 0, sum = 0;
    for (int i = 0; i < n; i++) {
        if (i == not || (side >= 0 && sco_pyramid_highland(club[i].name) != side)) continue;
        int j = k < SCO_PYRAMID_FIELD ? k++ : k;
        for (; j > 0 && weight(&club[best[j - 1]]) < weight(&club[i]); j--)
            if (j < SCO_PYRAMID_FIELD) best[j] = best[j - 1];
        if (j < SCO_PYRAMID_FIELD) best[j] = i;
    }
    for (int j = 0; j < k; j++) sum += weight(&club[best[j]]);
    if (!k) return -1;
    int at = draw(sum);
    for (int j = 0; j < k; j++)
        if ((at -= weight(&club[best[j]])) < 0) return best[j];
    return best[k - 1];
}

int sco_pyramid_pick(const ScoPyramidClub *club, int n, int (*draw)(int), int out[2])
{
    int a = pick_one(club, n, 1, -1, draw), b = pick_one(club, n, 0, -1, draw);
    if (a < 0 && b >= 0) a = pick_one(club, n, -1, b, draw);
    if (b < 0 && a >= 0) b = pick_one(club, n, -1, a, draw);
    if (a < 0 || b < 0) {
        out[0] = a >= 0 ? a : b;
        return out[0] >= 0;
    }
    int first = draw(2);
    out[0] = first ? a : b;
    out[1] = first ? b : a;
    return 2;
}

int sco_pyramid_weekday(int day, int year)
{
    int y = year - 1;                   /* 1 January of year 1 was a Monday (Gregorian) */
    return (int)((365L * y + y / 4 - y / 100 + y / 400 + day) % 7);
}

void sco_pyramid_days(int weekday, ScoPyramidDays *d)
{
    int last = 13;
    while ((weekday + last) % 7 != 5) last++;
    d->draw[0] = 1;
    d->leg[0] = 2;
    d->draw[1] = d->leg[0] + SCO_PYRAMID_GAP + 1;
    d->leg[1] = last - SCO_PYRAMID_GAP;
}
