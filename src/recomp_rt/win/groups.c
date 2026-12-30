/* Attribute groups (#43): the player profile shows its attributes in Technical, Mental and Physical
 * columns with heading rows, and one Goalkeeping group in place of Technical for a goalkeeper (spec
 * 2026-10-15-features-0.4.0, Q122 to Q129; layout in groups_layout.c; evidence in
 * docs/research/2026-10-15-attribute-groups.md).
 *
 * The profile build 0x87a510 fills a table of 36 cells of 0x65 bytes at 0xddf570 (a name of 100 bytes,
 * then a value byte), sorts the 31 attributes by name and adds Preferred Foot, Form, Morale, Condition and
 * On Loan. It then shares the cells out over three columns and draws them in table order. With the option
 * on, three constants of the build (tools/recomp/attribute_groups.py) point it at a table of the runtime:
 * - rt_groups_cells copies the cells of the game's table in group order, with heading and blank cells,
 *   and gives their count: 13 rows in each column;
 * - rt_groups_table gives the first cell of that table, rt_groups_count the count again.
 * The area create of the build (call site profile_area) gets 13 rows. A heading or blank
 * cell has a name that starts with byte 1: the name label (call site profile_name) drops the byte and
 * draws a heading in yellow, and the value label after it gets an empty text.
 *
 * A goalkeeper also gets One On Ones and Consistency, two attributes of the player data that the original
 * does not show (Max, 2026-10-21; evidence in docs/research/2026-10-21-goalkeeper-attributes.md). Their
 * cells take the place of blank cells, so the profile makes the same labels.
 *
 * Hidden attributes (option hidden_attributes, off by default) come in two forms. The Bosman Edition's (0.8.0 slice
 * 21): a button on the attribute table turns to a second page of the hidden attributes, with the groups layout. This
 * fork's, as the Show Hidden Attributes patch of Nick's CM0102 Patcher showed them (docs/research/2026-12-03-hidden-
 * attributes-column.md): the build draws four columns (tools/recomp/hidden_attributes.py) and the runtime's table
 * holds the 4th: with the groups, a heading "Hidden" and the eleven hidden attributes; without them, the game's 36
 * cells and the eleven after them. The browser shows the 4th column (the owner's ruling of 7 December 2026: players
 * had it before 0.8.1) and no page button; the desktop keeps the Bosman Edition's page. Test runs: RECOMP_HIDDEN_COLUMN=1
 * gives a native build the column (column_mode).
 *
 * The runtime only reads the game's data and copies the game's own cells, so no value and no game state
 * changes. With the option off the constants keep their values. */
#include "win.h"
#include "options.h"
#include "groups_layout.h"

#include <stdlib.h>
#include <string.h>

extern const uint32_t rt_site_profile_area;
extern const uint32_t rt_site_profile_name;
extern const uint32_t rt_site_profile_value;

