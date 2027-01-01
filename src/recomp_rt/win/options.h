/* The options of the settings file settings.txt in the user folder.
 *
 * The file has one line "name = value" per option, and comment lines that start with "#". The runtime
 * reads every option once at start (options_load). At start it keeps every line as it is, and it adds a
 * line, with one comment line before it, for each option that the file lacks, at the end of the file.
 * A missing file is written with every option at its default. If the file is missing and
 * settings.txt.bak exists (a write that stopped half way), the .bak file is used. A file that exists but
 * cannot be opened is left alone.
 * Later, options_set rewrites the line of one option only. It keeps every other line, comment and
 * line end, and it refuses a file that is not plain text with LF or CRLF line ends.
 *
 * A switch accepts on/off, yes/no and true/false in any case. A value that does not fit the option
 * gets a message on stderr, and the option keeps its default. */
#ifndef RECOMP_OPTIONS_H
#define RECOMP_OPTIONS_H

#include "rules_list.h"

typedef enum {
    OPT_DISPLAY,               /* enum: widescreen (default), classic; an old hd gives the default */
    OPT_SPACE_TO_CONTINUE,     /* switch, on */
    OPT_SHORTCUTS,             /* switch, on */
    OPT_SHARP_PICTURE,         /* switch, on */
    OPT_SAVE_FOLDER,           /* text, empty: the normal save folder */
    OPT_SOUND,                 /* switch, on (the game's own Sound setting applies as well) */
    OPT_CLICKABLE_NAMES,       /* switch, on */
    OPT_ATTRIBUTE_COLOURS,     /* enum: off, bosman (default), classic; an old on gives bosman (columns.c) */
    OPT_FASTER_DAYS,           /* switch, on */
    OPT_MATCH_COLUMNS,         /* switch, on */
    OPT_REMEMBER_WINDOW,       /* switch, on */
    OPT_SAVE_BACKUPS,          /* switch, on */
    OPT_CONDITION_COLOURS,     /* switch, on */
    OPT_DATABASE,              /* enum: 3.9.68, 3.9.60 (default since 0.6.1), 3.9.65, or folder:<name>: the data set of a new game */
    OPT_SQUAD_VIEWS,           /* switch, on: the Team views screen (views.c) */
    OPT_ATTRIBUTE_GROUPS,      /* switch, on */
    OPT_FOREIGN_COLOURS,       /* switch, on: foreign player colour (foreign.c) */
    OPT_FULL_PLAYER_SEARCH,    /* switch, off: the player search lists every player (playersearch.c) */
    OPT_CHANGING_RULES,        /* switch, on: the default of changing rules for a new game (season.c) */
    OPT_SEASON,                /* enum: 2001/02 (default) to 2026/27: the season of a new game (season_screen.c) */
    OPT_ONLINE_PLAY,           /* switch, on: online games in the game list and a host in the lobby (net_lobby.c) */
    OPT_GAME_PASSWORD,         /* text, empty: the password of a network game that this computer hosts (net_lobby.c) */
    OPT_SQUAD_NUMBERS_99,      /* switch, off: squad numbers up to 99 (squad_numbers.c) */
    OPT_STAR_PLAYERS,          /* switch, on: a star beside the three best players of a squad list (star_players.c) */
    OPT_ANY_CLUB_FINANCES,     /* switch, on: the finances of any club (club_finances.c) */
    OPT_PAUSE_MINOR_INJURY,    /* choice, off: off|on|knocks_20|every_knock; an old switch word reads as off or on
                                * (injury_pause.c) */
    OPT_POSITION_COLOURS,      /* switch, off: positions of the first eleven and Best XI names coloured by fit (position_views.c, best_xi.c) */
    OPT_KEY_ATTRIBUTES,        /* switch, off: the key attributes of a player's position stand out on his profile (position_views.c) */
    OPT_PLAN_INJURED,          /* switch, off: Best XI counts injured players as fit (picker.c planning) */
    OPT_HIDE_GREY,             /* switch, off: Best XI leaves out players who cannot play for a reason other than injury (picker.c planning) */
    /* 0.8.0 slice 18 (screen fixes). Display only; each default is today's look. */
    OPT_TEXT_SIZE,             /* enum: normal, large (widescreen only, read at start: text_size.c) */
    OPT_SIDE_BAR_TEXT,         /* enum: normal, large (the side bar items: side_bar.c) */
    OPT_RATING_COLOURS,        /* switch, off: colours match ratings (columns.c) */
    OPT_CARD_ICONS,            /* enum: normal, small (the card boxes of Player Ratings: columns.c) */
    OPT_ASSIST_ICONS,          /* switch, off: assists in Player Ratings (columns.c) */
    OPT_GOAL_DIFFERENCE,       /* switch, off: the GD column of league tables (table_gd.c) */
    OPT_SQUAD_COLUMNS,         /* enum: two, three (the squad list, widescreen only: squad_columns.c) */
    OPT_HIDDEN_ATTRIBUTES,     /* switch, off: the hidden attributes of a player on his profile (groups.c) */
    OPT_CLEAN_SHEETS,          /* switch, off: clean sheets counted and shown for goalkeepers (clean_sheets.c) */
    OPT_SCOUT_RATING,          /* switch, off: the last scout rating kept and shown on the profile (scout_rating.c) */
    OPT_ATTRIBUTE_SCHEME,      /* enum green|red, green: the colours of attribute_colours (columns.c) */
    OPT_UNCAPPED_ATTRIBUTES,   /* switch, off: a player's attributes above 20 on his profile (uncap.c) */
    OPT_SCHOOL_WONDERKIDS,     /* switch, off: the search code School lists wonderkids only (school_search.c) */
    OPT_NO_CLUB_BEST,          /* switch, off: the search code No Club lists good players only (school_search.c) */
    OPT_MANAGER_ATTRIBUTES,    /* switch, off: a human manager's own attributes on his profile (manager_attributes.c) */
    OPT_ALL_JOBS_TOGETHER,     /* switch, off: Job Information lists the jobs of every nation together (all_jobs.c) */
    OPT_CHAIRMAN_ATTRIBUTES,   /* switch, off: a chairman's attributes on his profile (chairman_attributes.c) */
    OPT_BOARD_ALLOWS_ANY_FEE,  /* switch, off: the board does not cancel a human's deal as unrealistic (board_veto.c) */
    OPT_HISTORY_APPEARANCES,   /* enum split|total|league, split: Player History's appearances (history_apps.c) */
    OPT_CONTRACT_BACK,         /* switch, off: Offer Contract again for a player being bought, offer pending; a refused squad status open again (contract_back.c) */
    OPT_QUICK_RESULT_BUTTON,   /* switch, on: the match screen's Quick Result button before kick off (quick_result.c) */
    OPT_COMPARE_WITHOUT_ASKING, /* switch, off: Compare Players in the Action menu asks nothing (compare_ask.c) */
    OPT_MORE_OFFER_AMOUNTS,    /* switch, off: 125m to 175m in the bid lists, and the long list for the asking price (bid_list.c) */
    OPT_ATTRIBUTE_DISPLAY,     /* enum numbers|stars|hidden, numbers: how attributes show, attr_display.h (columns.c, compare.c) */
    OPT_CLEAR_FUTURE_LINE,     /* switch, off: the Future line that names a team mate without its dark band (future_line.c) */
    OPT_TACTICS_POSITIONS,     /* switch, off: the players' positions in every view of the tactics screen (columns.c) */
    OPT_MIDDLE_SCORES,         /* switch, off: the two scores of the match screens side by side in the middle (scoreboard.c) */
    OPT_NO_PRICE_COMPLAINTS,   /* switch, off: a human's players do not complain about their asking price (price_complaints.c) */
    OPT_KEEP_NOTES,            /* switch, off: a manager's note on a player stays when he joins the club (keep_notes.c) */
    OPT_NO_BIDS_ON_LOAN,       /* switch, off: no club bids for a player who is out on loan (loan_bids.c) */
    OPT_ANY_SQUAD_STATUS,      /* switch, off: the squad status of a computer club's player on his profile (any_squad_status.c) */
    OPT_FACILITIES_NUMBER,     /* switch, off: a club's training facilities also as a number, 1 to 20 (facilities_number.c) */
    OPT_AUTO_SAVE_OWN_FILE,    /* switch, off: the game's Auto Save writes "<name> (auto).sav" (auto_save.c) */
    OPT_SQUAD_SELECTION_PRESETS, /* switch, on (off while it is locked): the drop-down and Save of the squad screen (squad_presets.c) */
    /* 0.8.0 slice 5: the rule options, enums, off: the default of a new game (rules.c). Add no option after them. */
#define X(NAME, id, heading, key, values, first, label) OPT_RULE_##NAME,
    RULE_LIST(X)
#undef X
    OPT_COUNT
} OptionId;

