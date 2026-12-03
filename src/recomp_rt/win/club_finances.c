/* Any club's finances (option any_club_finances, off by default), as the "See Any Team's Finances" patch (V2) of
 * Nick's CM0102 Patcher showed them: the finances of any club on its club screen, not only of the clubs the human
 * manager controls. These are values the original hides; the game itself plays the same.
 *
 * The finances and info tab of the club screen, club_screen_draw_info_tab 0x460590, asks
 * human_manager_current_controls_club 0x600c90 (cdecl (club, skip_extra_checks, accept_any), 1 or 0; club in EDI)
 * twice whether the current human manager controls the club: at 0x46066f (club, ebp, esi pushed at 0x46066c..0x46066e,
 * then test eax at 0x460677) and at 0x4608ea (club, 0, 1 at 0x4608e5..0x4608e9, then je 0x460bba at 0x4608f4, past the
 * finance views). The patch writes mov eax, 1 over both calls (b8 01 00 00 00 at file offsets 0x6066f and 0x608ea).
 * Here, with the option on, those two calls answer 1 without running the check; every other call of 0x600c90 (the
 * squad, the tactics, the assistant, ...) runs it as the original. */
#include "win.h"
#include "options.h"

extern const uint32_t rt_site_club_finances_view;
extern const uint32_t rt_site_club_finances_tab;

void o_00600c90(void);

/* human_manager_current_controls_club 0x600c90, cdecl (club, skip_extra_checks, accept_any). */
RT_WRAP(00600c90, any_club_finances)
{
    uint32_t back = rd32(g_mem, cpu.esp);
    if ((back == rt_site_club_finances_view || back == rt_site_club_finances_tab) && options_bool(OPT_ANY_CLUB_FINANCES)) {
        rt_ret_cdecl(1);
        return;
    }
    o_00600c90();
}
