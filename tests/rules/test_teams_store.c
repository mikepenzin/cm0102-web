/* Saved teams: the list and its save part (src/recomp_rt/win/teams_store.c).
 * Usage: teams_store_test <scratch save path> */
#include "save_part.h"
#include "teams_store.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define NAME "bosman_teams.dat"

static int bad;
#define CHECK(c) do { if (!(c)) { printf("line %d: %s\n", __LINE__, #c); bad++; } } while (0)

/* An empty container of the game (version 2, 1000 rows). */
static void make_save(const char *path)
{
    uint8_t head[12] = {2};
    FILE *f = fopen(path, "wb");
    static uint8_t zero[0x10c];
    fwrite(head, 1, 12, f);
    for (int i = 0; i < 1000; i++) fwrite(zero, 1, sizeof zero, f);
    fclose(f);
}

static const TeamSquad first = {0, 0, 0, 362}, reserves = {0, 1, 0, 362}, other = {1, 0, 0, 362}, nation = {0, 0, 1, 7};
static uint8_t tactic[TEAM_TACTIC_SIZE];

static SavedTeam team(TeamSquad squad, const char *name, int with)
{
    SavedTeam t = {.squad = squad, .captain = 7, .playmaker = {7, TEAM_EMPTY}, .use_tactic = 1};
    strcpy(t.name, name);
    for (int i = 0; i < TEAM_PLAYERS; i++) t.player[i] = i < 16 ? i * 5 + 2 : TEAM_EMPTY;
    for (int i = 0; i < TEAM_PIECES; i++) t.piece[i] = i ? TEAM_EMPTY : 12;
    for (int i = 0; i < TEAM_ELEVEN; i++) t.shootout[i] = t.player[10 - i], t.position[i] = (uint16_t)(i * 300);
    t.tactic = with ? tactic : NULL;
    return t;
}

/* Reads the part with these bytes from a new save. */
static int read_bytes(const char *save, const uint8_t *data, uint32_t n)
{
    make_save(save);
    CHECK(save_part_add(save, NAME, data, n) == 0);
    return teams_read(save);
}

