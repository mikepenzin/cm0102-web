/* Stub until the fix. */
#include "injury_knock.h"
int injury_knock_pauses(int level, int type, int severity, int recorded, int on_pitch, int taken_off)
{ (void)recorded; return level >= 2 && type >= 0 && on_pitch && !taken_off && (level == 3 || severity >= 20); }
