/* Pause on a minor injury (0.8.0 slice 30, issue 222; docs/research/2026-12-02-screen-extras-0.8.0.md).
 *
 * The input of the match screen 0x71a240 gets the next commentary line from 0x6b55c0 (call 0x71a4fd). For the
 * lines 0x1f56 (an injury that takes the player off) and 0x1ff5..0x1ff8 it puts the club of the line in screen
 * slot 0x15 (0x71a5e2..0x71a71a), when that club belongs to the manager of this player slot. At an input with no
 * line on screen (slot 7 is 0) and the match +0x8eb2 not 0 (0x71a9fa, a stop in play) it pauses the match and opens the
 * tactics (0x71a9e2), as the tactics button does. The runtime puts the club in slot 0x15 for a minor injury too,
 * with the original's own tests, and the rest is the original's.
 *
 * A minor injury: the engine's 0x6d0b60 finds a player of the 20 of a side with +0x1d set (injured), +0x1c 0 (he can
 * go on) and +0x19 at 0 or more (on the pitch), and clears +0x1d. It posts the line 0x1f58 for him, or no line, in three
 * of four cases when no foul caused it. The wrap reads the flags before the original clears them and draws
 * nothing. The club goes in slot 0x15 when the line 0x1f58 shows. Without a line, it goes there when the lines of that
 * step are done: no line in the step, or the next call of the engine (0x6b98c0), which runs only when no line waits.
 *
 * The game warns of only some knocks. Its injure_player 0x6d0980 (thiscall match: type, severity, player, culprit;
 * ret 0x10) records every knock with a type of 0 or more (Injury::record_match_injury 0x62be00, call at 0x6d09ed) but
 * sets +0x1d, the mark 0x6d0b60 looks for, only when the condition drops below 5000 (0x6d0aa1) or stays under
 * attribute*25+7100 (0x6d0b02); a heavier knock that leaves him on (0x6d0ae1) and every lighter one have no mark and no
 * line. The levels knocks_20 and every_knock wrap 0x6d0980 and treat such a knock as the game's own (wait for the side),
 * when the original applied it (it can drop one, review C65; injury_knock.c):
 * knocks_20 a severity of 20 and up, every_knock any. A knock that takes him off (+0x1c set) is the original's pause
 * (line 0x1f56). Only the human manager's side pauses (own).
 *
 * A step of the match engine, a random number and an event do not change. Option pause_minor_injury, off by
 * default: off, on (the game's warnings), knocks_20, every_knock. */
#include "win.h"
#include "options.h"
#include "injury_knock.h"

#include <stdio.h>
#include <string.h>

extern const uint32_t rt_site_match_line;

#define SCREENS 0xb74450u        /* the screen stack */
#define SET_SLOT 0x7ff270u       /* thiscall on SCREENS (slot, value, copy) */
#define MANAGER_SLOT 0x7fffa0u   /* thiscall on SCREENS (manager): the player slot in ax */
#define HUMAN_CLUB 0x600a50u     /* cdecl (club, 0, 1, 0, 0) */
#define CLUB_MANAGER 0x53ca90u   /* cdecl (club) */
#define PLAYER_SLOT 0xb77c7au
#define MINOR_INJURY 0x1f58
#define PAUSE_CLUB 0x15u         /* the screen slot: the club whose tactics open next */

static uint32_t call_this(uint32_t fn, uint32_t self, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, n, args);
    cpu = saved;
    return r;
}

static uint32_t call_cdecl(uint32_t fn, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    uint32_t r = rt_callback(fn, n, args);
    cpu = saved;
    return r;
}

#define PLAYERS 0x4796u          /* match: two sides of 0x22d8 bytes, 20 players of 0x1be bytes each */
#define FIXTURE 0x4792u          /* match: the fixture */
#define CLOCK 0x8ed0u            /* match: s16, rises through the match */
#define WATCHED 16

/* The matches that a match screen shows: the injuries that wait for a pause, per side; due: their lines are done. */
static struct { uint32_t match, fixture; int clock, wait[2], due[2]; } watched[WATCHED];
static int newest;

void o_006d0b60(void);
void o_006b98c0(void);
void o_006d0980(void);

/* The level of the option: PAUSE_INJURY_OFF (0) to PAUSE_INJURY_EVERY_KNOCK. */
static int level(void) { return options_enum(OPT_PAUSE_MINOR_INJURY); }

static int watched_at(uint32_t match)
{
    for (int i = 0; i < WATCHED; i++)
        if (match && watched[i].match == match) return i;
    return -1;
}

/* The entry of a match, a new one when the match, its fixture or its clock is of another match. */
static int watch(uint32_t match)
{
    uint32_t fixture = rd32(g_mem, match + FIXTURE);
    int clock = (int16_t)rd16(g_mem, match + CLOCK), i = watched_at(match);
    if (i < 0) i = newest = (newest + 1) % WATCHED;
    if (watched[i].match != match || watched[i].fixture != fixture || clock < watched[i].clock) {
        memset(&watched[i], 0, sizeof watched[i]);
        watched[i].match = match, watched[i].fixture = fixture;
    }
    watched[i].clock = clock;
    return i;
}

