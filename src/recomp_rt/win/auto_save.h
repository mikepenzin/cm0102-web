/* The option auto_save_own_file (auto_save.c). */
#ifndef AUTO_SAVE_H
#define AUTO_SAVE_H

#include <stddef.h>
#include <stdint.h>

/* 1 when the Auto Save has made its own file in this game since the last load or save of the player. */
extern int auto_save_made;
/* At the start of date_days_since 0x54cdb0, while auto_save_made: the Auto Save counts from its own file. */
void auto_save_days_since(void);
/* Around save_game_data 0x82e430 (season.c). begin: 1 when this save goes to the auto file. */
int auto_save_begin(void);
void auto_save_end(int own);
/* After load_game_data 0x82a9c0 (season.c). */
void auto_save_loaded(int ok);
/* 1 when the file at a Windows path is as the Auto Save wrote it (auto_saves.txt). */
int auto_save_ours(const char *path);
/* The newest auto file of the save at a Windows path, when it is newer than *time and *time_ns: its path into out, its time
 * into both, and 1 (play.c, the restore of an online game: review C449). */
int auto_save_newest(const char *save, char *out, size_t room, int64_t *time, int64_t *time_ns);

#endif