/* Values of OPT_DISPLAY for options_enum. */
enum { DISPLAY_WIDESCREEN = 0, DISPLAY_CLASSIC = 1 };

/* Values of OPT_TEXT_SIZE, OPT_SIDE_BAR_TEXT, OPT_CARD_ICONS and OPT_SQUAD_COLUMNS: 0 is today's look. */
enum { TEXT_NORMAL = 0, TEXT_LARGE = 1 };
enum { CARDS_NORMAL = 0, CARDS_SMALL = 1 };
enum { SQUAD_TWO_COLUMNS = 0, SQUAD_THREE_COLUMNS = 1 };
/* Values of OPT_HISTORY_APPEARANCES: 0 is the original's starts (subs). */
enum { HISTORY_APPS_SPLIT = 0, HISTORY_APPS_TOTAL = 1, HISTORY_APPS_LEAGUE = 2 };
/* Values of OPT_ATTRIBUTE_COLOURS for options_enum (attr_scheme.h has the same numbers). Before 0.8.0 the option
 * was a switch: on in an old settings.txt reads as Bosman, off as Off. */
enum { ATTRIBUTE_COLOURS_OFF = 0, ATTRIBUTE_COLOURS_BOSMAN = 1, ATTRIBUTE_COLOURS_CLASSIC = 2 };

