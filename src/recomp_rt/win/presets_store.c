/* Squad selection presets: the list and their save part (presets_store.h). */
#include "presets_store.h"
#include "save_part.h"

#include <stdlib.h>
#include <string.h>

#define PART_NAME "bosman_teams.dat"
#define PART_VERSION 1u
#define HEAD 16u
#define SQUADS_MAX 64                   /* the squads of one manager over a career: at most this many keep teams */
#define TEAMS_MAX (TEAM_HUMANS * SQUADS_MAX * PRESETS_PER_SQUAD)
#define PART_MAX (HEAD + TEAMS_MAX * (TEAM_ROW + TEAM_TACTIC_SIZE))
#define IDS (TEAM_PLAYERS + 1 + 2 + TEAM_PIECES + TEAM_ELEVEN)

static struct {
    Preset *team;
    int n, room;
    uint8_t *raw;                       /* the whole part of a later version */
    uint32_t raw_size;
} ts;

void presets_reset(void)
{
    for (int i = 0; i < ts.n; i++) free(ts.team[i].tactic);
    free(ts.team);
    free(ts.raw);
    memset(&ts, 0, sizeof ts);
}

int presets_needed(void) { return ts.n || ts.raw; }
int presets_locked(void) { return ts.raw != NULL; }

static int same_squad(const PresetSquad *a, const PresetSquad *b)
{
    return a->human == b->human && a->reserves == b->reserves && a->national == b->national && a->club == b->club;
}

int presets_count(const PresetSquad *squad)
{
    int n = 0;
    for (int i = 0; i < ts.n; i++) n += same_squad(&ts.team[i].squad, squad);
    return n;
}

Preset *presets_at(const PresetSquad *squad, int n)
{
    for (int i = 0; i < ts.n && n >= 0; i++)
        if (same_squad(&ts.team[i].squad, squad) && n-- == 0) return &ts.team[i];
    return NULL;
}

static int lower(unsigned char c) { return c >= 'A' && c <= 'Z' ? c + 32 : c; }

static int same_name(const char *a, const char *b)
{
    while (*a && lower((unsigned char)*a) == lower((unsigned char)*b)) a++, b++;
    return !*a && !*b;
}

int presets_find(const PresetSquad *squad, const char *name)
{
    const Preset *t;
    for (int n = 0; (t = presets_at(squad, n)); n++)
        if (same_name(t->name, name)) return n;
    return -1;
}

static void drop(int i)
{
    free(ts.team[i].tactic);
    memmove(&ts.team[i], &ts.team[i + 1], (size_t)(ts.n - i - 1) * sizeof *ts.team);
    ts.n--;
}

/* The squad's first team in the list, for a manager who has teams at SQUADS_MAX squads already: the squad he saved for
 * longest ago makes room. */
static void make_room(const PresetSquad *squad)
{
    int squads = 0, oldest = -1;
    for (int i = 0; i < ts.n; i++) {
        if (ts.team[i].squad.human != squad->human) continue;
        int seen = 0;
        for (int j = 0; j < i && !seen; j++) seen = same_squad(&ts.team[j].squad, &ts.team[i].squad);
        if (seen) continue;
        squads++;
        if (oldest < 0) oldest = i;
    }
    if (squads < SQUADS_MAX) return;
    PresetSquad out = ts.team[oldest].squad;
    for (int i = ts.n - 1; i >= 0; i--)
        if (same_squad(&ts.team[i].squad, &out)) drop(i);
}

int presets_put(int n, const Preset *team)
{
    if (ts.raw) return 0;
    Preset copy = *team;
    copy.name[TEAM_NAME - 1] = 0;
    if (team->tactic) {
        if (!(copy.tactic = malloc(TEAM_TACTIC_SIZE))) return 0;
        memcpy(copy.tactic, team->tactic, TEAM_TACTIC_SIZE);
    }
    Preset *old = n >= 0 ? presets_at(&team->squad, n) : NULL;
    if (n >= 0 && old) {
        free(old->tactic);
        *old = copy;
        return 1;
    }
    int count = presets_count(&team->squad);
    if (n >= 0 || count >= PRESETS_PER_SQUAD) goto full;
    if (!count) make_room(&team->squad);
    if (ts.n == ts.room) {
        int want = ts.room ? ts.room * 2 : 16;
        Preset *p = realloc(ts.team, (size_t)want * sizeof *p);
        if (!p) goto full;
        ts.team = p;
        ts.room = want;
    }
    ts.team[ts.n++] = copy;
    return 1;
full:
    free(copy.tactic);
    return 0;
}

int presets_used(const PresetSquad *squad)
{
    const Preset *t;
    for (int n = 0; (t = presets_at(squad, n)); n++)
        if (t->in_use) return n;
    return -1;
}

void presets_use(const PresetSquad *squad, int n)
{
    Preset *t;
    for (int i = 0; (t = presets_at(squad, i)); i++) {
        t->in_use = i == n;
        t->made[0] = TEAM_NOT_MADE;
    }
}

void presets_remove(const PresetSquad *squad, int n)
{
    Preset *t = presets_at(squad, n);
    if (t) drop((int)(t - ts.team));
}

void presets_forget_human(int human)
{
    for (int i = ts.n - 1; i >= 0; i--)
        if (ts.team[i].squad.human == human) drop(i);
}

