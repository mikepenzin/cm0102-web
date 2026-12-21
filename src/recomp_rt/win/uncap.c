/* Attributes above 20 (option uncapped_attributes, off by default), as the old "Uncap 20s" patch of Nick's
 * CM0102 Patcher showed them: on a player's profile, an attribute that the game works out from his current
 * ability shows its value before the cap of 20 (for example 24), in blue (columns.c). These are values the
 * original hides; the game itself, its matches, training and saves, keep the capped values.
 *
 * The original works out a relative attribute in staff_compute_player_attribute 0x543540, a 31-way jump table
 * (0x5435b7, table 0x543a94): x = (current ability + 2 * stored value) * 0.05 + 10, then (0.1 x^2 + x) / 3 + 0.5
 * (0x5435c8..0x543604, the same formula in each relative case, as player_attribute_rating 0x544380 has it), cut
 * to 1 to 20 against the doubles 1.0 at 0x967890 and 20.0 at 0x968ea8 (0x54360a..0x543649), then __ftol
 * 0x945640. The profile builder 0x87a510 fills its table of cells (0xddf5d4, 0x65 bytes a cell, attributes 1 to
 * 31, 0x87a72f..0x87a776) from staff_get_player_attribute_for_viewer 0x543440 at 0x87a754 (with the fog of war
 * byte [0x9cc270] on; it calls 0x543540 at 0x54348c or 0x5434b0, or gives 0xf9 for a hidden value) or from
 * 0x543540 at 0x87a764, and prints each cell with "%d" (0x87abde). So for these two calls only, the runtime puts
 * 99.0 in place of the 20.0 at 0x968ea8: the original's own code then gives the value before the cap, and the
 * cell shows it. The 20.0 is back before the call returns, so every other reader of 0x968ea8 (34 in the game,
 * among them the match engine) sees 20.0. An attribute the game stores as 1 to 20 (not relative) is unchanged. */
#include "win.h"
#include "options.h"

extern const uint32_t rt_site_profile_attr_viewer;
extern const uint32_t rt_site_profile_attr;

#define CAP 0x968ea8u            /* double 20.0: the top of an attribute the game works out (0x543619, 0x543649) */
#define CAP_OFF 99.0

void o_00543440(void);
void o_00543540(void);

static int wanted(uint32_t site)
{
    return rd32(g_mem, cpu.esp) == site && options_bool(OPT_UNCAPPED_ATTRIBUTES);
}

static void without_cap(void (*original)(void))
{
    double kept = rdf64(g_mem, CAP);
    wrf64(g_mem, CAP, CAP_OFF);
    original();
    wrf64(g_mem, CAP, kept);
}

/* staff_get_player_attribute_for_viewer 0x543440, cdecl (viewer, staff, attribute). */
RT_WRAP(00543440, uncap_viewer)
{
    uint32_t staff = rt_arg(1);
    int8_t attribute = (int8_t)rt_arg(2);
    if (staff && attribute >= 1 && attribute <= 0x1f && guest_knows_nothing()) {
        /* a hosted guest with no manager: "-", as for a manager who knows nothing (guest_profile.c, 0x5434c6) */
        if (rd32(g_mem, cpu.esp) == rt_site_profile_attr_viewer) guest_profile_hidden(staff);
        rt_ret_cdecl(0xf9);
        return;
    }
    if (wanted(rt_site_profile_attr_viewer)) without_cap(o_00543440);
    else o_00543440();
}

/* staff_compute_player_attribute 0x543540, cdecl (staff, player, attribute). */
RT_WRAP(00543540, uncap_compute)
{
    if (wanted(rt_site_profile_attr)) without_cap(o_00543540);
    else o_00543540();
}
