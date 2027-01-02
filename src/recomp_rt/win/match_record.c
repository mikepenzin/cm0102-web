/* The match on the match screen, noted for the page's match view (web/matchview.js, features.js `match-view`).
 *
 * The match engine keeps every player and the ball in one of 9 x 12 parts of the pitch and moves them once a tick, 11 ticks a
 * minute. This file copies them, the events and the commentary lines into a buffer of its own, which the page reads.
 * It only reads the game's memory. It calls nothing of the original but the three wrapped functions themselves, takes no
 * random number, and puts nothing on the game's heap or stack. (The original's own snapshot of the pitch, 0x6d1770, scatters the
 * players with random numbers: never call it.) Nothing is noted until the page asks (rt_web_match_record).
 *
 * Which match: the one that player slot 0 steps, the player at this computer. A friend's match against another club and the
 * background matches have other engines. When the two managers of a network game meet, they have one engine, and the friend's
 * pass (slot 1) steps it too: those ticks are noted as well. The main loop calls the step once more after each pass without a
 * match (0x7fd561, 0x5d61bc): that changes nothing here. MATCH_DAY::step_live_match 0x6b55c0 (entry) steps the engine [entry+0x57]
 * (0x6b55f5), one tick, and only when no line waits (0x6b56b9..0x6b56c4, 0x6b572c..0x6b5736): so the events here are
 * those of the newest tick at most ahead of the line on the screen, and the page draws none before its line.
 *
 * The addresses (cm0102.exe 3.9.68), engine = CM3_MATCH_ENGINE:
 *   0x6bd930 one tick, thiscall (engine): the places are read before it. +0 is set in a quick simulation (0x6beeb0): no places.
 *   0x6d6f70 a new event, cdecl (id, engine, player, side, other player, his side, x).
 *            It keeps an event in 14 bytes: +0 the id (0x6d722e), +5 the player, +6 his side (0x6d7244, 0x6d7259).
 *   0x801c70 sets a widget's text, thiscall (widget, text): the call at 0x6d8a78 in show_event_text 0x6d7b00 has the finished line.
 *   engine +0x4792 the fixture: +0x1c and +0x20 the clubs (name at +4), +0x40 and +0x41 not 0 for a first team
 *          +0x4796 MATCH_PLAYER[2][20], 0x1be bytes each: +0x19 his place in the team (below 0: not on the pitch),
 *                  +0x69 the staff member, +0x102 and +0x103 his part of the pitch, x 0..8 and y 0..11 (0x6f48de, 0x6f48e4)
 *          +0x8ea7, +0x8ea8 the ball's part (0x6bbf46), +0x8eb2 the stop in play, +0x8ed0 the tick (0x6b9ed8)
 *          +0x8ed4 the clock at which the period ends, added time (+0x8eb7) not counted: 495 at the start (0x6b82a8), 990 from half time on
 *          (0x6bda2b, when the clock has passed 495 and the added time, 0x6bd981..0x6bd996), then 1155 and 1320 (0x6bdc88, 0x6be0dc), 0 (0x6bdb88, 0x6bddd5)
 *          or 1 (0x6bdf99, 0x6be02b) once play is over
 *          +0x8f7a Match_Events, +0xf582 the player on the ball, +0xf5bd and +0xf5f3 the goals (0x6f4a4d, 0x6f4a5a)
 *
 * The shirt number is the one of the game's own match record, Match_Stats::fill_match_record 0x729ff0 (0x72a7d6..0x72a841):
 * the squad number where the side is a first team and its division uses squad numbers (0x85add0), else the place on the team
 * sheet and 1. Read here as SQUAD_MANAGER::get_squad_number 0x85a760 does. */
#include "win.h"
#include "match_record.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#endif

#define PLAYER_SLOT 0xb77c7au
#define FIXTURE 0x4792u
#define PLAYERS 0x4796u
#define PLAYER_SIZE 0x1beu
#define SHOWN_LINE 0x6d8a7du          /* the return address of the call at 0x6d8a78 */