#define TABLE 0xddf570u          /* the game's cells: 31 sorted attributes, then the five rows */
#define CELL 0x65u               /* a name of 100 bytes, then the value byte */
#define VALUE 0x64u
#define CELLS 36u
#define ATTRIBUTE_NAME 0x5428a0u /* cdecl (attribute 1..31, text, size, 0): the attribute's name */
#define KNOWN 0x543280u       /* cdecl (viewer, staff, attribute): 1 when the viewer knows the attribute */
#define RATING 0x544380u      /* cdecl (player data, byte): a relative attribute as a 1 to 20 rating */
#define RATING_SCALED 0x5442f0u /* the same with a tenth of the current ability (the patch's, for a non-keeper's One On Ones) */
#define HIDDEN_ROWS 12        /* the 4th column without the groups: 11 hidden attributes and a blank cell */
#define TABLE_CELLS (4 * GROUP_ROWS)
#define MASKED 0xf9u          /* the value of an attribute that the viewer does not know (0x5434c6) */
#define YELLOW 0xaebdecu         /* the colour global of the values and the "Born" line */
#define BUTTON_MARK 2            /* second byte of the name of a button cell */
#define SCREENS 0xb74450u        /* thiscall on it: the cell creates */
#define CELL_BUTTON 0x8040a0u    /* (area, column, row, style, colour, flags, font, text colour, text, id, data) */
#define BUTTON_COLOUR 0xaebe04u  /* u16 colours of the page buttons of the profile (0x87bea5, 0x87be92) */
#define BUTTON_TEXT 0xae3184u
#define PAGE_ID 0x60u            /* the button's id; no test of the profile's input 0x888260 has it */
#define DISPLAYS 0xb74c4cu       /* the Display of a player slot, 0x300 bytes apart */
#define PLAYER_SLOT 0xb77c7au    /* s16: the player slot that has the turn */
#define PLAYER_SLOTS 32
#define WIDGET_ID 0xba966u       /* Display + this + w * 0x18c: the id of widget w */
#define REBUILD 0xfffffff5u      /* -0xb: the screen builds again, as the page buttons do (0x88b4a1) */
#define MARK 1                   /* first byte of the name of a heading or blank cell */

/* Scratch text: the end of the game's text buffer 0xde1f64, as in columns.c (other bytes). */
#define SCRATCH (0xde1f64u + 1400u)

static struct {
    int widened;                 /* the area of the last profile build got rows rows */
    int page[PLAYER_SLOTS];      /* per player slot, the page of the option hidden_attributes: 1 the hidden ones */
    uint32_t table;              /* the runtime's table, GROUP_COLUMNS * GROUP_ROWS cells */
    uint32_t first;              /* the value byte of the first cell of the table in use */
    uint32_t count;              /* the cells in use */
    int blank_value;             /* the next value label of the profile gets an empty text */
    int hidden;                  /* the build in progress draws four columns (the 4th column of hidden attributes) */
} groups = {0, {0}, 0, TABLE + VALUE, CELLS, 0, 0};

/* 1 when hidden_attributes means this fork's 4th column: the browser, or a test run with RECOMP_HIDDEN_COLUMN=1. */
static int column_mode(void)
{
#ifdef __EMSCRIPTEN__
    return 1;
#else
    static int on = -1;
    if (on < 0) {
        const char *v = getenv("RECOMP_HIDDEN_COLUMN");
        on = v && !strcmp(v, "1");
    }
    return on;
#endif
}

/* 1 when the option gives the Bosman Edition's second page (the button), 0 with the column. */
static int page_mode(void) { return !column_mode() && options_bool(OPT_HIDDEN_ATTRIBUTES); }

/* The hidden attributes of the 4th column, in alphabetical order (Big Matches is Important Matches, Injury Prone is
 * Injury Proneness: the full names do not fit a column of four, the patch's names do): from the staff record
 * (Adaptability +0x56, Loyalty +0x59) or the player data; One On Ones and Penalties are stored relative to ability
 * (as in Squad Hub, web/savedit.js ATTRIBUTES), the others as the rating. */
enum { HID_RAW, HID_RELATIVE, HID_ONE_ON_ONES };
static const struct { const char *name; int from_staff; uint32_t off; int kind; } HIDDEN[] = {
    {"Adaptability", 1, 0x56, HID_RAW}, {"Consistency", 0, 0x21, HID_RAW}, {"Corners", 0, 0x22, HID_RAW},
    {"Dirtiness", 0, 0x25, HID_RAW}, {"Big Matches", 0, 0x2c, HID_RAW}, {"Injury Prone", 0, 0x2d, HID_RAW},
    {"Loyalty", 1, 0x59, HID_RAW}, {"Natural Fitness", 0, 0x34, HID_RAW}, {"One On Ones", 0, 0x35, HID_ONE_ON_ONES},
    {"Penalties", 0, 0x38, HID_RELATIVE}, {"Versatility", 0, 0x42, HID_RAW},
};
#define HIDDEN_COUNT ((int)(sizeof HIDDEN / sizeof HIDDEN[0]))

