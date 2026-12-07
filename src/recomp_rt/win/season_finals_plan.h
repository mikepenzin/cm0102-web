/* Finals series and title play-offs of a few clubs, round by round (0.7.4 slice 19): the K League championship
 * play-off of 2007 to 2011, the NSL and A-League finals series and the J1 championship stage of 2015 and 2016. Each tie
 * is a knockout of 2 clubs (season_po_knockout_make, slice 4), one stage of the league each. A plan says who plays each
 * tie: a table place (seed 0 the top of the table) or the winner or loser of an earlier tie.
 *
 * This file is pure (no game memory): the unit test tests/seasons/test_season_finals_plan.c runs it. */
#ifndef RECOMP_SEASON_FINALS_PLAN_H
#define RECOMP_SEASON_FINALS_PLAN_H

#define FIN_TIES_MAX 8

/* A side of a tie. */
enum {
    FIN_SEED = 0,       /* the club of table place ref (0 the top) */
    FIN_WIN = 1,        /* the winner of tie ref */
    FIN_LOSE = 2,       /* the loser of tie ref */
    FIN_HIGH = 3,       /* the better placed of the winners of ties ref and ref2 */
    FIN_LOW = 4,        /* the worse placed of the winners of ties ref and ref2 */
};

/* The ground. A two-leg tie has the host's ground in the second leg. */
enum {
    FIN_HOST_A = 0,     /* side a hosts the match (or the second leg) */
    FIN_HOST_HIGH = 1,  /* the better placed side hosts the match (or the second leg) */
    FIN_A_FIRST = 2,    /* side a hosts the first leg (two legs) or the match */
    FIN_NEUTRAL = 3,    /* one match at a neutral ground; the better placed side is listed first */
};

/* A level tie. */
enum {
    FIN_LEVEL_PENALTIES = 0,    /* extra time and penalties (two legs: the away goals rule of the season first) */
    FIN_LEVEL_HOME = 1,         /* one match: the home side goes through after 90 minutes (the better place hosts) */
    FIN_LEVEL_AWAY_HOST = 2,    /* two legs: away goals, then the side with the second leg at home, no extra time */
};

typedef struct {
    int kind, ref, ref2;
} FinSide;

typedef struct {
    FinSide a, b;
    int legs;           /* 1 or 2 */
    int host;
    int level;
} FinTie;

typedef struct {
    int clubs;          /* the table places that take part: 0 to clubs - 1 */
    int n;              /* the ties; the last is the final, whose winner is the champion */
    FinTie tie[FIN_TIES_MAX];
} FinPlan;

/* The seed of a side, from the winners and losers of the ties before (win[t], lose[t]: seeds). -1 when unknown. */
int fin_side_seed(const FinSide *s, const int *win, const int *lose);

/* The two seeds of tie t in list order: out[0] plays at home in the (first) match. Returns 0 when a side is unknown. */
int fin_tie_list(const FinPlan *p, int t, const int *win, const int *lose, int out[2]);

/* The end of the batch that starts at tie `start`: the ties from start on whose sides need no tie at or after start.
 * The batch is built on one day. Returns start when start >= n. */
int fin_batch_end(const FinPlan *p, int start);

/* The K League championship play-off of the top six, 2007 to 2011: 3rd v 6th and 4th v 5th, the winners, then the 2nd,
 * one match each at the better place; a final of two legs against the 1st, who has the second leg. */
void fin_plan_kor_six(FinPlan *p);

/* The NSL and A-League finals series by the text of the rules row and its season (the start year: the legs' grounds
 * of some seasons differ, and the 2022/23 grand final was at a neutral ground). Returns 0 for a text of no form here
 * (the class plays: the home-and-away series of six of 2002/03, or a text that this file does not know). */
int fin_plan_aus(const char *playoffs_text, int season, FinPlan *p);

/* The J1 championship stage of 2015 and 2016 (year), n clubs in J1: the two stage winners and the top three of the
 * table. place1 and place2 are the table places (0 the top) of the stage winners. The clubs in place order: q[0..k-1];
 * the plan's seeds are indexes into q. Returns k (3 to 5). The top of the table has a bye to the final of two legs and
 * hosts the second. The official outlines (www.jleague.jp/championship/2015/outline.html and /2016/outline.html):
 * - 5 clubs: two round 1 matches, the 3rd v the better stage winner and the 2nd v the other, then a semi-final of the
 *   two winners at the better place.
 * - 4 clubs, 2015: the stage winner (the better of two) of the three has a bye to the semi-final, the other two play
 *   round 1. 2016: the 2nd has the bye, the 3rd plays the stage winner.
 * - 3 clubs: the 2nd v the 3rd, the semi-final.
 * - Grounds, 2015: round 1 at the stage winner, or at the better place when neither is one; the semi-final at the
 *   better place, but with 3 clubs at the 3rd when it is a stage winner and the 2nd is not. 2016: round 1 at the 2nd
 *   and the 3rd, the semi-final at the better place.
 * - Level, 2015: extra time and penalties; the final away goals, extra time, penalties. 2016: the better place after
 *   90 minutes; the final away goals, then the top of the table, no extra time.
 * - 2015: a stage winner in the last 3 places (which go down) does not take part. */
int fin_plan_j1(int year, int n, int place1, int place2, int *q, FinPlan *p);

/* The text of a plan, for the shape key (form: of the format-row check): a tie is its two sides, its legs and its
 * ground, ties joined by commas. Sides: 1 to 8 the place, W1 the winner of tie 1, L1 its loser, H12 and B12 the better
 * and the worse placed of the winners of ties 1 and 2. Ground: a the first side hosts (the second leg), h the better
 * place, f the first side has the first leg, n neutral. A level rule other than extra time and penalties: r
 * (FIN_LEVEL_HOME) or g (FIN_LEVEL_AWAY_HOST). "3v6.1a,4v5.1a,W1vW2.1h,2vW3.1a,1vW4.2a" is the K League of 2007. */
void fin_plan_text(const FinPlan *p, char *out, int size);

/* Every plan of fin_plan_j1 in a year, as the text of each once, joined by "|" (the note at the season's set-up, before
 * the stage winners are known). Returns 0 when out is too small. */
int fin_plan_j1_forms(int year, int n, char *out, int size);

#endif
