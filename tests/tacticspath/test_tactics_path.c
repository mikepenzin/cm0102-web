/* Unit check of tactics_path_of_other_machine (src/recomp_rt/win/tactics_path.h, used by win_host_path in files.c):
 * a saved game keeps the tactics folder of the computer where the game began (a human manager's tactic slot +0x18F1,
 * from FUN_0090bea0("tactics") at the start, docs/research/2026-10-16-tactics-inventory.md), and Save Formation writes
 * there (Formation::save_to_disk 0x5b6900). Such a path names the game folder's tactics folder here. */
#include "tactics_path.h"

#include <stdio.h>
#include <string.h>

static int failed;

/* The game folder as the game names it: C:\<host path> on Mac, Linux and in the browser (win_windows_path). */
static const char *own = "C:\\GAME";

static void check(const char *in, const char *want)
{
    char out[256];
    memset(out, 'x', sizeof out);
    int got = tactics_path_of_other_machine(in, 'D', own, out, sizeof out);
    if (want ? !got || strcmp(out, want) : got) {
        printf("FAIL %s: got %s\"%s\", want %s\"%s\"\n", in, got ? "" : "none ", got ? out : "", want ? "" : "none ", want ? want : "");
        failed = 1;
    }
}

int main(void)
{
    check("E:\\tactics\\matt.tct", "D:\\tactics\\matt.tct");                            /* the Bosman Edition on a PC */
    check("E:\\tactics", "D:\\tactics");                                                /* the folder itself (Load) */
    check("E:\\tactics\\*.tct", "D:\\tactics\\*.tct");                                  /* a search of it */
    check("C:\\Program Files (x86)\\Championship Manager 01-02\\tactics\\4-4-2X.tct",   /* the original game */
          "D:\\tactics\\4-4-2X.tct");
    check("C:\\GAMES\\CM0102\\TACTICS\\a.pct", "D:\\TACTICS\\a.pct");                   /* any case */
    check("D:\\tactics\\matt.tct", NULL);                                               /* the game folder's own */
    check("E:\\Data\\staff.dat", NULL);                                                 /* not tactics */
    check("E:\\tactics\\deeper\\a.tct", NULL);                                          /* a folder below it */
    check("E:\\mytactics\\a.tct", NULL);
    check("E:\\", NULL);
    /* The other three folders of a human manager (HUMAN_MANAGER::reset_human_record 0x5fb810, 0x5fb8e5-0x5fb90e:
     * utils_get_user_folder 0x90bea0 of "search", "training" and "print"), seen in a real run to fail the same way:
     * "Unable To Save" for E:\\CM0102\\training\\x.tsh and E:\\CM0102\\search\\x.pls, printouts..cpp 113 for print. */
    check("E:\\CM0102\\training\\mine.tsh", "D:\\training\\mine.tsh");
    check("E:\\CM0102\\training", "D:\\training");
    check("E:\\CM0102\\training\\*.tsh", "D:\\training\\*.tsh");
    check("E:\\CM0102\\search\\Player Search1.pls", "D:\\search\\Player Search1.pls");
    check("E:\\CM0102\\search", "D:\\search");
    check("E:\\CM0102\\print\\squad.txt", "D:\\print\\squad.txt");
    check("C:\\Program Files (x86)\\Championship Manager 01-02\\print\\squad.txt", "D:\\print\\squad.txt");
    check("C:\\Program Files (x86)\\Championship Manager 01-02\\Training\\a.tsh", "D:\\Training\\a.tsh");
    check("D:\\print\\squad.txt", NULL);                                               /* the game folder's own */
    /* A PC whose game folder was on D: (review C199): D: is this game folder too, so its folders are taken to the
     * game folder's own, tactics included; D:\\<folder> itself stays. */
    check("D:\\CM0102\\training\\a.tsh", "D:\\training\\a.tsh");
    check("D:\\Games\\CM0102\\print\\squad.txt", "D:\\print\\squad.txt");
    check("D:\\Games\\CM0102\\search", "D:\\search");
    check("D:\\CM0102\\tactics\\matt.tct", "D:\\tactics\\matt.tct");
    check("D:\\training\\a.tsh", NULL);
    check("D:\\Training", NULL);
    check("D:\\Data\\print.txt", NULL);
    check("E:\\CM0102\\printer\\a.txt", NULL);                                         /* another name */
    check("E:\\CM0102\\Data\\print.txt", NULL);                                        /* a file of that name */
    /* A path in the game folder is its own, whatever the folders above it are called: a Mac or Linux game folder
     * ~/print/cm0102 is C:\\Users\\me\\print\\cm0102, and that folder itself must stay where it is. */
    own = "C:\\Users\\me\\print\\cm0102";
    check("C:\\Users\\me\\print\\cm0102", NULL);
    check("c:\\users\\ME\\Print\\CM0102", NULL);                                      /* any case */
    check("C:\\Users\\me\\print\\cm0102\\training\\a.tsh", NULL);                    /* its own folder */
    check("C:\\Users\\me\\print\\cm01022\\print\\a.txt", "D:\\print\\a.txt");      /* another folder */
    own = "C:\\";                                                                     /* a game folder at the root */
    check("C:\\print\\a.txt", NULL);
    own = "C:\\GAME";
    check("C:\\GAMES\\CM0102\\print\\a.txt", "D:\\print\\a.txt");                   /* not C:\\GAME */
    check("C:\\GAME\\print\\a.txt", NULL);
    {
        char small[8];
        if (tactics_path_of_other_machine("E:\\tactics\\long-name.tct", 'D', own, small, sizeof small)) {
            printf("FAIL a path that does not fit\n");
            failed = 1;
        }
    }
    printf(failed ? "FAILED\n" : "PASS\n");
    return failed;
}
