/* Widescreen mode and classic mode (docs/research/2026-10-14-widescreen-inventory.md).
 *
 * The original draws at 800x600. In widescreen mode the screen is 1280x800. The mode uses this rule:
 * - tools/recomp/widescreen.py turns the size constants of the display code into rt_screen_w and
 *   rt_screen_h;
 * - the area and widget create functions get coordinates for 800x600 from about 600 places, so these
 *   wrappers scale them to the screen before the original stores them;
 * - a picture of exactly 800x600 (a background) is scaled to fill the screen when it is loaded.
 *
 * The settings file settings.txt in the user folder chooses the mode with the line
 * "display = classic" or "display = widescreen". options.c reads it and writes it when it is missing. The HD mode of
 * 0.4.0 to 0.5.0 (1920x1080) is gone (Max, 2026-10-16): an old "display = hd" line gives widescreen. */
#include "win.h"
#include "host.h"
#include "options.h"
#include "cp1252.h"
#include "display_scale.h"
#include "net_core.h"

#include <SDL.h>
#include <ctype.h>
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define CLASSIC_W 800u
#define CLASSIC_H 600u
#define WIDE_W 1280u
#define WIDE_H 800u

/* Reads settings.txt in the user folder through the options module (options.h), which writes the
 * file when it is missing. Sets the screen size. */
void win_read_settings(void)
{
    char path[1100];
    snprintf(path, sizeof path, "%s/settings.txt", win_user_dir);
    options_load(path);
    if (options_enum(OPT_DISPLAY) == DISPLAY_CLASSIC) {
        rt_screen_w = CLASSIC_W;
        rt_screen_h = CLASSIC_H;
    } else {
        rt_screen_w = WIDE_W;
        rt_screen_h = WIDE_H;
    }
    nc_set_classic(rt_screen_w == CLASSIC_W);   /* the mode a joiner tells its host (net_core.c hello) */
    text_size_init();
}

/* A coordinate for 800x600 on the screen. A left or top edge maps to the first pixel of its part of
 * the screen and a right or bottom edge to the last, so that areas that touch still touch. Zero and
 * negative values keep their meaning ("none" or "from the owner"). */
static uint32_t scale(uint32_t v, uint32_t screen, uint32_t classic, int far_edge)
{
    return ds_screen(v, screen, classic, far_edge);      /* display_scale.c, with its inverse (item 212) */
}

/* Scales the rectangle x1, y1, x2, y2 in the four stack arguments from argument `first`. */
static void scale_rect_args(int first)
{
    uint32_t a = cpu.esp + 4 + 4 * (uint32_t)first;
    wr32(g_mem, a, scale(rd32(g_mem, a), rt_screen_w, CLASSIC_W, 0));
    wr32(g_mem, a + 4, scale(rd32(g_mem, a + 4), rt_screen_h, CLASSIC_H, 0));
    wr32(g_mem, a + 8, scale(rd32(g_mem, a + 8), rt_screen_w, CLASSIC_W, 1));
    wr32(g_mem, a + 12, scale(rd32(g_mem, a + 12), rt_screen_h, CLASSIC_H, 1));
}

void o_0055fba0(void);

/* Match columns (columns.c): new column counts and column numbers for two lists of the match screens. */
void columns_area_before(void);
void columns_area_after(int area, int unwound);
void groups_area_before(void);
void columns_widget_before(void);
void foreign_widget_before(void);
void side_bar_widget_before(void);
void squad_columns_area_before(void);
void squad_columns_area_after(int area, int unwound);
void table_gd_area_before(void);
void table_gd_area_after(int area, int unwound);
void table_gd_widget_before(void);
void o_0055f990(void);
void o_005e40d0(void);
void o_00800890(void);
void o_005e5ad0(void);

/* Area create, thiscall: (x1, y1, x2, y2, columns, column weights, rows, row weights, flags, colour,
 * owner). */
RT_WRAP(0055fba0, area_create)
{
    columns_area_before();
    squad_columns_area_before();
    table_gd_area_before();
    scale_rect_args(0);
    groups_area_before();
    o_0055fba0();
    columns_area_after((int16_t)cpu.eax, rt_unwinding);
    squad_columns_area_after((int16_t)cpu.eax, rt_unwinding);
    table_gd_area_after((int16_t)cpu.eax, rt_unwinding);
}

