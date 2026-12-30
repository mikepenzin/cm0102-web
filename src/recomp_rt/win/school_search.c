/* The search code School with the option school_wonderkids (tools/recomp/school_search.py has the original's code):
 * Find, Player, "School" (capital S) lists every player under 18 in the original; with the option on it lists the
 * wonderkids only, as Squad Hub's Wonderkids preset: 19 or younger, potential ability 180 or more. The age is the
 * person's byte +0x18 (the original's test at 0x8055af), the player record is [person+0x61] (as 0x87a75b reads it)
 * and its potential ability the 16-bit value at +0x07 (web/savedit.js reads the same). Only the search's list
 * changes. The potential is a value the original hides: the option says so. */
#include "win.h"
#include "options.h"

#define PERSON_AGE 0x18u
#define PERSON_PLAYER 0x61u
#define PLAYER_POTENTIAL 0x07u
#define WONDERKID_AGE 19
#define WONDERKID_POTENTIAL 180

/* 1: the person is not listed. adult: the original's test (age 18 or more). */
int rt_school_skip(uint32_t person, int adult)
{
    if (!options_bool(OPT_SCHOOL_WONDERKIDS)) return adult;
    int age = (int8_t)g_mem[person + PERSON_AGE];
    uint32_t player = rd32(g_mem, person + PERSON_PLAYER);
    if (age > WONDERKID_AGE || !rt_readable(player)) return 1;
    return (int16_t)rd16(g_mem, player + PLAYER_POTENTIAL) < WONDERKID_POTENTIAL;
}

/* The search code No Club with the option no_club_best: the original lists every person without a club (0x80544e to
 * 0x8054ab); with the option on Find, Player lists only the good ones, a current (+0x05) or potential ability of 150 or
 * more. Find, Non-Player keeps the original's list. The abilities are values the original hides: no screen shows them. */
#define PLAYER_ABILITY 0x05u
#define GOOD_ABILITY 150

/* 1: the person is not listed. club: the original's test (he has a club). */
int rt_no_club_skip(uint32_t person, int club, uint32_t non_players)
{
    if (club || non_players || !options_bool(OPT_NO_CLUB_BEST)) return club;
    uint32_t player = rd32(g_mem, person + PERSON_PLAYER);
    if (!rt_readable(player)) return 1;
    return (int16_t)rd16(g_mem, player + PLAYER_ABILITY) < GOOD_ABILITY &&
           (int16_t)rd16(g_mem, player + PLAYER_POTENTIAL) < GOOD_ABILITY;
}