#define GOAL 8191                      /* the event "GOAL FOR ..." */

#define VERSION 2
#define TICKS 256                     /* rings: the page reads many times a second */
#define EVENTS 512
#define LINES 32

typedef struct {
    uint32_t first_event;             /* how many events there were before this tick */
    uint16_t clock, end;              /* end: at which clock this period ends without its added time, 495, 990, 1155 or 1320; 0 or 1 once play is over */
    uint8_t stop;
    int8_t holder, ball_x, ball_y;    /* holder: side * 20 + place on the team sheet, -1 none */
    uint8_t goals[2];
    uint8_t cell[40];                 /* y * 9 + x, 255 not on the pitch */
} Tick;
typedef struct {
    uint32_t tick;                    /* the ticks noted when it came: it belongs to tick - 1 */
    uint16_t id;
    int8_t who, other, ball_x, ball_y;
    uint8_t goals[2];
} Event;
typedef struct { uint32_t event; char text[236]; } Line;     /* event: 1 + the event it tells, 0 unknown */
typedef struct { uint8_t number, keeper; char name[30]; } Player;

/* web/matchnotes.js reads this layout (LAYOUT there; web/test/matchnotes.test.js compares the numbers). */
static struct {
    uint32_t version, match, ticks, events, lines;
    char club[2][52];
    Player player[40];
    Tick tick[TICKS];
    Event event[EVENTS];
    Line line[LINES];
} notes = { .version = VERSION };

static int on = -1;                   /* -1: RECOMP_MATCH_RECORD not read yet (a test switch: 1 notes from the start) */
static uint32_t engine, fixture;      /* the match noted, 0 none */
static int testing;                   /* on by RECOMP_MATCH_RECORD */
static int live;                      /* it is the match on the match screen now */
static uint32_t matches, told;        /* told: the events that the lines have reached */

static int noting(void)
{
    if (on < 0) {
        const char *v = getenv("RECOMP_MATCH_RECORD");
        on = testing = v && *v == '1';
    }
    return on;
}

/* The engine of the match noted. Its memory can become another match's: that one has another fixture. */
static int ours(uint32_t e) { return live && e == engine && noting() && !g_mem[e] && rd32(g_mem, e + FIXTURE) == fixture; }

static uint32_t at(uint32_t p) { return p && rt_readable(p) ? rd32(g_mem, p) : 0; }
static uint32_t player_at(int i) { return engine + PLAYERS + (uint32_t)i * PLAYER_SIZE; }
static int8_t sign(int v, int most) { return v < 0 || v >= most ? -1 : (int8_t)v; }

static void copy_text(char *to, size_t size, uint32_t from)
{
    size_t n = 0;
    if (from && rt_readable(from)) while (n + 1 < size && g_mem[from + n]) { to[n] = (char)g_mem[from + n]; n++; }
    memset(to + n, 0, size - n);
}

/* The contract of a staff member's row (0x4cf5a0: its index at +0; 0x4cf6d0: the loan's at +4), 0 none. */
static uint32_t contract_of(uint32_t staff_id, uint32_t which)
{
    uint32_t rows = rd32(g_mem, 0xae2d0c), table = rd32(g_mem, rd32(g_mem, 0xae1050));
    int32_t k = (int32_t)rd32(g_mem, rows + staff_id * 0x4fu + which);
    return k < 0 ? 0 : table + (uint32_t)k * 80u;
}

