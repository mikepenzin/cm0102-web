/* How a player's attribute shows on the screens (option attribute_display): its number, one to five stars, or "-", the
 * game's own sign for an attribute that you do not know. The rules here use no game memory, so that
 * tests/extras can test them; attr_display.c paints. */
#ifndef RECOMP_ATTR_DISPLAY_H
#define RECOMP_ATTR_DISPLAY_H

/* Values of OPT_ATTRIBUTE_DISPLAY: 0 is the original's numbers. */
enum { ATTR_NUMBERS = 0, ATTR_STARS = 1, ATTR_HIDDEN = 2 };

#define ATTR_STAR_MOST 5
#define ATTR_STAR_STEP 4

/* The stars of a value: 1 to 4 one, 5 to 8 two, 9 to 12 three, 13 to 16 four, 17 and up five (attributes above 20 too),
 * so the text never grows. */
static inline int attr_stars(int v)
{
    int n = (v + ATTR_STAR_STEP - 1) / ATTR_STAR_STEP;
    return n < 1 ? 1 : n > ATTR_STAR_MOST ? ATTR_STAR_MOST : n;
}

/* The one number that all values with the same stars share: colours, comparisons and averages take it, so none of them
 * tells more than the stars do. */
static inline int attr_star_value(int v) { return attr_stars(v) * ATTR_STAR_STEP; }

/* The value of a label that is an attribute's number and nothing else (1 to 99, spaces round it), or 0. */
static inline int attr_label_value(const char *s)
{
    int v = 0, n = 0;
    while (*s == ' ') s++;
    for (; *s >= '0' && *s <= '9' && n < 3; s++, n++) v = v * 10 + (*s - '0');
    while (*s == ' ') s++;
    return *s || v > 99 ? 0 : v;
}

/* The stars that a value gets in the mode ATTR_STARS or ATTR_HIDDEN: 0 is the "-". */
static inline int attr_mark_stars(int mode, int v) { return mode == ATTR_STARS ? attr_stars(v) : 0; }

/* The same as a text, for the log: "***" or "-", into out (6 bytes). "" for the numbers. */
static inline void attr_display_text(int mode, int v, char out[ATTR_STAR_MOST + 1])
{
    int n = mode == ATTR_STARS ? attr_stars(v) : 0;
    for (int i = 0; i < n; i++) out[i] = '*';
    if (mode == ATTR_HIDDEN) out[n++] = '-';
    out[n] = 0;
}

/* attr_display.c. The label that the game made as widget number `widget` shows that many stars, or "-" for 0. */
void attr_display_mark(int widget, int stars);

#endif