int main(int argc, char **argv)
{
    if (argc < 2) return 2;
    const char *save = argv[1];
    for (unsigned i = 0; i < sizeof tactic; i++) tactic[i] = (uint8_t)(i * 7);

    /* nothing saved: nothing to write, so the save stays as it is without the feature */
    make_save(save);
    CHECK(!teams_needed() && !teams_locked() && teams_read(save) == 0 && !teams_needed());

    /* six for a squad; the reserves, a national side and another manager have their own six */
    char name[8];
    for (int i = 0; i < TEAMS_PER_SQUAD; i++) {
        sprintf(name, "Team %d", i);
        SavedTeam t = team(first, name, i % 2);
        CHECK(teams_put(-1, &t));
    }
    SavedTeam seventh = team(first, "More", 1), r = team(reserves, "Team 0", 0), o = team(other, "His", 1), c = team(nation, "Cup", 0);
    CHECK(!teams_put(-1, &seventh) && teams_count(&first) == 6);
    CHECK(teams_put(-1, &r) && teams_put(-1, &o) && teams_put(-1, &c));
    CHECK(teams_count(&reserves) == 1 && teams_count(&other) == 1 && teams_count(&nation) == 1);
    CHECK(teams_find(&first, "tEAM 3") == 3 && teams_find(&other, "Team 3") == -1 && teams_find(&first, "Team") == -1);
    CHECK(teams_at(&first, 1)->tactic != tactic);              /* its own copy */

    /* in place of one: same place, the others stay */
    SavedTeam better = team(first, "Better", 1);
    better.use_tactic = 0;
    CHECK(teams_put(2, &better) && teams_count(&first) == 6 && !strcmp(teams_at(&first, 2)->name, "Better"));
    CHECK(!strcmp(teams_at(&first, 3)->name, "Team 3") && !teams_put(6, &better));

    /* written and read back: equal, with the kept tactic that is not used */
    make_save(save);
    CHECK(teams_needed() && teams_write(save) == 0);
    teams_reset();
    CHECK(!teams_needed() && teams_read(save) == 1);
    CHECK(teams_count(&first) == 6 && teams_count(&reserves) == 1 && teams_count(&nation) == 1);
    SavedTeam *b = teams_at(&first, 2);
    CHECK(b && !strcmp(b->name, "Better") && b->tactic && !memcmp(b->tactic, tactic, sizeof tactic) && !b->use_tactic);
    CHECK(b->captain == 7 && b->playmaker[0] == 7 && b->piece[0] == 12 && b->shootout[10] == b->player[0]);
    CHECK(b->position[10] == 3000 && b->player[16] == TEAM_EMPTY);
    CHECK(!teams_at(&first, 0)->tactic && teams_at(&first, 1)->use_tactic);

    /* a retired player's id goes to somebody else: his place says so, and he takes no corner */
    teams_forget_player(7);
    CHECK(b->player[1] == TEAM_GONE && b->captain == TEAM_EMPTY && b->playmaker[0] == TEAM_EMPTY && b->shootout[9] == TEAM_EMPTY);
    CHECK(teams_at(&other, 0)->player[1] == TEAM_GONE && b->player[0] == 2);
    teams_forget_player(-1);
    CHECK(b->player[16] == TEAM_EMPTY);

    /* a new manager in a slot has none of the old one's teams */
    teams_remove(&first, 0);
    CHECK(teams_count(&first) == 5 && !strcmp(teams_at(&first, 0)->name, "Team 1"));
    teams_forget_human(0);
    CHECK(!teams_count(&first) && !teams_count(&reserves) && teams_count(&other) == 1);

    /* damaged parts give no team at all; a later version's part goes back as it was */
    teams_reset();
    SavedTeam t = team(first, "One", 1);
    teams_put(-1, &t);
    make_save(save);
    teams_write(save);
    uint32_t n = 0, n2 = 0;
    uint8_t *data = NULL, *again = NULL;
    save_part_read(save, NAME, 16, 1 << 20, &data, &n);
    CHECK(data && n == 16 + TEAM_ROW + TEAM_TACTIC_SIZE);
    if (!data) return 1;
    static const struct { uint32_t at; uint8_t value; } harm[] = {
        {4, 1}, {8, 2}, {16, 16}, {17, 2}, {18, 2}, {19, 2}, {19, 4}, {16 + 40 + 3, 0x80}};
    for (unsigned i = 0; i < sizeof harm / sizeof *harm; i++) {
        uint8_t was = data[harm[i].at];
        data[harm[i].at] = harm[i].value;
        CHECK(read_bytes(save, data, n) == -1 && !teams_needed());
        data[harm[i].at] = was;
    }
    CHECK(read_bytes(save, data, n - 1) == -1 && read_bytes(save, data, 8) == -1);
    uint8_t two[40];
    memcpy(two, data + 16 + 40, 4);
    memcpy(data + 16 + 44, two, 4);                            /* the same player twice */
    CHECK(read_bytes(save, data, n) == -1);
    data[0] = 2;                                               /* version 2 */
    CHECK(read_bytes(save, data, n) == 1 && teams_locked() && teams_needed() && !teams_count(&first) && !teams_put(-1, &t));
    make_save(save);
    CHECK(teams_write(save) == 0);
    save_part_read(save, NAME, 16, 1 << 20, &again, &n2);
    CHECK(again && n2 == n && !memcmp(again, data, n));
    free(again);
    free(data);
    teams_reset();
    CHECK(!teams_locked());

    /* teams at 64 squads of one manager: the squad of the longest ago makes room, another manager's stay */
    teams_put(-1, &o);
    for (uint32_t k = 0; k < 65; k++) {
        t = team((TeamSquad){0, 0, 0, k}, "A", 0);
        CHECK(teams_put(-1, &t));
    }
    TeamSquad gone = {0, 0, 0, 0}, kept = {0, 0, 0, 1};
    CHECK(!teams_count(&gone) && teams_count(&kept) == 1 && teams_count(&other) == 1);
    teams_reset();
    remove(save);
    puts(bad ? "FAILED" : "ok");
    return bad != 0;
}
