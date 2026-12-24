/* What the options any_squad_status and facilities_number show, apart from the game's memory (tests/extras). */
#ifndef RECOMP_SQUAD_FACILITIES_H
#define RECOMP_SQUAD_FACILITIES_H
#include <stdint.h>
#include <stdio.h>

#define FIRST_TEAM 2                /* the status that every contract starts with (0x85e9c1) */

/* Whether the status of a computer club's player is a judgement of that club: 1 Key .. 7 Not Needed (0x867ef0), given by an
 * assessment of the squad. first: his 2 may still be the first one of every contract, as he has agreed a move to another
 * club, and the assessments pass over him, or has the contract he was created with. */
static inline int squad_status_says(int status, int assessed, int first)
{
    return status >= 1 && status <= 7 && assessed && !(first && status == FIRST_TEAM);
}

/* Whether a contract is the one that a player got when the game created him: it runs from that day to the same day a year
 * later (0x85eda4..0x85edd3). The start and end are the first two words of a Date: the day of the year and the year. */
static inline int created_contract(uint32_t start, uint32_t end)
{
    return (uint16_t)start == (uint16_t)end && (end >> 16) == (start >> 16) + 1;
}

/* The number to put after the words of a club's training facilities, or 0 for a level that is none. */
static inline int facilities_number_format(int level, char *out, size_t room)
{
    if (level < 1 || level > 20) return 0;
    snprintf(out, room, " (%d/20)", level);
    return 1;
}
#endif
