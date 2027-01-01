/* Squad selection presets: the list and its save part (src/recomp_rt/win/presets_store.c).
 * Usage: presets_store_test <scratch save path> */
#include "save_part.h"
#include "presets_store.h"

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

static const PresetSquad first = {0, 0, 0, 362}, reserves = {0, 1, 0, 362}, other = {1, 0, 0, 362}, nation = {0, 0, 1, 7};
static uint8_t tactic[TEAM_TACTIC_SIZE];

static Preset team(PresetSquad squad, const char *name, int with)
{
    Preset t = {.squad = squad, .captain = 7, .playmaker = {7, TEAM_EMPTY}, .made = {TEAM_NOT_MADE}};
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
    return presets_read(save);
}

int main(int argc, char **argv)
{
    if (argc < 2) return 2;
    const char *save = argv[1];
    for (unsigned i = 0; i < sizeof tactic; i++) tactic[i] = (uint8_t)(i * 7);

    /* nothing saved: nothing to write, so the save stays as it is without the feature */
    make_save(save);
    CHECK(!presets_needed() && !presets_locked() && presets_read(save) == 0 && !presets_needed());

    /* ten for a squad; the reserves, a national side and another manager have their own */
    char name[8];
    for (int i = 0; i < PRESETS_PER_SQUAD; i++) {
        sprintf(name, "Team %d", i);
        Preset t = team(first, name, i % 2);
        CHECK(presets_put(-1, &t));
    }
    Preset more = team(first, "More", 1), r = team(reserves, "Team 0", 0), o = team(other, "His", 1), c = team(nation, "Cup", 0);
    CHECK(!presets_put(-1, &more) && presets_count(&first) == 10);
    CHECK(presets_put(-1, &r) && presets_put(-1, &o) && presets_put(-1, &c));
    CHECK(presets_count(&reserves) == 1 && presets_count(&other) == 1 && presets_count(&nation) == 1);
    CHECK(presets_find(&first, "tEAM 3") == 3 && presets_find(&other, "Team 3") == -1 && presets_find(&first, "Team") == -1);
    CHECK(presets_at(&first, 1)->tactic != tactic);              /* its own copy */

    /* in place of one: same place, the others stay */
    Preset better = team(first, "Better", 1);
    CHECK(presets_put(2, &better) && presets_count(&first) == 10 && !strcmp(presets_at(&first, 2)->name, "Better"));
    CHECK(!strcmp(presets_at(&first, 3)->name, "Team 3") && !presets_put(10, &better));

    /* one in use for each squad, and the order of the shootout that the game made since */
    CHECK(presets_used(&first) == -1);
    presets_use(&reserves, 0);
    presets_use(&first, 5);
    presets_use(&first, 2);
    CHECK(presets_used(&first) == 2 && presets_used(&reserves) == 0 && presets_used(&other) == -1);
    for (int i = 0; i < TEAM_ELEVEN; i++) presets_at(&first, 2)->made[i] = (uint8_t)(i ? i + 3 : 0xff);

    /* written and read back: equal */
    make_save(save);
    CHECK(presets_needed() && presets_write(save) == 0);
    presets_reset();
    CHECK(!presets_needed() && presets_read(save) == 1);
    CHECK(presets_count(&first) == 10 && presets_count(&reserves) == 1 && presets_count(&nation) == 1);
    Preset *b = presets_at(&first, 2);
    CHECK(b && !strcmp(b->name, "Better") && b->tactic && !memcmp(b->tactic, tactic, sizeof tactic));
    CHECK(presets_used(&first) == 2 && presets_used(&reserves) == 0 && b->made[0] == 0xff && b->made[10] == 13);
    presets_use(&first, -1);
    CHECK(presets_used(&first) == -1 && b->made[0] == TEAM_NOT_MADE);
    CHECK(b->captain == 7 && b->playmaker[0] == 7 && b->piece[0] == 12 && b->shootout[10] == b->player[0]);
    CHECK(b->position[10] == 3000 && b->player[16] == TEAM_EMPTY);
    CHECK(!presets_at(&first, 0)->tactic && presets_at(&first, 1)->tactic);

    /* a retired player's id goes to somebody else: his place says so, and each role of his says which place it was. A role
     * that was saved empty stays empty, and one of a man who was not selected says that he is gone (C652) */
    b->piece[2] = 9999;
    presets_forget_player(7);
    presets_forget_player(9999);
    CHECK(b->player[1] == TEAM_GONE && b->captain == TEAM_GONE - 1 && b->playmaker[0] == TEAM_GONE - 1 && b->shootout[9] == TEAM_GONE - 1);
    CHECK(b->playmaker[1] == TEAM_EMPTY && b->piece[1] == TEAM_EMPTY && b->piece[2] == TEAM_GONE - TEAM_PLAYERS);
    make_save(save);
    CHECK(presets_write(save) == 0);
    presets_reset();
    CHECK(presets_read(save) == 1);
    b = presets_at(&first, 2);
    CHECK(b->player[1] == TEAM_GONE && b->captain == TEAM_GONE - 1 && b->shootout[9] == TEAM_GONE - 1 && b->piece[2] == TEAM_GONE - TEAM_PLAYERS);
    CHECK(presets_at(&other, 0)->player[1] == TEAM_GONE && b->player[0] == 2);
    presets_forget_player(-1);
    CHECK(b->player[16] == TEAM_EMPTY);

    /* a new manager in a slot has none of the old one's presets */
    presets_remove(&first, 0);
    CHECK(presets_count(&first) == 9 && !strcmp(presets_at(&first, 0)->name, "Team 1"));
    presets_forget_human(0);
    CHECK(!presets_count(&first) && !presets_count(&reserves) && presets_count(&other) == 1);

    /* damaged parts give no preset at all; a later version's part goes back as it was */
    presets_reset();
    Preset t = team(first, "One", 1);
    presets_put(-1, &t);
    make_save(save);
    presets_write(save);
    uint32_t n = 0, n2 = 0;
    uint8_t *data = NULL, *again = NULL;
    save_part_read(save, NAME, 16, 1 << 20, &data, &n);
    CHECK(data && n == 16 + TEAM_ROW + TEAM_TACTIC_SIZE);
    if (!data) return 1;
    static const struct { uint32_t at; uint8_t value; } harm[] = {
        {4, 1}, {8, 2}, {16, 16}, {17, 2}, {18, 2}, {19, 4}, {19, 9}, {16 + 40 + 3, 0x80}};
    for (unsigned i = 0; i < sizeof harm / sizeof *harm; i++) {
        uint8_t was = data[harm[i].at];
        data[harm[i].at] = harm[i].value;
        CHECK(read_bytes(save, data, n) == -1 && !presets_needed());
        data[harm[i].at] = was;
    }
    CHECK(read_bytes(save, data, n - 1) == -1 && read_bytes(save, data, 8) == -1);
    uint8_t two[40];
    memcpy(two, data + 16 + 40, 4);
    memcpy(data + 16 + 44, two, 4);                            /* the same player twice */
    CHECK(read_bytes(save, data, n) == -1);
    data[0] = 2;                                               /* version 2 */
    CHECK(read_bytes(save, data, n) == 1 && presets_locked() && presets_needed() && !presets_count(&first) && !presets_put(-1, &t));
    make_save(save);
    CHECK(presets_write(save) == 0);
    save_part_read(save, NAME, 16, 1 << 20, &again, &n2);
    CHECK(again && n2 == n && !memcmp(again, data, n));
    free(again);
    free(data);
    presets_reset();
    CHECK(!presets_locked());

    /* presets at 64 squads of one manager: the squad of the longest ago makes room, another manager's stay */
    presets_put(-1, &o);
    for (uint32_t k = 0; k < 65; k++) {
        t = team((PresetSquad){0, 0, 0, k}, "A", 0);
        CHECK(presets_put(-1, &t));
    }
    PresetSquad gone = {0, 0, 0, 0}, kept = {0, 0, 0, 1};
    CHECK(!presets_count(&gone) && presets_count(&kept) == 1 && presets_count(&other) == 1);
    presets_reset();
    remove(save);
    puts(bad ? "FAILED" : "ok");
    return bad != 0;
}
