/* Rule kind "subs" of the season change (season_change.h; 0.6.0 slice 17): the substitutes used and the named
 * substitutes (the bench) of a competition, from the rules table (columns subs_used and bench, season_rules.h).
 *
 * How the original holds them (docs/research/2026-10-17-season-rules-17.md, section 1):
 * - A competition object keeps the named substitutes at +0x49 (Comp::Comp 0x48c5c9 sets 5) and the substitutes
 *   used at +0x4a (0x48c5cd sets 3). A fixture holds both in the word at +0x4d: the named substitutes in bits 0
 *   to 3, the substitutes used in bits 4 to 7. Comp::set_fixture_substitutes 0x48f2d0 (vtable +0x7c) packs them
 *   when a fixture is made (0x48f2fa..0x48f32d).
 * - Three classes override the slot and still pack the two fields: AusNsl 0x4124e0 (its finals get 5 named and 3
 *   used, 0x4124f2), FraCup and FraLgeCup 0x5bb100 (a final round sets the named substitutes to 5,
 *   0x5bb10c); raise_final gives such a final the season's counts. GreCup 0x5ea3d0 does not read them: it writes
 *   0x77 (round 10) or 0x37 into the word. The kind changes the nibbles after it with the table's counts.
 * - The match engine and the team screens read the nibbles: the squad is 11 plus the low nibble (for example
 *   0x459aa8, 0x474e49, 0x6d0f8c, 0x6db9ad, 0x8cf8cf), and CM3_MATCH_ENGINE::init_match 0x6b7fe6..0x6b8015 sets a
 *   nibble above 9 to 9. So a count up to 9 works wherever the original reads them (the Greek cup already names 7).
 *
 * The kind writes +0x49 and +0x4a of the competition at the start of the four functions, so the original's own
 * packing, including its fixed rounds, does the rest. It acts only in a season game (start year not 2001, or
 * changing rules on, as slice 15 defines it); the base game and RECOMP_SEASON_CODE=off keep the original's
 * values (Q342). The season is the start year with changing rules off (Q232), else the season of the pass that
 * starts the competition (the before hook), else the season year of the competition (+0x40). A competition with
 * no row, or a row with no count, keeps what it has. A count given as "unknown" keeps the latest earlier count of the
 * file (item 274, season_subs_rule), with a log line for each file and season.
 *
 * The kind has no new_game, loaded or season hook: the fixtures of the first season are made inside the game's
 * creation, after the start year is set, and the fixtures of each later season in start_new_season (before hook
 * of this file), so the wraps see every fixture. RECOMP_SEASON_SUBS_LOG=1 prints each change.
 *
 * The rule option substitutes (rules_list.h, substitutes_rule.c) raises the two nibbles after the original has packed
 * them and after the season's counts, so it holds in the base game too, in the fixed rounds of the classes above, and
 * never takes a substitute away that the season gives. docs/research/2026-12-22-patch-rules-substitutes.md. */
#include "win.h"
#include "rules.h"
#include "season.h"
#include "season_change.h"
#include "season_cups.h"
#include "season_rules.h"
#include "season_subs_rule.h"
#include "season_tie_rules.h"
#include "substitutes_rule.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define COMP_YEAR 0x40u              /* s16: the season year of the competition */
#define COMP_NAMED 0x49u             /* byte: named substitutes */
#define COMP_USED 0x4au              /* byte: substitutes used */
#define FINAL_ROUND 0x96             /* the round code of a final (fixture +0x30; FraCup reads it, 0x5bb104) */

static int pass_season;              /* the season of the last before hook, valid on the day it was set */
static int pass_day, pass_year;

static int readable(uint32_t p) { return rt_readable(p); }

static int active(void)
{
    return season_code_on() && (season_start_year() != SEASON_FIRST_YEAR || season_changing_rules());
}

static int logging(void)
{
    static int on = -1;
    if (on < 0) on = getenv("RECOMP_SEASON_SUBS_LOG") && *getenv("RECOMP_SEASON_SUBS_LOG");
    return on;
}

static int season_of(uint32_t comp)
{
    if (!season_changing_rules()) return season_start_year();
    /* start_new_season runs inside one day's pass, so the season of the before hook holds for that date only: a
     * competition that is skipped, or an unwind between hooks, cannot leave it set. */
    if (pass_season && (int16_t)rd16(g_mem, 0xae2c90) == pass_day && (int16_t)rd16(g_mem, 0xae2c92) == pass_year)
        return pass_season;
    return season_rule_year((int16_t)rd16(g_mem, comp + COMP_YEAR));
}

/* A fixture is made for every match, so the lookup is cached by the class file and the season. The file
 * strings are the constants of the class table, so the pointer is the key. */
typedef struct {
    const char *file;
    int season, mask, used, bench;
} Cached;
static Cached cache[512];
static int cached;

