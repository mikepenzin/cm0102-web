#pragma once
#include <stdint.h>
/* match_record.c: the notes on the match of the match screen, for the page's match view. */
void match_record_step(uint32_t entry);      /* the commentary step of a match, before it runs (commentary.c) */
void match_record_speed(unsigned speed);     /* RECOMP_MATCH_RECORD=1: the log says the Commentary Speed, and each change of it */
int match_hold_step(uint32_t entry);         /* after it: the line on the bar waits for the page's picture (match_record.c): 1 while it does */
