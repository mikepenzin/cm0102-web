/* Test switch RECOMP_TEST_SQUAD_SEEN (tests/smoke/squad_page_run.py, faults F204 and F208; tests/smoke/squad_seen_run.py,
 * F203 to F207): what the player sees and does with the players in the extra slots of the squad (squad_size.c). Off by
 * default, and then nothing here runs. A comma list of:
 *   euro     three players of the extra slots and five of the 50 are registered for Europe, the others are not, and
 *            the club's registration news for the group stage comes (0x85b020)
 *   last-stage  the same with the news of the last stage, in which two registered players may be taken out (0x478ef8)
 *   numbers  the club's news that asks for the squad numbers comes (0x85aec0)
 *   missing  once the club's screen is open, an injured player of the 50 changes places with a fit one of the extra
 *            slots; the Next Match tab must list him (the log has the texts of the screens). "stay" as well: he stays,
 *            and the game is the same up to there
 *   limits   the foreign player limits of Japan and Portugal, with the last foreign player they allow in an extra slot
 *   offers   a player with an open offer in an extra slot and one in the 50, when the manager leaves (0x8c4950)
 *   budget   the transfer budget with the transfer listed players counted, for a listed player in the 50 and the same
 *            one in an extra slot
 *   first-number  the number of an outfield player when the one he gets first is held in an extra slot and 1 is free: when
 *            he signs (0x85a470) and from Auto (0x859fe0)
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
#define STAFF_VALUE 0x52u           /* the asking price (0x598877) */
#define STAFF_EURO 0x6du            /* the European registration: 0 no, 1 chosen on the screen, 2 registered, 4 taken out */
#define CLUB_TABLE 0xae23b4u
#define CLUB_COUNT 0xae235cu
#define STAFF_TABLE 0xae23bcu
#define STAFF_COUNT 0xae2364u
#define STAFF_ROWS 0xae2d0cu
#define CONTRACTS 0xae1050u
#define GAME_DATE 0xae2c90u
#define SQUAD_MANAGER 0xdd7ef0u
#define TRANSFERS 0xde1f54u
#define FINANCES 0xae2a38u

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

static int number(uint32_t club, uint32_t staff)
{
    uint32_t a[2] = {staff, club};
    return (int8_t)call_this(rd32(g_mem, SQUAD_MANAGER), 0x85a760u, 2, a);
}

/* Every player gets a submitted number of his own, and 1 and 43 stay free; then p has none. */
static void numbers_without(uint32_t club, uint32_t p)
{
    for (uint32_t i = 0; i < PLAYERS && !rt_unwinding; i++) {
        uint32_t staff = player_at(club, i);
        if (staff) set(club, staff, 0u - (2u + i + (i > 40u)));
    }
    if (!rt_unwinding) set(club, p, 0);
}

/* What he gets, by his signing (0x85a470) or when the club's numbers are given out and those held
 * stay (0x859fe0 with 1), with the number `held` in an extra slot. */
static int gets(uint32_t club, uint32_t p, uint32_t other, int held, int from_auto)
{
    uint32_t a[2] = {club, from_auto ? 1u : p};
    numbers_without(club, p);
    if (held) set(club, other, 0u - (uint32_t)held);
    if (!rt_unwinding) call_this(rd32(g_mem, SQUAD_MANAGER), from_auto ? 0x859fe0u : 0x85a470u, 2, a);
    return rt_unwinding ? 0 : number(club, p);
}

