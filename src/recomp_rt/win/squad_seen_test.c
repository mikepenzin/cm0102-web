/* Test switch RECOMP_TEST_SQUAD_SEEN (tests/smoke/squad_page_run.py, faults F204 and F208): what the player sees and does
 * with the players in the extra slots of the squad (squad_size.c). Off by default, and then nothing here runs. A comma
 * list of:
 *   euro     three players of the extra slots and five of the 50 are registered for Europe, the others are not, and
 *            the club's registration news for the group stage comes (0x85b020)
 *   last-stage  the same with the news of the last stage, in which two registered players may be taken out (0x478ef8)
 *   numbers  the club's news that asks for the squad numbers comes (0x85aec0)
 *   full     with numbers: once the screen is open, its 50 players hold 1 to 50 and the others 77 and up
 *   none-free  with numbers: the first player on the screen of the test's save (place TOP of the list, which the screen
 *            sorts) has no number, the others hold 1 to 49, the first of the other page 50 and the next ones 77 and up
 *   watch    nothing is set up
 * With the switch set, the texts of each new screen go into the log ("screen text"), and each change of the squad numbers
 * or European squad screen: its list, the registrations and the numbers. The first human turn of a run whose club holds
 * players in extra slots starts it. */
#include "win.h"
#include "squad_size.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CLUB_SIZE 0x245u
#define CLUB_SQUAD 0xd7u
#define CLUB_MANAGER 0xcfu
#define STAFF_SIZE 0x6eu
#define STAFF_CLUB 0x39u
#define STAFF_EURO 0x6du            /* the European registration: 0 no, 1 chosen on the screen, 2 registered, 4 taken out */
#define CLUB_TABLE 0xae23b4u
#define CLUB_COUNT 0xae235cu
#define STAFF_TABLE 0xae23bcu
#define STAFF_COUNT 0xae2364u
#define SQUAD_MANAGER 0xdd7ef0u

static const char *names(void)
{
    static const char *v;
    static int read;
    if (!read) v = getenv("RECOMP_TEST_SQUAD_SEEN"), read = 1;
    return v && *v ? v : NULL;
}

static int asked(const char *what)
{
    const char *v = names();
    return v && strstr(v, what) != NULL;
}

static uint32_t call_this(uint32_t self, uint32_t fn, int n, uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, n, args);
    if (!rt_unwinding) cpu = saved;
    return r;
}

static uint32_t human_club(void)
{
    uint32_t table = rd32(g_mem, CLUB_TABLE), count = rd32(g_mem, CLUB_COUNT), staff = rd32(g_mem, STAFF_COUNT);
    for (uint32_t c = 0; c < count; c++) {
        uint32_t club = table + c * CLUB_SIZE, manager = rd32(g_mem, club + CLUB_MANAGER);
        if (manager && rt_readable(manager) && rd32(g_mem, manager) + 16u >= staff && squad_size_extra_slots(club)) return club;
    }
    return 0;
}

/* The text as a line of the log: anything but letters, figures and signs as a space. */
static void put_text(const char *s)
{
    for (; *s; s++) fputc((unsigned char)*s < 0x20 ? ' ' : *s, stderr);
}

/* ---- euro ---- */

static void euro_test(uint32_t club, uint32_t stage)
{
    uint32_t extra = squad_size_extra_slots(club), table = rd32(g_mem, STAFF_TABLE), count = rd32(g_mem, STAFF_COUNT);
    for (uint32_t s = 0; s < count; s++) g_mem[table + s * STAFF_SIZE + STAFF_EURO] = 0;
    int in = 0, out = 0;
    for (uint32_t i = 0; i < 50u && in < 5; i++) {
        uint32_t p = rd32(g_mem, club + CLUB_SQUAD + 4u * i);
        if (p && european_squad_can_register(p)) g_mem[p + STAFF_EURO] = 2, in++;
    }
    for (uint32_t k = 0; k < 25u && out < 3; k++) {
        uint32_t p = rd32(g_mem, extra + 4u * k);
        if (p && european_squad_can_register(p)) g_mem[p + STAFF_EURO] = 2, out++;
    }
    uint32_t a[3] = {club, rd32(g_mem, 0x9cf6e8u), stage};
    call_this(rd32(g_mem, SQUAD_MANAGER), 0x85b020u, 3, a);
    fprintf(stderr, "recomp: squad seen: %d of the 50 and %d of the extra slots are registered for Europe\n", in, out);
}

/* ---- The squad numbers and European squad screen ---- */

#define PLAYERS 75u

static uint32_t player_at(uint32_t club, uint32_t i)
{
    return rd32(g_mem, i < 50u ? club + CLUB_SQUAD + 4u * i : squad_size_extra_slots(club) + 4u * (i - 50u));
}

/* The club's registrations (staff +0x6d) and squad numbers (0x85a760: below 0 once submitted), at each change. */
static void club_line(uint32_t club)
{
    static uint32_t last;
    int euro[5] = {0}, extra = 0, open = 0, fixed = 0, none = 0, twice = 0, one = -1, high = -1, held[128] = {0};
    uint32_t sum = 7, who_in = 0;
    for (uint32_t i = 0; i < PLAYERS; i++) {
        uint32_t p = player_at(club, i);
        if (!p) continue;
        uint32_t who[2] = {p, club};
        int k = (int8_t)call_this(rd32(g_mem, SQUAD_MANAGER), 0x85a760u, 2, who), state = g_mem[p + STAFF_EURO] % 5u;
        if (rt_unwinding) return;
        euro[state]++;
        extra += i >= 50u && state == 2;
        if (state == 2) who_in += (rd32(g_mem, p) + 1u) * 2654435761u;      /* the same players, the same sum */
        open += k > 0, fixed += k < 0, none += !k;
        if (k && held[abs(k) & 127]++) twice++;
        if (abs(k) == 1) one = (int)rd32(g_mem, p);
        if (abs(k) == 77) high = (int)rd32(g_mem, p);
        sum += (rd32(g_mem, p) * 31u + 1u) * (uint32_t)((k + 200) * 8 + state);
    }
    if (sum == last) return;
    last = sum;
    fprintf(stderr, "recomp: squad seen: club: chosen %d, registered %d (%d in extra slots, sum %08x), taken out %d; numbers: %d open, "
            "%d submitted, %d without, %d twice; 1 has staff %d, 77 staff %d\n", euro[1], euro[2], extra, who_in, euro[4], open, fixed, none, twice, one, high);
}

