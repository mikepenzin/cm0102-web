/* Which knocks of injure_player 0x6d0980 pause the match (injury_pause.c, the levels knocks_20 and every_knock).
 *
 * A knock pauses when the original applied it: it reached Injury::record_match_injury 0x62be00 (call at 0x6d09ed,
 * for a type of 0 or more). The original drops a knock before that, with no change to the player, once the match's
 * count of warned knocks [match+0xf639] is above 3, at random (0x6d098c..0x6d09b8), and always once it is above 6
 * (0x6d09be..0x6d09c6); both jump to the epilogue 0x6d0b54 (review C65). The player is on the pitch and not taken off
 * (+0x1c: that is the original's own pause, line 0x1f56). knocks_20: a severity of 20 and up. */
#include "injury_knock.h"
#include "options.h"

int injury_knock_pauses(int level, int type, int severity, int recorded, int on_pitch, int taken_off)
{
    if (level < PAUSE_INJURY_KNOCKS_20 || type < 0 || !recorded || !on_pitch || taken_off) return 0;
    return level == PAUSE_INJURY_EVERY_KNOCK || severity >= 20;
}
