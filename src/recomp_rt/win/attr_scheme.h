/* The attribute colour schemes (0.8.0 slice 15, issue 109), without game memory, so that tests/colours
 * can test them (columns.c). Option attribute_colours: Off, Bosman, Classic.
 *
 * Bosman is the scheme of 0.2.0 to 0.7.x in four bands: 1 to 5 red, 6 to 10 amber, 11 to 15 light green,
 * 16 to 20 bright green. Classic is the scheme of red for 20, through
 * orange and yellow to pale beige for 1. Both are light enough for the dark backgrounds of the game. A
 * colour is RGB565. */
#ifndef RECOMP_ATTR_SCHEME_H
#define RECOMP_ATTR_SCHEME_H

#include <stdint.h>

enum { ATTR_SCHEME_OFF = 0, ATTR_SCHEME_BOSMAN = 1, ATTR_SCHEME_CLASSIC = 2 };

#define ATTR_RGB565(r, g, b) ((uint16_t)((((r) >> 3) << 11) | (((g) >> 2) << 5) | ((b) >> 3)))

/* The Classic colour (RGB565) of a value 1 to 20, from index 0 (value 1, pale beige) to index 19 (value 20, red): the
 * colours the "coloured attributes" patch of the PC game shows (nckstwrt/CM0102Patcher), as a player asked, so that
 * the screens look as they do there. */
static const uint16_t attr_classic[20] = {
    0xC614, 0xC610, 0xC60F, 0xC60E, 0xC58C,                     /* 1 to 5: pale beige */
    0xE70B, 0xF788, 0xFFC4, 0xFFC0, 0xFFE0, 0xFFE0, 0xFEE0,     /* 6 to 12: yellow */
    0xFE80, 0xFDE0, 0xFD80,                                     /* 13 to 15: light orange */
    0xF480, 0xF380, 0xF2C0, 0xF1C2, 0xF162};                    /* 16 to 20: orange to red */

/* The colour (RGB565) of value v for a scheme (ATTR_SCHEME_*), or 0 for Off, an unknown scheme or a value
 * outside 1 to 20. */
static inline uint32_t attr_scheme_colour(int scheme, int v)
{
    if (v < 1 || v > 20) return 0;
    if (scheme == ATTR_SCHEME_BOSMAN)
        return v <= 5 ? 0xFA8Au : v <= 10 ? 0xFD84u : v <= 15 ? 0xA70Cu : 0x37E6u;
    if (scheme == ATTR_SCHEME_CLASSIC) return attr_classic[v - 1];
    return 0;
}

#endif
