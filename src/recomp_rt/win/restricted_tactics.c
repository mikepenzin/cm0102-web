/* Rule option "Restricted tactics" (RULE_RESTRICTED_TACTICS): the tactics screen gives a human manager no With Ball and
 * Without Ball positions, no Load and no preset or saved tactics; tools/recomp/restricted_tactics.py has the sites. */
#include "win.h"
#include "rules.h"
#include "../rt.h"

uint32_t rt_restricted_tactics(void) { return (uint32_t)rule_on(RULE_RESTRICTED_TACTICS); }