/* The text with links 0x4aeaf0 (comp_text.cpp), thiscall: (y, x1, x2, first row, font, colour, flags, ...).
 * It makes a label for each line of its text and a button over each linked name (the clickable names of
 * the news). It wraps the text at x2 - x1 + 1 and, with flag 1, centres each line in x1..x2 (0x4af17d),
 * by the widths of the text in screen pixels (widescreen.py TRUE_WIDTH). So in widescreen mode the
 * wrapper gives it x1 and x2 in screen pixels, and the widget create scales only the y of the widgets
 * that it makes. Before, the lines wrapped and centred in the classic box, and then moved right by the
 * scale: the confirm "The file ... already exists" (0x591b70 by 0x5ed070) was off centre. */
void o_004aeaf0(void);

/* A plain joiner's screen (2026-12-18, docs/research/2026-12-18-pc-profile-nationality.md). The host builds each
 * human manager's screen in that manager's Display: the record of the slot being built (0xb77c7a, records of 0x300
 * bytes from 0xb74c24) holds at +0x28 the host's own Display 0xb77c94 or, for a manager on another computer, Display 1
 * 0xca72f5 (0x7ff6d3, 0x7ff724, 0x7ff729 in the original), and at +0 the network slot of that manager (dx at
 * 0x7ff6ef, 1 to 16). Network::send_packet 0x77ac30 sends to network slot n through the connection index at Network
 * +0x4b8 + 2n (0x77adad; the Network object at ScreenManager +0x3840, 0xb77c90), and TcpIp::send_to_connection
 * 0x8ae8d0 takes the socket from the table at TcpIp +0 (0x8ae8d1..0x8ae8f6): the runtime's handle (net_core.c).
 *
 * A plain joiner (nc_plain: the standard PC game 3.9.68 through CM01/02.app Link) is always in Classic mode, and every
 * coordinate on the network is classic (net_scale.c). Laid out in the host's pixels, a text sized to its width (the
 * profile's "Born ... (Age ..). <nation> (.. caps).", flag 1 of 0x4aeaf0) went out 800 / 1280 as wide as the text,
 * and the news lines 1.6 times as long as a classic box: the PC game wrapped them in their one-line widgets and
 * showed the first part only. So a plain joiner's screen is laid out as a classic game lays it out: the text with
 * links keeps its classic box, its widgets are scaled as any other, and every text width is the width of the
 * original's text sizes, in pixels. Its profile also keeps the original's three columns (groups.c, the owner's
 * decision of 18 December 2026). A Bosman Edition joiner in Classic mode, in a browser or on a computer, tells the
 * host its mode in its join block (net_core.c hello, display=classic, 2026-12-19): its screens are laid out the same
 * classic way, but its profile keeps the Hidden attributes column (the three columns are a plain joiner's only). A
 * Bosman joiner in Widescreen mode, and an older one that sends no mode, keep the host's layout, as before. The host's
 * own screen is unchanged. RECOMP_NET_HOST_LAYOUT=1 (tests only) keeps the old screens for all. */
#define SLOT_BUILT 0xb77c7au
#define SLOT_RECORDS 0xb74c24u
#define SLOT_DISPLAY 0x28u
#define REMOTE_DISPLAY 0xca72f5u
#define NETWORK 0xb77c90u
#define NETWORK_SLOTS 0x4b8u

/* The connection of the joiner whose screen the host builds now, or 0 (the host's own screen, or no network game). */
static uint32_t joiner_handle(void)
{
    static int old = -1;
    if (old < 0) old = getenv("RECOMP_NET_HOST_LAYOUT") != NULL;
    if (old) return 0;
    int32_t slot = (int16_t)rd16(g_mem, SLOT_BUILT);
    if (slot < 0 || slot >= 16) return 0;
    uint32_t record = SLOT_RECORDS + (uint32_t)slot * 0x300u;
    if (rd32(g_mem, record + SLOT_DISPLAY) != REMOTE_DISPLAY) return 0;
    int32_t n = (int16_t)rd16(g_mem, record);
    uint32_t net = rd32(g_mem, NETWORK);
    if (n < 1 || n > 16 || !net) return 0;
    int32_t index = (int16_t)rd16(g_mem, net + NETWORK_SLOTS + 2u * (uint32_t)n);
    uint32_t table = rd32(g_mem, net);
    if (index < 0 || !table) return 0;
    return rd32(g_mem, table + 4u * (uint32_t)index);
}

