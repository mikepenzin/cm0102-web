/* The ground of a club that goes up to the top division of Scotland, with changing rules on (the owner, 22 December
 * 2026).
 *
 * The original (3.9.68) asks 10,000 seats in every season: ScoPrm::ScoPrm 0x7f0b80 writes 10,000 in +0xe2 (places) and
 * +0xe4 (seats) at 0x7f0bc0..0x7f0bdd. League::move_club_to_division 0x6830b0 (thiscall: club, competition record, 1;
 * ret 0xc) reads them when the new division is a first tier (+0x43 is 2 at 0x68313c, +0xe2 not -1 at 0x683149) and calls
 * the club finance's 0x599e00 (seats, places, competition, 0) through 0x5a0590: the ground is built up at once and the
 * club pays (0x59a2df..0x59a302). Nobody is refused promotion there.
 *
 * In real life the demand fell to 6,000 seats for 2005/06, and the rules of the SPFL ask the Bronze standard of the
 * Scottish FA, 500 covered places, standing allowed (docs/research/2026-12-22-scottish-ground-demand.md, with the
 * sources). The game does not know which places are covered, so from 2018 a ground of 500 places or more stays as it
 * is: -1 in +0xe2, the original's own "no demand".
 *
 * For the 6,000 a lower number alone is not enough: 0x599e00 adds every missing seat as a new place (0x59a26f) and, when
 * the two numbers are the same and the ground has more places than they ask, once more a seat for each standing place
 * (0x599e8d..0x599e9d). In a played game Forfar Athletic (8,732 places, 739 seats) came out with 21,986 at a demand of
 * 6,000. So for the time of the call the ground counts its seats alone: the new seats then take the place of the
 * terraces, and the ground never ends smaller than it was.
 *
 * Nothing stays in the competition or in a saved game, so an old saved game needs no change. Up to 2004, and with
 * changing rules off (Q152), the original's own step runs. */
#include "win.h"
#include "season.h"
#include "season_sco_ground.h"

#include <stdlib.h>

#define COMP_OBJECTS 0x00adadfcu        /* the competition objects by record id (0x683121) */
#define SCO_PRM_VTABLE 0x0096f608u
#define C_PLACES 0xe2u
#define C_SEATS 0xe4u
#define CLUB_GROUND 0x69u
#define S_PLACES 0x3cu
#define S_SEATS 0x40u
#define TODAY_YEAR 0x00ae2c92u

void o_006830b0(void);
RT_WRAP(006830b0, move_club_ground)
{
    uint32_t club = rt_arg(0), record = rt_arg(1), objects = rd32(g_mem, COMP_OBJECTS);
    uint32_t comp = season_changing_rules() && rt_readable(record) && rt_readable(objects)
                        ? rd32(g_mem, objects + 4u * rd32(g_mem, record)) : 0;
    uint32_t ground = rt_readable(club) ? rd32(g_mem, club + CLUB_GROUND) : 0;
    int year = (int16_t)rd16(g_mem, TODAY_YEAR), ask = 0;
    if (rt_readable(comp) && rd32(g_mem, comp) == SCO_PRM_VTABLE && rt_readable(ground))
        ask = season_sco_ground_seats(year, (int32_t)rd32(g_mem, ground + S_PLACES));
    if (!ask) {
        o_006830b0();
        return;
    }
    uint32_t c_places = rd16(g_mem, comp + C_PLACES), c_seats = rd16(g_mem, comp + C_SEATS);
    int32_t places = (int32_t)rd32(g_mem, ground + S_PLACES), seats = (int32_t)rd32(g_mem, ground + S_SEATS);
    wr16(g_mem, comp + C_PLACES, (uint16_t)ask);
    wr16(g_mem, comp + C_SEATS, (uint16_t)ask);
    if (ask > 0 && seats < places) wr32(g_mem, ground + S_PLACES, (uint32_t)seats);
    o_006830b0();
    wr16(g_mem, comp + C_PLACES, (uint16_t)c_places);
    wr16(g_mem, comp + C_SEATS, (uint16_t)c_seats);
    if ((int32_t)rd32(g_mem, ground + S_PLACES) < places) wr32(g_mem, ground + S_PLACES, (uint32_t)places);
    if (rt_unwinding) return;
    fprintf(stderr, "recomp: scottish ground: %s goes up in %d, %d seats asked: %d places (%d seats) before, %d (%d) now\n",
            win_str(club + 4u), year, ask, places, seats, (int32_t)rd32(g_mem, ground + S_PLACES),
            (int32_t)rd32(g_mem, ground + S_SEATS));
}
