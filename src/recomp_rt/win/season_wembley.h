/* Wembley is closed until its real reopening (season_wembley.c). */
#ifndef RECOMP_SEASON_WEMBLEY_H
#define RECOMP_SEASON_WEMBLEY_H

typedef enum {
    WEMBLEY_KEEP,       /* the original's own step */
    WEMBLEY_HOLD,       /* closed in 2003 to 2007: the original must not give it back */
    WEMBLEY_CLOSE,      /* a new game that starts while it is closed */
    WEMBLEY_OPEN        /* give it back now */
} WembleyStep;

/* The step of one day. rules: changing rules on; creating: the game is being made; closed: the game holds the stadium
 * back; day: of the year, from 0. */
WembleyStep season_wembley_step(int rules, int creating, int closed, int day, int year);

#endif
