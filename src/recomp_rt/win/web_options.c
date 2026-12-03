/* The game's options from the page's Settings (docs/superpowers/specs/2026-12-01-settings-screen-design.md).
 *
 * rt_web_options gives every option as lines "name=value" (a held value in place of the running one), for the rows
 * of the page. rt_web_option(name, value) checks the value as options_set would take it and holds it; the change is
 * made the next time the game waits for the player (user32.c idle_rest: the game polls its input and nothing is
 * pressed or queued), through options_screen_apply, the same change as a click in the game's options box: the
 * running game, settings.txt through its temporary file, and what follows at once (Sharp picture). So a change
 * from the page never lands while a day is processed or a match plays: options such as squad_numbers_99,
 * full_player_search and faster_days are read in the middle of that work.
 *
 * Test switch: RECOMP_TEST_WEB_OPTION=name=value holds that change at the start, as a call of the page would. */
#include "win.h"
#include "options.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define WORD_MAX 64

static char held[OPT_COUNT][WORD_MAX];
static int is_held[OPT_COUNT];
static int any_held, test_read;

int web_option_hold(const char *name, const char *value)
{
    int id = options_find(name);
    if (id < 0 || !value || strlen(value) >= WORD_MAX || !options_check((OptionId)id, value)) {
        fprintf(stderr, "recomp: settings: %s = %s not taken\n", name ? name : "(none)", value ? value : "(none)");
        return 0;
    }
    snprintf(held[id], WORD_MAX, "%s", value);
    is_held[id] = 1;
    any_held = 1;
    fprintf(stderr, "recomp: settings: %s = %s held until the game waits for the player\n", name, value);
    return 1;
}

void web_options_idle(void)
{
    if (!test_read) {
        test_read = 1;
        const char *t = getenv("RECOMP_TEST_WEB_OPTION");
        if (t && strchr(t, '=')) {
            char name[WORD_MAX];
            snprintf(name, sizeof name, "%.*s", (int)(strchr(t, '=') - t), t);
            web_option_hold(name, strchr(t, '=') + 1);
        }
    }
    if (!any_held || !options_loaded()) return;
    any_held = 0;
    for (int id = 0; id < OPT_COUNT; id++) {
        if (!is_held[id]) continue;
        is_held[id] = 0;
        options_screen_apply((OptionId)id, held[id]);
    }
}

#ifdef __EMSCRIPTEN__
#include <emscripten.h>

EMSCRIPTEN_KEEPALIVE const char *rt_web_options(void)
{
    static char out[OPT_COUNT * 1200];
    size_t n = 0;
    out[0] = 0;
    for (int id = 0; id < OPT_COUNT && n < sizeof out; id++) {
        const char *v = is_held[id] ? held[id] : options_string((OptionId)id);
        n += (size_t)snprintf(out + n, sizeof out - n, "%s=%s\n", options_name((OptionId)id), v ? v : "");
    }
    return out;
}

EMSCRIPTEN_KEEPALIVE int rt_web_option(const char *name, const char *value) { return web_option_hold(name, value); }
#endif
