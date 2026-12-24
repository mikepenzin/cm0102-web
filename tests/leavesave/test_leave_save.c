/* The save on leaving the page (review C154): only inside the human turn. ScreenManager::monitor 0x7fc7e0 (whose poll at
 * 0x7fcc14 takes the ask) is also called from the day loop 0x5cccd0 (0x5cd2a3), MATCH_DAY::show_match_day_screen
 * 0x6b42a0 (0x6b433e) and MATCH_DAY::play_matches 0x6b4360 (0x6b481a, 0x6b49c7): a save there would be a game half way
 * through a match day, over the host's own save. */
#include "leave_save.h"

#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <stdint.h>

static int fails;
static void check(int got, int want, const char *what)
{
    if (got != want) { printf("FAIL %s: %d, want %d\n", what, got, want); fails++; }
    else printf("ok   %s\n", what);
}
static void name(const char *game, const char *online, const char *career)
{
    char o[64], c[64];
    int ok = online_save_names(game, o, sizeof o, c, sizeof c);
    if (!ok || strcmp(o, online) || strcmp(c, career)) { printf("FAIL names of \"%s\": \"%s\", \"%s\"\n", game, o, c); fails++; }
    else printf("ok   names of \"%s\": \"%s\" beside \"%s\"\n", game, o, c);
}

static void autoname(const char *path, int nth, unsigned room, const char *want)
{
    char out[300] = "";
    int ok = auto_save_path(path, nth, out, room);
    if (want ? !ok || strcmp(out, want) : ok) { printf("FAIL the auto file of \"%s\": %d \"%s\"\n", path, ok, out); fails++; }
    else printf("ok   the auto file of \"%s\": %s\n", path, want ? out : "no room");
}

int main(void)
{
    check(leave_save_may(1, 3, 1, 1), 1, "the host at its human turn saves");
    check(leave_save_may(1, 3, 1, 0), 0, "a match day (the poll outside the human turn) does not save");
    check(leave_save_may(0, 3, 1, 1), 0, "not hosting: no save");
    check(leave_save_may(1, 0, 1, 1), 0, "no human turn yet: no save");
    check(leave_save_may(1, 3, 0, 1), 0, "no game: no save");
    /* The online save (features.js online-reload-pause, the owner's D2): "<name> (online)" beside the career's save,
     * never the career's own file; a game restored from its online save names the career again. */
    name("Sunday", "Sunday (online)", "Sunday");
    name("Sunday (online)", "Sunday (online)", "Sunday");
    name("", "Network Game (online)", "Network Game");
    char small[8], c[64];
    check(online_save_names("Sunday", small, sizeof small, c, sizeof c), 0, "no room: no name");
    /* C180: Exit Game's "Save Game Before Exit" (0x762b9e..0x762be4, 0x762a08) reads the save flag 0xdd7130, the save
     * date 0xdd70a0 and the changed flag 0xa801bc; save_game_data 0x82e430 sets the first two and clears the third
     * (0x82f699..0x82f6aa). The online save keeps all three as they were; a load of the online save asks at Exit. */
    uint8_t *mem = calloc(1, 0xdd7200);
    if (!mem) return 1;
    mem[0xa801bc] = 1;                                   /* the player changed something (0x6b60b2) */
    memset(mem + 0xdd70a0, 0x11, 8);
    mem[0xdd7130] = 1;
    ExitAsk k;
    exit_ask_keep(mem, &k);
    mem[0xa801bc] = 0;                                   /* what save_game_data does */
    memset(mem + 0xdd70a0, 0x22, 8);
    mem[0xdd7130] = 1;
    exit_ask_put(mem, &k);
    check(mem[0xa801bc], 1, "C180: the changed flag 0xa801bc is as before the online save");
    check(mem[0xdd70a0] == 0x11 && mem[0xdd70a7] == 0x11, 1, "the save date is as before the online save");
    mem[0xa801bc] = 0;                                   /* load_game_data clears it (0x82cd74) */
    exit_ask_after_online_load(mem);
    check(mem[0xa801bc], 1, "C180: after a load of the online save, Exit Game asks (0xa801bc = 1)");
    /* The option auto_save_own_file (auto_save.c): the Auto Save's file beside the save in play, never the save itself. */
    autoname("C:\\CM\\Leeds.sav", 1, 300, "C:\\CM\\Leeds (auto).sav");
    autoname("C:\\CM\\Leeds.sav", 2, 300, "C:\\CM\\Leeds (auto 2).sav");
    autoname("C:\\CM\\Mine (auto).sav", 1, 300, "C:\\CM\\Mine (auto) (auto).sav");   /* C447: the player's own name */
    autoname("C:\\CM (auto).sav\\Leeds 2.SAV", 1, 300, "C:\\CM (auto).sav\\Leeds 2 (auto).sav");
    autoname("C:\\CM\\Leeds.sav", 1, 22, NULL);
    autoname("C:\\CM\\Leeds", 1, 300, NULL);
    char loaded[64] = "Leeds (auto)";
    check(auto_save_career(loaded) && !strcmp(loaded, "Leeds"), 1, "a loaded auto file: the career's name again");
    check(!auto_save_career(loaded) && !strcmp(loaded, "Leeds"), 1, "any other name stays");
    strcpy(loaded, "Leeds (auto 12)");
    check(auto_save_career(loaded) && !strcmp(loaded, "Leeds"), 1, "a loaded auto file with a number: the career's name again");
    strcpy(loaded, "Leeds (auto x)");
    check(auto_save_career(loaded), 0, "(auto x) is a name of the player's");
    strcpy(loaded, " (auto)");
    check(auto_save_career(loaded), 0, "a file named only (auto) keeps its name");
    /* The list of the files that the Auto Save wrote (C447): by size, time and name; the last three of a name stay. */
    char list[200] = "", next[200];
    for (int i = 1; i <= 4; i++) {
        auto_save_list_add(list, "K\xc3\xb6ln (auto).sav", 100 + i, 1000 + i, next, sizeof next);
        auto_save_list_add(next, "Leeds (auto).sav", 200, 2000, list, sizeof list);
    }
    check(auto_save_list_has(list, "K\xc3\xb6ln (auto).sav", 104, 1004), 1, "the list has the last auto file");
    check(auto_save_list_has(list, "K\xc3\xb6ln (auto).sav", 102, 1002), 1, "and the two before it (a browser may have stored an older one)");
    check(auto_save_list_has(list, "K\xc3\xb6ln (auto).sav", 101, 1001), 0, "no older one");
    check(auto_save_list_has(list, "Leeds (auto).sav", 200, 2000), 1, "another career's");
    check(auto_save_list_has(list, "Leeds (auto).sav", 200, 2001), 0, "another time: saved again by the player");
    check(auto_save_list_has(list, "eeds (auto).sav", 200, 2000), 0, "only the whole name");
    check(auto_save_list_has("", "Leeds (auto).sav", 200, 2000), 0, "an empty list");
    char tight[64];
    auto_save_list_add(list, "Leeds (auto).sav", 201, 2001, tight, sizeof tight);
    check(auto_save_list_has(tight, "Leeds (auto).sav", 201, 2001) && tight[strlen(tight) - 1] == '\n', 1, "little room: the newest, whole lines");
    /* The own file must not count as the career's save: a failed one leaves the date of today behind (0x7617f6), and
     * Exit Game would then not ask. */
    mem[0xa801bc] = 0;
    exit_ask_must(mem);
    check(mem[0xa801bc], 1, "after an auto save that failed, Exit Game asks");
    free(mem);
    return fails ? 1 : 0;
}
