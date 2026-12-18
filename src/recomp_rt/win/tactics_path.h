#pragma once
/* The tactics, search, training and print folders of another computer (the browser fork; tests/tacticspath).
 *
 * At the start of a game the game keeps an absolute path to its tactics folder in each human manager's tactic slots
 * (slot +0x18F1, from FUN_0090bea0("tactics"); docs/research/2026-10-16-tactics-inventory.md), and the saved game
 * carries it. Tactics, Save As writes there (Formation::save_to_disk 0x5b6900) and Load lists it. A game begun on
 * another computer therefore names that computer's folder: "E:\tactics" from the Bosman Edition on a PC whose game
 * folder took the letter E:, "C:\Program Files (x86)\Championship Manager 01-02\tactics" from the original game. Here
 * E: does not exist (the save fails: "could not be saved") and C:\Program Files is outside the game folder (the tactic
 * would land where Saved games and Cloud Saves do not look).
 *
 * The same holds for the manager's other three folders, made at the same start from FUN_0090bea0 of "search",
 * "training" and "print" (HUMAN_MANAGER::reset_human_record 0x5fb810, 0x5fb8e5-0x5fb90e) and handed out by
 * HUMAN_MANAGER::get_folder_path 0x5fc5b0: Save Training Schedule ("Unable To Save"), Save Quick Search and Save
 * Printout (printouts..cpp 113) failed for a save begun with its game folder on E: (a real run, 18 December 2026).
 *
 * tactics_path_of_other_machine: for a full Windows path ("X:\a\b", as full_path in files.c makes it) whose last part, or the part before the last, is a folder named tactics, search, training
 * or print (any case), the same folder or file in the game folder's folder of that name: "<game drive>:\<folder>[\<name>]".
 * The game folder's drive is no exception (review C199): a PC whose game folder was D:\CM0102 names
 * D:\CM0102\training, and D: is this game folder too; only D:\<folder>[\<name>] itself is already the right one.
 * A path in the game folder itself (own: the game folder as the game names it, "C:\Users\me\print\cm0102" on a Mac
 * whose game folder is ~/print/cm0102) is the game folder's own and stays as it is, whatever the folders above it are
 * called. 1 with out filled, else
 * 0 (out unchanged in meaning). */
#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include <strings.h>
#include <ctype.h>

static inline int is_manager_folder(const char *part, size_t len)
{
    static const char *const names[] = { "tactics", "search", "training", "print" };
    for (size_t i = 0; i < sizeof names / sizeof names[0]; i++)
        if (len == strlen(names[i]) && !strncasecmp(part, names[i], len)) return 1;
    return 0;
}

static inline int tactics_path_of_other_machine(const char *path, char game_drive, const char *own, char *out, size_t room)
{
    if (!isalpha((unsigned char)path[0]) || path[1] != ':' || path[2] != '\\') return 0;
    int game = toupper((unsigned char)path[0]) == toupper((unsigned char)game_drive);
    size_t own_len = own ? strlen(own) : 0;
    while (own_len > 3 && own[own_len - 1] == '\\') own_len--;
    if (own_len && !strncasecmp(path, own, own_len) && (path[own_len] == '\\' || !path[own_len] || own[own_len - 1] == '\\'))
        return 0;
    /* The last two parts: "...\<folder>\<name>" or "...\<folder>". */
    const char *last = strrchr(path, '\\');
    if (!last || !last[1]) return 0;
    const char *name = last + 1, *folder = NULL;
    size_t folder_len = 0;
    if (is_manager_folder(name, strlen(name))) {
        folder = name;
        folder_len = strlen(name);
        name = NULL;
    } else {
        const char *before = last;
        while (before > path + 2 && before[-1] != '\\') before--;
        folder_len = (size_t)(last - before);
        if (!is_manager_folder(before, folder_len)) return 0;
        folder = before;
    }
    if (game && folder == path + 3) return 0;   /* already the game folder's: D:\<folder>[\<name>] */
    int n = name ? snprintf(out, room, "%c:\\%.*s\\%s", game_drive, (int)folder_len, folder, name)
                 : snprintf(out, room, "%c:\\%.*s", game_drive, (int)folder_len, folder);
    return n > 0 && (size_t)n < room;
}
