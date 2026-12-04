/* Every nation's jobs together (option all_jobs_together, off by default), as the All Available Jobs In One Place patch
 * (John Locke; AllJobsTogether in the CM0102 Starter Kit) listed them. The Job Information screen 0x6b0b10 lists the
 * clubs whose manager's job is open or insecure; the original keeps the clubs of the screen's nation only (0x6b105b) and
 * none on International. tools/recomp/all_jobs.py has the one jump, 0x6b1030, that the option turns into "always": each
 * nation's page then lists the clubs of every chosen nation, and International the clubs and the national sides. Only
 * the list changes; the game itself plays the same (docs/research/2026-12-04-jobs-and-chairman-options.md). */
#include "win.h"
#include "options.h"

int rt_all_jobs(void) { return options_bool(OPT_ALL_JOBS_TOGETHER); }