/* 1 while the host builds the screen of a plain joiner (win.h), in either mode. */
int display_plain_joiner(void)
{
    uint32_t h = joiner_handle();
    return h && nc_plain(h);
}

/* 1 while the host builds the screen of a joiner laid out as Classic: a plain one, or a Bosman joiner in Classic mode
 * (nc_classic, its join block's display=classic, 2026-12-19). */
static int display_classic_joiner(void)
{
    uint32_t h = joiner_handle();
    return h && nc_classic(h);
}

static int joiner_screen(void) { return rt_screen_w != CLASSIC_W && display_classic_joiner(); }

RT_WRAP(004aeaf0, comp_text)
{
    if (rt_screen_w != CLASSIC_W && !joiner_screen()) {
        uint32_t a = cpu.esp + 4;
        wr32(g_mem, a + 4, scale(rd32(g_mem, a + 4), rt_screen_w, CLASSIC_W, 0));
        wr32(g_mem, a + 8, scale(rd32(g_mem, a + 8), rt_screen_w, CLASSIC_W, 1));
    }
    o_004aeaf0();
}

/* 1 when the widget create comes from 0x4aeaf0: its x values are screen pixels already. */
static int from_comp_text(void)
{
    uint32_t ret = rd32(g_mem, cpu.esp);
    return ret >= 0x4aeaf0u && ret < 0x4afa30u;
}

#ifdef __EMSCRIPTEN__
/* The rows of Manager Status (F220, docs/research/2027-01-01-manager-list-scroll.md). Each manager has a button over the whole
 * row, to x 0x30c, the right edge of the list (setup screen 0x81ff10, the one call at 0x8205c1), so it lies over the scroll bar
 * too. A press on the bar scrolled the list (0x561f10) and took the manager of that row; the wheel and the scroll keys press the
 * bar themselves (0x5621f0), so they took one as well. The original's 16 rows always fit; with Large text 13 do. The game's two
 * other lists with such buttons end them at 0x2f6, left of the bar (0x45fc56, 0x460311): so do these, when the list has a bar. */
#define MANAGER_ROW_RETURN 0x8205c6u
#define ROW_LEFT_OF_BAR 0x2f6u
#define AREA_SIZE 0xbf1u
#define AREA_ROWS 0xbb0u                    /* the rows that fit, a byte */
static void manager_row_before(void)
{
    if (rd32(g_mem, cpu.esp) != MANAGER_ROW_RETURN) return;
    uint32_t last = rd32(g_mem, 0xae23bcu) + (rd32(g_mem, 0xae2364u) - 1u) * 0x6eu, managers = 0;
    for (uint32_t i = 0; i < 16; i++) managers += g_mem[last - i * 0x6eu + 0x5fu] == 1;     /* as 0x820104..0x820127 */
    if (managers > g_mem[cpu.ecx + (uint32_t)(int16_t)rt_arg(17) * AREA_SIZE + AREA_ROWS])
        wr32(g_mem, cpu.esp + 4 + 4 * 3, ROW_LEFT_OF_BAR);
}
#endif

