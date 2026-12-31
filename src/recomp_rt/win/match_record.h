#pragma once
#include <stdint.h>
/* match_record.c: the notes on the match of the match screen, for the page's match view. */
void match_record_step(uint32_t entry);      /* the commentary step of a match, before it runs (commentary.c) */
void match_record_shootout(uint32_t engine); /* a step of a penalty shoot-out, before it runs (season_match_grid.c) */
