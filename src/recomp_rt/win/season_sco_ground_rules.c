/* The seats for a club that goes up to the top division of Scotland, without the game (season_sco_ground.c). */
#include "season_sco_ground.h"

#define SEATS_MOST 32000        /* the game's numbers are 16 bit (0x683142, 0x59a269) */

int season_sco_ground_seats(int year, int places)
{
    if (year < 2005) return 0;          /* the Scottish Premier League from 1998: 10,000 seats, as the original */
    /* The Scottish FA's Bronze standard in the rules of the SPFL: 500 covered places, standing allowed. */
    if (year >= 2018) return places >= 500 ? SCO_GROUND_AS_IT_IS : 500;
    int seats = places > 6000 ? places : 6000;      /* for the season 2005/06 on: 6,000, seats only */
    return seats < SEATS_MOST ? seats : SEATS_MOST;
}