static void set(uint32_t club, uint32_t staff, uint32_t n)
{
    uint32_t a[3] = {staff, club, n};
    call_this(rd32(g_mem, SQUAD_MANAGER), 0x85a850u, 3, a);
}

enum { TOP = 47 };

/* The numbers of the full page, from its list. */
static void full_page(uint32_t club, uint32_t list, int none_free)
{
    uint32_t n = 77, all[PLAYERS];
    for (uint32_t i = 0; i < PLAYERS; i++) all[i] = player_at(club, i);
    for (uint32_t i = 0; i < PLAYERS && !rt_unwinding; i++) if (all[i]) set(club, all[i], 0);
    for (uint32_t i = 0; i < 50u && !rt_unwinding; i++) {
        uint32_t p = rd32(g_mem, list + 4u * i);
        if (p) set(club, p, !none_free ? i + 1u : i == TOP ? 0 : i < TOP ? i + 1u : i);
        for (uint32_t k = 0; k < PLAYERS; k++) if (all[k] == p) all[k] = 0;
    }
    for (uint32_t i = 0; i < PLAYERS && !rt_unwinding; i++) {
        if (!all[i]) continue;
        set(club, all[i], none_free ? 50u : n++);
        none_free = 0;
    }
}

/* The screen (build 0x475520): its list in screen slot 0x11. */
static void list_line(uint32_t club)
{
    static uint32_t last, first[50];
    uint32_t channel = (uint32_t)(int32_t)(int16_t)rd16(g_mem, 0xb77c7au) * 0x300u, node = rd32(g_mem, 0xb74c32u + channel);
    if (!node || !rt_readable(node) || rd32(g_mem, node) != 0x475520u) return;
    uint32_t a[1] = {0x11}, list = call_this(0xb74450u, 0x7ff010u, 1, a), sum = 7;
    if (rt_unwinding || !list || !rt_readable(list)) return;
    static int filled;
    if (!filled++ && (asked("full") || asked("none-free"))) {
        full_page(club, list, asked("none-free"));
        if (rt_unwinding) return;
    }
    int n = 0, euro[5] = {0}, outside = 0, fresh = 0;
    for (uint32_t i = 0; i < 50u; i++) {
        uint32_t p = rd32(g_mem, list + 4u * i), known = 0;
        if (!last) first[i] = p;
        if (!p) continue;
        for (uint32_t j = 0; j < 50u; j++) known |= first[j] == p;
        fresh += !known;
        n++, euro[g_mem[p + STAFF_EURO] % 5u]++;
        sum = sum * 31u + rd32(g_mem, p) * 8u + g_mem[p + STAFF_EURO] % 5u;
    }
    if (sum == last) return;
    last = sum;
    for (uint32_t i = 0; i < PLAYERS; i++) {
        uint32_t p = player_at(club, i), in = !p;
        for (uint32_t j = 0; j < 50u && !in; j++) in = rd32(g_mem, list + 4u * j) == p;
        outside += !in;
    }
    fprintf(stderr, "recomp: squad seen: list: %d players, %d not on the first list, %d of the club not on this one; chosen %d, "
            "registered %d, taken out %d in it\n", n, fresh, outside, euro[1], euro[2], euro[4]);
}

static int done;                    /* the list has run */

/* ---- The turn and the poll ---- */

void squad_seen_turn(void)
{
    if (!names()) return;
    uint32_t club = human_club();
    if (!club) return;
    if (done) return;
    done = 1;
    if (asked("euro")) euro_test(club, 2);
    if (asked("last-stage")) euro_test(club, 3);
    if (asked("numbers") && !rt_unwinding) {
        uint32_t a[1] = {club};
        call_this(rd32(g_mem, SQUAD_MANAGER), 0x85aec0u, 1, a);
    }
}

/* The input poll: the texts of each new screen, once. */
void squad_seen_poll(void)
{
    static uint32_t last;
    if (!done) return;
    uint32_t d = rd32(g_mem, 0xb74c4cu + (uint32_t)(int32_t)(int16_t)rd16(g_mem, 0xb77c7au) * 0x300u), sum = 0;
    if (!d || !rt_readable(d)) return;
    int n = (int16_t)rd16(g_mem, d + 0x12e9a0u);
    if (n > 1200) n = 1200;
    for (int i = 0; i < n; i++)
        for (const char *s = (const char *)g_mem + d + 0xba95eu + (uint32_t)i * 0x18cu + 0x80u; *s; s++) sum = sum * 31u + (uint8_t)*s;
    if (sum != last) {
        last = sum;
        fprintf(stderr, "recomp: squad seen: screen text:");
        for (int i = 0; i < n; i++) {
            const char *s = (const char *)g_mem + d + 0xba95eu + (uint32_t)i * 0x18cu + 0x80u;
            if (*s) fputs(" | ", stderr), put_text(s);
        }
        fputc('\n', stderr);
    }
    uint32_t club = human_club();
    if (!club) return;
    club_line(club);
    if (!rt_unwinding) list_line(club);
}
