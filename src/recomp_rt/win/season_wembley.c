/* Wembley is closed until March 2007, with changing rules on (the owner, 22 December 2026).
 *
 * The original (3.9.68) knows that Wembley is being rebuilt, but not how long it took:
 *   - Stadium::daily_update 0x85b820 takes England's national stadium away on each day before 2003 (0x85b83d): its id
 *     goes to [0xa835a4], and the link +0x80 of the nation and the home ground +0x69 of the national side become 0.
 *     On 1 July 2003 (0x85b895..0x85b8c8: 0x549f70 with day 1 and month 6, the months count from 0) it gives the
 *     stadium back with 90,000 places (0x85b8ce..0x85b95f) and sets the id to -1. The real Wembley had its first match
 *     on 17 March 2007.
 *   - Stadium::set_fixture_venue 0x85c260 asks the id, not the year: while it is not -1 a neutral match of an English
 *     competition (the cup finals, the play-off finals) is played at the national stadium of Wales (0x85c3a4..0x85c3fa),
 *     in Cardiff as in real life. An England home match goes to a free ground in England: by the year before 2003
 *     (0x85c407), and in every year when the side has no home ground (0x85c4f5).
 *   - Stadium::score_venue_for_fixture 0x85da00 refuses England's national stadium as a neutral ground before 2004
 *     (0x85da2b), by the nation's link, which is 0 while Wembley is closed. In the 2001 data Wembley has no places; a
 *     later database may give it some, so here the held stadium is refused by its id.
 * The id [0xa835a4] is read only there and in its save and load (0x85bea0, 0x85ba40; Stadium.tmp in the saved game). A
 * nation's +0x80 is also read by the choice of a ground for a national side (0x85c730) and by the list of grounds for
 * tournaments (0x85dfc0, at 0x85e1ee); both take 0 as "no national stadium".
 *
 * The ground of a match is fixed when its fixture is made. So the home matches of England that were fixed before
 * 17 March 2007 stay at their club grounds, as those of Euro 2004 do in the original after 1 July 2003.
 *
 * So the id is the whole state, and the game saves it. A saved game in which Wembley is open again (made before this
 * change, after 1 July 2003) keeps it open; one from before that day keeps it closed until 2007. With changing rules off
 * nothing here acts (Q152). */
#include "win.h"
#include "season.h"
#include "season_change.h"
#include "season_wembley.h"

#include <stdlib.h>

#define HELD_ID 0x00a835a4u             /* s32: the id of the closed stadium, -1 none */
#define ENGLAND 0x009cf2e4u
#define NATIONS 0x00ae23a8u
#define NATION_SIZE 0x122u
#define N_STADIUM 0x80u
#define STADIUMS 0x00ae23b0u
#define STADIUM_COUNT 0x00ae2358u
#define STADIUM_SIZE 0x4eu
#define S_CAPACITY 0x3cu
#define S_SEATS 0x40u
#define PLACES 90000u                   /* 0x85b933 */
#define F_NATIONAL_SIDE 0x0053b3d0u     /* cdecl (nation record) */
#define SIDE_GROUND 0x69u

static uint32_t england(void)
{
    uint32_t table = rd32(g_mem, NATIONS), id = rd32(g_mem, ENGLAND);
    uint32_t nation = table + NATION_SIZE * id;
    return rt_readable(table) && (int32_t)id >= 0 && rt_readable(nation) ? nation : 0;
}

/* The link of the nation and the home ground of its senior side, as 0x85b872..0x85b892 and 0x85b8ff..0x85b92b. */
static int set_ground(uint32_t nation, uint32_t stadium)
{
    Cpu saved = cpu;
    uint32_t side = rt_callback(F_NATIONAL_SIDE, 1, &nation);
    if (rt_unwinding) return 0;
    cpu = saved;
    if (!rt_readable(side)) return 0;
    wr32(g_mem, nation + N_STADIUM, stadium);
    wr32(g_mem, side + SIDE_GROUND, stadium);
    return 1;
}