/* Widget create, thiscall: (flags, x1, y1, x2, y2, column, row, ...). */
RT_WRAP(0055f990, widget_create)
{
    if (rd32(g_mem, cpu.esp) == 0x49d217u) screen_sweep_menu_item(rt_arg(13));   /* the item's text, pushed at 0x49d1e1 */
    side_bar_widget_before();   /* the side bar font (side_bar.c) */
    columns_widget_before();
    table_gd_widget_before();
    foreign_widget_before();    /* the tactics screen's names (foreign.c) */
    int holiday = holiday_widget_before();
    int options_item = options_screen_widget_before();
    commentary_widget_before();
    int bid = bid_list_before();            /* the amounts of a bid (bid_list.c) */
    int jobs = open_jobs_before();          /* the View list of Job Information (open_jobs.c) */
    quick_result_widget_before();
#ifdef __EMSCRIPTEN__
    manager_row_before();
#endif
    if (rt_screen_w != CLASSIC_W && from_comp_text() && !joiner_screen()) {
        uint32_t a = cpu.esp + 8;
        wr32(g_mem, a + 4, scale(rd32(g_mem, a + 4), rt_screen_h, CLASSIC_H, 0));
        wr32(g_mem, a + 12, scale(rd32(g_mem, a + 12), rt_screen_h, CLASSIC_H, 1));
    } else scale_rect_args(1);
    o_0055f990();
    if (holiday) holiday_widget_after();
    if (options_item) options_screen_widget_after();
    if (bid) bid_list_after();
    if (jobs) open_jobs_after();
}

/* Widget rect setter 0x800890, thiscall on the screen stack: (widget, x1, y1, x2, y2), each a 16-bit
 * value. The match screens move widgets with it, for example the possession bar of Match Overview
 * (0x71d9e0: x from 277 to 713 by the share of the ball). The values are classic coordinates, as for
 * the widget create, so they get the same scale. */
RT_WRAP(00800890, widget_set_rect)
{
    for (int i = 1; i <= 4; i++) {
        uint32_t a = cpu.esp + 4 + 4 * (uint32_t)i;
        wr32(g_mem, a, (uint32_t)(int32_t)(int16_t)rd32(g_mem, a));
    }
    scale_rect_args(1);
    o_00800890();
}

/* Text width 0x5e5ad0, cdecl: (font, text); returns the width in pixels. Screen code lays out widgets
 * in classic coordinates and often places a widget at "x + width of a text", or sizes it to a text.
 * The runtime scales those coordinates, so in widescreen mode such a call gets the width in classic
 * pixels (rounded up): the widget then lands on the text, and its click area covers what is drawn.
 * The calls of tools/recomp/widescreen.py TRUE_WIDTH compare with rects on the screen or draw, and
 * get screen pixels, as do calls from the runtime (rt_callback). */
extern const uint32_t rt_true_width_returns[];
extern const uint32_t rt_true_width_count;

RT_WRAP(005e5ad0, text_width)
{
    uint32_t ret = rd32(g_mem, cpu.esp);
    if (joiner_screen()) {                      /* a joiner's screen: the original's width (above) */
        text_size_normal(1);
        o_005e5ad0();
        text_size_normal(0);
        return;
    }
    o_005e5ad0();
    if (rt_unwinding || rt_screen_w == CLASSIC_W) return;
    if (ret == RT_RETURN_ADDR) return;           /* the runtime itself (names.c) measures the drawn text */
    for (uint32_t i = 0; i < rt_true_width_count; i++)
        if (rt_true_width_returns[i] == ret) return;
    int32_t w = (int32_t)cpu.eax;
    if (w > 0) cpu.eax = (uint32_t)(((int64_t)w * CLASSIC_W + rt_screen_w - 1) / rt_screen_w);
}

/* The pixel at (x, y) of a 565 picture, mixed from its four neighbours by the weights fx, fy (0..256). */
static uint16_t mix565(const uint8_t *px, uint32_t w, uint32_t h, uint32_t x, uint32_t y, uint32_t fx, uint32_t fy)
{
    uint32_t x1 = x + 1 < w ? x + 1 : x, y1 = y + 1 < h ? y + 1 : y;
    uint32_t p[4] = {rd16(px, (y * w + x) * 2), rd16(px, (y * w + x1) * 2), rd16(px, (y1 * w + x) * 2),
                     rd16(px, (y1 * w + x1) * 2)};
    uint32_t k[4] = {(256 - fx) * (256 - fy), fx * (256 - fy), (256 - fx) * fy, fx * fy};
    uint32_t r = 0, g = 0, b = 0;
    for (int i = 0; i < 4; i++) {
        r += (p[i] >> 11) * k[i];
        g += ((p[i] >> 5) & 0x3f) * k[i];
        b += (p[i] & 0x1f) * k[i];
    }
    return (uint16_t)(((r + 32768) >> 16) << 11 | ((g + 32768) >> 16) << 5 | ((b + 32768) >> 16));
}

