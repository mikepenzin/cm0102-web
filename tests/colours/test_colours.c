/* Test of the attribute colour schemes (src/recomp_rt/win/attr_scheme.h) and of the star ranking
 * (star_rank.h). Usage: colours_test */
#include "attr_scheme.h"
#include "star_rank.h"
#include "pick_score.h"

#include <stdio.h>

static int failures;
#define CHECK(cond) do { if (!(cond)) { printf("FAIL line %d: %s\n", __LINE__, #cond); failures++; } } while (0)

int main(void)
{
    /* Off and values outside 1 to 20 have no colour. */
    CHECK(attr_scheme_colour(ATTR_SCHEME_OFF, 10) == 0);
    CHECK(attr_scheme_colour(ATTR_SCHEME_BOSMAN, 0) == 0);
    CHECK(attr_scheme_colour(ATTR_SCHEME_CLASSIC, 21) == 0);
    CHECK(attr_scheme_colour(7, 10) == 0);

    /* Bosman keeps the four bands of 0.2.0 to 0.7.x. */
    CHECK(attr_scheme_colour(ATTR_SCHEME_BOSMAN, 1) == 0xFA8A && attr_scheme_colour(ATTR_SCHEME_BOSMAN, 5) == 0xFA8A);
    CHECK(attr_scheme_colour(ATTR_SCHEME_BOSMAN, 6) == 0xFD84 && attr_scheme_colour(ATTR_SCHEME_BOSMAN, 10) == 0xFD84);
    CHECK(attr_scheme_colour(ATTR_SCHEME_BOSMAN, 11) == 0xA70C && attr_scheme_colour(ATTR_SCHEME_BOSMAN, 15) == 0xA70C);
    CHECK(attr_scheme_colour(ATTR_SCHEME_BOSMAN, 16) == 0x37E6 && attr_scheme_colour(ATTR_SCHEME_BOSMAN, 20) == 0x37E6);
    CHECK(ATTR_RGB565(255, 80, 80) == 0xFA8A);

    /* Classic is what players of the PC game with coloured attributes know: pale beige for 1 to 5, yellow for 6 to 12,
     * orange, then red for 20. No value is green or blue: green never passes red, and it only falls from 9 up. */
    for (int v = 1; v <= 20; v++) {
        uint32_t c = attr_scheme_colour(ATTR_SCHEME_CLASSIC, v);
        int r = (c >> 11) & 31, g = ((c >> 5) & 63) / 2, b = c & 31;
        CHECK(c != 0 && r >= g && r >= b);
        if (v >= 6 && v <= 12) CHECK(r >= 27 && g >= 27 && b < 12);   /* yellow */
        if (v >= 13) CHECK(r >= 30 && b < 4);                           /* orange to red */
        if (v > 9) CHECK(g <= (int)((attr_scheme_colour(ATTR_SCHEME_CLASSIC, v - 1) >> 5) & 63) / 2);
    }
    uint32_t top = attr_scheme_colour(ATTR_SCHEME_CLASSIC, 20), bottom = attr_scheme_colour(ATTR_SCHEME_CLASSIC, 1);
    CHECK(((top >> 5) & 63) / 2 < 8);                                   /* 20 is red */
    CHECK((bottom & 31) >= 16);                                         /* 1 is pale beige */

    /* Star ranking: the three highest ratings, a tie to the lower id, a repeat once, no score never. */
    uint32_t ids[] = {50, 40, 30, 20, 10, 40, 60};
    int rating[] = {14, 17, 17, 12, PICK_UNSCORED, 18, PICK_UNSCORED};
    uint32_t out[STAR_COUNT];
    CHECK(star_rank(ids, rating, 7, out) == 3);
    CHECK(out[0] == 40 && out[1] == 30 && out[2] == 50);         /* 40 counts with his 18 */
    int rating2[] = {17, 17, 17, 17, 17, 17, 17};
    star_rank(ids, rating2, 7, out);
    CHECK(out[0] == 10 && out[1] == 20 && out[2] == 30);
    uint32_t two[] = {5, 6};
    int two_r[] = {PICK_UNSCORED, 9};
    CHECK(star_rank(two, two_r, 2, out) == 1 && out[0] == 6 && out[1] == 0 && out[2] == 0);
    CHECK(star_rank(two, two_r, 0, out) == 0);

    printf(failures ? "colours: %d failures\n" : "colours: ok\n", failures);
    return failures != 0;
}