static int lookup(const char *file, int season, int *used, int *bench)
{
    for (int i = 0; i < cached; i++)
        if (cache[i].file == file && cache[i].season == season) {
            *used = cache[i].used;
            *bench = cache[i].bench;
            return cache[i].mask;
        }
    /* The Irish calendar move: the season of the row of the edition (season_rules_row_of). */
    const SeasonRule *row = season_rules_moved(file) ? season_rules_row_of(file, season) : NULL;
    int rule_season = row ? row->season : season, used_from = 0, bench_from = 0;
    int mask = season_subs_rule_from(rule_season, file, used, bench, &used_from, &bench_from);
    /* Item 274: a count carried from an earlier season, once for each file and season (its own list, so a full
     * cache does not print it again; a full list prints no more). */
    int carried = ((mask & SEASON_SUBS_USED) && used_from != rule_season) ||
                  ((mask & SEASON_SUBS_BENCH) && bench_from != rule_season);
    if (carried) {
        static struct { const char *file; int season; } logged[1024];
        static int nlogged;
        int seen = 0;
        for (int i = 0; i < nlogged && !seen; i++) seen = logged[i].file == file && logged[i].season == rule_season;
        if (seen || nlogged >= (int)(sizeof logged / sizeof logged[0])) used_from = bench_from = rule_season;
        else logged[nlogged].file = file, logged[nlogged++].season = rule_season;
    }
    if ((mask & SEASON_SUBS_USED) && used_from != rule_season)
        fprintf(stderr, "recomp: season subs: %s %d/%02d used %d from %d/%02d (unknown in its row)\n", file,
                rule_season, (rule_season + 1) % 100, *used, used_from, (used_from + 1) % 100);
    if ((mask & SEASON_SUBS_BENCH) && bench_from != rule_season)
        fprintf(stderr, "recomp: season subs: %s %d/%02d bench %d from %d/%02d (unknown in its row)\n", file,
                rule_season, (rule_season + 1) % 100, *bench, bench_from, (bench_from + 1) % 100);
    if (!(mask & SEASON_SUBS_USED)) *used = 0;
    if (!(mask & SEASON_SUBS_BENCH)) *bench = 0;
    if (cached < (int)(sizeof cache / sizeof cache[0]))
        cache[cached++] = (Cached){file, season, mask, *used, *bench};
    return mask;
}

/* The counts of the season for a competition or its knockout stage: the bits of season_subs_rule, 0 for none. */
static int counts_of(uint32_t comp, const char **file, int *season, int *used, int *bench)
{
    if (!active() || !readable(comp)) return 0;
    /* 0.7.4 slice 7: a knockout stage (Cup_Stage, class file "cup_stage") plays the counts of its competition, the
     * object of its record (season_ties_competition). The stage copies the competition's +0x49 and +0x4a only when
     * it is made (Cup_Stage::Cup_Stage 0x522ea5..0x522ebf), so without this a new season's counts missed it. */
    *file = season_change_file(comp);
    uint32_t owner = season_tie_rules_off() ? (strcmp(*file, "?") ? comp : 0) : season_ties_competition(comp, file);
    if (!owner) return 0;
    *season = season_of(owner);
    return lookup(*file, *season, used, bench);
}

/* The competition's own fields, before the original packs them into a fixture. */
static void apply(uint32_t comp)
{
    const char *file;
    int season, used, bench;
    int mask = counts_of(comp, &file, &season, &used, &bench);
    if ((mask & SEASON_SUBS_USED) && rd8(g_mem, comp + COMP_USED) != (uint32_t)used) {
        if (logging())
            fprintf(stderr, "recomp: season subs: %s %d/%02d used %u -> %d\n", file, season, (season + 1) % 100,
                    rd8(g_mem, comp + COMP_USED), used);
        wr8(g_mem, comp + COMP_USED, (uint32_t)used);
    }
    if ((mask & SEASON_SUBS_BENCH) && rd8(g_mem, comp + COMP_NAMED) != (uint32_t)bench) {
        if (logging())
            fprintf(stderr, "recomp: season subs: %s %d/%02d bench %u -> %d\n", file, season, (season + 1) % 100,
                    rd8(g_mem, comp + COMP_NAMED), bench);
        wr8(g_mem, comp + COMP_NAMED, (uint32_t)bench);
    }
}

void season_subs_apply(uint32_t comp) { apply(comp); }

/* F216: a final whose counts the original fixes: AusNsl 0x4124e7..0x4124f9 (every match of the finals: fixture +0x42
 * not negative) writes 5 named and 3 used, FraCup and FraLgeCup 0x5bb10c..0x5bb119 (round 0x96) 5 named. The season's
 * counts raise them and never lower them: the A-League's 4 named of 2005/06 to 2012/13 is the league's, and its grand
 * finals of those years named 5. */
