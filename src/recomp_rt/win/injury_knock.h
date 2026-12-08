/* Which knocks of injure_player 0x6d0980 pause the match (injury_knock.c, injury_pause.c). */
#ifndef INJURY_KNOCK_H
#define INJURY_KNOCK_H
int injury_knock_pauses(int level, int type, int severity, int recorded, int on_pitch, int taken_off);
#endif
