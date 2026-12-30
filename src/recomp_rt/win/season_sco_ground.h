/* The places a ground needs in the top division of Scotland (season_sco_ground.c). */
#ifndef RECOMP_SEASON_SCO_GROUND_H
#define RECOMP_SEASON_SCO_GROUND_H

/* The seats that a club needs when it goes up in the summer of a year with a ground of `places` (seats and standing):
 * the demand of the league, or every place of a larger ground while the league allows seats only. 0: the original's own
 * 10,000. SCO_GROUND_AS_IT_IS: the ground is good enough and nothing is built. */
#define SCO_GROUND_AS_IT_IS (-1)
int season_sco_ground_seats(int year, int places);

#endif
