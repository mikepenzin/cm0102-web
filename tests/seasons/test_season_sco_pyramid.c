/* The clubs and the days of the Scottish pyramid play-off (season_sco_pyramid_plan.c). */
#include "season_sco_pyramid_plan.h"

#include <stdio.h>
#include <string.h>

static int fails;
#define CHECK(c) do { if (!(c)) { printf("line %d: %s\n", __LINE__, #c); fails++; } } while (0)

static int seq[8], at;
static int next_draw(int n) { int v = seq[at++ % 8]; return n > 0 ? v % n : 0; }
static unsigned lcg = 1;
static int lcg_draw(int n) { lcg = lcg * 1103515245u + 12345u; return (int)((lcg >> 16) % (unsigned)n); }

int main(void)
{
    /* Which side: the names of the base data and of the later databases ("... FC"), whole names only. */
    CHECK(sco_pyramid_highland("Brora Rangers"));
    CHECK(sco_pyramid_highland("Brora Rangers FC"));
    CHECK(sco_pyramid_highland("Banks O' Dee FC"));
    CHECK(sco_pyramid_highland("Brechin City FC"));      /* sent to the Highland League in 2021 */
    CHECK(sco_pyramid_highland("Elgin City"));
    CHECK(!sco_pyramid_highland("Fraserburgh United"));  /* another club than Fraserburgh */
    CHECK(!sco_pyramid_highland("East Kilbride FC"));
    CHECK(!sco_pyramid_highland("Berwick Rangers FC"));
    CHECK(!sco_pyramid_highland(""));

    /* One club of each side. */
    ScoPyramidClub c[] = {{"Spartans", 500, 0}, {"Cove Rangers", 1000, 0}, {"Edinburgh City", 1000, 0}, {"Huntly", 500, 0}};
    for (int i = 0; i < 200; i++) {
        int out[2] = {-1, -1};
        CHECK(sco_pyramid_pick(c, 4, lcg_draw, out) == 2);
        CHECK(sco_pyramid_highland(c[out[0]].name) != sco_pyramid_highland(c[out[1]].name));
    }
    /* Either club can be at home first, and each club can take part; the better known one more often. */
    int home_north = 0, cove = 0;
    for (int i = 0; i < 3000; i++) {
        int out[2];
        sco_pyramid_pick(c, 4, lcg_draw, out);
        home_north += sco_pyramid_highland(c[out[0]].name);
        cove += out[0] == 1 || out[1] == 1;
    }
    CHECK(home_north > 1300 && home_north < 1700);
    CHECK(cove > 1850 && cove < 2150);                   /* 1000 against 500: two in three */

    /* No Highland club: two different clubs of the other side; one club: it alone; none. */
    ScoPyramidClub s[] = {{"Spartans", 500, 0}, {"Edinburgh City", 1000, 0}};
    int out[2];
    CHECK(sco_pyramid_pick(s, 2, lcg_draw, out) == 2 && out[0] != out[1]);
    CHECK(sco_pyramid_pick(s, 1, lcg_draw, out) == 1 && out[0] == 0);
    CHECK(sco_pyramid_pick(s, 0, lcg_draw, out) == 0);

    /* Only the best of a side: with 20 clubs the four least known never play. A reputation of 0 or less still counts. */
    ScoPyramidClub many[21];
    static char name[21][16];
    for (int i = 0; i < 20; i++) {
        snprintf(name[i], sizeof name[i], "Club %d", i);
        many[i].name = name[i];
        many[i].reputation = 100 * i;
        many[i].players = 0;
    }
    many[20].name = "Keith";
    many[20].reputation = -5;
    many[20].players = 0;
    for (int i = 0; i < 500; i++) {
        CHECK(sco_pyramid_pick(many, 21, lcg_draw, out) == 2);
        int south = out[0] == 20 ? out[1] : out[0];
        CHECK(out[0] == 20 || out[1] == 20);
        CHECK(south >= 4 && south < 20);
    }
    /* A club with a squad in the data comes before a better known one with no players. */
    many[0].players = 19;
    int bonnyrigg = 0;
    for (int i = 0; i < 1000; i++) {
        sco_pyramid_pick(many, 21, lcg_draw, out);
        bonnyrigg += out[0] == 0 || out[1] == 0;
    }
    CHECK(bonnyrigg > 200 && bonnyrigg < 350);           /* 1 + 3 x 19 = 58 of 58 + 75 + ... : near 58 / 233 */
    many[0].players = 0;

    /* The same draws give the same clubs. */
    int a[2], b[2];
    for (int i = 0; i < 8; i++) seq[i] = 7 * i + 3;
    at = 0;
    sco_pyramid_pick(many, 21, next_draw, a);
    at = 0;
    sco_pyramid_pick(many, 21, next_draw, b);
    CHECK(!memcmp(a, b, sizeof a));

    /* The days. 18 May 2019 and 16 May 2026 were Saturdays. */
    CHECK(sco_pyramid_weekday(137, 2019) == 5);
    CHECK(sco_pyramid_weekday(135, 2026) == 5);
    CHECK(sco_pyramid_weekday(0, 2024) == 0);            /* 1 January 2024, a Monday */
    CHECK(sco_pyramid_weekday(365, 2024) == 1);          /* 31 December 2024, a Tuesday */
    for (int w = 0; w < 7; w++) {
        ScoPyramidDays d;
        sco_pyramid_days(w, &d);
        int last = d.leg[1] + SCO_PYRAMID_GAP;
        CHECK((w + last) % 7 == 5);
        CHECK(last >= 13 && last <= 19);
        CHECK(d.draw[0] >= 1 && d.leg[0] > d.draw[0]);
        CHECK(d.draw[1] > d.leg[0] + SCO_PYRAMID_GAP);   /* the final is drawn after the second leg of the first tie */
        CHECK(d.leg[1] >= d.draw[1] + 2);
    }
    /* The real last leg: the league ended on 4 May 2019, the stage is made the next day, the last leg is on 18 May. */
    ScoPyramidDays d;
    sco_pyramid_days(sco_pyramid_weekday(124, 2019), &d);
    CHECK(124 + d.leg[1] + SCO_PYRAMID_GAP == 137);
    if (!fails) printf("season_sco_pyramid: ok\n");
    return fails != 0;
}
