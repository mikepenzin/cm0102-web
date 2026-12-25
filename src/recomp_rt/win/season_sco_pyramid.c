/* The Scottish pyramid play-off in the game (season_sco_pyramid.h; decisions Q284 and Q337 of
 * docs/specs/2026-10-16-seasons-0.6.0-spec.md). The research and the reading of the original:
 * docs/research/2026-12-23-scottish-pyramid-play-off.md.
 *
 * Real life (SPFL rules, C34 and annex 6; the rules rows sco-109 to sco-213): from 2014/15 on the Highland League champion
 * meets the Lowland League champion over two legs, and the winner meets the club in 42nd place, League Two's 10th, over
 * two legs, the 10th at home in the second. No away goals; extra time and penalties. The loser of the last tie plays
 * outside the league the next season. 2019/20 had none. The game holds neither league, so two Scottish clubs with no
 * division play for them (season_sco_pyramid_plan.c picks them).
 *
 * How. League Two (ScoThird, vtable 0x96f770, set_up_rules 0x7f4f20) is a plain league, and its one stage of a
 * season is the play-off with League One (season_playoffs.c, cross_rules and build_cross). With this play-off a season
 * has two stages, both made on the same day, so they are played side by side as in real life: stage 0 the play-off with
 * League One, stage 1 a Cup_Stage of two rounds of one tie (3 clubs: 2 in round 1, 1 new in round 2; the round table as
 * build_tie_ladder's). League::update_for_date 0x6847c0 updates every stage up to +0x30 each day (0x6848e5..0x684901) and
 * closes the season when all are complete (0x6849aa..0x6849e3); start_new_season 0x7f4fb0 frees them (0x7f4fec..0x7f500c),
 * and the save holds them (0x6891c0). The place +0xc0 gives the 10th the row status 2, so the table shows it.
 *
 * The end. A result of stage 1 never reaches the original's handlers: the English one (0x576c50) would give the winner
 * status 0, a promotion to League One when the 10th wins. The loser's row gets status 3 when it is the 10th. At the season
 * change, after the chain moved the clubs of League One and League Two (0x689c80), the two clubs change places by the
 * original's own functions: League::relegate_club_to_division 0x6831a0 and League::move_club_to_division 0x6830b0. The
 * first takes a person from the job when the club's new division is not played (0x6831c2..0x6831f9: human_manager_is_human_club
 * 0x600a50, then MANAGER_MANAGER::remove_club_manager 0x69b790), which is what the original does with a person's club that
 * drops out of the English Conference. The person goes on without a club and can take another job.
 *
 * Only in a game with GAME_MARK_SCO_PYRAMID: a new game with changing rules on. A game made before goes on without it.
 * Test switch: RECOMP_TEST_SCO_PYRAMID=out or stay makes the 10th lose or win on paper at the season change; =human has a
 * person's club of League Two play it in place of the 10th, and lose. */
#include "win.h"
#include "season_english.h"
#include "game_marks.h"
#include "season.h"
#include "season_change.h"
#include "season_playoffs.h"
#include "season_league.h"
#include "season_rules.h"
#include "season_sco_pyramid.h"
#include "season_sco_pyramid_plan.h"
#include "season_sizes.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define F_RANDOM 0x0090cfc0u            /* utils_random, cdecl (range) */
#define F_NEW 0x00944cf1u               /* operator new, cdecl (size) */
#define F_CUP_STAGE 0x00522e00u         /* Cup_Stage::Cup_Stage, thiscall, 15 arguments */
#define F_SET_UP_ROUND 0x0051c800u      /* Cup::set_up_round, thiscall (round) */
#define F_MOVE_UP 0x006830b0u           /* League::move_club_to_division, thiscall (club, record, vacancy) */
#define F_MOVE_DOWN 0x006831a0u         /* League::relegate_club_to_division, thiscall (club, record, 1) */

