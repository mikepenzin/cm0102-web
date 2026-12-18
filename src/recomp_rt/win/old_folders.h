#pragma once
/* Files an older version put out of reach (review C200; tests/oldfolders).
 *
 * A saved game keeps a human manager's tactics, search, training and print folders as the paths of the computer
 * where the game began (HUMAN_MANAGER::reset_human_record 0x5fb810, tactics_path.h). Before win_host_path took such
 * paths to the game folder's folders, the files the game wrote there landed elsewhere in the user folder:
 * _outside/Program Files (x86)/Championship Manager 01-02/training/ for a save of the original game on a PC, or
 * CM0102/training/ for a PC game folder on D:. Now the game lists <user>/training and the like, and the page's tabs
 * show only those, so the older files would no longer be seen.
 *
 * old_folders_move: once at the start, every file directly in a folder named tactics, search, training or print
 * (any case) that lies below the user folder, but not one of the user folder's own four nor in Databases or backups,
 * moves to <user>/<folder>/ (the name in lower case). A name already there is never overwritten: the moved file
 * becomes "<name> (2)<.ext>", "(3)", and so on. stderr gets the counts only, never a name or a path (it goes into the
 * page's log and its error reports, review C202). A second call finds nothing left to move. Returns the count of
 * files moved. */
int old_folders_move(const char *user_dir);
