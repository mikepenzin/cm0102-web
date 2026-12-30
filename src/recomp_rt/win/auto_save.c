/* The Auto Save's own file (option auto_save_own_file, off by default; docs/superpowers/specs/2026-12-23-autosave-by-date-design.md).
 *
 * The original's Auto Save (Game Settings; off until the player chooses how often) runs in the menu bar's handler
 * 0x7615d0: the days since the last save's date 0xdd70a0 (0x54cdb0 called at 0x76179b) against the days chosen (game
 * options + 0xd, 0x7617a3), then save_game_data 0x82e430 at 0x7617d8 over the save in play (its path from game options
 * + 0xf and + 0x113). With the option on that one call saves to "<name> (auto).sav" instead.
 *
 * The player's own save is then behind, so everything that says "this game is saved" stays as it was: the save's date
 * and flag and the changed flag (leave_save.h, C180: Exit Game asks), and the game's file name. The date is also the
 * Auto Save's clock, so the auto file has a date of its own here, and the call at 0x76179b counts from the later one.
 *
 * A failed save leaves the last auto file whole: the option bit 0x20000000 (temp_save_file.sav first, 0x82f5bd) is on
 * for this save whatever game.cfg says, and the finished file replaces the old one in one step (files.c,
 * win_save_replaces). The original does not look at a write that came short: on a full disk its cut file would take the
 * old one's name. Here such a save fails before that (win_save_no_room); the original's box "Unable to Save Game" shows. The original then waits the chosen days again (0x7617f6 sets the date to today) and shows its
 * box; as that date would also keep Exit Game from asking, the changed flag is set.
 *
 * A loaded auto file is the career again: Save Game offers the career's own name, and Exit Game asks.
 *
 * A player may have given a save of their own the name "<name> (auto)", or saved over an auto file. The Auto Save writes
 * over a file only when auto_saves.txt in the user folder says that it wrote it, with that size and time (leave_save.h);
 * else it takes "<name> (auto 2).sav" and so on (review C447). The page reads the same list.
 * Read from cm0102.exe 3.9.68 on 23 December 2026. */
#include "auto_save.h"
#include "cp1252.h"
#include "leave_save.h"
#include "options.h"
#include "win.h"
#include "../host.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define GAME_OPTIONS 0xae3138u
#define OPTION_FLAGS 4u
#define TEMP_FILE_FIRST 0x20000000u
#define SAVE_FOLDER 0xfu
#define FILE_NAME 0x113u
#define SAVE_DATE 0xdd70a0u
#define GAME_DATE 0xae2c90u
#define AFTER_AUTO_SAVE 0x7617ddu       /* the return address of save_game_data's call at 0x7617d8 */
#define AFTER_AUTO_DAYS 0x7617a0u       /* the return address of 0x54cdb0's call at 0x76179b */
#define LIST_ROOM 16384u
#define NAMES 99                        /* "(auto)", "(auto 2)" to "(auto 99)" */
#define PATH_ROOM 0x100u                /* the original's own room for the path (0x7617c0..0x7617ce) */

int auto_save_made;
static uint8_t made[8];                 /* the game's date at the last auto file */
static ExitAsk ask;
static uint32_t asked_path, own_path, flags;
static char game[PATH_ROOM];

static const char *list_path(void)
{
    static char path[1100];
    snprintf(path, sizeof path, "%s/auto_saves.txt", win_user_dir);
    return path;
}

static void list_read(char *list)
{
    FILE *f = host_fopen(list_path(), "rb");
    size_t n = f ? fread(list, 1, LIST_ROOM - 1, f) : 0;
    if (f) fclose(f);
    list[n] = 0;
}

/* The file at a Windows path: its name on the disk (UTF-8) in host, its size and time. NULL when there is none. */
static const char *file_at(const char *path, char *host, size_t room, HostStat *st)
{
    if (!win_existing_file(path, host, room) || host_stat(host, st)) return NULL;
    const char *slash = strrchr(host, '/');
    return slash ? slash + 1 : host;
}

int auto_save_ours(const char *path)
{
    static char list[LIST_ROOM];
    char host[2048];
    HostStat st;
    const char *file = file_at(path, host, sizeof host, &st);
    if (!file) return 0;
    list_read(list);
    return auto_save_list_has(list, file, st.size, st.mtime);
}

/* The file just written goes on the list, which is replaced in one step. */
static void list_note(const char *path)
{
    static char list[LIST_ROOM], next[LIST_ROOM];
    char host[2048], temp[1120];
    HostStat st;
    const char *file = file_at(path, host, sizeof host, &st);
    if (!file) return;
    list_read(list);
    auto_save_list_add(list, file, st.size, st.mtime, next, sizeof next);
    snprintf(temp, sizeof temp, "%s.tmp", list_path());
    FILE *f = host_fopen(temp, "wb");
    int ok = f && fputs(next, f) >= 0;
    if (f && fclose(f)) ok = 0;
    if (!ok || host_replace(temp, list_path())) fprintf(stderr, "recomp: auto save: cannot write %s\n", list_path());
}