#define GAME_DATE 0x00ae2c90u
#define COMP_OBJECTS 0x00adadfcu
#define COMP_SLOTS 0x00adadf8u
#define COMP_RECORD 4u
#define COMP_STAGES 0xcu
#define COMP_STAGE_COUNT 0x2cu
#define COMP_STAGE_NOW 0x30u
#define COMP_CLUBS 0x3eu
#define COMP_YEAR 0x40u
#define COMP_TABLE 0xb1u
#define DOWN_PLAYOFF 0xc0u
#define ROW_SIZE 0x3bu
#define ROW_STATUS 0x37u
#define ST_PLAYOFF_DOWN 2
#define ST_DOWN 3
#define CUP_ROUND_COUNT 0x3cu
#define CUP_LIST 0xa7u                  /* 6 bytes an entry: +0 the club, +5 its fate (1 the winner) */
#define CUP_TIES 0xadu                  /* a block a round, 0x35 bytes a tie */
#define CUP_COMPLETE 0xb1u
#define CUP_STAGE_VTABLE 0x00969468u
#define ROUND_SIZE 0x68u
#define CLUB_NAME 4u
#define CLUB_DIVISION 0x57u
#define CLUB_REPUTATION 0x80u
#define CLUB_SQUAD 0xd7u                /* 50 staff pointers */
#define STAGE 1                         /* this play-off's place among the stages */
#define CLUBS 3
#define ROUNDS 2
#define FREE_MAX 1024                   /* Scottish clubs with no division: at most 220 in the databases of 2001 to 2026 */

static int readable(uint32_t p) { return rt_readable(p); }

static uint32_t call(uint32_t fn, uint32_t self, int nargs, const uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, nargs, args);
    if (!rt_unwinding) cpu = saved;
    return r;
}

static const char *name_of(uint32_t club) { return readable(club) ? season_english(club + CLUB_NAME) : "?"; }
static int edition(uint32_t league) { return (int16_t)rd16(g_mem, league + COMP_YEAR); }

static int is_third(uint32_t league)
{
    return readable(league) && !strcmp(season_change_file(league), "sco_third");
}

void season_sco_pyramid_created(void)
{
    if (!game_mark(GAME_MARK_SCO_PYRAMID)) return;
    uint32_t objects = rd32(g_mem, COMP_OBJECTS);
    int slots = (int32_t)rd32(g_mem, COMP_SLOTS);
    for (int i = 0; readable(objects) && i < slots; i++)
        if (is_third(rd32(g_mem, objects + 4u * (uint32_t)i))) return;
    game_marks_drop(GAME_MARK_SCO_PYRAMID);
}

/* A row's place in the table is not the club's place in the league: the table screen sorts the rows in place for its Home
 * and Away views (0x491e4c writes the view to +0xad, 0x491e52 calls the sort 0x6827d0), and only the next match day of a
 * league that is not complete sorts them back (0x68492e, 0x68493c). So the 10th is found by the status byte that
 * League::update_positions_and_status 0x684cd0 gave its row (2, the place of +0xc0), and a club's row by the club. */
static uint32_t row_where(uint32_t league, uint32_t club, int status)
{
    uint32_t table = rd32(g_mem, league + COMP_TABLE);
    int n = (int16_t)rd16(g_mem, league + COMP_CLUBS);
    for (int i = 0; readable(table) && i < n && i < 64; i++) {
        uint32_t row = table + (uint32_t)i * ROW_SIZE;
        if (club ? rd32(g_mem, row) == club : g_mem[row + ROW_STATUS] == status) return row;
    }
    return 0;
}

int season_sco_pyramid_season(uint32_t league, int season)
{
    if (!game_mark(GAME_MARK_SCO_PYRAMID) || !season_changing_rules() || season < SCO_PYRAMID_FIRST || !is_third(league))
        return 0;
    const SeasonRule *row = season_rules_row_of("sco_third", season);   /* after the table: its last row (Q248) */
    const SeasonLeagueRule *r = season_league_rule("sco_third", row ? row->season : season);
    return r && r->po_down == 1;        /* 0 in 2019/20 */
}

int season_sco_pyramid_marked(uint32_t league)
{
    return is_third(league) && (int32_t)rd32(g_mem, league + COMP_STAGE_COUNT) == SCO_PYRAMID_STAGES;
}