/* Gives the picture at pic new pixels of w x h, made from its old ones. step_x and step_y are 256ths
 * of an old pixel per new pixel, off_x and off_y the 256ths of the old picture left out at the left and
 * the top. Returns 0 when there is no memory; then the picture keeps its old pixels. */
static int resize_picture(uint32_t pic, uint32_t w, uint32_t h, uint32_t step_x, uint32_t step_y,
                          uint32_t off_x, uint32_t off_y)
{
    uint32_t old_w = rd32(g_mem, pic), old_h = rd32(g_mem, pic + 4), size = w * h * 2;
    uint32_t calloc_args[2] = {1, size};
    uint32_t pixels = rt_callback(0x945501u, 2, calloc_args);      /* the original's calloc */
    if (!pixels) return 0;
    uint32_t old = rd32(g_mem, pic + 0xc);
    const uint8_t *src = g_mem + old;
    uint8_t *dst = g_mem + pixels;
    for (uint32_t y = 0; y < h; y++) {
        uint32_t sy = off_y + y * step_y;
        for (uint32_t x = 0; x < w; x++) {
            uint32_t sx = off_x + x * step_x;
            wr16(dst, (y * w + x) * 2, mix565(src, old_w, old_h, sx >> 8, sy >> 8, sx & 255, sy & 255));
        }
    }
    uint32_t free_args[1] = {old};
    rt_callback(0x9452cau, 1, free_args);                           /* the original's free */
    wr32(g_mem, pic, w);
    wr32(g_mem, pic + 4, h);
    wr32(g_mem, pic + 8, size);
    wr32(g_mem, pic + 0xc, pixels);
    return 1;
}

/* Picture load 0x5e40d0, cdecl: (path, picture to reuse). The picture struct holds the width +0, the
 * height +4, the size of the pixels +8 and their address +0xc. In widescreen mode:
 * - a picture of 800x600 (a background) is scaled by the same factor in both directions until it
 *   covers the screen, and centred, so that the parts outside the screen are cut off;
 * - a picture 600 high and narrower (the bar at the left, game.mbr and match.mbr) is scaled to the
 *   screen height and by the factor of the screen width, as the area that holds it. */
RT_WRAP(005e40d0, picture_load)
{
    o_005e40d0();
    uint32_t pic = cpu.eax;
    if (rt_unwinding || !pic || rt_screen_w == CLASSIC_W) return;
    uint32_t w = rd32(g_mem, pic), h = rd32(g_mem, pic + 4);
    if (h != CLASSIC_H || w > CLASSIC_W || !w) return;
    if (w == CLASSIC_W) {
        uint32_t step = CLASSIC_W * 256 / rt_screen_w;
        if (CLASSIC_H * 256 / rt_screen_h < step) step = CLASSIC_H * 256 / rt_screen_h;
        resize_picture(pic, rt_screen_w, rt_screen_h, step, step, (CLASSIC_W * 256 - rt_screen_w * step) / 2,
                       (CLASSIC_H * 256 - rt_screen_h * step) / 2);
    } else {
        uint32_t new_w = w * rt_screen_w / CLASSIC_W;
        resize_picture(pic, new_w, rt_screen_h, w * 256 / new_w, CLASSIC_H * 256 / rt_screen_h, 0, 0);
    }
    cpu.eax = pic;
}

/* Coordinates of the classic screen on this screen: x and y of a left or top edge, xe and ye of a right
 * or bottom edge. */
static uint32_t sx(uint32_t v) { return scale(v, rt_screen_w, CLASSIC_W, 0); }
static uint32_t sy(uint32_t v) { return scale(v, rt_screen_h, CLASSIC_H, 0); }
static uint32_t sxe(uint32_t v) { return scale(v, rt_screen_w, CLASSIC_W, 1); }
static uint32_t sye(uint32_t v) { return scale(v, rt_screen_h, CLASSIC_H, 1); }