/* From the build 0x87a510 at 0x87a54f (hidden_attributes.py), at its start: whether this build draws four columns,
 * and then the area bytes of the names and values of four columns over the game's three pairs ([esp+0x4c..0x51] =
 * 3, 2, 3, 2, 3, 2) and after them. */
void rt_hidden_columns(uint32_t esp)
{
    /* A plain joiner's profile (the standard PC game through CM01/02.app Link) keeps the original's three columns
     * (the owner's decision of 18 December 2026, docs/research/2026-12-18-pc-profile-nationality.md): the host lays its
     * screen out as a classic game (display.c), where four columns leave a value too little room. A Bosman joiner
     * keeps the 4th column. */
    groups.hidden = column_mode() && options_bool(OPT_HIDDEN_ATTRIBUTES) && !display_plain_joiner();
    if (!groups.hidden) return;
    /* With 3 to 2 in each of four columns a long name of another language was not drawn at all ("Beschleunigung",
     * "Determinazione") or lost a word ("Gioco di Squadra"; docs/research/2026-12-22-patch-screens-2.md). A value is a number,
     * but for the words of the 3rd column (Preferred Foot, Morale, Condition), so the names get the room. */
    static const uint8_t widths[8] = {66, 15, 60, 15, 60, 46, 54, 19};
    for (uint32_t i = 0; i < 8; i++) wr8(g_mem, esp + 0x4c + i, widths[i]);
}

int rt_hidden_active(void) { return groups.hidden; }

static uint32_t call_cdecl(uint32_t fn, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    uint32_t r = rt_callback(fn, n, args);
    cpu = saved;
    return r;
}

/* 1 when the player data is a goalkeeper's, from his position ratings (groups_is_keeper). The test reads the
 * data and not the positions text, which is in the chosen language: "GK" is English only (0.6.1 item 8). */
static int is_keeper(uint32_t data)
{
    if (!data) return 0;
    signed char ratings[GROUP_RATINGS];
    for (int i = 0; i < GROUP_RATINGS; i++) ratings[i] = (signed char)rd8(g_mem, data + 0x0f + (uint32_t)i);
    return groups_is_keeper(ratings);
}

static int *page_of_slot(void)
{
    uint32_t slot = rd16(g_mem, PLAYER_SLOT);
    return &groups.page[slot < PLAYER_SLOTS ? slot : 0];
}

/* The game's cell of attribute k (1 to 31) by its name, or 0. */
static uint32_t attribute_cell(int k)
{
    char name[CELL];
    uint32_t a[4] = {(uint32_t)k, SCRATCH, 100, 0};
    char keep[100];
    memcpy(keep, g_mem + SCRATCH, sizeof keep);
    call_cdecl(ATTRIBUTE_NAME, 4, a);
    snprintf(name, sizeof name, "%s", win_str(SCRATCH));
    memcpy(g_mem + SCRATCH, keep, sizeof keep);
    for (uint32_t i = 0; i < 31; i++)
        if (!strcmp(win_str(TABLE + i * CELL), name)) return TABLE + i * CELL;
    return 0;
}

/* The cell of a hidden attribute (CELL_ONE_ON_ONES to CELL_DIRTINESS) at to, with its value as the profile's getter
 * 0x543440 gives the others: 0xf9 when the viewer does not know it.
 * One On Ones (+0x35) is stored relative to current ability, as Handling and Passing: the game's own
 * conversion 0x544380 makes the rating. The other bytes of the player data and the staff record's personality
 * bytes (groups_hidden_source) are stored as the rating (Consistency is shown as it is by 0x543540). The knowledge
 * check 0x543280 takes the attribute number only for its pattern of known attributes, so the cells get the
 * numbers 32 and 33 that follow the game's 31: One On Ones the first, the others the second. With the rule option
 * no attribute masking the check gives 1 (no_masking.c). */