int season_sco_pyramid_rules(uint32_t league, int season)
{
    if (!season_sco_pyramid_season(league, season)) return 1;
    g_mem[league + DOWN_PLAYOFF] = 1;
    fprintf(stderr, "recomp: sco pyramid: %d: the last club of League Two plays the winner of two clubs with no division\n",
            season);
    return 1;
}

/* The season's second stage, once the play-off with League One is stage 0. Until then the count stays 1: a save of the
 * season goes on in an engine without this play-off (its season_playoffs.c builds the play-off with League One only at a
 * count of 1, and with 2 the league never ended). A new array, as season_uk_po.c: the old one stays in the heap (4 bytes),
 * because the class can read it once more. */
static int second_stage(uint32_t league)
{
    uint32_t old = rd32(g_mem, league + COMP_STAGES), arr = season_sizes_game_malloc(4u * SCO_PYRAMID_STAGES);
    if (!arr || !readable(old)) return 0;
    wr32(g_mem, arr, rd32(g_mem, old));
    wr32(g_mem, arr + 4u * STAGE, 0);
    wr32(g_mem, league + COMP_STAGES, arr);
    wr32(g_mem, league + COMP_STAGE_COUNT, SCO_PYRAMID_STAGES);
    return 1;
}

/* ---- The stage ---- */

static int game_draw(int n)
{
    uint32_t a[1] = {(uint32_t)n};
    int k = n > 0 && !rt_unwinding ? (int)call(F_RANDOM, 0, 1, a) : 0;
    return k >= 0 && k < n ? k : 0;
}

/* The two clubs of the first tie, or one, or none (season_sco_pyramid_plan.h). */
static int pick(uint32_t league, uint32_t out[2])
{
    uint32_t club[FREE_MAX];
    static ScoPyramidClub c[FREE_MAX];
    static char name[FREE_MAX][52];
    int n = season_sizes_free_clubs(rd32(g_mem, league + COMP_RECORD), club, FREE_MAX), at[2];
    if (rt_unwinding) return 0;
    if (n > FREE_MAX) n = FREE_MAX;
    for (int i = 0; i < n; i++) {
        snprintf(name[i], sizeof name[i], "%.51s", name_of(club[i]));
        c[i].name = name[i];
        c[i].reputation = (int16_t)rd16(g_mem, club[i] + CLUB_REPUTATION);
        c[i].players = 0;
        for (uint32_t k = 0; k < 50; k++) c[i].players += rd32(g_mem, club[i] + CLUB_SQUAD + 4u * k) != 0;
    }
    int k = sco_pyramid_pick(c, n, game_draw, at);
    for (int i = 0; i < k; i++) out[i] = club[at[i]];
    return rt_unwinding ? 0 : k;
}

