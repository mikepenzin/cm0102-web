/* The labels that show an attribute as stars or as "-" (option attribute_display, the numbers by default;
 * docs/research/2026-12-22-patch-screens-1.md).
 *
 * Same game (Q152): the label keeps its number. The text engine loads the picture of a character into the game's heap when
 * a screen first draws it (0x5b1c57, 0x5b1eee, from 0x5e5b62), and some bytes of a save depend on the layout of its heap: a
 * label with the text "***" gave a save after two days that differed in three of the LAYOUT_PARTS (smoke_run.py), and so
 * did one with other digits. So the original draws its
 * number as always, the runtime puts back the pixels that were there before, and then paints the stars, on the game's draw
 * surface, as star_players.c does. A mark is the display, the widget number and the widget's text; the display reset
 * 0x55f7c0 (names.c) forgets the marks of that display. */
#include "win.h"
#include "attr_display.h"
#include "draw.h"

#include <stdlib.h>
#include <string.h>

#define DISPLAYS 0xb74c4cu          /* the Display of a player slot, 0x300 bytes apart */
#define PLAYER_SLOT 0xb77c7au       /* s16: the player slot that has the turn */
#define WIDGETS 0xba95eu            /* Display + this: widget 0; 0x18c bytes each */
#define WIDGET_SIZE 0x18cu
#define WIDGET_TEXT 0x80u
#define NO_DRAW 0xaebe0cu           /* not 0: the draw functions of the original draw nothing */
#define DRAW_SURFACE 0xaebde4u      /* the surface that the draw functions of the original draw on */
#define MAX_WIDGETS 1200
#define MAX_DISPLAYS 16
#define MARGIN 6                    /* pixels round the box that a letter may reach */

typedef struct { uint8_t on, stars; char text[6]; } Mark;
static struct { uint32_t display; Mark m[MAX_WIDGETS]; } marks[MAX_DISPLAYS];

void attr_display_forget(uint32_t display)
{
    for (int i = 0; i < MAX_DISPLAYS; i++)
        if (marks[i].display == display) memset(&marks[i], 0, sizeof marks[i]);
}

void attr_display_mark(int widget, int stars)
{
    if (widget < 0 || widget >= MAX_WIDGETS) return;
    uint32_t d = rd32(g_mem, DISPLAYS + (uint32_t)(int32_t)(int16_t)rd16(g_mem, PLAYER_SLOT) * 0x300u);
    int at = -1;
    for (int i = MAX_DISPLAYS - 1; i >= 0; i--)
        if (marks[i].display == d) { at = i; break; }
        else if (!marks[i].display) at = i;
    if (at < 0) return;
    marks[at].display = d;
    Mark *m = &marks[at].m[widget];
    m->on = 1, m->stars = (uint8_t)stars;
    const char *text = win_str(d + WIDGETS + (uint32_t)widget * WIDGET_SIZE + WIDGET_TEXT);
    if (strlen(text) >= sizeof m->text) m->on = 0;
    else strcpy(m->text, text);
}

/* The mark of the widget at w, or NULL. A widget begins with a pointer to its display's areas (display + 4). */
static const Mark *mark_of(uint32_t w)
{
    if (!w) return NULL;
    uint32_t d = rd32(g_mem, w) - 4u;
    for (int i = 0; i < MAX_DISPLAYS; i++) {
        if (!marks[i].display || marks[i].display != d) continue;
        uint32_t n = (w - d - WIDGETS) / WIDGET_SIZE;
        if (n >= MAX_WIDGETS || !marks[i].m[n].on || strcmp(marks[i].m[n].text, win_str(w + WIDGET_TEXT))) return NULL;
        return &marks[i].m[n];
    }
    return NULL;
}

/* The stars as rows of bits: no smooth shape is clear at 5 to 7 pixels. */
static void small_star(const DrawTarget *t, int x, int y, int size, uint16_t colour)
{
    static const uint8_t five[5] = {0x04, 0x04, 0x1f, 0x0e, 0x0a}, seven[7] = {0x08, 0x08, 0x7f, 0x3e, 0x1c, 0x36, 0x22};
    const uint8_t *rows = size == 7 ? seven : five;
    for (int r = 0; r < size; r++)
        for (int c = 0; c < size; c++)
            if (rows[r] >> (size - 1 - c) & 1) draw_pixel(t, x + c, y + r, colour, 256);
}

static void paint(const DrawTarget *t, int stars, int x1, int y1, int x2, int y2, int flags, uint16_t colour)
{
    int w = x2 - x1 + 1, h = y2 - y1 + 1, step = w / ATTR_STAR_MOST, size, total;
    if (!stars) step = size = total = 5;
    else {
        if (step > h - 2) step = h - 2;
        if (step > 14) step = 14;
        size = step >= 11 ? step - 1 : step >= 8 ? 7 : 5;
        if (step < 5) step = 5;
        if (step > size + 2) step = size + 2;
        total = stars * step - (step - size);
    }
    int x = flags & 1 ? x1 : flags & 0x40 ? x2 - total + 1 : x1 + (w - total) / 2;
    if (!stars) {
        for (int k = 0; k < 2 * total; k++) draw_pixel(t, x + k % total, y1 + h / 2 + k / total, colour, 256);
        return;
    }
    for (int i = 0; i < stars; i++, x += step) {
        if (size > 7) draw_star(t, x + size / 2, y1 + h / 2, size / 2, 2, colour, colour);
        else small_star(t, x, y1 + (h - size) / 2, size, colour);
    }
}

void o_005e6d80(void);

/* The text box 0x5e6d80 of the widget at w (names.c), cdecl: (x1, y1, x2, y2, flags, font, colour, text, cursor). 1 when it
 * was a marked one and is drawn. */
int attr_display_text_box(uint32_t w)
{
    const Mark *m = mark_of(w);
    if (!m) return 0;
    uint32_t surface = rd32(g_mem, DRAW_SURFACE);
    if (!surface || rd32(g_mem, NO_DRAW)) return 0;
    int stars = m->stars, flags = (int)rt_arg(4);
    uint16_t colour = (uint16_t)rt_arg(6);
    int x1 = (int32_t)rt_arg(0), y1 = (int32_t)rt_arg(1), x2 = (int32_t)rt_arg(2), y2 = (int32_t)rt_arg(3);
    DrawTarget t = {g_mem + rd32(g_mem, surface + 0x14), rd32(g_mem, surface + 0x10), (int)rd32(g_mem, surface + 8),
                    (int)rd32(g_mem, surface + 0xc)};
    int bx1 = x1 - MARGIN < 0 ? 0 : x1 - MARGIN, bx2 = x2 + MARGIN >= t.w ? t.w - 1 : x2 + MARGIN;
    int by1 = y1 - MARGIN < 0 ? 0 : y1 - MARGIN, by2 = y2 + MARGIN >= t.h ? t.h - 1 : y2 + MARGIN;
    if (bx1 > bx2 || by1 > by2) return 0;
    size_t row = (size_t)(bx2 - bx1 + 1) * 2;
    uint8_t *was = malloc(row * (size_t)(by2 - by1 + 1));
    if (!was) return 0;
    for (int y = by1; y <= by2; y++) memcpy(was + row * (size_t)(y - by1), t.pixels + (size_t)y * t.pitch + bx1 * 2, row);
    o_005e6d80();
    if (!rt_unwinding) {
        for (int y = by1; y <= by2; y++) memcpy(t.pixels + (size_t)y * t.pitch + bx1 * 2, was + row * (size_t)(y - by1), row);
        paint(&t, stars, x1, y1, x2, y2, flags, colour);
    }
    free(was);
    return 1;
}
