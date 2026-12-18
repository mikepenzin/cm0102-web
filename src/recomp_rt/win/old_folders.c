/* Files an older version put out of reach: see old_folders.h. */
#include "old_folders.h"
#include "host.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

static const char *const FOLDERS[] = { "tactics", "search", "training", "print" };
/* The spelling of each in the user folder: the one there, else the lower case one (the game finds either). */
static char spelling[4][256];
/* Counts for the log, which names no file nor folder (review C202: stderr goes into the page's log). */
static int moved_of[4], not_moved;

static int folder_index(const char *name)
{
    for (int i = 0; i < 4; i++)
        if (!strcasecmp(name, FOLDERS[i])) return i;
    return -1;
}

static const char *manager_folder(const char *name)
{
    int i = folder_index(name);
    return i < 0 ? NULL : spelling[i];
}

static int exists(const char *path)
{
    HostStat st;
    return host_stat(path, &st) == 0;
}

/* Moves one file into <user>/<folder>, under a name that is free there. 1 when moved. */
static int move_file(const char *from, const char *user_dir, const char *folder, const char *name)
{
    char dir[1024], to[1600];
    if ((size_t)snprintf(dir, sizeof dir, "%s/%s", user_dir, folder) >= sizeof dir) return 0;
    if (!exists(dir)) host_mkdir(dir);
    if ((size_t)snprintf(to, sizeof to, "%s/%s", dir, name) >= sizeof to) return 0;
    const char *dot = strrchr(name, '.');
    int stem = (int)(dot && dot != name ? (size_t)(dot - name) : strlen(name)) & 0xff;   /* a name is < 256 */
    for (int n = 2; n <= 1000; n++) {
        if (!exists(to) && host_rename_new(from, to) == 0) {
            moved_of[folder_index(folder)]++;
            return 1;
        }
        if (!exists(to)) break;     /* the move itself failed */
        snprintf(to, sizeof to, "%s/%.*s (%d)%s", dir, stem, name, n, name + stem);
    }
    not_moved++;
    return 0;
}

static int walk(const char *user_dir, const char *dir, int depth)
{
    if (depth > 16) return 0;
    HostDir *d = host_opendir(dir);
    if (!d) return 0;
    /* The names first, as a move changes the folder being listed; on the heap, as the browser's stack is small and
     * this recurses. */
    enum { MAX_NAMES = 4096, NAME = 256, PATH = 2048 };
    char (*names)[NAME] = malloc(sizeof *names * MAX_NAMES + PATH);
    if (!names) { host_closedir(d); return 0; }
    char *path = (char *)(names + MAX_NAMES);
    int count = 0;
    for (const char *e; (e = host_readdir(d)) && count < MAX_NAMES;) {
        if (!strcmp(e, ".") || !strcmp(e, "..")) continue;
        snprintf(names[count++], NAME, "%s", e);
    }
    host_closedir(d);
    const char *slash = strrchr(dir, '/');
    const char *target = depth > 0 ? manager_folder(slash ? slash + 1 : dir) : NULL;
    int moved = 0;
    for (int i = 0; i < count; i++) {
        if (depth == 0 && (manager_folder(names[i]) || !strcasecmp(names[i], "Databases")
                           || !strcasecmp(names[i], "backups")))
            continue;
        snprintf(path, PATH, "%s/%s", dir, names[i]);
        HostStat st;
        if (host_stat(path, &st)) continue;
        if (st.is_dir) {
            moved += walk(user_dir, path, depth + 1);
        } else if (target) {
            moved += move_file(path, user_dir, target, names[i]);
        }
    }
    free(names);
    return moved;
}

int old_folders_move(const char *user_dir)
{
    for (size_t i = 0; i < 4; i++) snprintf(spelling[i], sizeof spelling[i], "%s", FOLDERS[i]);
    HostDir *d = host_opendir(user_dir);
    if (!d) return 0;
    for (const char *e; (e = host_readdir(d));)
        for (size_t i = 0; i < 4; i++)
            if (!strcasecmp(e, FOLDERS[i])) snprintf(spelling[i], sizeof spelling[i], "%s", e);
    host_closedir(d);
    memset(moved_of, 0, sizeof moved_of);
    not_moved = 0;
    int moved = walk(user_dir, user_dir, 0);
    if (moved) {
        char parts[128] = "";
        for (int i = 0; i < 4; i++)
            if (moved_of[i])
                snprintf(parts + strlen(parts), sizeof parts - strlen(parts), "%s%d %s", parts[0] ? ", " : "",
                         moved_of[i], FOLDERS[i]);
        fprintf(stderr, "recomp: moved %d old files (%s) into the user folder's own folders\n", moved, parts);
    }
    if (not_moved) fprintf(stderr, "recomp: could not move %d old files into the user folder's own folders\n", not_moved);
    return moved;
}