static void first_number_test(uint32_t club)
{
    uint32_t p = 0, other = 0, outside = 0;
    int open = 0;
    for (uint32_t i = 50; i < PLAYERS && !other; i++) other = player_at(club, i);
    /* Auto submits the numbers of the first team at once (0x85a359); the others' stay open, and only an open number
     * gives way to a submitted one. */
    for (uint32_t i = 0; i < 50u && other && open <= 0 && !rt_unwinding; i++) {
        uint32_t staff = player_at(club, i), data = staff ? rd32(g_mem, staff + 0x61u) : 0;
        if (!data || (int8_t)g_mem[data + 0xfu] >= 0xf) continue;                      /* 0x85a556: a goalkeeper */
        p = staff, open = gets(club, p, other, 0, 1);
    }
    /* Auto works on the first page's 50, and the screen's second page may be in place now: the one outside is he whose
     * submitted number it did not open. */
    for (uint32_t i = 0; i < PLAYERS && !outside && !rt_unwinding; i++) {
        uint32_t staff = player_at(club, i);
        if (staff && number(club, staff) < 0) outside = staff;
    }
    if (open <= 0 || !outside || rt_unwinding) return;
    int then = gets(club, p, outside, open, 1);
    int first = gets(club, p, other, 0, 0);
    int second = rt_unwinding ? 0 : gets(club, p, other, abs(first), 0);
    fprintf(stderr, "recomp: squad seen: an outfield player's first number %d when he signs, with that one held in an extra slot %d; "
            "from Auto %d, then %d\n", abs(first), abs(second), open, abs(then));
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

/* ---- limits ---- */

#define IS_FOREIGN 0x53d980u        /* cdecl (staff, nation, 1) */
#define IS_EU 0x53d740u             /* cdecl (staff, club's nation or 0) */

static int counts(uint32_t p, uint32_t nation, int portugal)
{
    uint32_t a[3] = {p, nation, 1}, b[2] = {p, 0};
    if (!rd32(g_mem, p + 0x61u) || !rd32(g_mem, p + 0x1au) || !(rt_callback(IS_FOREIGN, 3, a) & 0xffu)) return 0;
    return !portugal || !rt_callback(IS_EU, 2, b);
}

static uint32_t nation_of(const char *name, uint32_t *index)
{
    uint32_t table = rd32(g_mem, 0xae23a8u), count = rd32(g_mem, 0xae2350u);
    for (uint32_t i = 0; i < count; i++)
        if (!strcmp((const char *)g_mem + table + i * 290u + 4u, name)) {
            *index = i;
            return table + i * 290u;
        }
    return 0;
}

/* The club's squad is for a moment only foreign players: as many as the limit allows with one more signing, in the 50. The
 * country's rules (made by its own constructor, no window) are asked for that signing, through can_sign_player and
 * can_make_offer: first so, then with one more foreign player in the 50, then with him in an extra slot. They must refuse
 * the last two, for the limit. */
static void limit_test(uint32_t club, const char *name, uint32_t make, uint32_t sign, uint32_t offer, int cap, int reason)
{
    Cpu saved = cpu;
    uint32_t extra = squad_size_extra_slots(club), index = 0, nation = nation_of(name, &index), found[8] = {0};
    uint32_t table = rd32(g_mem, STAFF_TABLE), count = rd32(g_mem, STAFF_COUNT), rules = win_static_alloc(0x40);
    uint32_t bid = win_static_alloc(0x80), why = win_static_alloc(4), keep_nation = rd32(g_mem, club + 0x53u);
    int n = 0;
    uint8_t keep[200], keep_extra[100];
    if (!nation) {
        fprintf(stderr, "recomp: squad seen: no nation %s\n", name);
        return;
    }
    for (uint32_t s = 0; s + 16u < count && n < cap + 1 && !rt_unwinding; s++) {
        uint32_t p = table + s * STAFF_SIZE;
        if (rd32(g_mem, p + STAFF_CLUB) != club && counts(p, nation, reason == 0x15)) found[n++] = p;
        cpu = saved;
    }
    uint32_t a[5] = {0, index, 0xffffffffu, 0, 0};
    memset(g_mem + rules, 0, 0x40);
    call_this(rules, make, 5, a);
    if (rt_unwinding) return;
    g_mem[rules + 8u] = 0;                              /* no window: always open (0x8e8e84) */
    memcpy(keep, g_mem + club + CLUB_SQUAD, sizeof keep);
    memcpy(keep_extra, g_mem + extra, sizeof keep_extra);
    memset(g_mem + club + CLUB_SQUAD, 0, sizeof keep);
    memset(g_mem + extra, 0, sizeof keep_extra);
    memset(g_mem + bid, 0, 0x80);
    wr32(g_mem, club + 0x53u, nation);
    wr32(g_mem, bid + 8u, rd32(g_mem, club));
    wr32(g_mem, bid + 0xcu, rd32(g_mem, found[0]));
    for (int i = 1; i < cap; i++) wr32(g_mem, club + CLUB_SQUAD + 4u * (uint32_t)i, found[i]);
    int got[6];
    for (int run = 0; run < 6 && !rt_unwinding; run++) {
        if (run == 2) wr32(g_mem, club + CLUB_SQUAD + 196u, found[cap]);
        if (run == 4) wr32(g_mem, club + CLUB_SQUAD + 196u, 0), wr32(g_mem, extra + 8u, found[cap]);
        uint32_t s[5] = {club, found[0], 0, GAME_DATE, why}, o[4] = {bid, club, GAME_DATE, why};
        wr32(g_mem, why, 0);
        if (run & 1) call_this(rules, offer, 4, o);
        else call_this(rules, sign, 5, s);
        got[run] = rd16(g_mem, why);
    }
    memcpy(g_mem + club + CLUB_SQUAD, keep, sizeof keep);
    memcpy(g_mem + extra, keep_extra, sizeof keep_extra);
    wr32(g_mem, club + 0x53u, keep_nation);
    if (rt_unwinding) return;
    cpu = saved;
    fprintf(stderr, "recomp: squad seen: %s: a signing and an offer at the limit of %d foreign players: codes %x %x; with one "
            "more in the 50 %x %x; in an extra slot %x %x (the limit is %x)\n", name, cap, got[0], got[1], got[2], got[3], got[4],
            got[5], reason);
}

/* ---- offers ---- */

/* The player's offers that are open, as TRANSFER_MANAGER 0x8c5cf0 takes them (not ended, 0x8c5d94), with no list. */
static uint32_t open_offers(uint32_t staff)
{
    uint32_t a[3] = {staff, 0, 0};
    return call_this(rd32(g_mem, TRANSFERS), 0x8c5cf0u, 3, a);
}

/* Two players of other clubs with an open offer stand in the club's squad for the moment that the manager leaves, one in
 * the 50 and one in an extra slot: the offers for both must end. */
static void offers_test(uint32_t club)
{
    uint32_t extra = squad_size_extra_slots(club), man = rd32(g_mem, TRANSFERS), table = rd32(g_mem, STAFF_TABLE);
    uint32_t offers = rd32(g_mem, man), count = rd32(g_mem, man + 4u), p[2] = {0, 0}, before[2], after[2];
    int n = 0;
    for (uint32_t i = 0; i < count && n < 2; i++) {
        uint32_t o = rd32(g_mem, offers + 4u * i);
        if (!o || rd32(g_mem, o + 8u) == rd32(g_mem, club) || g_mem[o + 0x2fu] || g_mem[o + 0x2cu] == 0x13u) continue;
        uint32_t staff = table + rd32(g_mem, o + 0xcu) * STAFF_SIZE;
        if ((n && staff == p[0]) || !(before[n] = open_offers(staff))) continue;
        if (rt_unwinding) return;
        p[n++] = staff;
    }
    if (n < 2) {
        fprintf(stderr, "recomp: squad seen: %d players with an open offer of %u offers\n", n, count);
        return;
    }
    uint32_t in = club + CLUB_SQUAD + 4u * 20u, out = extra + 8u, was_in = rd32(g_mem, in), was_out = rd32(g_mem, out);
    uint32_t a[1] = {club};
    wr32(g_mem, in, p[0]);
    wr32(g_mem, out, p[1]);
    call_this(man, 0x8c4950u, 1, a);
    if (rt_unwinding) return;
    wr32(g_mem, in, was_in);
    wr32(g_mem, out, was_out);
    for (int i = 0; i < 2; i++) after[i] = open_offers(p[i]);
    fprintf(stderr, "recomp: squad seen: the manager leaves: open offers of a player in the 50 %d, then %d; in an extra slot %d, "
            "then %d\n", before[0] != 0, after[0] != 0, before[1] != 0, after[1] != 0);
}

/* ---- budget ---- */

static long long budget(uint32_t club, int listed)
{
    uint32_t one[1] = {club}, fin = call_this(rd32(g_mem, FINANCES), 0x5a0590u, 1, one);
    if (rt_unwinding || !fin) return 0;
    uint32_t a[5] = {0, (uint32_t)listed, 0, 1, 0};
    Cpu saved = cpu;
    cpu.ecx = fin;
    uint32_t lo = rt_callback(0x598800u, 5, a);
    long long v = (int32_t)lo;
    if (!rt_unwinding) cpu = saved;
    return v;
}

static void budget_test(uint32_t club)
{
    uint32_t extra = squad_size_extra_slots(club), rows = rd32(g_mem, STAFF_ROWS), table = rd32(g_mem, rd32(g_mem, CONTRACTS));
    uint32_t to = 0, slot = club + CLUB_SQUAD + 4u * 20u;
    for (uint32_t k = 0; k < 25u && !to; k++) {
        uint32_t p = rd32(g_mem, extra + 4u * k);
        if (p && rd32(g_mem, p + STAFF_CLUB) == club) to = extra + 4u * k;
    }
    if (!to) return;
    uint32_t p = rd32(g_mem, to), other = rd32(g_mem, slot);
    int32_t c = (int32_t)rd32(g_mem, rows + rd32(g_mem, p) * 79u);
    if (c < 0) return;
    uint32_t flags = table + (uint32_t)c * 0x50u + 0x4eu, value = rd32(g_mem, p + STAFF_VALUE);
    uint8_t old = g_mem[flags];
    long long none = budget(club, 1), shown = budget(club, 0);
    g_mem[flags] = old | 1u;
    wr32(g_mem, p + STAFF_VALUE, 10000000);
    long long out = budget(club, 1), shown_out = budget(club, 0);
    wr32(g_mem, slot, p), wr32(g_mem, to, other);
    long long in = budget(club, 1);
    wr32(g_mem, slot, other), wr32(g_mem, to, p);
    wr32(g_mem, p + STAFF_VALUE, value);
    g_mem[flags] = old;
    fprintf(stderr, "recomp: squad seen: budget with the listed players %lld; with one of 10000000 in the 50 %lld, in an extra slot "
            "%lld; the budget of Finances %lld, %lld\n", none, in, out, shown, shown_out);
}

/* ---- missing ---- */

static int injured(uint32_t staff)
{
    uint32_t a[1] = {staff};
    return staff && rd32(g_mem, staff + 0x61u) && (call_this(rd32(g_mem, 0xb63d28u), 0x62c400u, 1, a) & 0xffu) == 2;
}

static void missing_test(uint32_t club)
{
    uint32_t extra = squad_size_extra_slots(club), hurt = 0, fit = 0;
    for (uint32_t i = 0; i < 50u && !hurt && !rt_unwinding; i++) {
        uint32_t at = club + CLUB_SQUAD + 4u * i;
        if (injured(rd32(g_mem, at))) hurt = at;
    }
    for (uint32_t k = 0; k < 25u && !fit && !rt_unwinding; k++)
        if (rd32(g_mem, extra + 4u * k) && !injured(rd32(g_mem, extra + 4u * k))) fit = extra + 4u * k;
    if (rt_unwinding) return;
    fprintf(stderr, "recomp: squad seen: an injured player in the 50: %d, moved into an extra slot: %d\n", hurt != 0,
            hurt && fit && !asked("stay"));
    if (!hurt || !fit || asked("stay")) return;
    uint32_t p = rd32(g_mem, hurt);
    wr32(g_mem, hurt, rd32(g_mem, fit));
    wr32(g_mem, fit, p);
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
    if (asked("limits")) {
        limit_test(club, "Japan", 0x666bd0u, 0x666d40u, 0x666e20u, 5, 0x11);
        if (!rt_unwinding) limit_test(club, "Portugal", 0x7d3d80u, 0x7d3ef0u, 0x7d4040u, 4, 0x15);
    }
    if (asked("budget") && !rt_unwinding) budget_test(club);
    if (asked("offers") && !rt_unwinding) offers_test(club);
    if (asked("first-number") && !rt_unwinding) first_number_test(club);
    if (asked("euro") && !rt_unwinding) euro_test(club, 2);
    if (asked("last-stage") && !rt_unwinding) euro_test(club, 3);
    if (asked("numbers") && !rt_unwinding) {
        uint32_t a[1] = {club};
        call_this(rd32(g_mem, SQUAD_MANAGER), 0x85aec0u, 1, a);
    }
}

/* The input poll: the texts of each new screen, once. */
void squad_seen_poll(void)
{
    static uint32_t last;
    static int moved;
    int club_screen = 0;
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
            club_screen |= !strcmp(s, "Next Match");
        }
        fputc('\n', stderr);
    }
    uint32_t club = human_club();
    if (!club) return;
    if (club_screen && !moved && asked("missing")) {
        Cpu saved = cpu;
        moved = 1;
        missing_test(club);
        if (rt_unwinding) return;
        cpu = saved;
    }
    club_line(club);
    if (!rt_unwinding) list_line(club);
}