static uint8_t shirt_number(int i)
{
    int side = i / 20, plain = i % 20 + 1;
    uint32_t staff = rd32(g_mem, player_at(i) + 0x69), club = rd32(g_mem, fixture + (side ? 0x20u : 0x1cu));
    if (!staff || !club || !g_mem[fixture + 0x40u + (uint32_t)side]) return (uint8_t)plain;
    uint32_t division = rd32(g_mem, club + 0x57);                                             /* 0x85ae4c..0x85ae7d */
    uint32_t rules = division ? at(rd32(g_mem, 0xadadfc) + rd32(g_mem, division) * 4u) : 0;
    if (!rules || !(g_mem[rules + 0x52] & 2)) return (uint8_t)plain;
    uint32_t id = rd32(g_mem, staff);
    int n = 0;
    if ((int32_t)id >= (int32_t)rd32(g_mem, 0xae2364)) n = (int8_t)g_mem[rd32(g_mem, staff + 0x61) + 4];     /* a made-up player */
    else {
        uint32_t own = contract_of(id, 0), loan = contract_of(id, 4), club_id = rd32(g_mem, club);
        /* The original also takes the contract of the club's other team (0x540a50): that is the own contract. */
        uint32_t c = loan && rd32(g_mem, loan + 4) == club_id ? loan : own ? own : loan;
        if (own && rd32(g_mem, own + 4) == club_id) c = own;
        if (c) n = (int8_t)g_mem[c + 0x3a];
    }
    return (uint8_t)(n < 0 ? -n : n);
}

static void start(uint32_t match_engine, uint32_t match_fixture)
{
    engine = match_engine;
    fixture = match_fixture;
    told = 0;
    notes.ticks = notes.events = notes.lines = 0;
    memset(notes.player, 0, sizeof notes.player);
    for (int side = 0; side < 2; side++) {
        uint32_t club = rd32(g_mem, fixture + (side ? 0x20u : 0x1cu));
        copy_text(notes.club[side], sizeof notes.club[side], club ? club + 4 : 0);
    }
    notes.match = ++matches;
}

/* A test's look (RECOMP_MATCH_RECORD=1): our numbers against the game's own match record [entry+0x5f], which fill_match_record
 * writes: at +0x11f a side of 0x625 bytes each, in it at +0x8d a player of 0x49 bytes each, the staff member's id 0x1c before the number. */
static void compare_numbers(uint32_t entry)
{
    static uint32_t looked;
    uint32_t record = rd32(g_mem, entry + 0x5f);
    int same = 0, other = 0;
    if (!record || !notes.ticks || notes.ticks < looked + 110) { if (notes.ticks < looked) looked = 0; return; }
    looked = notes.ticks;
    for (int i = 0; i < 40; i++) {
        uint32_t staff = rd32(g_mem, player_at(i) + 0x69), n = record + 0x11fu + (uint32_t)(i / 20) * 0x625u + 0x8du + (uint32_t)(i % 20) * 0x49u;
        if (!staff || !notes.player[i].number || rd32(g_mem, n - 0x1c) != rd32(g_mem, staff)) continue;
        if (g_mem[n] == notes.player[i].number) same++;
        else { other++; fprintf(stderr, "recomp: match record: %s has %d, the game's record %d\n", notes.player[i].name, notes.player[i].number, g_mem[n]); }
    }
    fprintf(stderr, "recomp: match record: tick %u, %d shirt numbers as in the game's record, %d not\n", notes.ticks, same, other);
}

void match_record_step(uint32_t entry)
{
    if (!noting() || !entry || rd16(g_mem, PLAYER_SLOT)) return;
    uint32_t e = rd32(g_mem, entry + 0x57), f = e ? rd32(g_mem, e + FIXTURE) : 0;
    live = f != 0;
    if (live && (e != engine || f != fixture)) start(e, f);
    if (live && testing) compare_numbers(entry);
}

void o_006bd930(void);
void o_006d6f70(void);
void o_00801c70(void);

