/* A chairman's attributes on his profile (option chairman_attributes, off by default), as the Chairman Attributes patch of
 * the CM0102 Patcher community (ChairmanAttributes in the CM0102 Starter Kit) showed them. The Profile tab 0x87a510 draws
 * a chairman's lines (Business Acumen, Discipline, Interference, Man Handling, Patience, Resources, Ambition) only when a
 * developers' bit of his per-staff row is set (0x87b117), which no normal game sets. The same bit makes his name a link
 * in a club's Non-Playing Staff list (0x4617bf). tools/recomp/chairman_attributes.py has the two jumps, 0x87b11c and
 * 0x4617c4, that the option changes. Other non-players (job not 1) show nothing new. These are values the original
 * hides; the game itself plays the same (docs/research/2026-12-04-jobs-and-chairman-options.md). */
#include "win.h"
#include "options.h"

int rt_chairman_attributes(void) { return options_bool(OPT_CHAIRMAN_ATTRIBUTES); }