static uint32_t held_stadium(void)
{
    uint32_t table = rd32(g_mem, STADIUMS);
    int32_t id = (int32_t)rd32(g_mem, HELD_ID);
    if (id < 0 || id >= (int32_t)rd32(g_mem, STADIUM_COUNT) || !rt_readable(table)) return 0;
    return table + STADIUM_SIZE * (uint32_t)id;
}

void o_0085b820(void);
RT_WRAP(0085b820, wembley_day)
{
    uint32_t date = rt_arg(0);
    int day = rt_readable(date) ? (int16_t)rd16(g_mem, date) : -1;
    int year = rt_readable(date) ? (int16_t)rd16(g_mem, date + 2u) : 0;
    uint32_t held = rd32(g_mem, HELD_ID);
    WembleyStep step = season_wembley_step(season_changing_rules(), season_change_is_creating(), held != 0xffffffffu,
                                           day, year);
    if (step == WEMBLEY_CLOSE) {
        uint32_t nation = england(), stadium = nation ? rd32(g_mem, nation + N_STADIUM) : 0;
        if (rt_readable(stadium)) {
            uint32_t id = rd32(g_mem, stadium);
            if (set_ground(nation, 0)) {
                wr32(g_mem, HELD_ID, id);
                fprintf(stderr, "recomp: wembley: closed on day %d of %d (stadium %u)\n", day, year, id);
            }
        }
    } else if (step == WEMBLEY_OPEN) {
        uint32_t nation = england(), stadium = held_stadium();
        if (nation && stadium && set_ground(nation, stadium)) {
            wr32(g_mem, stadium + S_CAPACITY, PLACES);
            wr32(g_mem, stadium + S_SEATS, PLACES);
            wr32(g_mem, HELD_ID, 0xffffffffu);
            fprintf(stderr, "recomp: wembley: open again on day %d of %d\n", day, year);
        }
    } else if (step == WEMBLEY_HOLD) {
        wr32(g_mem, HELD_ID, 0xffffffffu);      /* the original's test 0x85b8d3 then leaves it closed */
    }
    if (rt_unwinding) return;
    o_0085b820();
    if (step == WEMBLEY_HOLD) wr32(g_mem, HELD_ID, held);
}

/* thiscall (stadium, flags, home, away, fixture), ret 0x14: 0 is a ground that is not taken (0x85ca02). */
void o_0085da00(void);
RT_WRAP(0085da00, wembley_score)
{
    uint32_t stadium = rt_arg(0);
    if (season_changing_rules() && stadium && stadium == held_stadium()) {
        rt_ret_stdcall(0, 5);
        return;
    }
    o_0085da00();
}

/* Test log: the ground of each match that is not at the home side's own (+0x3c 1), with RECOMP_VENUE_LOG=1, or of
 * every match, with 2. */
void o_0085c260(void);
RT_WRAP(0085c260, venue_log)
{
    static int on = -1;
    if (on < 0) on = getenv("RECOMP_VENUE_LOG") ? atoi(getenv("RECOMP_VENUE_LOG")) : 0;
    uint32_t match = rt_arg(1);
    o_0085c260();
    if (!on || rt_unwinding || !rt_readable(match) || (on < 2 && !g_mem[match + 0x3cu])) return;
    uint32_t comp = rd32(g_mem, match + 0x14u), ground = rd32(g_mem, match + 0x18u), home = rd32(g_mem, match + 0x1cu);
    if (!rt_readable(comp) || !rt_readable(ground)) return;
    char name[60];
    snprintf(name, sizeof name, "%s", win_str(comp + 4u));
    fprintf(stderr, "recomp: venue: day %d of %d: %s", (int16_t)rd16(g_mem, match + 0x2au),
            (int16_t)rd16(g_mem, match + 0x28u), name);
    if (rt_readable(home)) fprintf(stderr, ", home side %s", win_str(home + 4u));
    fprintf(stderr, ", at %s\n", win_str(ground + 4u));
}
