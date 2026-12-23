/* The option auto_save_own_file (auto_save.c). */
#ifndef AUTO_SAVE_H
#define AUTO_SAVE_H

/* 1 when the Auto Save has made its own file in this game since the last load or save of the player. */
extern int auto_save_made;
/* At the start of date_days_since 0x54cdb0, while auto_save_made: the Auto Save counts from its own file. */
void auto_save_days_since(void);
/* Around save_game_data 0x82e430 (season.c). begin: 1 when this save goes to the auto file. */
int auto_save_begin(void);
void auto_save_end(int own);
/* After load_game_data 0x82a9c0 (season.c). */
void auto_save_loaded(int ok);

#endif
