/* The pause of a knock (src/recomp_rt/win/injury_knock.c): which knocks of injure_player 0x6d0980 pause the match. */
#include "injury_knock.h"
#include "options.h"

#include <stdio.h>

static int failed;
#define CHECK(c) do { if (!(c)) { printf("FAIL line %d: %s\n", __LINE__, #c); failed = 1; } } while (0)

int main(void)
{
    /* level, type, severity, recorded, on the pitch, taken off */
    CHECK(injury_knock_pauses(PAUSE_INJURY_EVERY_KNOCK, 1, 0, 1, 1, 0));
    CHECK(injury_knock_pauses(PAUSE_INJURY_KNOCKS_20, 1, 20, 1, 1, 0));
    CHECK(!injury_knock_pauses(PAUSE_INJURY_KNOCKS_20, 1, 19, 1, 1, 0));
    /* C65: the original dropped the knock (0x6d09b8, 0x6d09c6: no record_match_injury 0x62be00): no pause. */
    CHECK(!injury_knock_pauses(PAUSE_INJURY_EVERY_KNOCK, 1, 31, 0, 1, 0));
    CHECK(!injury_knock_pauses(PAUSE_INJURY_KNOCKS_20, 1, 31, 0, 1, 0));
    /* No type (not recorded by the original), off the pitch, taken off (the original's own pause), or a lower level. */
    CHECK(!injury_knock_pauses(PAUSE_INJURY_EVERY_KNOCK, -1, 31, 1, 1, 0));
    CHECK(!injury_knock_pauses(PAUSE_INJURY_EVERY_KNOCK, 1, 31, 1, 0, 0));
    CHECK(!injury_knock_pauses(PAUSE_INJURY_EVERY_KNOCK, 1, 31, 1, 1, 1));
    CHECK(!injury_knock_pauses(PAUSE_INJURY_GAME, 1, 31, 1, 1, 0));
    CHECK(!injury_knock_pauses(PAUSE_INJURY_OFF, 1, 31, 1, 1, 0));
    printf(failed ? "injury knock: FAILED\n" : "injury knock: all ok\n");
    return failed;
}