static void hidden_cell(uint32_t to, int k, uint32_t viewer, uint32_t staff)
{
    uint32_t data = rd32(g_mem, staff + 0x61);
    int where = 0, offset = 0;
    groups_hidden_source(k, &where, &offset);
    memset(g_mem + to, 0, CELL);
    win_put_str(to, groups_hidden_name(k), VALUE - 1);
    uint32_t known[3] = {viewer, staff, k == CELL_ONE_ON_ONES ? 32u : 33u};
    uint8_t value;
    if (!data) value = 0;
    else if (!(call_cdecl(KNOWN, 3, known) & 0xff)) value = MASKED;
    else if (where == 2) {
        uint32_t a[2] = {data, (uint32_t)(int32_t)(int8_t)rd8(g_mem, data + (uint32_t)offset)};
        value = (uint8_t)call_cdecl(RATING, 2, a);
    } else value = rd8(g_mem, (where == 1 ? staff : data) + (uint32_t)offset);
    wr8(g_mem, to + VALUE, value);
}

/* The cell of hidden attribute i (HIDDEN) at to: its value as the profile's getter gives the others, 0xf9 when the
 * viewer does not know the player's hidden attributes (the knowledge check with the number 33, as hidden_cell). */
static void column_cell(uint32_t to, int i, uint32_t viewer, uint32_t staff)
{
    uint32_t data = rd32(g_mem, staff + 0x61);
    memset(g_mem + to, 0, CELL);
    win_put_str(to, HIDDEN[i].name, VALUE - 1);
    uint32_t known[3] = {viewer, staff, 33u};
    uint8_t value;
    if (!data) value = 0;
    else if (!(call_cdecl(KNOWN, 3, known) & 0xff)) value = MASKED;
    else if (HIDDEN[i].kind == HID_RAW) value = rd8(g_mem, (HIDDEN[i].from_staff ? staff : data) + HIDDEN[i].off);
    else {
        uint32_t a[2] = {data, (uint32_t)(int32_t)(int8_t)rd8(g_mem, data + HIDDEN[i].off)};
        /* One On Ones of a player whose goalkeeper rating is under 14: the scaled rating, as the patch (0x5442f0). */
        int scaled = HIDDEN[i].kind == HID_ONE_ON_ONES && (int8_t)rd8(g_mem, data + 0x0f) < 14;
        value = (uint8_t)call_cdecl(scaled ? RATING_SCALED : RATING, 2, a);
    }
    wr8(g_mem, to + VALUE, value);
}

/* A heading (text) or blank (NULL) cell at to. */
static void mark_cell(uint32_t to, const char *text)
{
    memset(g_mem + to, 0, CELL);
    wr8(g_mem, to, MARK);
    if (text) win_put_str(to + 1, text, VALUE - 2);
}

/* The 4th column at to, rows cells: with a heading (the groups) or without, the hidden attributes, then blanks. */
static void hidden_column(uint32_t to, int rows, int heading, uint32_t viewer, uint32_t staff)
{
    int r = 0;
    if (heading) { mark_cell(to, "Hidden"); r++; }
    for (int i = 0; i < HIDDEN_COUNT && r < rows; i++, r++) column_cell(to + (uint32_t)r * CELL, i, viewer, staff);
    for (; r < rows; r++) mark_cell(to + (uint32_t)r * CELL, NULL);
}

/* The runtime's table: the groups' three columns and, with the column, a 4th. The size stays the Bosman Edition's
 * when the column cannot show (the desktop), so its memory is as the original's. */
static uint32_t table_of_mode(void)
{
    if (!groups.table) groups.table = win_static_alloc((column_mode() ? TABLE_CELLS : GROUP_COLUMNS * GROUP_ROWS) * CELL);
    return groups.table;
}

/* 1 when the profile uses the runtime's table in the groups layout: the option attribute_groups, or the second page
 * of the hidden attributes, which needs it. The 4th column needs no groups. */
static int own_table(void)
{
    return options_bool(OPT_ATTRIBUTE_GROUPS) || page_mode();
}