/* Calls a cdecl function of the original with up to 9 arguments. */
#define CALL(addr, ...) do { uint32_t a_[] = {__VA_ARGS__}; rt_callback(addr, (int)(sizeof a_ / 4), a_); } while (0)

/* The progress box 0x5e76f0, cdecl: (text, step, total); returns 1, or 0 when it draws nothing. It draws
 * straight onto the screen over the bottom bar, so the runtime draws it with the original's functions
 * at the scaled places: the panel (100, 555)-(790, 590), the text (120, 565)-(250, 580) and the bar
 * (270, 565)-(770, 580) filled from x 272 over 496 pixels, or the text alone over (120, 565)-(770, 580).
 * Step 0 first darkens the screen once (0x55f2c0 on the screen manager of the record). */
/* The engine log gets the time of each stage of a long job, for example a new game's "Player histories" or
 * "Initialising Leagues": a phone or a tablet takes far longer than a computer, and a player's engine log or error
 * report then says which stage took the time, or after which one the game stopped. A stage runs from its first
 * progress call to the next stage, or to its last call when the game then waits for the player (win_progress_idle),
 * so the player's time on a screen is not counted. Only the log: a stage under 2 s writes nothing. */
static char stage[64];
static double stage_first, stage_latest;
static int32_t stage_step, stage_total;     /* the last call's step and total, for the page (rt_web_progress) */
static int stage_told;                      /* the stage's "progress: <name>" line is written */
#define STAGE_TELL_S 2.0                    /* a stage is named in the log once it has run this long */

/* The stage's name for the log, in UTF-8 (the game's texts are code page 1252: a test harness reads the log as UTF-8). */
static const char *stage_utf8(void)
{
    static char out[200];
    cp1252_to_utf8(stage, out, sizeof out);
    return out;
}

static double mono_seconds(void)
{
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (double)ts.tv_sec + ts.tv_nsec / 1e9;
}

static void stage_close(double end)
{
    if (stage[0] && end - stage_first >= 2.0) fprintf(stderr, "recomp: progress: %s took %.1f s\n", stage_utf8(), end - stage_first);
    stage[0] = 0;
}

static void progress_note(uint32_t text)
{
    double now = mono_seconds();
    char name[64] = "";
    if (text) snprintf(name, sizeof name, "%s", win_str(text));
    if (strcmp(name, stage)) {
        stage_close(now - stage_latest < 5.0 ? now : stage_latest);
        snprintf(stage, sizeof stage, "%s", name);
        stage_first = now;
        stage_told = 0;
    }
    /* The page shows a long stage, its share done and its time (web/progress.js, the bar's status): a player of a new
     * game on a phone waited minutes on one stage and thought the game had stopped (Facebook, November 2026). A stage
     * is named once it has run STAGE_TELL_S, so the many short ones (a day's parts) add nothing to the log. Only the
     * log and a read of the page: nothing of the game changes. */
    if (stage[0] && !stage_told && now - stage_first >= STAGE_TELL_S) {
        stage_told = 1;
        fprintf(stderr, "recomp: progress: %s\n", stage_utf8());
    }
    stage_latest = now;
}

/* user32.c, idle_rest: the game waits for the player, so the stage in progress ended at its last call. */
void win_progress_idle(void)
{
    if (stage[0]) stage_close(stage_latest);
}

#ifdef __EMSCRIPTEN__
#include <emscripten.h>
/* For the page (web/progress.js): the share done of the stage in progress, 0..100; 101 for a stage with no bar; -1 when
 * none runs or it has not been named yet. The stage's name is the log line "recomp: progress: <name>", written once it
 * has run STAGE_TELL_S. */
EMSCRIPTEN_KEEPALIVE int rt_web_progress(void)
{
    if (!stage[0] || !stage_told) return -1;
    if (stage_total <= 0 || stage_step < 0 || stage_step > stage_total) return 101;
    return (int)((int64_t)stage_step * 100 / stage_total);
}
#endif