/* One stage of k clubs outside the league (2, or 1 that goes straight to the final) and the 10th. */
static uint32_t make_stage(uint32_t league, const uint32_t *out, int k, uint32_t tenth)
{
    int rounds = k == 2 ? ROUNDS : 1, day = (int16_t)rd16(g_mem, GAME_DATE), y = (int16_t)rd16(g_mem, GAME_DATE + 2);
    uint32_t year = (uint32_t)edition(league), table = season_sizes_game_malloc(ROUND_SIZE * (uint32_t)rounds);
    if (!table) return 0;
    memset(g_mem + table, 0, ROUND_SIZE * (size_t)rounds);
    ScoPyramidDays d;
    sco_pyramid_days(sco_pyramid_weekday(day, y), &d);
    for (int r = 0; r < rounds && !rt_unwinding; r++) {
        /* A round of one tie over two legs with fixed sides, as season_po_shapes.c makes its rounds: the ids of a
         * semi-final and a final, +0xd 0x200 the sides as the list and season_sco_pyramid_draw_round set them, +0xf 7 in
         * the second leg extra time and penalties (3) and no away goals (4, read at 0x51f751). */
        uint32_t t = table + ROUND_SIZE * (uint32_t)r;
        int last = r == rounds - 1, at = last ? 1 : 0;
        wr16(g_mem, t + 0x07, last ? 150 : 130);
        wr16(g_mem, t + 0x09, (uint16_t)r);
        wr16(g_mem, t + 0x0d, 0x200);
        wr16(g_mem, t + 0x0f, 7);
        g_mem[t + 0x17] = 6;
        wr16(g_mem, t + 0x18, 2);
        wr16(g_mem, t + 0x1a, 1);
        wr16(g_mem, t + 0x1c, (uint16_t)(r == 0 ? 2 : 1));
        wr16(g_mem, t + 0x1e, (uint16_t)(r == 0 ? 0 : 2));
        g_mem[t + 0x21] = 2;
        g_mem[t + 0x22] = SCO_PYRAMID_GAP;
        season_playoffs_round_dates(table, r, d.draw[at], d.leg[at], 1, 0, year);
    }
    uint32_t n = (uint32_t)k + 1, list = rt_unwinding ? 0 : season_sizes_game_malloc(4u * n), sz[1] = {0xb2};
    uint32_t stage = list ? call(F_NEW, 0, 1, sz) : 0;
    if (!rt_unwinding && readable(stage)) {
        for (int i = 0; i < k; i++) wr32(g_mem, list + 4u * (uint32_t)i, out[i]);
        wr32(g_mem, list + 4u * (uint32_t)k, tenth);
        /* As build_tie_ladder of season_playoffs.c, but with this stage's place in the array. */
        uint32_t a[15] = {league, n, list, (uint32_t)rounds, rd32(g_mem, league + COMP_RECORD), table, year, STAGE, 1, 0xa0,
                          0x14, 0, 0, 0, 0};
        call(F_CUP_STAGE, stage, 15, a);
    }
    if (rt_unwinding) return 0;
    season_sizes_game_free(list);
    season_sizes_game_free(table);
    if (!readable(stage)) return 0;
    wr32(g_mem, rd32(g_mem, league + COMP_STAGES) + 4u * STAGE, stage);
    uint32_t r0[1] = {0};
    call(F_SET_UP_ROUND, stage, 1, r0);
    if (rt_unwinding) return 0;
    wr32(g_mem, league + COMP_STAGE_NOW, STAGE);         /* only now: the save reads stages[0..+0x30] */
    return stage;
}

/* RECOMP_TEST_SCO_PYRAMID=human: the row of a person's club in place of the 10th's; the two change their status bytes. Not a
 * club of the play-off with League One (status 1), which is made already. */
static uint32_t test_human_row(uint32_t league, uint32_t row)
{
    const char *v = getenv("RECOMP_TEST_SCO_PYRAMID");
    uint32_t table = rd32(g_mem, league + COMP_TABLE);
    int n = (int16_t)rd16(g_mem, league + COMP_CLUBS);
    for (int i = 0; v && !strcmp(v, "human") && i < n && i < 64; i++) {
        uint32_t own = table + (uint32_t)i * ROW_SIZE;
        if (!season_sizes_is_human(rd32(g_mem, own)) || g_mem[own + ROW_STATUS]) continue;
        g_mem[own + ROW_STATUS] = ST_PLAYOFF_DOWN;
        g_mem[row + ROW_STATUS] = 0;
        return own;
    }
    return row;
}

void season_sco_pyramid_build(uint32_t league)
{
    if (!is_third(league) || (int32_t)rd32(g_mem, league + COMP_STAGE_NOW) != 0 || g_mem[league + DOWN_PLAYOFF] != 1 ||
        !season_sco_pyramid_season(league, edition(league))) return;
    uint32_t row = row_where(league, 0, ST_PLAYOFF_DOWN), out[2] = {0, 0};
    if (row) row = test_human_row(league, row);
    uint32_t tenth = row ? rd32(g_mem, row) : 0;
    int k = readable(tenth) ? pick(league, out) : 0;
    if (rt_unwinding) return;
    if (k && second_stage(league) && make_stage(league, out, k, tenth)) {
        fprintf(stderr, "recomp: sco pyramid: %d: drawn\t%.50s\t%.50s\t%.50s\tday %d of %d\n", edition(league),
                name_of(out[0]), k == 2 ? name_of(out[1]) : "-", name_of(tenth), (int16_t)rd16(g_mem, GAME_DATE),
                (int16_t)rd16(g_mem, GAME_DATE + 2));
        return;
    }
    if (rt_unwinding) return;
    fprintf(stderr, "recomp: sco pyramid: %d: no play-off (%d clubs with no division, the 10th %.50s)\n", edition(league), k,
            name_of(tenth));
    wr32(g_mem, league + COMP_STAGE_COUNT, 1);           /* the season has the play-off with League One alone */
}