/* Called by the build 0x87a510 at 0x87a81e, when the game's table is full. esp is the build's stack
 * pointer: [esp+0x20] is the staff record and [esp+0x70] the viewer that the build gives 0x543440
 * (0x87a74a..0x87a754, one push deeper). Returns the count of cells. */
uint32_t rt_groups_cells(uint32_t esp)
{
    groups.first = TABLE + VALUE;
    groups.count = CELLS;
    groups.blank_value = 0;
    if (!own_table() || !groups.widened) {
        if (!groups.hidden) return groups.count;
        /* Without the groups: the game's 36 cells, then the 4th column (12 rows, as the original's 12). */
        uint32_t table = table_of_mode(), keep_esp = cpu.esp;
        cpu.esp = esp - 64;
        uint32_t staff = rd32(g_mem, esp + 0x20), viewer = rd32(g_mem, esp + 0x70);
        memcpy(g_mem + table, g_mem + TABLE, CELLS * CELL);
        if (staff) hidden_column(table + CELLS * CELL, HIDDEN_ROWS, 0, viewer, staff);
        else for (int r = 0; r < HIDDEN_ROWS; r++) mark_cell(table + (CELLS + (uint32_t)r) * CELL, NULL);
        cpu.esp = keep_esp;
        groups.first = table + VALUE;
        groups.count = CELLS + HIDDEN_ROWS;
        return groups.count;
    }
    groups.widened = 0;
    table_of_mode();
    /* The generated code keeps its registers in locals: the calls of the game's functions below push
     * below the build's own stack. */
    uint32_t keep_esp = cpu.esp;
    cpu.esp = esp - 64;
    uint32_t staff = rd32(g_mem, esp + 0x20), viewer = rd32(g_mem, esp + 0x70);
    GroupLayout l;
    int keeper = staff ? is_keeper(rd32(g_mem, staff + 0x61)) : 0;
    if (page_mode() && staff && rd32(g_mem, staff + 0x61)) groups_layout_hidden(keeper, *page_of_slot(), &l);
    else groups_layout(keeper, &l);
    uint32_t to = groups.table;
    for (int c = 0; c < GROUP_COLUMNS; c++)
        for (int r = 0; r < GROUP_ROWS; r++, to += CELL) {
            int k = l.cell[c][r];
            uint32_t from = k >= 1 && k <= 31 ? attribute_cell(k)
                : k >= CELL_FOOT && k <= CELL_ON_LOAN ? TABLE + (uint32_t)(31 + k - CELL_FOOT) * CELL : 0;
            if (from) {
                memcpy(g_mem + to, g_mem + from, CELL);
                continue;
            }
            if (groups_hidden_name(k) && staff) {
                hidden_cell(to, k, viewer, staff);
                continue;
            }
            const char *h = groups_heading(k), *b = groups_button(k);
            memset(g_mem + to, 0, CELL);
            wr8(g_mem, to, MARK);
            if (b) wr8(g_mem, to + 1, BUTTON_MARK);
            if (h || b) win_put_str(to + (b ? 2 : 1), b ? b : h, VALUE - 3);
        }
    if (groups.hidden) {
        if (staff) hidden_column(to, GROUP_ROWS, 1, viewer, staff);
        else for (int r = 0; r < GROUP_ROWS; r++) mark_cell(to + (uint32_t)r * CELL, NULL);
    }
    cpu.esp = keep_esp;
    groups.first = groups.table + VALUE;
    groups.count = (uint32_t)((groups.hidden ? 4 : GROUP_COLUMNS) * GROUP_ROWS);
    return groups.count;
}

uint32_t rt_groups_table(void) { return groups.first; }
uint32_t rt_groups_count(void) { return groups.count; }

