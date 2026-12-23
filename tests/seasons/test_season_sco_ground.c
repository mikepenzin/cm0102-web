/* The seats a ground needs in the top division of Scotland, by the summer of promotion (season_sco_ground.c). */
#include "season_sco_ground.h"

#include <stdio.h>

int main(void)
{
    static const struct { int year, places, seats; const char *what; } real[] = {
        {2003, 8008, 0, "the original's 10,000"},
        {2004, 2654, 0, "the original's 10,000"},
        {2005, 6100, 6100, "a ground above the demand: each place a seat, no new ones"},
        {2006, 2496, 6000, "built up to the demand"},
        {2006, 8732, 8732, "a ground above the demand"},
        {2017, 5000, 6000, "the last summer of the 6,000"},
        {2010, 60000, 32000, "a 16-bit number"},
        {2018, 2496, SCO_GROUND_AS_IT_IS, "Bronze: 500 covered places, standing allowed"},
        {2018, 8732, SCO_GROUND_AS_IT_IS, "Bronze"},
        {2060, 500, SCO_GROUND_AS_IT_IS, "Bronze"},
        {2018, 300, 500, "a ground below Bronze is built up"},
    };
    int failures = 0;
    for (unsigned i = 0; i < sizeof real / sizeof real[0]; i++) {
        int seats = season_sco_ground_seats(real[i].year, real[i].places);
        if (seats != real[i].seats) {
            printf("FAIL %d, %d places: %d seats, not %d (%s)\n", real[i].year, real[i].places, seats, real[i].seats,
                   real[i].what);
            failures++;
        }
    }
    if (!failures) puts("season sco ground: ok");
    return failures != 0;
}
