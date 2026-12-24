/* The marks of a game and their part of a save (game_marks.c): written and read back, no part, a damaged part. */
#include "game_marks.h"
#include "save_part.h"

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static uint8_t part[64];
static uint32_t part_size;
static int have;

int save_part_add(const char *host, const char *name, const uint8_t *data, uint32_t size)
{
    (void)host;
    if (strcmp(name, "bosman_marks.dat") || size > sizeof part) return 1;
    memcpy(part, data, size);
    part_size = size;
    have = 1;
    return 0;
}

int save_part_read(const char *host, const char *name, uint32_t min, uint32_t max, uint8_t **data, uint32_t *size)
{
    (void)host, (void)name;
    if (!have) return 0;
    if (part_size < min || part_size > max) return -1;
    *data = malloc(part_size);
    memcpy(*data, part, part_size);
    *size = part_size;
    return 1;
}

static int fails;
#define CHECK(c) do { if (!(c)) { printf("line %d: %s\n", __LINE__, #c); fails++; } } while (0)

int main(void)
{
    CHECK(!game_mark(GAME_MARK_SCO_PYRAMID) && !game_marks_part_needed());
    game_marks_new_game(0);                                     /* rules off: no mark, no part in its saves */
    CHECK(!game_mark(GAME_MARK_SCO_PYRAMID) && !game_marks_part_needed());
    game_marks_new_game(1);
    CHECK(game_mark(GAME_MARK_SCO_PYRAMID) && game_marks_part_needed());
    CHECK(game_marks_write("x") == 0);
    game_marks_reset();
    CHECK(!game_mark(GAME_MARK_SCO_PYRAMID));
    CHECK(game_marks_read("x") == 1 && game_mark(GAME_MARK_SCO_PYRAMID));

    part[11] = 0x80;                                            /* a mark of a later version stays */
    CHECK(game_marks_read("x") == 1);
    memset(part, 0, sizeof part);
    CHECK(game_marks_write("x") == 0 && part[11] == 0x80);

    part[4] = 200;                                              /* a length past the part: damaged, no marks */
    CHECK(game_marks_read("x") == -1 && !game_marks_part_needed());
    part[4] = 12;
    part_size = 8;
    CHECK(game_marks_read("x") == -1 && !game_marks_part_needed());
    part_size = 12;
    game_marks_new_game(1);                                     /* no Scottish League Two in the game: no mark, no part */
    game_marks_add(GAME_MARK_TUR_LEAGUE_PHASE);       /* a rule that a game in play takes: beside its other marks */
    CHECK(game_mark(GAME_MARK_SCO_PYRAMID) && game_mark(GAME_MARK_TUR_LEAGUE_PHASE) && !game_mark(GAME_MARK_GRE_LEAGUE_PHASE));
    game_marks_drop(GAME_MARK_TUR_LEAGUE_PHASE);
    CHECK(game_mark(GAME_MARK_SCO_PYRAMID) && !game_mark(GAME_MARK_TUR_LEAGUE_PHASE));
    game_marks_drop(GAME_MARK_SCO_PYRAMID);
    CHECK(!game_mark(GAME_MARK_SCO_PYRAMID) && !game_marks_part_needed());
    have = 0;                                                   /* a game made before the marks */
    game_marks_new_game(1);
    CHECK(game_marks_read("x") == 0 && !game_marks_part_needed());
    if (!fails) printf("game_marks: ok\n");
    return fails != 0;
}
