/* Test of the bid amounts (src/recomp_rt/win/bid_list.h), of the marks of the player search (search_mark.h) and of what
 * any_squad_status and facilities_number show (squad_facilities.h).
 * Usage: extras_test */
#include "attr_display.h"
#include "bid_list.h"
#include "search_mark.h"
#include "squad_facilities.h"

#include <stdio.h>
#include <string.h>

static int failures;
#define CHECK(cond) do { if (!(cond)) { printf("FAIL line %d: %s\n", __LINE__, #cond); failures++; } } while (0)

int main(void)
{
    /* The whole list rises, has at most 30 items (a popup holds no more) and ends at 100 million. */
    int32_t last = -1;
    int n = 0, used = 0;
    for (int i = 0; i < BID_ORIGINAL; i++) {
        CHECK(bid_original[i] > last);
        last = bid_original[i], n++;
        for (int k = 0; k < BID_EXTRA; k++) {
            if (bid_extra[k].after != i) continue;
            CHECK(bid_extra[k].pounds > last);
            last = bid_extra[k].pounds, n++, used++;
        }
    }
    CHECK(used == BID_EXTRA && n <= 30 && n * 21 < 600 && last == 100000000);
    /* more_offer_amounts: three more, still one popup of the screen's height. */
    for (int i = 0; i < BID_MORE; i++) {
        CHECK(bid_more[i] > last);
        last = bid_more[i], n++;
    }
    CHECK(n <= 30 && n * 21 < 600 && last == 175000000);
    /* any_squad_status: the seven statuses of a club that was assessed, and nothing that is no judgement. */
    for (int status = 0; status <= 15; status++) {
        CHECK(squad_status_says(status, 1, 0) == (status >= 1 && status <= 7));
        CHECK(squad_status_says(status, 1, 1) == (status == 1 || (status >= 3 && status <= 7)));
        CHECK(!squad_status_says(status, 0, 0) && !squad_status_says(status, 0, 1));
    }
    /* The contract of a player just created: the same day a year later, and no other. */
#define DAY(day, year) ((uint32_t)(year) << 16 | (uint16_t)(day))
    CHECK(created_contract(DAY(82, 2002), DAY(82, 2003)) && created_contract(DAY(0, 2003), DAY(0, 2004)));
    CHECK(!created_contract(DAY(82, 2002), DAY(82, 2002)) && !created_contract(DAY(82, 2002), DAY(82, 2004)));
    CHECK(!created_contract(DAY(82, 2002), DAY(81, 2003)) && !created_contract(DAY(82, 2002), DAY(180, 2003)));
    CHECK(!created_contract(DAY(82, 2003), DAY(82, 2002)));
    /* facilities_number: 1 to 20, and no number for a level that is none. */
    char number[16];
    for (int level = -128; level <= 127; level++) {
        char want[16];
        snprintf(want, sizeof want, " (%d/20)", level);
        number[0] = 0;
        int there = facilities_number_format(level, number, sizeof number);
        CHECK(there == (level >= 1 && level <= 20) && (there ? !strcmp(number, want) : !number[0]));
    }
    /* attribute_display: one to five stars, never more; a label that is no number stays. */
    char s[ATTR_STAR_MOST + 1];
    for (int v = 1; v <= 99; v++) {
        CHECK(attr_stars(v) == (v > 16 ? 5 : v > 12 ? 4 : v > 8 ? 3 : v > 4 ? 2 : 1));
        attr_display_text(ATTR_STARS, v, s);
        CHECK((int)strlen(s) == attr_stars(v) && strspn(s, "*") == strlen(s));
        CHECK(attr_stars(attr_star_value(v)) == attr_stars(v) && attr_star_value(v) <= 20);
    }
    attr_display_text(ATTR_HIDDEN, 12, s);
    CHECK(!strcmp(s, "-"));
    CHECK(attr_label_value("12") == 12 && attr_label_value("  7 ") == 7);
    CHECK(!attr_label_value("90%") && !attr_label_value("  -") && !attr_label_value("") && !attr_label_value("Right"));
    CHECK(!attr_label_value("100") && !attr_label_value("0"));
    CHECK(attr_label_difference(" 12") == 12 && attr_label_difference(" 0") == 0);
    CHECK(attr_label_difference("  -") < 0 && attr_label_difference(" 0 - 0") < 0 && attr_label_difference(" ") < 0);
    /* Stars: a gap to the next column wider than the one between two stars, from 37 pixels on, and inside every box. */
    for (int w = 25; w <= 200; w++)
        for (int h = 10; h <= 30; h++) {
            int size, step;
            attr_star_layout(w, h, ATTR_STAR_LARGE, &size, &step);
            int total = ATTR_STAR_MOST * step - (step - size);
            CHECK(total <= w && size <= h && size >= 5 && step >= size);
            if (w >= 37) CHECK(w - total > step - size + 1 && step > size);
        }
    /* The profile with the hidden attributes column: 7 pixels in each of its cells in widescreen, no larger in the wide one. */
    for (int w = 45; w <= 150; w++) {
        int size, step;
        attr_star_layout(w, 20, 7, &size, &step);
        CHECK(size == 7 && step == 8);
    }
    /* Right of the button, else left, else nowhere. */
    CHECK(popup_beside(300, 400, 120, 800) == 403);
    CHECK(popup_beside(600, 700, 120, 800) == 477);
    CHECK(popup_beside(50, 750, 120, 800) == -1);

    CHECK(search_mark_colour(0xe71c, 0) == 0xe71c);       /* no visible attribute: no mark */
    CHECK(search_mark_colour(0xe71c, 1) == SEARCH_GREY);
    CHECK(search_mark_colour(0xe71c, SEARCH_WEAK) == SEARCH_GREY);
    CHECK(search_mark_colour(0xe71c, SEARCH_WEAK + 1) == 0xe71c);
    CHECK(search_mark_colour(0xe71c, SEARCH_GOOD - 1) == 0xe71c);
    CHECK(search_mark_colour(0xe71c, SEARCH_GOOD) == SEARCH_BRIGHT);
    CHECK(search_mark_colour(0xe71c, 20) == SEARCH_BRIGHT);
    printf(failures ? "%d failures\n" : "ok\n", failures);
    return failures != 0;
}
