/* Test of the substitute rule lookup (0.6.0 slice 17, src/recomp_rt/win/season_subs_rule.c).
 *
 * Usage: season_subs_test <rules.tsv made by tools/seasons/make_rules.py>
 * ctest makes the table first (test season_rules_table). The checks: known rows of the table (the English
 * Premier Division in the seasons of 3 and 5, 3 and 7, 3 and 9, 5 and 9 substitutes), a count above what the
 * match engine holds (12 on the bench for the World Cup, clamped to 9), a file with no row, a file whose
 * count is unknown, the first row of a file that has qualifying rows after it (the European Champions Cup),
 * a season outside the table, and an unknown count that keeps the latest earlier count of the file (item 274: the
 * Major League Soccer, the A-League, Argentina, the Champions League, the EFL Cup and the EFL Trophy). */
#include "season_rules.h"
#include "season_subs_rule.h"

#include <stdio.h>
#include <string.h>

static int failures;

#define CHECK(cond, ...) do { if (!(cond)) { failures++; fprintf(stderr, "FAIL %s:%d: ", __FILE__, __LINE__); \
    fprintf(stderr, __VA_ARGS__); fputc('\n', stderr); } } while (0)

static void expect(int season, const char *file, int want_mask, int want_used, int want_bench)
{
    int used = -1, bench = -1;
    int mask = season_subs_rule(season, file, &used, &bench);
    CHECK(mask == want_mask, "%d %s: mask %d, want %d", season, file, mask, want_mask);
    if (want_mask & SEASON_SUBS_USED) CHECK(used == want_used, "%d %s: used %d, want %d", season, file, used, want_used);
    else CHECK(used == -1, "%d %s: used was written (%d)", season, file, used);
    if (want_mask & SEASON_SUBS_BENCH) CHECK(bench == want_bench, "%d %s: bench %d, want %d", season, file, bench, want_bench);
    else CHECK(bench == -1, "%d %s: bench was written (%d)", season, file, bench);
}

/* The seasons of the rows that gave the counts (season_subs_rule_from). */
static void expect_from(int season, const char *file, int want_used_from, int want_bench_from)
{
    int used = -1, bench = -1, used_from = -1, bench_from = -1;
    season_subs_rule_from(season, file, &used, &bench, &used_from, &bench_from);
    CHECK(used_from == want_used_from, "%d %s: used from %d, want %d", season, file, used_from, want_used_from);
    CHECK(bench_from == want_bench_from, "%d %s: bench from %d, want %d", season, file, bench_from, want_bench_from);
}