static void raise_final(uint32_t comp, uint32_t fixture)
{
    const char *file;
    int season, used = 0, bench = 0;
    if (rt_unwinding || !readable(fixture)) return;
    int mask = counts_of(comp, &file, &season, &used, &bench);
    uint32_t word = rd16(g_mem, fixture + 0x4d), raised = season_subs_raise(word, mask, used, bench);
    if (raised == word) return;
    if (logging())
        fprintf(stderr, "recomp: season subs: %s %d/%02d final round %d: %02x -> %02x\n", file, season,
                (season + 1) % 100, (int16_t)rd16(g_mem, fixture + 0x30), word & 0xffu, raised & 0xffu);
    wr16(g_mem, fixture + 0x4d, (uint16_t)raised);
}

/* The rule option substitutes, on a fixture whose word at +0x4d is made. */
static void add_option(uint32_t comp, uint32_t fixture)
{
    int value = rule_value(RULE_SUBSTITUTES);
    if (!value || rt_unwinding || !readable(comp) || !readable(fixture)) return;
    const char *file;
    if (!season_ties_competition(comp, &file)) file = "?";
    uint32_t word = rd16(g_mem, fixture + 0x4d);
    int named = (int)(word & 0xf), used = (int)(word >> 4 & 0xf);
    substitutes_rule(value, file, (int16_t)rd16(g_mem, fixture + 0x30) == FINAL_ROUND, &named, &used);
    uint32_t raised = (word & ~0xffu) | (uint32_t)named | (uint32_t)used << 4;
    if (raised == word) return;
    if (logging())
        fprintf(stderr, "recomp: substitutes: %s round %d: named %u -> %d, used %u -> %d\n", file,
                (int16_t)rd16(g_mem, fixture + 0x30), word & 0xf, named, word >> 4 & 0xf, used);
    wr16(g_mem, fixture + 0x4d, (uint16_t)raised);
}

/* Two classes make fixtures on the stack and pack the counts of the competition into them themselves: UsaMls::
 * create_season_fixtures 0x9086e0 (0x9087eb..0x908822) and WcSouthAmericanLeague::add_fixed_fixture 0x922350
 * (0x9223be..0x9223ec). tools/recomp/substitutes.py gives the packed word here. (EurChampQual 0x582ef0 and
 * WcEuropeLeague 0x91db60 do the same for matches that were played before the game starts.) */
uint32_t rt_subs_option(uint32_t comp, uint32_t word)
{
    int value = rule_value(RULE_SUBSTITUTES), named = (int)(word & 0xf), used = (int)(word >> 4 & 0xf);
    const char *file;
    if (!value) return word;
    if (!season_ties_competition(comp, &file)) file = "?";
    substitutes_rule(value, file, 0, &named, &used);
    return (word & ~0xffu) | (uint32_t)named | (uint32_t)used << 4;
}

/* Comp::set_fixture_substitutes 0x48f2d0, thiscall (fixture), ret 4. */
void o_0048f2d0(void);
RT_WRAP(0048f2d0, comp_set_fixture_subs)
{
    uint32_t comp = cpu.ecx, fixture = rd32(g_mem, cpu.esp + 4);
    apply(comp);
    o_0048f2d0();
    add_option(comp, fixture);
}

/* AusNsl::set_fixture_substitutes 0x4124e0 (same arguments). */
void o_004124e0(void);
RT_WRAP(004124e0, aus_nsl_set_fixture_subs)
{
    uint32_t comp = cpu.ecx, fixture = rd32(g_mem, cpu.esp + 4);
    apply(comp);
    o_004124e0();
    if (readable(fixture) && (int8_t)rd8(g_mem, fixture + 0x42) >= 0) raise_final(comp, fixture);
    add_option(comp, fixture);
}

/* FraCup and FraLgeCup set_fixture_substitutes 0x5bb100. */
void o_005bb100(void);
RT_WRAP(005bb100, fra_cup_set_fixture_subs)
{
    uint32_t comp = cpu.ecx, fixture = rd32(g_mem, cpu.esp + 4);
    apply(comp);
    o_005bb100();
    if (readable(fixture) && (int16_t)rd16(g_mem, fixture + 0x30) == FINAL_ROUND) raise_final(comp, fixture);
    add_option(comp, fixture);
}

/* GreCup::set_fixture_substitutes 0x5ea3d0, thiscall (fixture), ret 4: the original writes the word (0x77 for
 * round 10, else 0x37) and ignores +0x49 and +0x4a, so the table's counts go into the nibbles afterwards. */
