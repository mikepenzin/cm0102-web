/* The Scottish pyramid play-off, the part with no game memory (season_sco_pyramid.c plays it; the sources of the form and
 * the dates: docs/research/2026-12-23-scottish-pyramid-play-off.md). Tested by tests/seasons/test_season_sco_pyramid.c. */
#ifndef RECOMP_SEASON_SCO_PYRAMID_PLAN_H
#define RECOMP_SEASON_SCO_PYRAMID_PLAN_H

#define SCO_PYRAMID_FIRST 2014          /* the first season (2014/15) */

/* 1 for a club of the Highland League's area by its database name ("Brora Rangers", "Brora Rangers FC"). Every other
 * Scottish club counts for the Lowland League. */
int sco_pyramid_highland(const char *name);

typedef struct {
    const char *name;
    int reputation;
    int players;                        /* in its squad now */
} ScoPyramidClub;

/* The two clubs of the first tie: one of the Highland side and one of the other, each drawn among the SCO_PYRAMID_FIELD
 * strongest of its side by weight: a point for each 100 of reputation and 3 for each player of its squad, because the
 * databases give most of these clubs the same reputation and few players. With no club on one side both come from the
 * other. draw(n) gives 0 to n - 1. out[] gets the indices, the club at home in the first leg first (that
 * is drawn too). Returns the count: 2, 1 (no opponent: it goes straight to the final) or 0. */
#define SCO_PYRAMID_FIELD 16
int sco_pyramid_pick(const ScoPyramidClub *club, int n, int (*draw)(int), int out[2]);

/* The days from the day that the stage is made (weekday 0 Monday to 6 Sunday): the draw and the first leg of each round, a
 * second leg SCO_PYRAMID_GAP days after its first. The last leg is on a Saturday, 13 to 19 days on: two weeks after the
 * league's last Saturday, as in real life. */
#define SCO_PYRAMID_GAP 4
typedef struct {
    int draw[2], leg[2];
} ScoPyramidDays;
void sco_pyramid_days(int weekday, ScoPyramidDays *d);

/* The weekday (0 Monday) of a day of the year (0 for 1 January). */
int sco_pyramid_weekday(int day, int year);

#endif