static uint32_t stage_of(uint32_t league)
{
    uint32_t arr = rd32(g_mem, league + COMP_STAGES);
    if (!season_sco_pyramid_marked(league) || (int32_t)rd32(g_mem, league + COMP_STAGE_NOW) != STAGE || !readable(arr)) return 0;
    uint32_t s = rd32(g_mem, arr + 4u * STAGE);
    return readable(s) && rd32(g_mem, s) == CUP_STAGE_VTABLE ? s : 0;
}

/* League Two's club in the stage's own list: the one whose division is League Two (the others have none), or 0. */
static uint32_t tenth_of(uint32_t league, uint32_t stage)
{
    uint32_t list = stage ? rd32(g_mem, stage + CUP_LIST) : 0, rec = rd32(g_mem, league + COMP_RECORD);
    int n = stage ? (int16_t)rd16(g_mem, stage + COMP_CLUBS) : 0;
    for (int i = 0; readable(list) && i < n && i < CLUBS; i++) {
        uint32_t c = rd32(g_mem, list + 6u * (uint32_t)i);
        if (readable(c) && rd32(g_mem, c + CLUB_DIVISION) == rec) return c;
    }
    return 0;
}

int season_sco_pyramid_result(uint32_t league, uint32_t club, int code, int stage)
{
    if (stage != STAGE || !season_sco_pyramid_marked(league)) return 0;
    uint32_t tenth = tenth_of(league, stage_of(league)), row = tenth ? row_where(league, tenth, 0) : 0;
    if (code == 1 && tenth) {
        if (club != tenth && row) g_mem[row + ROW_STATUS] = ST_DOWN;
        fprintf(stderr, "recomp: sco pyramid: %d: final\t%.50s\t%.50s %s\tday %d of %d\n", edition(league), name_of(club),
                name_of(tenth), club == tenth ? "stays" : "goes out", (int16_t)rd16(g_mem, GAME_DATE),
                (int16_t)rd16(g_mem, GAME_DATE + 2));
    }
    return 1;
}

/* Round 2: the side that came from the first tie at home in the first leg, League Two's club in the second (rule C34:
 * "will play the second leg at Home"). A side of a tie is its slot (+0, +2), the tie it came from (+0xa, +0xc; -1 for a new
 * club) and that tie's round (+0xe, +0x10), as SixSide of season_playoffs.c. Round 1 keeps the list's order. */
int season_sco_pyramid_draw_round(uint32_t cup, int round)
{
    uint32_t rec = readable(cup) ? rd32(g_mem, cup + COMP_RECORD) : 0, objects = rd32(g_mem, COMP_OBJECTS);
    if (!readable(rec) || !readable(objects)) return 0;
    int32_t id = (int32_t)rd32(g_mem, rec), slots = (int32_t)rd32(g_mem, COMP_SLOTS);
    uint32_t league = id >= 0 && id < slots ? rd32(g_mem, objects + 4u * (uint32_t)id) : 0;
    if (!season_sco_pyramid_marked(league)) return 0;
    uint32_t arr = rd32(g_mem, league + COMP_STAGES);
    if (!readable(arr) || rd32(g_mem, arr + 4u * STAGE) != cup) return 0;
    uint32_t ties = rd32(g_mem, cup + CUP_TIES), t = readable(ties) ? rd32(g_mem, ties + 4u * (uint32_t)round) : 0;
    if (round != 1 || !readable(t) || g_mem[t + 0x34]) return 1;
    if ((int16_t)rd16(g_mem, t + 0x0a) >= 0 || (int16_t)rd16(g_mem, t + 0x0c) < 0) return 1;
    static const uint8_t pair[3][2] = {{0, 2}, {0x0a, 0x0c}, {0x0e, 0x10}};
    for (int i = 0; i < 3; i++) {
        uint16_t a = rd16(g_mem, t + pair[i][0]);
        wr16(g_mem, t + pair[i][0], rd16(g_mem, t + pair[i][1]));
        wr16(g_mem, t + pair[i][1], a);
    }
    return 1;
}