static void gre_cup_counts(uint32_t comp, uint32_t fixture)
{
    /* 0.7.4 slice 23: in a season of the cup engine the stage of the fixture is not the class's 10 for its knockout
     * (season_cup_engine.c): the word of the stage's kind, as the original writes it for round 10 and the others. */
    int ko = season_cup_engine_ko_fixture(comp, fixture);
    if (ko >= 0) {
        uint32_t w = rd16(g_mem, fixture + 0x4d);
        wr16(g_mem, fixture + 0x4d, (uint16_t)(ko ? (w & 0xff77u) | 0x77u : (w & 0xff37u) | 0x37u));
    }
    if (!active() || !readable(comp) || !readable(fixture)) return;
    const char *file = season_change_file(comp);
    int used = 0, bench = 0;
    int mask = strcmp(file, "?") ? lookup(file, season_of(comp), &used, &bench) : 0;
    uint32_t word = rd16(g_mem, fixture + 0x4d);
    /* Round 10 (0x5ea3d4: the word at fixture +0x30): the original names 7. The table has one count for the season,
     * not one for a round, so round 10 keeps the original's bench. */
    if ((mask & SEASON_SUBS_BENCH) && (ko >= 0 ? !ko : (int16_t)rd16(g_mem, fixture + 0x30) != 10))
        word = (word & ~0xfu) | (uint32_t)bench;
    if (mask & SEASON_SUBS_USED) word = (word & ~0xf0u) | ((uint32_t)used << 4);
    wr16(g_mem, fixture + 0x4d, word);
}

void o_005ea3d0(void);
RT_WRAP(005ea3d0, gre_cup_set_fixture_subs)
{
    uint32_t comp = cpu.ecx, fixture = rd32(g_mem, cpu.esp + 4);
    o_005ea3d0();
    if (rt_unwinding) return;
    gre_cup_counts(comp, fixture);
    add_option(comp, fixture);
}

/* RECOMP_MATCH_SUBS_LOG=1: at the end of each match (CM3_MATCH_ENGINE::pick_man_of_the_match 0x6d0f80, thiscall (match),
 * called at 0x6b98de and 0x6ba94f), the players named on the bench and those of them who came on, for each side. The
 * players of a side lie from match +0x4796, 0x1be bytes each, the bench from the 12th on; 0x6d0fcb..0x6d0fd6 tells who
 * took part: on the pitch (+0x19 not negative) or off it with a minute (+0x20 not 0xff). */
#define MATCH_FIXTURE 0x4792u
#define MATCH_PLAYERS 0x4796u
#define SIDE_SIZE 0x22d8u
#define PLAYER_SIZE 0x1beu
#define PLAYER_STAFF 0x69u
void o_006d0f80(void);
RT_WRAP(006d0f80, man_of_the_match)
{
    static int on = -1;
    if (on < 0) on = getenv("RECOMP_MATCH_SUBS_LOG") != NULL;
    if (on) {
        uint32_t match = cpu.ecx, fixture = rd32(g_mem, match + MATCH_FIXTURE), word = rd16(g_mem, fixture + 0x4d);
        int bench[2] = {0}, came[2] = {0};
        for (uint32_t side = 0; side < 2; side++)
            for (uint32_t k = 11; k < 20; k++) {
                uint32_t p = match + MATCH_PLAYERS + side * SIDE_SIZE + k * PLAYER_SIZE;
                if (!rd32(g_mem, p + PLAYER_STAFF)) continue;
                bench[side]++;
                came[side] += (int8_t)rd8(g_mem, p + 0x19) >= 0 || rd8(g_mem, p + 0x20) != 0xff;
            }
        int32_t id = (int32_t)rd32(g_mem, fixture);
        uint32_t table = rd32(g_mem, 0xadadfc), comp = id >= 0 && readable(table) ? rd32(g_mem, table + 4u * (uint32_t)id) : 0;
        const char *file = "?";
        if (readable(comp)) season_ties_competition(comp, &file);
        fprintf(stderr, "recomp: match subs: %s round %d allows %u and %u: bench %d %d, came on %d %d, %s\n", file,
                (int16_t)rd16(g_mem, fixture + 0x30), word & 0xf, word >> 4 & 0xf, bench[0], bench[1], came[0], came[1],
                rd8(g_mem, match) ? "quick" : "full");
    }
    o_006d0f80();
}

static void subs_before(const SeasonChange *c)
{
    pass_season = c->season;
    pass_day = (int16_t)rd16(g_mem, 0xae2c90);
    pass_year = (int16_t)rd16(g_mem, 0xae2c92);
}

/* A new game, a load and the end of a game: no start_new_season runs. */
static void subs_new_game(int start_year)
{
    if (logging()) fprintf(stderr, "recomp: season subs: new game %d, rules %s\n", start_year, active() ? "on" : "off");
    pass_season = 0;
}

const SeasonRuleKind season_kind_subs = {"subs", subs_new_game, subs_new_game, NULL, NULL, subs_before, NULL};