int main(int argc, char **argv)
{
    if (argc != 2) {
        fprintf(stderr, "usage: season_subs_test <rules.tsv>\n");
        return 2;
    }
    CHECK(season_rules_load(argv[1]) > 0, "the table loads");
    const int both = SEASON_SUBS_USED | SEASON_SUBS_BENCH;
    expect(2001, "eng_prm", both, 3, 5);
    expect(2007, "eng_prm", both, 3, 5);
    expect(2008, "eng_prm", both, 3, 7);
    expect(2021, "eng_prm", both, 3, 9);
    expect(2022, "eng_prm", both, 5, 9);
    expect(2027, "eng_prm", both, 5, 9);
    /* 12 named for the World Cup in 2001: the match engine clamps to 9 (0x6b7feb), so the lookup does too. */
    expect(2001, "world_cup", both, 3, SEASON_SUBS_MAX);
    /* A file that the table does not hold, and a season outside it. */
    expect(2001, "no_such_file", 0, 0, 0);
    expect(SEASON_RULE_ENDED, "eng_prm", 0, 0, 0);
    expect(2000, "eng_prm", 0, 0, 0);
    /* The first numeric row of a file with qualifying rows after it: the Champions League in 2012/13. */
    expect(2012, "european_cup", both, 3, 7);
    /* Item 274: an unknown count in a season row keeps the latest earlier count of the file, and the lookup says
     * which season gave it. The MLS bench of 2026 is unknown (9 in 2025), its substitutes are known (5). */
    expect(2026, "usa_mls", both, 5, 9);
    expect_from(2026, "usa_mls", 2026, 2025);
    /* The A-League substitutes of 2026 are unknown (5 in 2024; 2025 is unknown too), its bench is known (7, the
     * A-League 2026/27 competition rules). */
    expect(2026, "aus_nsl", both, 5, 7);
    expect_from(2026, "aus_nsl", 2024, 2026);
    /* Argentina 2027: both unknown (2026 too), both from 2025 (substitutes 5, bench 12 clamped to 9). */
    expect(2027, "arg_prm", both, 5, SEASON_SUBS_MAX);
    expect_from(2027, "arg_prm", 2025, 2025);
    /* The Champions League of 2027: its main row is unknown and its qualifying rows say "as the Champions League",
     * which follow the main row, so the main row takes 2026 (12 named, clamped to 9, and 5). */
    expect(2027, "european_cup", both, 5, SEASON_SUBS_MAX);
    expect_from(2027, "european_cup", 2026, 2026);
    /* The search back of the rules table stops at a season with an n/a row: the Dutch Super Cup of 2021 (2020 is n/a,
     * 2016 and 2017 have counts). Since 0.7.4 slice 7 the tie rules table gives its 2021 counts (12 named and 5 used,
     * line-ups of the 2021 Shield), so the bench is the engine's 9. */
    expect(2021, "hol_super", both, 5, SEASON_SUBS_MAX);
    expect_from(2021, "hol_super", 2021, 2021);
    /* No count of a season before 2020 reaches 2020 or later (5 substitutes from 2020, IFAB): the Russian Premier
     * League of 2020 is unknown in the rules table and 2019 has 3; its counts come from the tie rules table's row of
     * 2020 (F214). */
    expect(2020, "rus_prm", both, 5, SEASON_SUBS_MAX);
    expect_from(2020, "rus_prm", 2020, 2020);
    /* Item 274, the EFL Cup (forum report: 5 on the bench in 2026/27). The EFL Cup rows give 9 named and 5 used
     * (2025/26: EFL Cup Rules rule 8.1; 2026/27 sourced), and 2027 is unknown, so 2027 takes 2026. The EFL Trophy
     * Rules 2025/26 give 7 named and 5 used, and 2026 is unknown, so 2026 takes 2025. The Trophy of 2023 has no count
     * from 2020 on before it (2020 to 2023 unknown, 2011 the last count), so it keeps its own values. */
    expect(2026, "eng_cc_cup", both, 5, 9);
    expect(2027, "eng_cc_cup", both, 5, 9);
    expect_from(2027, "eng_cc_cup", 2026, 2026);
    expect(2026, "eng_auto_cup", both, 5, 7);
    expect_from(2026, "eng_auto_cup", 2025, 2025);
    /* The Trophy of 2023: the rules table has no count from 2020 on before it, and the tie rules table gives 5 used
     * (EFL rule 10.1 of 2021/22) and 7 named (the 2024 final). A count of the tie rules table from an earlier season
     * than the rules table's carried count does not win: 2026 keeps 2025 above. */
    expect(2023, "eng_auto_cup", both, 5, 7);
    expect_from(2023, "eng_auto_cup", 2021, 2023);
    /* F212: the Trophy of 2020/21 had no count, and none of a season before 2020 reaches it, so a career that starts
     * there named the class's own 5. 7 named (the final of March 2021), 3 used (the EFL's change to 5 of November 2020
     * left the Trophy out). No English competition is without counts from 2018/19 to 2024/25. */
    expect(2020, "eng_auto_cup", both, 3, 7);
    expect_from(2020, "eng_auto_cup", 2020, 2020);
    expect(2021, "eng_auto_cup", both, 5, 7);
    static const char *const english[] = {"eng_prm", "eng_first", "eng_second", "eng_third", "eng_conf", "eng_fa_cup",
                                          "eng_cc_cup", "eng_auto_cup", "eng_fa_trophy", "eng_charity"};
    for (int y = 2018; y <= 2024; y++)
        for (unsigned i = 0; i < sizeof english / sizeof english[0]; i++)
            CHECK(season_subs_rule(y, english[i], NULL, NULL) == both, "%d %s: a count is missing", y, english[i]);
    /* A player's question: a bench that is smaller after the season change. A division never names fewer than the season
     * before; the National League names 5 up to 2023/24, League Two 7, so a club that goes down names two fewer. */
    for (int y = 2019; y <= 2024; y++)
        for (unsigned i = 0; i < 5; i++) {
            int before = 0, now = 0;
            season_subs_rule(y - 1, english[i], NULL, &before);
            season_subs_rule(y, english[i], NULL, &now);
            CHECK(now >= before, "%d %s: bench %d after %d", y, english[i], now, before);
        }
    for (int y = 2018; y <= 2024; y++) expect(y, "eng_third", both, y < 2022 ? 3 : 5, 7);
    for (int y = 2018; y <= 2024; y++) expect(y, "eng_conf", both, y < 2024 ? 3 : 5, y < 2024 ? 5 : 7);
    /* Issue 224, the Belgian Cup of 2026/27: the rules table row is unknown and carries 5 and 9 from 2025; the tie
     * rules table gives 5 used and 12 named in 2026 (the match sheets of the round of 32), so 5 and the engine's 9
     * from 2026. In 2023 the rules table gives 5 used and no bench, and the tie rules table 7 named (Pro League notice:
     * the Croky Cup kept 7 when league benches went to 9). */
    expect(2026, "bel_fa_cup", both, 5, SEASON_SUBS_MAX);
    expect_from(2026, "bel_fa_cup", 2026, 2026);
    expect(2023, "bel_fa_cup", both, 5, 7);
    /* A count of the season itself gives its own season. */
    expect_from(2022, "eng_prm", 2022, 2022);
    /* F214: a career that starts in 2020 or later takes no count of a season before 2020, so a competition whose first
     * seasons from 2020 were "unknown" played with the original's own numbers (the Russian Premier League of 2020/21
     * with 3 and 7, the Russian Cup's bench of 7). The tie rules table now gives the sourced ones. */
    expect(2020, "rus_cup", both, 5, SEASON_SUBS_MAX);
    expect(2024, "rus_cup", both, 5, SEASON_SUBS_MAX);
    expect(2020, "tur_cup", both, 5, SEASON_SUBS_MAX);
    expect(2020, "wc_europe_league", both, 5, SEASON_SUBS_MAX);
    expect(2020, "african_nations", both, 5, SEASON_SUBS_MAX);
    /* A sourced number that is not the largest: 7 on the bench, then 9 from the season that names 9. */
    expect(2020, "bel_first", both, 3, 7);
    expect(2021, "bel_first", both, 5, 7);
    expect(2021, "por_cup", both, 5, 7);
    expect(2022, "por_cup", both, 5, SEASON_SUBS_MAX);
    expect(2024, "jap_emp_cup", both, 5, 7);
    expect(2025, "jap_emp_cup", both, 5, SEASON_SUBS_MAX);
    /* The League of Ireland's year 2020 is the row 2019/20 (season_rules_row_of): 7 on the bench, then 9 from 2021. */
    expect(2019, "ire_prm", both, 5, 7);
    expect(2020, "ire_prm", both, 5, SEASON_SUBS_MAX);
    expect(2020, "nir_prm", both, 3, 7);
    expect(2020, "pol_first", both, 5, SEASON_SUBS_MAX);
    expect(2027, "euro_champ", both, 5, SEASON_SUBS_MAX);
    expect(2021, "nir_prm", both, 5, 7);
    /* The 3. Liga kept the 3 substitutes of its row 2020/21 (matchdays 1 to 19) up to 2024/25. */
    expect(2020, "ger_regional", SEASON_SUBS_USED, 3, 0);
    expect(2021, "ger_regional", both, 5, SEASON_SUBS_MAX);
    /* Only the used count has a source (Bahia 2025): the bench stays the class's own. */
    expect(2024, "bra_reg_bahia", SEASON_SUBS_USED, 5, 0);
    /* The season's own row of the rules table stays before the tie rules table. */
    expect(2024, "bel_first", both, 5, SEASON_SUBS_MAX);
    /* 5 named, 7 with enough young players: the game cannot check that, and most real sides name 7. */
    for (int y = 2020; y <= 2028; y++) expect(y, "aus_nsl", both, 5, 7);
    for (int y = 2022; y <= 2028; y++) expect(y, "wel_first", both, 5, 7);
    /* F215: after the rules table's last season (2027/28) its latest count goes on (the after-table rule, Q248). The
     * lookup had no count from 2028/29, so the objects that a new season makes again played with the original's 3 and
     * 5: the Championship, League One and League Two. */
    expect(2028, "eng_prm", both, 5, 9);
    expect(2028, "eng_first", both, 5, 9);
    expect(2028, "eng_second", both, 5, 7);
    expect(2028, "eng_third", both, 5, 7);
    expect(2100, "eng_first", both, 5, 9);
    expect_from(2100, "eng_first", 2027, 2027);
    /* A season that a tournament skips has a row n/a: the World Cup of 2030 takes the counts of 2026. */
    expect(2029, "world_cup", both, 5, SEASON_SUBS_MAX);
    /* A competition whose last count is of a season before 2020 keeps its own values. */
    expect(2028, "kor_league_cup", 0, 0, 0);
    /* The latest count wins there too, not the 7 of 2020 that the tie rules table gives alone. */
    static const char *const nine[] = { "bel_first", "con_champ", "den_prm", "fin_cup", "jap_j1", "jap_j2",
                                        "jap_j_cup", "jap_super", "kor_league", "swe_first", "swe_prm",
                                        "usa_open_cup" };
    for (size_t i = 0; i < sizeof nine / sizeof nine[0]; i++) {
        int bench = -1;
        season_subs_rule(2028, nine[i], NULL, &bench);
        CHECK(bench == SEASON_SUBS_MAX, "2028 %s: bench %d, want %d", nine[i], bench, SEASON_SUBS_MAX);
    }
    /* F216: a final whose counts the original fixes (0x35, or 5 named and the season's used): higher counts only. */
    CHECK(season_subs_raise(0x35, both, 5, 7) == 0x57, "a final takes 7 and 5");
    CHECK(season_subs_raise(0x35, both, 3, 4) == 0x35, "4 named of the league does not lower a final");
    CHECK(season_subs_raise(0xa35, both, 5, 12) == 0xa59, "no more than 9, and the other bits stay");
    CHECK(season_subs_raise(0x35, SEASON_SUBS_BENCH, 0, 9) == 0x39 && season_subs_raise(0x35, SEASON_SUBS_USED, 5, 0) == 0x55,
          "one count alone");
    CHECK(season_subs_raise(0x35, 0, 0, 0) == 0x35, "no count: the original's");
    /* F218: the edition of 2025 (row 2024) allows 5 used; the seasons after it have no edition in the table. */
    for (int y = 2024; y <= 2028; y++) expect(y, "jap_super", both, 5, 9);
    /* NULL arguments do nothing. */
    CHECK(season_subs_rule(2001, NULL, NULL, NULL) == 0, "NULL file");
    int u = -1;
    CHECK(season_subs_rule(2001, "eng_prm", &u, NULL) == both && u == 3, "NULL bench pointer");
    if (failures) {
        fprintf(stderr, "%d checks failed\n", failures);
        return 1;
    }
    puts("ok");
    return 0;
}