static void note_tick(void)
{
    int clock = (int16_t)rd16(g_mem, engine + 0x8ed0);
    if (notes.ticks && clock < 11 && clock < notes.tick[(notes.ticks - 1) % TICKS].clock) start(engine, fixture);      /* the same memory, another match; the second half goes back to 45 */
    Tick *t = &notes.tick[notes.ticks % TICKS];
    uint32_t holder = rd32(g_mem, engine + 0xf582) - engine - PLAYERS;
    t->first_event = notes.events;
    t->clock = (uint16_t)clock;
    t->end = rd16(g_mem, engine + 0x8ed4);
    t->stop = g_mem[engine + 0x8eb2];
    t->holder = holder < 40 * PLAYER_SIZE ? (int8_t)(holder / PLAYER_SIZE) : -1;
    t->ball_x = sign((int8_t)g_mem[engine + 0x8ea7], 9);
    t->ball_y = sign((int8_t)g_mem[engine + 0x8ea8], 12);
    t->goals[0] = g_mem[engine + 0xf5bd];
    t->goals[1] = g_mem[engine + 0xf5f3];
    for (int i = 0; i < 40; i++) {
        uint32_t p = player_at(i), staff;
        int x = (int8_t)g_mem[p + 0x102], y = (int8_t)g_mem[p + 0x103], place = (int8_t)g_mem[p + 0x19];
        t->cell[i] = 255;
        if (place < 0 || x < 0 || x > 8 || y < 0 || y > 11 || !(staff = rd32(g_mem, p + 0x69))) continue;
        t->cell[i] = (uint8_t)(y * 9 + x);
        notes.player[i].keeper = place == 0;
        notes.player[i].number = shirt_number(i);
        if (notes.player[i].name[0]) continue;
        uint32_t name = at(staff + 12);                       /* the common name, else the second name */
        if (!name || !g_mem[name]) name = at(staff + 8);
        copy_text(notes.player[i].name, sizeof notes.player[i].name, name);
    }
    notes.ticks++;
}

RT_WRAP(006bd930, match_record_tick)
{
    if (live && ours(cpu.ecx)) note_tick();
    o_006bd930();
}

static int8_t who(uint32_t player, uint32_t side)
{
    int p = (int8_t)player, s = (int8_t)side;
    return p < 0 || p > 19 || s < 0 || s > 1 ? -1 : (int8_t)(s * 20 + p);
}

RT_WRAP(006d6f70, match_record_event)
{
    if (live && ours(rt_arg(1))) {
        Event *v = &notes.event[notes.events++ % EVENTS];
        v->tick = notes.ticks;
        v->id = (uint16_t)rt_arg(0);
        v->who = who(rt_arg(2), rt_arg(3));
        v->other = who(rt_arg(4), rt_arg(5));
        v->ball_x = sign((int8_t)g_mem[engine + 0x8ea7], 9);
        v->ball_y = sign((int8_t)g_mem[engine + 0x8ea8], 12);
        v->goals[0] = g_mem[engine + 0xf5bd];
        v->goals[1] = g_mem[engine + 0xf5f3];
    }
    o_006d6f70();
}

/* A line reached the screen: which event it tells. The lines come in the events' order, so from the last one told on. An event
 * can have several lines. */
static void note_line(uint32_t text, uint32_t event)
{
    uint16_t id = rd16(g_mem, event) & 0x7fff;
    int8_t player = who(g_mem[event + 5], g_mem[event + 6]);
    Line *l = &notes.line[notes.lines % LINES];
    uint32_t oldest = notes.events > EVENTS ? notes.events - EVENTS : 0;
    l->event = 0;
    for (uint32_t i = told > oldest ? told - (told > 0) : oldest; i < notes.events; i++) {
        Event *v = &notes.event[i % EVENTS];
        if (v->id != id || v->who != player) continue;
        l->event = told = i + 1;
        if (id == GOAL) { v->goals[0] = g_mem[engine + 0xf5bd]; v->goals[1] = g_mem[engine + 0xf5f3]; }      /* counted after the event, before its line */
        break;
    }
    copy_text(l->text, sizeof l->text, text);
    notes.lines++;
}

RT_WRAP(00801c70, match_record_line)
{
    if (live && rd32(g_mem, cpu.esp) == SHOWN_LINE && !rd16(g_mem, PLAYER_SLOT) && ours(engine)) {
        /* In 0x6d7b00 the event is its first argument and [esp+0x34] its Match_Events; here esp is 12 lower (two arguments, the
         * return address). */
        uint32_t event = rd32(g_mem, cpu.esp + 12 + 0x262c), events = rd32(g_mem, cpu.esp + 12 + 0x34);
        if (event && events == rd32(g_mem, engine + 0x8f7a)) note_line(rt_arg(1), event);
    }
    o_00801c70();
}

