/* The days of the closed Wembley (season_wembley.c), without the game. */
#include "season_wembley.h"

#define DAY_17_MARCH_2007 75

WembleyStep season_wembley_step(int rules, int creating, int closed, int day, int year)
{
    if (!rules) return WEMBLEY_KEEP;
    int rebuilt = year > 2007 || (year == 2007 && day >= DAY_17_MARCH_2007);
    if (closed) {
        if (rebuilt) return WEMBLEY_OPEN;
        return year >= 2003 ? WEMBLEY_HOLD : WEMBLEY_KEEP;
    }
    return creating && year >= 2003 && !rebuilt ? WEMBLEY_CLOSE : WEMBLEY_KEEP;
}
