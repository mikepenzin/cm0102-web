#include "leave_save.h"

int leave_save_may(int hosting, int turns, int game_on, int in_turn)
{
    return hosting && turns > 0 && game_on && in_turn;
}

#include <stdio.h>
#include <string.h>

#define ONLINE " (online)"

int online_save_names(const char *game, char *online, unsigned online_room, char *career, unsigned career_room)
{
    const char *g = game && *game ? game : "Network Game";
    size_t n = strlen(g), k = strlen(ONLINE);
    if (n > k && !strcmp(g + n - k, ONLINE)) n -= k;
    if (n + 1 > career_room || n + k + 1 > online_room) return 0;
    memcpy(career, g, n);
    career[n] = 0;
    snprintf(online, online_room, "%s%s", career, ONLINE);
    return 1;
}

#define SAVED_FLAG 0xdd7130u
#define SAVED_DATE 0xdd70a0u
#define CHANGED 0xa801bcu

void exit_ask_keep(const uint8_t *mem, ExitAsk *k)
{
    memcpy(k->date, mem + SAVED_DATE, sizeof k->date);
    memcpy(k->flag, mem + SAVED_FLAG, sizeof k->flag);
    memcpy(k->changed, mem + CHANGED, sizeof k->changed);
}

void exit_ask_put(uint8_t *mem, const ExitAsk *k)
{
    memcpy(mem + SAVED_DATE, k->date, sizeof k->date);
    memcpy(mem + SAVED_FLAG, k->flag, sizeof k->flag);
    memcpy(mem + CHANGED, k->changed, sizeof k->changed);
}

void exit_ask_must(uint8_t *mem)
{
    static const uint8_t one[4] = {1, 0, 0, 0};
    memcpy(mem + CHANGED, one, sizeof one);
}

void exit_ask_after_online_load(uint8_t *mem) { exit_ask_must(mem); }

/* The length of the name before " (auto)" or " (auto <number>)" at the end of the n bytes at name; 0 when there is none. */
static size_t before_auto(const char *name, size_t n)
{
    if (!n || name[--n] != ')') return 0;
    size_t digits = n;
    while (digits && name[digits - 1] >= '0' && name[digits - 1] <= '9') digits--;
    if (digits < n && (!digits || name[--digits] != ' ')) return 0;
    return digits > 6 && !memcmp(name + digits - 6, " (auto", 6) ? digits - 6 : 0;
}

int auto_save_path(const char *save, int nth, char *out, unsigned room)
{
    size_t n = strlen(save);
    if (n < 5 || save[n - 4] != '.' || (save[n - 3] | 32) != 's' || (save[n - 2] | 32) != 'a' || (save[n - 1] | 32) != 'v') return 0;
    char number[16] = "";
    if (nth > 1) snprintf(number, sizeof number, " %d", nth);
    int len = snprintf(out, room, "%.*s (auto%s).sav", (int)(n - 4), save, number);
    return len > 0 && (unsigned)len < room;
}

int auto_save_career(char *name)
{
    size_t n = before_auto(name, strlen(name));
    if (n) name[n] = 0;
    return n > 0;
}

/* The length of the line at p, with its end. */
static size_t line_of(const char *p)
{
    const char *e = strchr(p, '\n');
    return e ? (size_t)(e - p) + 1 : strlen(p);
}

/* 1 when the line of n bytes at p is about the file. */
static int line_names(const char *p, size_t n, const char *file)
{
    size_t k = strlen(file);
    if (n && p[n - 1] == '\n') n--;
    return n > k && p[n - k - 1] == ' ' && !memcmp(p + n - k, file, k) && strspn(p, "-0123456789 ") >= n - k;
}

int auto_save_list_has(const char *list, const char *file, uint64_t size, int64_t time)
{
    for (const char *p = list; *p; p += line_of(p)) {
        unsigned long long s;
        long long t;
        if (line_names(p, line_of(p), file) && sscanf(p, "%llu %lld ", &s, &t) == 2 && s == size && t == time) return 1;
    }
    return 0;
}

void auto_save_list_add(const char *list, const char *file, uint64_t size, int64_t time, char *out, size_t room)
{
    int len = snprintf(out, room, "%llu %lld %s\n", (unsigned long long)size, (long long)time, file), same = 0;
    size_t at = len > 0 && (size_t)len < room ? (size_t)len : 0;
    for (const char *p = list; at && *p; p += line_of(p)) {
        size_t n = line_of(p);
        if ((line_names(p, n, file) && ++same > 2) || p[n - 1] != '\n' || at + n + 1 > room) continue;
        memcpy(out + at, p, n);
        at += n;
    }
    out[at] = 0;
}