/* Without the groups the table has 12 rows (the game's 36 cells in three columns, or with the 4th column 48 in four).
 * The build asks for as many rows as fit at the text's height: 12 at the normal size, but 8 with the Bosman Edition's
 * text_size = large (0.8.0, text_size.c), so the table scrolled (a player's report of 7 December 2026: "all the stats
 * used to be in one view"). The area gets the 12 rows as it gets the groups' 13, and draws them in its height.
 * The other row count changes the blocks the area allocates, so with Large text and the groups off a game goes
 * another way once a profile is opened (same-save run of review C59: club records.dat and the layout parts differ),
 * as turning the groups on or off does. The owner's decision of 7 December 2026: keep it. */
#define PLAIN_ROWS 12

/* From the area create wrap (display.c): the attribute area of the profile gets 13 rows, in classic
 * mode too (Q125: 13 rows of 17 pixels, the font's rows are 18, and no text clips on the screenshots). Arguments of the area
 * create: 0x6e, y1, 0x30c, y2, columns, weights, rows. */
void groups_area_before(void)
{
    if (rd32(g_mem, cpu.esp) != rt_site_profile_area) return;
    groups.widened = own_table();
    int rows = (int)(rt_arg(6) & 0xff), want = groups.widened ? GROUP_ROWS : PLAIN_ROWS;
    if (rows < want) wr32(g_mem, cpu.esp + 4 + 4 * 6, (uint32_t)want);
}

/* The button of the hidden attributes in place of a label of the table, with its area, column, row, style, flags
 * and font. The label's text is below the name mark and stays the game's. */
static void page_button(uint32_t text)
{
    uint32_t a[11] = {rt_arg(0), rt_arg(1), rt_arg(2), 0x30, rd16(g_mem, BUTTON_COLOUR), 0xc, 1,
                      rd16(g_mem, BUTTON_TEXT), text, PAGE_ID, 0};
    Cpu saved = cpu;
    cpu.ecx = SCREENS;
    uint32_t r = rt_callback(CELL_BUTTON, 11, a);
    cpu = saved;
    if (!rt_unwinding) rt_ret_stdcall(r, 9);
}

/* From the label create wrap (columns.c), before the colours: the name and value labels of a heading
 * or blank cell. 1 when the label is made already (the button cell). */
int groups_label_before(void)
{
    uint32_t ret = rd32(g_mem, cpu.esp), text = rt_arg(8);
    if (ret == rt_site_profile_name) {
        uint32_t m = text;   /* the build prints the name as "  %s" (format 0x987ff0) */
        while (m && rd8(g_mem, m) == ' ') m++;
        groups.blank_value = m && rd8(g_mem, m) == MARK;
        if (groups.blank_value) {
            int button = rd8(g_mem, m + 1) == BUTTON_MARK;
            memmove(g_mem + m, g_mem + m + 1 + button, strlen(win_str(m + 1 + button)) + 1);
            if (button) {
                page_button(text);
                return 1;
            }
            if (rd8(g_mem, m)) wr32(g_mem, cpu.esp + 4 + 4 * 7, rd16(g_mem, YELLOW));
        }
    } else if (ret == rt_site_profile_value && groups.blank_value) {
        if (text) wr8(g_mem, text, 0);
        groups.blank_value = 0;
    }
    return 0;
}

void o_0088b2f0(void);

/* The input of the Profile tab, cdecl (s16 widget), called by the profile's input 0x888260 (0x889a30) and the
 * comparison's 0x889c30: the button changes the page and the screen builds again. */
RT_WRAP(0088b2f0, profile_tab_input)
{
    int16_t w = (int16_t)rt_arg(0);
    if (w >= 0 && page_mode()) {
        uint32_t display = rd32(g_mem, DISPLAYS + (uint32_t)(int32_t)(int16_t)rd16(g_mem, PLAYER_SLOT) * 0x300u);
        if (rd16(g_mem, display + WIDGET_ID + (uint32_t)w * 0x18cu) == PAGE_ID) {
            int *page = page_of_slot();
            *page = !*page;
            rt_ret_cdecl(REBUILD);
            return;
        }
    }
    o_0088b2f0();
}