void match_record_speed(unsigned speed)
{
    static unsigned last;
    if (testing && speed != last) fprintf(stderr, "recomp: match record: Commentary Speed %u\n", last = speed);
}

/* The hold: at a slow Commentary Speed the next line waits until the page's picture has played the line on the bar.
 *
 * It is the original's own extra pause between two steps, only longer. In MATCH_DAY::step_live_match 0x6b55c0 the state [entry+0x5b] has at
 * +0x109 how long the step waits after the line's start (+0x10d); it is read at 0x6b5693 and compared with the clock at 0x6b56a6, and until then the
 * step goes the way of a line that still waits (0x6b597e). Every line sets it again: 0 with the line (0x6b5711, 0x6b57b9), its own value after
 * the step (0x6b57ec..0x6b58c2). So nothing here outlives the line. While a line waits only background matches step, with numbers of their
 * own (match_numbers.c): a longer wait is what a slower Commentary Speed is, and the match stays the same.
 *
 * Only while a line is on the bar (+0 is 8, 0x6b56f3, 0x6b5799), never in a network game, HOLD_MOST from the line's start at most, and
 * the page has to ask again every HOLD_FOR: a page that stops holds nothing. */
#define HOLD_MOST 15000
#define HOLD_FOR 300.0
static double hold_until;             /* the page's clock, ms */
static int held;                      /* the pause is ours */

/* RECOMP_MATCH_HOLD=n holds one line in n of every match to the end, 1 every line (a test: the save must be the one without it, tests/smoke/match_hold_run.py). */
static int test_every(void)
{
    static int every = -1;
    if (every < 0) { const char *v = getenv("RECOMP_MATCH_HOLD"); every = v && atoi(v) > 0 ? atoi(v) : 0; }
    return every;
}

static int hold_asked(void)
{
#ifdef __EMSCRIPTEN__
    return emscripten_get_now() < hold_until;
#else
    return 0;
#endif
}

static int can_hold(void) { return !net_session_joined() && !net_session_hosting(); }

int match_hold_step(uint32_t entry)
{
    if (!entry || rd16(g_mem, PLAYER_SLOT) || !(test_every() || hold_asked() || held)) return 0;
    static int on_bar;                   /* the test's count of the lines */
    static uint32_t lines;
    uint32_t state = rd32(g_mem, entry + 0x5b);
    if (!state || g_mem[state] != 8) { held = on_bar = 0; return 0; }
    if (!on_bar) { on_bar = 1; lines++; }
    uint32_t pause = rd32(g_mem, state + 0x109);
    int want = (test_every() ? lines % test_every() == 0 : hold_asked()) && can_hold();
    if (want && !pause) { wr32(g_mem, state + 0x109, HOLD_MOST); held = 1; }
    else if (!want && held && pause == HOLD_MOST) { wr32(g_mem, state + 0x109, 0); held = 0; }
    return held;
}

#ifdef __EMSCRIPTEN__
/* The page asks for the hold, each time it draws and the picture is not at the line yet (1), or lets go at once (0). Returns whether a line can be held at all: in a network game none is. */
EMSCRIPTEN_KEEPALIVE int rt_web_match_hold(int want) { hold_until = want ? emscripten_get_now() + HOLD_FOR : 0; return can_hold(); }

/* The page: 1 notes from the next step on, 0 stops and forgets. Returns where the notes are. */
EMSCRIPTEN_KEEPALIVE uint32_t rt_web_match_record(int want)
{
    if (want != noting()) {
        engine = fixture = 0;
        live = 0;
        notes.match = notes.ticks = notes.events = notes.lines = 0;
    }
    on = want != 0;
    return (uint32_t)(uintptr_t)&notes;
}
#endif
