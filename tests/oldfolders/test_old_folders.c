/* Unit check of old_folders_move (src/recomp_rt/win/old_folders.c, review C200): the files an older version wrote to
 * _outside/.../training and the like, or to CM0102/print of a PC game folder on D:, move to the user folder's own
 * folders, once, without overwriting a file. */
#include "old_folders.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

static int failed;
static char root[256];

static void put(const char *rel, const char *text)
{
    char path[1024], dir[1024];
    snprintf(path, sizeof path, "%s/%s", root, rel);
    snprintf(dir, sizeof dir, "mkdir -p \"$(dirname '%s')\"", path);
    if (system(dir)) { printf("FAIL mkdir %s\n", path); failed = 1; }
    FILE *f = fopen(path, "w");
    fputs(text, f);
    fclose(f);
}

static void want(const char *rel, const char *text)
{
    char path[1024], got[256] = "";
    snprintf(path, sizeof path, "%s/%s", root, rel);
    FILE *f = fopen(path, "r");
    if (f) { if (!fgets(got, sizeof got, f)) got[0] = 0; fclose(f); }
    if (!text ? f != NULL : !f || strcmp(got, text)) {
        printf("FAIL %s: %s\"%s\", want %s\"%s\"\n", rel, f ? "" : "missing ", got, text ? "" : "missing ", text ? text : "");
        failed = 1;
    }
}

static void count(int got, int want_n, const char *what)
{
    if (got != want_n) { printf("FAIL %s: moved %d, want %d\n", what, got, want_n); failed = 1; }
}

int main(void)
{
    snprintf(root, sizeof root, "/tmp/old_folders_test_%d", (int)getpid());
    const char *pf = "_outside/Program Files (x86)/Championship Manager 01-02";
    char rel[512];
    /* An original-game PC save (C:\Program Files): its four folders under _outside. */
    snprintf(rel, sizeof rel, "%s/training/Pre-season.tsh", pf); put(rel, "pre");
    snprintf(rel, sizeof rel, "%s/search/Player Search1.pls", pf); put(rel, "pls");
    snprintf(rel, sizeof rel, "%s/print/squad.txt", pf); put(rel, "old squad");
    snprintf(rel, sizeof rel, "%s/TACTICS/442.tct", pf); put(rel, "tct");
    /* A PC game folder on D: (review C199): <user>/CM0102/print. */
    put("CM0102/print/squad.txt", "older squad");
    put("CM0102/print/notes", "no extension");
    /* The user folder's own: a file of the same name stays, the moved ones get new names. */
    put("print/squad.txt", "mine");
    put("Training/own.tsh", "own");                     /* its own spelling is kept */
    /* Not moved: other files and folders, Databases and backups. */
    put("CM0102/Data/print.txt", "data");
    put("Databases/set1/print/x.txt", "db");
    put("backups/training/x.tsh", "bk");
    put("settings.txt", "s");

    /* The log carries counts only (review C202): no player's file names nor folder paths, as stderr goes into the
     * page's log and its error reports. */
    char log_path[300];
    snprintf(log_path, sizeof log_path, "%s.log", root);
    fflush(stderr);
    int saved = dup(2);
    FILE *log = freopen(log_path, "w", stderr);
    count(old_folders_move(root), 6, "first call");
    fflush(stderr);
    dup2(saved, 2);
    close(saved);
    {
        char text[4096] = "";
        FILE *f = fopen(log_path, "r");
        size_t n = f ? fread(text, 1, sizeof text - 1, f) : 0;
        text[n] = 0;
        if (f) fclose(f);
        const char *private_words[] = { "Pre-season", "squad", "Player Search", "442", "notes", "Program Files", "CM0102",
                                        "/tmp", root };
        for (size_t i = 0; i < sizeof private_words / sizeof private_words[0]; i++)
            if (strstr(text, private_words[i])) { printf("FAIL the log names \"%s\": %s", private_words[i], text); failed = 1; }
        if (!strstr(text, "recomp: moved 6 old files")) { printf("FAIL no count in the log: %s\n", text); failed = 1; }
        unlink(log_path);
    }
    (void)log;
    want("Training/Pre-season.tsh", "pre");
    want("Training/own.tsh", "own");
    want("search/Player Search1.pls", "pls");
    want("tactics/442.tct", "tct");
    want("print/squad.txt", "mine");
    /* The two squad.txt files keep their bytes under free names: (2) and (3), in either order. */
    {
        char a[1024], b[1024];
        snprintf(a, sizeof a, "%s/print/squad (2).txt", root);
        snprintf(b, sizeof b, "%s/print/squad (3).txt", root);
        if (access(a, F_OK) || access(b, F_OK)) { printf("FAIL squad (2).txt and squad (3).txt\n"); failed = 1; }
    }
    want("print/notes", "no extension");
    snprintf(rel, sizeof rel, "%s/training/Pre-season.tsh", pf); want(rel, NULL);
    want("CM0102/print/squad.txt", NULL);
    want("CM0102/Data/print.txt", "data");
    want("Databases/set1/print/x.txt", "db");
    want("backups/training/x.tsh", "bk");
    want("settings.txt", "s");
    {
        /* One training folder: the moves went into the user folder's own Training, not a second one. */
        char cmd[1100];
        snprintf(cmd, sizeof cmd, "test \"$(ls '%s' | grep -ic '^training$')\" = 1", root);
        if (system(cmd)) { printf("FAIL a second training folder\n"); failed = 1; }
    }
    count(old_folders_move(root), 0, "second call");

    char cmd[512];
    snprintf(cmd, sizeof cmd, "rm -rf '%s'", root);
    if (system(cmd)) {}
    printf(failed ? "FAILED\n" : "PASS\n");
    return failed;
}
