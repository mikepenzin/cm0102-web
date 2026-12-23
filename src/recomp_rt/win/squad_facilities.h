/* What the options any_squad_status and facilities_number show, apart from the game's memory (tests/extras). */
#ifndef RECOMP_SQUAD_FACILITIES_H
#define RECOMP_SQUAD_FACILITIES_H
#include <stdio.h>

#define FIRST_TEAM 2                /* the status that every contract starts with (0x85e9c1) */

/* Whether the status of a computer club's player is a judgement of that club: 1 Key .. 7 Not Needed (0x867ef0), given by an
 * assessment of the squad. leaving: he has agreed a move to another club, and the assessments pass over him, so his 2 may
 * be the first one of every contract. */
static inline int squad_status_says(int status, int assessed, int leaving)
{
    return status >= 1 && status <= 7 && assessed && !(leaving && status == FIRST_TEAM);
}

/* The number to put after the words of a club's training facilities, or 0 for a level that is none. */
static inline int facilities_number_format(int level, char *out, size_t room)
{
    if (level < 1 || level > 20) return 0;
    snprintf(out, room, " (%d/20)", level);
    return 1;
}
#endif