int auto_save_newest(const char *save, char *out, size_t room, int64_t *time, int64_t *time_ns)
{
    char path[1200], host[2048];
    int found = 0;
    for (int i = 1; i <= NAMES; i++) {
        HostStat st;
        if (!auto_save_path(save, i, path, sizeof path) || !auto_save_ours(path) || !file_at(path, host, sizeof host, &st)) continue;
        if (st.mtime < *time || (st.mtime == *time && st.mtime_ns <= *time_ns) || strlen(path) >= room) continue;
        *time = st.mtime, *time_ns = st.mtime_ns, found = 1;
        snprintf(out, room, "%s", path);
    }
    return found;
}

/* The path for the auto file of the save at asked: that file itself when the Auto Save wrote it (loaded with the option
 * off), else the first of its names that is free or the Auto Save's own. */
static int own_name(const char *asked, char *out, unsigned room)
{
    char host[2048];
    if (auto_save_ours(asked)) return snprintf(out, room, "%s", asked) < (int)room;
    for (int i = 1; i <= NAMES; i++) {
        if (!auto_save_path(asked, i, out, room)) return 0;
        if (!win_existing_file(out, host, sizeof host) || auto_save_ours(out)) return 1;
    }
    return 0;
}

void auto_save_days_since(void)
{
    if (rd32(g_mem, cpu.esp) == AFTER_AUTO_DAYS) memcpy(g_mem + cpu.esp + 4, made, sizeof made);
}

int auto_save_begin(void)
{
    uint32_t options = rd32(g_mem, GAME_OPTIONS);
    if (rd32(g_mem, cpu.esp) != AFTER_AUTO_SAVE || !options || !options_bool(OPT_AUTO_SAVE_OWN_FILE)) return 0;
    if (!own_path) own_path = win_static_alloc(PATH_ROOM);
    asked_path = rt_arg(0);
    if (!own_name(win_str(asked_path), (char *)g_mem + own_path, PATH_ROOM)) {
        fprintf(stderr, "recomp: auto save: no room for a name of its own; it saves over %s\n", win_str(asked_path));
        return 0;
    }
    wr32(g_mem, cpu.esp + 4, own_path);
    snprintf(game, sizeof game, "%s", (const char *)g_mem + options + FILE_NAME);
    exit_ask_keep(g_mem, &ask);
    flags = rd32(g_mem, options + OPTION_FLAGS);
    wr32(g_mem, options + OPTION_FLAGS, flags | TEMP_FILE_FIRST);
    win_save_replaces(1);
    return 1;
}

void auto_save_end(int own)
{
    if (!own) {
        if (cpu.eax) auto_save_made = 0;                /* the player's own save: its date counts again */
        return;
    }
    uint32_t options = rd32(g_mem, GAME_OPTIONS);
    win_save_replaces(0);
    if (!(flags & TEMP_FILE_FIRST)) wr32(g_mem, options + OPTION_FLAGS, rd32(g_mem, options + OPTION_FLAGS) & ~TEMP_FILE_FIRST);
    if (strcmp((const char *)g_mem + options + FILE_NAME, game)) memcpy(g_mem + options + FILE_NAME, game, strlen(game) + 1);
    exit_ask_put(g_mem, &ask);
    if (cpu.eax) {
        memcpy(made, g_mem + GAME_DATE, sizeof made);
        auto_save_made = 1;
        list_note((const char *)g_mem + own_path);
    } else {
        auto_save_made = 0;                             /* 0x7617f6 sets the save's date to today: the next try waits */
        exit_ask_must(g_mem);
    }
    char shown[2 * PATH_ROOM];
    const char *path = (const char *)g_mem + own_path;      /* a name typed in the game is in code page 1252 (C448) */
    if (utf8_ok(path)) snprintf(shown, sizeof shown, "%s", path);
    else cp1252_to_utf8(path, shown, sizeof shown);
    fprintf(stderr, "recomp: auto save: %s %s\n", shown, cpu.eax ? "saved" : "not saved");
}

void auto_save_loaded(int ok)
{
    uint32_t options = rd32(g_mem, GAME_OPTIONS);
    auto_save_made = 0;
    if (!ok || !options || !options_bool(OPT_AUTO_SAVE_OWN_FILE)) return;
    char path[2 * PATH_ROOM + 8], *name = (char *)g_mem + options + FILE_NAME;
    snprintf(path, sizeof path, "%s%s.sav", (const char *)g_mem + options + SAVE_FOLDER, name);
    if (auto_save_ours(path) && auto_save_career(name)) exit_ask_must(g_mem);
}