/* Every staff id of a team, as one list: the players first. */
static int32_t *id_at(Preset *t, int k)
{
    if (k < TEAM_PLAYERS) return &t->player[k];
    k -= TEAM_PLAYERS;
    if (!k--) return &t->captain;
    if (k < 2) return &t->playmaker[k];
    k -= 2;
    return k < TEAM_PIECES ? &t->piece[k] : &t->shootout[k - TEAM_PIECES];
}

void presets_forget_player(int32_t staff)
{
    if (staff < 0) return;
    for (int i = 0; i < ts.n; i++) {
        int place = 0;
        while (place < TEAM_PLAYERS && ts.team[i].player[place] != staff) place++;
        for (int k = 0; k < IDS; k++)               /* a role keeps his place: he is missing there, not "nobody", and it tells his stand-in */
            if (*id_at(&ts.team[i], k) == staff) *id_at(&ts.team[i], k) = k < TEAM_PLAYERS ? TEAM_GONE : TEAM_GONE - place;
    }
}

static uint32_t get16(const uint8_t *p) { return p[0] | (uint32_t)p[1] << 8; }
static uint32_t get32(const uint8_t *p) { return get16(p) | get16(p + 2) << 16; }
static void put16(uint8_t *p, uint32_t v) { p[0] = (uint8_t)v; p[1] = (uint8_t)(v >> 8); }
static void put32(uint8_t *p, uint32_t v) { put16(p, v); put16(p + 2, v >> 16); }

int presets_write(const char *host)
{
    if (ts.raw) return save_part_add(host, PART_NAME, ts.raw, ts.raw_size);
    uint32_t length = HEAD;
    for (int i = 0; i < ts.n; i++) length += TEAM_ROW + (ts.team[i].tactic ? TEAM_TACTIC_SIZE : 0);
    uint8_t *data = calloc(1, length), *p = data;
    if (!data) return 1;
    put32(p, PART_VERSION);
    put32(p + 4, length);
    put32(p + 8, (uint32_t)ts.n);
    p += HEAD;
    for (int i = 0; i < ts.n; i++) {
        Preset *t = &ts.team[i];
        p[0] = t->squad.human;
        p[1] = t->squad.reserves;
        p[2] = t->squad.national;
        p[3] = (uint8_t)((t->tactic ? TEAM_TACTIC : 0) | (t->in_use ? TEAM_IN_USE : 0));
        put32(p + 4, t->squad.club);
        memcpy(p + 8, t->name, strlen(t->name));
        for (int k = 0; k < IDS; k++) put32(p + 40 + 4 * k, (uint32_t)*id_at(t, k));
        for (int k = 0; k < TEAM_ELEVEN; k++) put16(p + 216 + 2 * k, t->position[k]);
        memcpy(p + 240, t->made, TEAM_ELEVEN);
        p += TEAM_ROW;
        if (t->tactic) {
            memcpy(p, t->tactic, TEAM_TACTIC_SIZE);
            p += TEAM_TACTIC_SIZE;
        }
    }
    int bad = save_part_add(host, PART_NAME, data, length);
    free(data);
    return bad;
}

/* One team of the part. 0 when a value cannot be the game's: a wrong id would pick a wrong player. */
static int team_from(const uint8_t *p, Preset *t)
{
    memset(t, 0, sizeof *t);
    t->squad = (PresetSquad){p[0], p[1], p[2], get32(p + 4)};
    if (p[0] >= TEAM_HUMANS || p[1] > 1 || p[2] > 1 || p[3] > (TEAM_TACTIC | TEAM_IN_USE) ||
        p[8 + TEAM_NAME - 1] || !p[8]) return 0;
    memcpy(t->name, p + 8, TEAM_NAME);
    for (int k = 0; k < IDS; k++) {
        int32_t id = (int32_t)get32(p + 40 + 4 * k);
        if (id < (k < TEAM_PLAYERS ? TEAM_GONE : TEAM_GONE - TEAM_PLAYERS)) return 0;
        *id_at(t, k) = id;
    }
    for (int k = 0; k < TEAM_PLAYERS; k++)
        for (int j = 0; j < k; j++)
            if (t->player[k] >= 0 && t->player[k] == t->player[j]) return 0;
    t->in_use = (p[3] & TEAM_IN_USE) != 0;
    for (int k = 0; k < TEAM_ELEVEN; k++) t->position[k] = (uint16_t)get16(p + 216 + 2 * k);
    memcpy(t->made, p + 240, TEAM_ELEVEN);
    return 1;
}

int presets_read(const char *host)
{
    uint8_t *data = NULL;
    uint32_t size = 0;
    presets_reset();
    int result = save_part_read(host, PART_NAME, HEAD, PART_MAX, &data, &size);
    if (result != 1) return result;
    uint32_t version = get32(data), length = get32(data + 4), count = get32(data + 8), at = HEAD;
    if (version < 1 || length < HEAD || length > size) goto damaged;
    if (version > PART_VERSION) {
        ts.raw = data;
        ts.raw_size = size;
        return 1;
    }
    for (uint32_t i = 0; i < count; i++) {
        Preset t;
        if (length - at < TEAM_ROW || !team_from(data + at, &t)) goto damaged;
        int tactic = data[at + 3] & TEAM_TACTIC;
        at += TEAM_ROW;
        if (tactic) {
            if (length - at < TEAM_TACTIC_SIZE) goto damaged;
            t.tactic = data + at;
            at += TEAM_TACTIC_SIZE;
        }
        if (!presets_put(-1, &t)) goto damaged;
    }
    if (at != length) goto damaged;
    free(data);
    return 1;
damaged:
    free(data);
    presets_reset();
    return -1;
}
