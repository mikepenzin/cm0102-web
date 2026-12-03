/* A human manager's own attributes on his profile (option manager_attributes, off by default), as the Human Manager
 * Attributes patch (Xeno, champman0102.net) showed them. The original shows the attributes of every computer manager
 * and hides those of the human managers' places (the last 16 staff ids); tools/recomp/manager_attributes.py has the
 * eight range tests of the staff profile builder 0x870650, the Profile tab 0x87a510 and the transfer tab 0x87dd80 that
 * the option turns round. These are values the original hides; the game itself plays the same. */
#include "win.h"
#include "options.h"

int rt_manager_attributes(void) { return options_bool(OPT_MANAGER_ATTRIBUTES); }