/* The injured players of a step of the engine, thiscall (match). */
RT_WRAP(006d0b60, engine_injured)
{
    uint32_t match = cpu.ecx;
    int i = level() >= PAUSE_INJURY_GAME ? watched_at(match) : -1;
    for (uint32_t side = 0; i >= 0 && side < 2; side++)
        for (uint32_t k = 0; k < 20; k++) {
            uint32_t p = match + PLAYERS + side * 0x22d8u + k * 0x1beu;
            if ((int8_t)rd8(g_mem, p + 0x19) < 0 || !rd8(g_mem, p + 0x1d) || rd8(g_mem, p + 0x1c)) continue;
            watched[i].wait[side] = 1;
            watched[i].due[side] = 0;
        }
    o_006d0b60();
}

/* Injury::record_match_injury 0x62be00: the original applied a knock (0x6d09ed). Counted only; nothing changes. */
static unsigned records;
void o_0062be00(void);
RT_WRAP(0062be00, knock_recorded)
{
    records++;
    o_0062be00();
}

/* A knock, thiscall (match: type, severity, player, culprit; ret 0x10): read before the original takes its arguments.
 * It pauses only when the original applied it (injury_knock.c). */
RT_WRAP(006d0980, engine_knock)
{
    uint32_t match = cpu.ecx, player = rt_arg(2);
    int type = (int8_t)rt_arg(0), severity = (int8_t)rt_arg(1), lv = level();
    int i = lv >= PAUSE_INJURY_KNOCKS_20 ? watched_at(match) : -1;
    unsigned before = records;
    o_006d0980();
    uint32_t off = player - match - PLAYERS;
    if (i < 0 || off >= 2 * 0x22d8u || (off % 0x22d8u) % 0x1beu) return;
    if (!injury_knock_pauses(lv, type, severity, records != before, (int8_t)rd8(g_mem, player + 0x19) >= 0,
                             rd8(g_mem, player + 0x1c)))
        return;
    uint32_t side = off / 0x22d8u;
    watched[i].wait[side] = 1;
    watched[i].due[side] = 0;
}

/* The steps of the engine, thiscall (match, count): for a watched match, no line waits. */
RT_WRAP(006b98c0, engine_steps)
{
    int i = watched_at(cpu.ecx);
    if (i >= 0)
        for (int side = 0; side < 2; side++) watched[i].due[side] = watched[i].wait[side];
    o_006b98c0();
}

/* The commentary step wrap (commentary.c), before: the human game record of the match screen's call, else 0. */
uint32_t injury_pause_before(void)
{
    if (rd32(g_mem, cpu.esp) != rt_site_match_line || level() < PAUSE_INJURY_GAME) return 0;
    uint32_t record = rt_arg(0), match = record ? rd32(g_mem, record + 0x57) : 0;
    if (!match) return 0;
    watch(match);
    return record;
}

/* 1 when the club belongs to the manager of this player slot (0x71a622..0x71a655). */
static int own(uint32_t club)
{
    if (!club) return 0;
    uint32_t h[5] = {club, 0, 1, 0, 0};
    if (!call_cdecl(HUMAN_CLUB, 5, h)) return 0;
    uint32_t m[1] = {call_cdecl(CLUB_MANAGER, 1, h)};
    return (int16_t)call_this(MANAGER_SLOT, SCREENS, 1, m) == (int16_t)rd16(g_mem, PLAYER_SLOT);
}

/* After the step, eax not 0 when it gave something: record +0x5b the shown step (+0 flags: 8 a line, 0x40 the end;
 * +1 the event: s16 id, +6 the side), +0x57 the match (+0x4792 the fixture: +0x1c, +0x20 the clubs). */
void injury_pause_after(uint32_t record)
{
    if (!record || rt_unwinding) return;
    uint32_t step = rd32(g_mem, record + 0x5b), match = rd32(g_mem, record + 0x57);
    if (!step || !match) return;
    int i = watched_at(match);
    uint32_t fixture = rd32(g_mem, match + FIXTURE), flags = rd8(g_mem, step);
    if (i < 0 || !fixture || (flags & 0x40)) return;
    uint32_t event = (flags & 8) ? rd32(g_mem, step + 1) : 0;
    for (uint32_t side = 0; side < 2; side++) {
        int line = cpu.eax && event && rd16(g_mem, event) == MINOR_INJURY && rd8(g_mem, event + 6) == side;
        int silent = watched[i].wait[side] && (watched[i].due[side] || !event);
        if (!line && !silent) continue;
        uint32_t club = rd32(g_mem, fixture + 0x1c + 4 * side);
        if (!own(club)) continue;
        watched[i].wait[side] = watched[i].due[side] = 0;
        fprintf(stderr, "recomp: injury pause: %s, minute clock %d, your tactics at the next stop in play\n",
                line ? "the game's knock warning" : "a knock", (int16_t)rd16(g_mem, match + CLOCK));
        uint32_t s[3] = {PAUSE_CLUB, club, 0};
        call_this(SET_SLOT, SCREENS, 3, s);
        return;
    }
}