/* ---- The season change ---- */

/* For the news, which the season change posts after the leagues have started anew. */
static struct { uint32_t league; char in[52], out[52]; int moved; } told;

/* The winner of the finished stage and the club of its first list slot that is not the 10th. */
static uint32_t winner(uint32_t stage)
{
    uint32_t list = rd32(g_mem, stage + CUP_LIST);
    int n = (int16_t)rd16(g_mem, stage + COMP_CLUBS);
    if (!g_mem[stage + CUP_COMPLETE] || !readable(list)) return 0;
    for (int i = 0; i < n && i < CLUBS; i++)
        if (g_mem[list + 6u * (uint32_t)i + 5] == 1) return rd32(g_mem, list + 6u * (uint32_t)i);
    return 0;
}

static uint32_t test_winner(uint32_t stage, uint32_t tenth, uint32_t won)
{
    const char *v = getenv("RECOMP_TEST_SCO_PYRAMID");
    if (!v) return won;
    if (!strcmp(v, "stay")) return tenth;
    uint32_t list = rd32(g_mem, stage + CUP_LIST), c = readable(list) ? rd32(g_mem, list) : 0;
    return (!strcmp(v, "out") || (!strcmp(v, "human") && season_sizes_is_human(tenth))) && won == tenth && c != tenth ? c : won;
}

void season_sco_pyramid_exchange(uint32_t lower)
{
    uint32_t stage = is_third(lower) ? stage_of(lower) : 0;
    if (!stage || season_change_is_creating()) return;
    uint32_t tenth = tenth_of(lower, stage), rec = rd32(g_mem, lower + COMP_RECORD), won = winner(stage);
    if (won) won = test_winner(stage, tenth, won);
    if (!readable(won) || !readable(tenth) || !readable(rec)) {
        fprintf(stderr, "recomp: sco pyramid: %d: the play-off has no winner, %.50s stays\n", edition(lower), name_of(tenth));
        return;
    }
    told.league = lower;
    told.moved = won != tenth;
    snprintf(told.in, sizeof told.in, "%.50s", win_str(won + CLUB_NAME));     /* the news: the shown names */
    snprintf(told.out, sizeof told.out, "%.50s", win_str(tenth + CLUB_NAME));
    if (won == tenth) return;
    /* The club that goes out takes the other's old place: no division, or the spare division of the later databases
     * ("A Lower Division", which counts as no division: Q279). */
    uint32_t from = rd32(g_mem, won + CLUB_DIVISION), down[3] = {tenth, from, 1}, up[3] = {won, rec, 1};
    int human = season_sizes_is_human(tenth);
    call(F_MOVE_DOWN, lower, 3, down);
    if (!rt_unwinding) call(F_MOVE_UP, lower, 3, up);
    if (rt_unwinding) return;
    season_sizes_step_bar(tenth);                        /* the size step never takes it back this season change */
    fprintf(stderr, "recomp: sco pyramid: %d: %.50s goes out of the league%s, %.50s comes in\n", edition(lower), told.out,
            human ? " (its manager is a player)" : "", told.in);
}

void season_sco_pyramid_news(uint32_t league)
{
    if (!told.league || told.league != league) return;
    const char *name = win_str(rd32(g_mem, league + COMP_RECORD) + CLUB_NAME);
    if (told.moved)
        season_change_news("%s beat %s in the pyramid play-off and take their place in the %.50s.", told.in, told.out, name);
    else
        season_change_news("%s won the pyramid play-off and stay in the %.50s.", told.out, name);
    told.league = 0;
}
