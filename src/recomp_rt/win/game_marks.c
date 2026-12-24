/* The marks of a game (game_marks.h) and their part of a save.
 *
 * The part bosman_marks.dat, version 1, 12 bytes, little endian, only when a game has a mark:
 *   +0  u32 format version (1)
 *   +4  u32 length of the part in bytes
 *   +8  u32 marks, one bit each
 * A later version only adds fields after these. A mark that this version does not know stays in the game and goes back
 * into its saves. The original never reads a part of ours (season.c). A program without this file leaves the part out of
 * the saves it writes: that game then goes on without the rules of its marks. */
#include "game_marks.h"
#include "save_part.h"

#include <stdlib.h>
#include <string.h>

#define PART_NAME "bosman_marks.dat"
#define PART_VERSION 1u
#define PART_SIZE 12u
#define PART_MAX (1u << 16)

static uint32_t marks;

int game_mark(uint32_t mark) { return (marks & mark) != 0; }
void game_marks_reset(void) { marks = 0; }
void game_marks_new_game(int changing_rules) { marks = changing_rules ? GAME_MARK_SCO_PYRAMID : 0; }
void game_marks_add(uint32_t mark) { marks |= mark; }
void game_marks_drop(uint32_t mark) { marks &= ~mark; }
int game_marks_part_needed(void) { return marks != 0; }

static void put32(uint8_t *p, uint32_t v) { memcpy(p, &v, 4); }
static uint32_t get32(const uint8_t *p) { uint32_t v; memcpy(&v, p, 4); return v; }

int game_marks_write(const char *host)
{
    uint8_t data[PART_SIZE];
    put32(data, PART_VERSION);
    put32(data + 4, PART_SIZE);
    put32(data + 8, marks);
    return save_part_add(host, PART_NAME, data, PART_SIZE);
}

int game_marks_read(const char *host)
{
    uint8_t *data = NULL;
    uint32_t size = 0;
    marks = 0;
    int r = save_part_read(host, PART_NAME, PART_SIZE, PART_MAX, &data, &size);
    if (r > 0) {
        uint32_t length = get32(data + 4);
        if (get32(data) < 1 || length < PART_SIZE || length > size) r = -1;
        else marks = get32(data + 8);
    }
    free(data);
    return r;
}