/* RECOMP_PROGRESS_LOG: a line on stderr at each new progress text, with the time since the program
 * started, the calls of the box for the text before, and the time spent inside the box for them. Only
 * the log changes (docs/research/2026-10-29-new-game-speed.md). */
static int progress_log = -1;
static char progress_text[64];
static uint64_t progress_calls, progress_in_box, progress_since;

static void progress_log_line(uint32_t text, uint32_t step, uint32_t total)
{
    char now[64] = "";
    if (text) snprintf(now, sizeof now, "%s", (const char *)(g_mem + text));
    uint64_t t = SDL_GetTicks64();
    if (strcmp(now, progress_text) || !step) {
        if (progress_text[0])
            fprintf(stderr, "recomp: progress done \"%s\" %llu ms, %llu calls, %llu ms in the box\n", progress_text,
                    (unsigned long long)(t - progress_since), (unsigned long long)progress_calls,
                    (unsigned long long)progress_in_box);
        fprintf(stderr, "recomp: progress at %llu ms \"%s\" %d of %d\n", (unsigned long long)t, now,
                (int32_t)step, (int32_t)total);
        snprintf(progress_text, sizeof progress_text, "%s", now);
        progress_calls = progress_in_box = 0;
        progress_since = t;
    }
    progress_calls++;
}

void progress_log_end(void)
{
    if (progress_log <= 0 || !progress_text[0]) return;
    progress_log_line(0, 0, 0);
    progress_text[0] = 0;
}

static void progress_box_draw(uint32_t text, uint32_t step, uint32_t total);

RT_REPLACE(005e76f0, progress_box)
{
    uint32_t text = rt_arg(0), step = rt_arg(1), total = rt_arg(2);
    progress_note(text);
    stage_step = (int32_t)step;
    stage_total = (int32_t)total;
    if (progress_log < 0) progress_log = getenv("RECOMP_PROGRESS_LOG") != NULL;
    if (progress_log) {
        progress_log_line(text, step, total);
        uint64_t t = SDL_GetTicks64();
        progress_box_draw(text, step, total);
        progress_in_box += SDL_GetTicks64() - t;
        return;
    }
    progress_box_draw(text, step, total);
}

static void progress_box_draw(uint32_t text, uint32_t step, uint32_t total)
{
    if (rd32(g_mem, 0xaebe0cu)) { rt_ret_cdecl(0); return; }        /* the display is off */
    rt_callback(0x68d520u, 0, NULL);                                /* the message pump */
    if (!text) { rt_ret_cdecl(0); return; }
    if (!step) {
        uint32_t record = (uint32_t)((int32_t)(int16_t)rd16(g_mem, 0xb77c7au) * 0x300);
        Cpu saved = cpu;
        cpu.ecx = rd32(g_mem, 0xb74c4cu + record);
        rt_callback(0x55f2c0u, 0, NULL);
        cpu = saved;
    }
    uint32_t grey = rd16(g_mem, 0xae317eu), light = rd16(g_mem, 0xae3184u), navy = rd16(g_mem, 0xaebe04u);
    CALL(0x5e5df0u, sx(100), sy(555), sxe(790), sye(590), 0x30, grey, 0);
    if ((int32_t)total > 0 && (int32_t)step <= (int32_t)total) {
        CALL(0x5e6d80u, sx(120), sy(565), sxe(250), sye(580), 0xc, 1, light, text, 0xffffffffu);
        CALL(0x5e5df0u, sx(270), sy(565), sxe(770), sye(580), 0x60, grey, 0);
        uint32_t left = sx(272), width = sxe(768) - left;
        int32_t fill = (int32_t)((int64_t)(int32_t)step * width / (int32_t)total);
        CALL(0x5e3b50u, left, sy(567), left + (uint32_t)fill, sye(578), 4, navy);
    } else {
        CALL(0x5e6d80u, sx(120), sy(565), sxe(770), sye(580), 0xc, 1, light, text, 0xffffffffu);
    }
    CALL(0x5e2eb0u, sx(100), sy(555), sxe(790), sye(590));                       /* flip */
    rt_ret_cdecl(1);
}
