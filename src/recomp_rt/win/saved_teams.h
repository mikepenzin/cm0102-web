/* Saved teams (docs/specs/2026-12-31-saved-teams.md): teams of the player's own in the Assistant drop-down of the squad
 * screen (saved_teams.c). The teams and their save part are in teams_store.h. */
#ifndef RECOMP_SAVED_TEAMS_H
#define RECOMP_SAVED_TEAMS_H

#include <stdint.h>

/* The kinds (data) of the items that the drop-down gets, beside the picks 1 to 3 and Team views 4 (assistant.c). */
enum { TEAMS_SAVE = 8, TEAMS_LIST, TEAMS_UNDO, TEAMS_USE = 16 /* + the n of the team */ };

/* A new game, or before a load: no team, and nothing to undo. */
void saved_teams_reset(void);
/* 1 when this squad's drop-down has saved teams: the option is on, and no match is being played. */
int saved_teams_offered(uint32_t club, uint32_t team);
/* The items between the picks and Clear squad, and those after: each item's text and kind. Returns the count. */
int saved_teams_items(uint32_t club, uint32_t team, const char **text, int *kind, int max);
/* The drop-down's own words in the game's language: 0 Assistant, 1 to 3 the picks, 4 Clear squad, 5 Undo clear, 6 Team views. */
const char *saved_teams_label(int i);
/* A click on one of the items. Returns what the squad screen's input gives back to the main loop. */
uint32_t saved_teams_click(uint32_t club, uint32_t team, int kind);

#endif
