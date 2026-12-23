/* The two scores of the match screens side by side in the middle (option middle_scores, off by default;
 * docs/research/2026-12-22-patch-screens-2.md).
 *
 * The top of the match screen 0x718e90 and of a past match's screen 0x71b630 is made of two boxes in the teams' colours,
 * the home team's at (100,10)-(444,70) and the away team's at (446,10)-(790,70), each with its score in a light box over
 * its right end: (399,15)-(439,65) and (745,15)-(785,65). The boxes come from the box create 0x803fd0 and a link over
 * each name from 0x804030, both (x1, y1, x2, y2, style, ...).
 *
 * With the option on, the score boxes meet in the middle, as high as the name boxes, and each name box ends where its
 * score starts, with the name in the middle of its box. Only places and the side of the names change: the same boxes in the same order, with the same texts in the same fonts. The coordinates are the classic
 * ones: the widget create scales them (display.c). */
#include "win.h"
#include "options.h"
#include "own_screen.h"

#include <stdio.h>

extern const uint32_t rt_site_score_home_name, rt_site_score_home_link, rt_site_score_home, rt_site_score_away_name,
    rt_site_score_away_link, rt_site_score_away, rt_site_score_aggregate, rt_site_past_home_name, rt_site_past_home_link,
    rt_site_past_home, rt_site_past_away_name, rt_site_past_away_link, rt_site_past_away, rt_site_past_aggregate;

enum { TEXT_CENTRE = 0xc };                     /* text flags, argument 6 of the box create (include/gui_text.h); 1 is left */

typedef struct { const uint32_t *match, *past; int x1, y1, x2, y2, text_flags; } Place;
static const Place boxes[] = {
    {&rt_site_score_home_name, &rt_site_past_home_name, 100, 10, 396, 70, TEXT_CENTRE},
    {&rt_site_score_home, &rt_site_past_home, 398, 10, 444, 70, 0},
    {&rt_site_score_away, &rt_site_past_away, 446, 10, 492, 70, 0},
    {&rt_site_score_away_name, &rt_site_past_away_name, 494, 10, 790, 70, TEXT_CENTRE},
    {&rt_site_score_aggregate, &rt_site_past_aggregate, 499, 55, 785, 65, 0},
};
static const Place links[] = {
    {&rt_site_score_home_link, &rt_site_past_home_link, 100, 10, 396, 70, 0},
    {&rt_site_score_away_link, &rt_site_past_away_link, 494, 10, 790, 70, 0},
};

static void move(const Place *p, int n)
{
    uint32_t ret = rd32(g_mem, cpu.esp), at = cpu.esp + 4;
    for (int i = 0; i < n; i++, p++) {
        if (ret != *p->match && ret != *p->past) continue;
        if (!options_bool(OPT_MIDDLE_SCORES) || !own_screen()) return;
        wr32(g_mem, at, (uint32_t)p->x1);
        wr32(g_mem, at + 4, (uint32_t)p->y1);
        wr32(g_mem, at + 8, (uint32_t)p->x2);
        wr32(g_mem, at + 12, (uint32_t)p->y2);
        if (p->text_flags) wr32(g_mem, at + 4 * 6, (uint32_t)p->text_flags);
        return;
    }
}

void o_00803fd0(void);
RT_WRAP(00803fd0, box_create)
{
    move(boxes, (int)(sizeof boxes / sizeof boxes[0]));
    o_00803fd0();
}

void o_00804030(void);
RT_WRAP(00804030, link_create)
{
    move(links, (int)(sizeof links / sizeof links[0]));
    o_00804030();
}