/* Values of OPT_PAUSE_MINOR_INJURY for options_enum. It was a switch up to the levels (on is the game's own knock
 * warnings, the old behaviour); knocks_20 and every_knock add the knocks the game only records (injure_player
 * 0x6d0980), and are early access with the first two open to everyone (options_lock_open). */
enum { PAUSE_INJURY_OFF = 0, PAUSE_INJURY_GAME = 1, PAUSE_INJURY_KNOCKS_20 = 2, PAUSE_INJURY_EVERY_KNOCK = 3 };

/* Values of OPT_DATABASE for options_enum. */
enum { DATABASE_3968 = 0, DATABASE_3960 = 1, DATABASE_3965 = 2, DATABASE_CUSTOM = 3 };   /* custom: the value "folder:<name>", a folder in Databases */

/* Reads the settings file at path, or writes it when it is missing, and adds the lines that it lacks.
 * Call it once, at start. Before it, and when the file cannot be read, every getter gives the default. */
void options_load(const char *path);
int options_loaded(void);

/* The value of a switch option: 1 or 0. */
int options_bool(OptionId id);
/* The value of a text option. Never NULL. The text has no spaces at its ends. */
const char *options_string(OptionId id);
/* The value of an enum option: the index in its list of values. */
int options_enum(OptionId id);

/* Sets option id to value, for a switch (on/off, yes/no, true/false), a choice (one of its values, or
 * folder:<name> for database) or a text. The running game reads the new value at once through the getters.
 * The settings file gets it too: the option's line is replaced, or added with its comment when it is
 * missing. Every other line, comment, line end and unknown line stays. The file is written to
 * settings.txt.tmp and moved over the old file, so a failed write leaves the old file whole.
 * Returns 1 when the value is set and the file is written, 0 when the value does not fit the option (nothing
 * changes), and -1 when the value is set in memory but the file could not be written (a message is printed). */
int options_set(OptionId id, const char *value);

/* options_set for an enum option only: returns 0 for a switch or a text. */
int options_set_enum(OptionId id, const char *value);

/* Sets option id to value for the running game only: the settings file stays as it is. For a choice that its owner
 * keeps elsewhere (the browser page keeps attribute_scheme and gives it at each start, rt_web_attribute_scheme), so
 * no file is written from a call of the page. Returns 1 when the value is set, 0 when it does not fit (nothing
 * changes). */
int options_set_running(OptionId id, const char *value);

/* A change as the game's options box makes it (options_screen.c): options_set, the follow-up, the log. 1: done. */
int options_screen_apply(OptionId id, const char *word);

/* The page's held changes (web_options.c): applied when the game waits for the player (user32.c idle_rest). */
void web_options_idle(void);
/* The page's word on a new option in early access (web_options.c, rt_web_option_lock): options_lock by its name. */
int web_option_lock(const char *name, int locked);

/* Early access (the browser page: web/features.js, settings.js): a locked option runs at its default (the original's
 * way) and its value is kept aside; unlocked, the value comes back. options_set and the page's change leave a locked
 * option as it is (0), and the options box leaves its row out. The settings file is never changed by a lock. Returns 1
 * when the lock changed. locked: 0, LOCK_WHOLE, or LOCK_NEW for an option that gained values with a key of their own
 * (restricted_tactics), when only those wait. An engine without LOCK_NEW takes it as a whole lock. A new option that is
 * on by default (squad_selection_presets) runs at off while it is locked: its default would open it before its day. */
enum { LOCK_WHOLE = 1, LOCK_NEW = 2 };
int options_lock(OptionId id, int locked);
int options_locked(OptionId id);
/* Under LOCK_NEW the first values stay open, and only the new ones wait. An option whose first values were open to
 * everyone before it gained the rest (pause_minor_injury) is never locked as a whole: any lock is this one. The
 * player's value is then kept (no row is taken away), options_enum reads a new value as the last open one (restricted_tactics: as off, for on takes more away), and
 * options_set, options_set_running and options_check refuse a new value. options_locked is 0; this gives the number of
 * values still open (0: none locked). */
int options_lock_open(OptionId id);
/* The values that this lock would leave open (0: it takes the whole option, or is none). */
int options_open_values(OptionId id, int locked);
/* 1 when value is one of the values a lock of the new ones leaves open (or the option has none). */
int options_open_value(OptionId id, const char *value);

/* The option of a name in the file ("uncapped_attributes"), or -1. */
int options_find(const char *name);

/* 1 when value is a value that option id takes (as options_set would take it), 0 if not. Sets nothing. */
int options_check(OptionId id, const char *value);

/* The name of an option in the file, for messages. */
const char *options_name(OptionId id);

#endif
