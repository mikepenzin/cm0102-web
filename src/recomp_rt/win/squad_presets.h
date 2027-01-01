/* Squad selection presets (docs/specs/2026-12-31-squad-selection-presets.md): the drop-down and Save on the squad screen
 * (squad_presets.c). The presets and their save part are in presets_store.h. */
#ifndef RECOMP_SQUAD_PRESETS_H
#define RECOMP_SQUAD_PRESETS_H

#include <stdint.h>

/* A new game, or before a load: no preset, and nothing to undo. */
void squad_presets_reset(void);
/* The drop-down and the button Save between Sort By and Assistant, in the row of y. Nothing while the option is off or the
 * club's match is played. */
void squad_presets_row(uint32_t club, uint32_t team, int y);
/* A click on one of them: their kinds (data) start at PRESETS_KIND, beside the picks 1 to 3 and Team views 4 (assistant.c).
 * Returns what the squad screen's input gives back to the main loop. */
#define PRESETS_KIND 8
uint32_t squad_presets_click(uint32_t club, uint32_t team, int kind);

#endif
