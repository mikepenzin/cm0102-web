/* The reader of the settings file (options.h). */
#include "options.h"
#include "../host.h"

#include <ctype.h>
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef enum { KIND_SWITCH, KIND_TEXT, KIND_ENUM } Kind;

typedef struct {
    const char *name;
    Kind kind;
    const char *def;           /* the default, as written in the file */
    const char *values;        /* KIND_ENUM: the values, separated by "|" */
    const char *comment;       /* the one comment line before the option in the file */
    int open;                  /* KIND_ENUM: the values that were everyone's before the option gained more: any early-access
                                * lock leaves them open (0: none) */
    const char *locked;        /* the value under a whole lock, or NULL: the default */
} OptionDef;

static const OptionDef defs[OPT_COUNT] = {
    [OPT_DISPLAY] = {"display", KIND_ENUM, "widescreen", "widescreen|classic",
        "display = widescreen draws the game at 1280x800. display = classic draws it at 800x600."},
    [OPT_SPACE_TO_CONTINUE] = {"space_to_continue", KIND_SWITCH, "on", NULL,
        "space_to_continue = on lets the space bar press Continue Game."},
    [OPT_SHORTCUTS] = {"shortcuts", KIND_SWITCH, "on", NULL,
        "shortcuts = on adds keys for Back, for closing a popup, for full screen and for the next unread news (N, not for a joiner of a network game)."},
    [OPT_SHARP_PICTURE] = {"sharp_picture", KIND_SWITCH, "on", NULL,
        "sharp_picture = on keeps text crisp and even when the picture fills the window. off gives a smoother, softer picture."},
    [OPT_SAVE_FOLDER] = {"save_folder", KIND_TEXT, "", NULL,
        "save_folder = the folder for saved games, for example in iCloud Drive. Empty uses the normal folder."},
    [OPT_SOUND] = {"sound", KIND_SWITCH, "on", NULL,
        "sound = off mutes the game. With sound = on, the game's own Sound setting still applies."},
    [OPT_CLICKABLE_NAMES] = {"clickable_names", KIND_SWITCH, "on", NULL,
        "clickable_names = on lets you click a player or club name to open its profile."},
    [OPT_ATTRIBUTE_COLOURS] = {"attribute_colours", KIND_ENUM, "bosman", "off|bosman|classic",
        "attribute_colours = bosman colours attribute numbers in four bands (red, amber, light green, bright green). classic goes from red for 20 through orange and yellow to pale beige for 1. off gives no colours. An old on means bosman."},
    [OPT_FASTER_DAYS] = {"faster_days", KIND_SWITCH, "on", NULL,
        "faster_days = on makes days pass faster while you are on holiday."},
    [OPT_MATCH_COLUMNS] = {"match_columns", KIND_SWITCH, "on", NULL,
        "match_columns = on shows position, condition and match rating together on the match screens (widescreen only), and position beside condition in the Condition view of the tactics screen (every mode)."},
    [OPT_REMEMBER_WINDOW] = {"remember_window", KIND_SWITCH, "on", NULL,
        "remember_window = on opens the window with the size, place and full screen state that it had at the last quit."},
    [OPT_SAVE_BACKUPS] = {"save_backups", KIND_SWITCH, "on", NULL,
        "save_backups = on keeps the last three copies of each save in the folder backups next to the saves."},
    [OPT_CONDITION_COLOURS] = {"condition_colours", KIND_SWITCH, "on", NULL,
        "condition_colours = on colours condition percentages and morale words: red, amber or green."},
    [OPT_DATABASE] = {"database", KIND_ENUM, "3.9.60", "3.9.68|3.9.60|3.9.65",
        "database = the data set of a new game: 3.9.60 (2001/02, original data), 3.9.65 (2001/02, December 2001 update), 3.9.68 (2001/02 with the summer 2002 transfers) or folder:<name> for a folder in Databases. A click on the chosen 2001/02 tile of Choose Season changes the first three."},
    [OPT_SQUAD_VIEWS] = {"squad_views", KIND_SWITCH, "on", NULL,
        "squad_views = on adds Team views (best XI, squad depth, compare players) to the Assistant drop-down of a squad screen, and the polygon to the comparison of two chosen players."},
    [OPT_ATTRIBUTE_GROUPS] = {"attribute_groups", KIND_SWITCH, "on", NULL,
        "attribute_groups = on shows the player profile's attributes in Technical, Mental and Physical groups."},
    [OPT_FOREIGN_COLOURS] = {"foreign_colours", KIND_SWITCH, "on", NULL,
        "foreign_colours = on shows in light violet the names of players who count against the foreign player limit of the club's next league or cup match, on the squad and tactics screens."},
    [OPT_FULL_PLAYER_SEARCH] = {"full_player_search", KIND_SWITCH, "off", NULL,
        "full_player_search = on makes the player search list every player, also players that your manager does not know."},
    [OPT_CHANGING_RULES] = {"changing_rules", KIND_SWITCH, "on", NULL,
        "changing_rules = on lets the rules of each league and cup change each July as a new game moves through the seasons. Each game keeps the value it started with."},
    /* 0.6.0 slice 13: the Choose Season screen writes it together with database. */
    [OPT_SEASON] = {"season", KIND_ENUM, "2001/02",
        "2001/02|2002/03|2003/04|2004/05|2005/06|2006/07|2007/08|2008/09|2009/10|2010/11|2011/12|2012/13|2013/14|2014/15|2015/16|2016/17|2017/18|2018/19|2019/20|2020/21|2021/22|2022/23|2023/24|2024/25|2025/26|2026/27",
        "season = the season of a new game, 2001/02 to 2026/27. The Choose Season screen sets it together with database."},
    /* 0.7.0 slice 4: read at each lobby request (net_lobby.c). */
    [OPT_ONLINE_PLAY] = {"online_play", KIND_SWITCH, "on", NULL,
        "online_play = on shows online games in the game list and puts a network game that you host in the online list. off shows LAN games only and never contacts the online service."},
    /* 0.7.0 slice 6 (Q38): the Network tab of the Options box sets it; the join check reads it (net_lobby.c). */
    [OPT_GAME_PASSWORD] = {"game_password", KIND_TEXT, "", NULL,
        "game_password = the password that a human manager types to join a network game that you host. Empty: no password."},
    /* 0.7.3 slice 13 (issue 140): read at each new number (squad_numbers.c). */
    [OPT_SQUAD_NUMBERS_99] = {"squad_numbers_99", KIND_SWITCH, "off", NULL,
        "squad_numbers_99 = on lets a new game keep database squad numbers from 51 to 99, and gives a signing a number up to 99 when 1 to 50 are taken. off gives no new number above 50. In a network game the host's setting applies."},
    /* 0.8.0 slice 15 (issue 123): read when a squad list is built (star_players.c). */
    /* The browser keeps the look of before 0.8.1: no stars unless the player turns them on (the owner's ruling of
     * 7 December 2026; web/test/before-081-check.mjs). The desktop keeps the original's on. */
#ifdef __EMSCRIPTEN__
    [OPT_STAR_PLAYERS] = {"star_players", KIND_SWITCH, "off", NULL,
#else
    [OPT_STAR_PLAYERS] = {"star_players", KIND_SWITCH, "on", NULL,
#endif
        "star_players = on shows a star beside the three best players of a squad list, by the best XI rating (only the attributes that your manager can see). It changes no game decision."},
    /* 0.8.0 slice 30 (issues 218, 222): read at each use. */
    /* The browser keeps its default off: there the option is still in early access (web/features.js
     * 'any-club-finances'), and a locked option runs at its default (options_lock), so a player who is not yet a
     * Club Legend must get off, as before 0.8.1 (the owner's ruling of 7 December 2026; web/test/locks-check.mjs). */
#ifdef __EMSCRIPTEN__
    [OPT_ANY_CLUB_FINANCES] = {"any_club_finances", KIND_SWITCH, "off", NULL,
#else
    [OPT_ANY_CLUB_FINANCES] = {"any_club_finances", KIND_SWITCH, "on", NULL,
#endif
        "any_club_finances = on shows the finances of any club on its Info page, not only those of your own club. The club of another human manager stays private. It changes no money."},
    [OPT_PAUSE_MINOR_INJURY] = {"pause_minor_injury", KIND_ENUM, "off", "off|on|knocks_20|every_knock",
        "pause_minor_injury = on pauses the match and opens your tactics at the next stop in play after the game's own "
        "knock warning for one of your players; knocks_20 also after a bigger knock; every_knock after every knock "
        "to one of your players. Off, on, knocks_20 or every_knock.", 2},
    /* 0.8.0 slice 20 (issues 75, 108, 79): display and planning views only. */
    [OPT_POSITION_COLOURS] = {"position_colours", KIND_SWITCH, "off", NULL,
        "position_colours = on colours the positions text of your first eleven in the squad list, and the names on the Best XI cards, by how well the player suits the position: green for 15 or more, amber for 10 to 14, red below 10. off keeps the original colours. It changes no game decision."},
    [OPT_KEY_ATTRIBUTES] = {"key_attributes", KIND_SWITCH, "off", NULL,
        "key_attributes = on shows the names of the key attributes of a player's main position in light cyan on his profile (the same attributes that the assistant uses to pick a team). It shows no value that the game hides."},
    [OPT_PLAN_INJURED] = {"plan_injured", KIND_SWITCH, "off", NULL,
        "plan_injured = on makes the Best XI screen count injured players as fit, for planning before a season. It changes no game decision and does not change Pick best team."},
    [OPT_HIDE_GREY] = {"hide_grey", KIND_SWITCH, "off", NULL,
        "hide_grey = on leaves out of the Best XI screen the players who cannot play the next match for a reason other than injury (away with a national team, a ban, a loan or the competition's rules)."},
    /* 0.8.0 slice 18 (issues 60, 82, 83, 103, 105, 118): display only, each default is today's look. */
    [OPT_TEXT_SIZE] = {"text_size", KIND_ENUM, "normal", "normal|large",
        "text_size = large draws the text of widescreen mode about 20 percent bigger. Read at start. Classic mode and the Traditional font keep their size."},
    [OPT_SIDE_BAR_TEXT] = {"side_bar_text", KIND_ENUM, "normal", "normal|large",
        "side_bar_text = large draws the items of the side bar (the date, Continue Game, the manager's name, Competitions, Nations & Clubs, Find, Game Options) in a bigger font, in widescreen mode only."},
    [OPT_RATING_COLOURS] = {"rating_colours", KIND_SWITCH, "off", NULL,
        "rating_colours = on colours the match ratings of the match screens: red below 5, amber 5 and 6, light green 7, bright green from 8."},
    [OPT_CARD_ICONS] = {"card_icons", KIND_ENUM, "normal", "normal|small",
        "card_icons = small draws the yellow and red card boxes of the Player Ratings view of the match screen narrower."},
    [OPT_ASSIST_ICONS] = {"assist_icons", KIND_SWITCH, "off", NULL,
        "assist_icons = on adds a column to the Player Ratings view of the match screen with an A for each assist of a player."},
    [OPT_GOAL_DIFFERENCE] = {"goal_difference", KIND_SWITCH, "off", NULL,
        "goal_difference = on adds a GD column (goals for minus goals against) to the league tables of the competition screen."},
    [OPT_SQUAD_COLUMNS] = {"squad_columns", KIND_ENUM, "two", "two|three",
        "squad_columns = three lists the players of the Position(s) squad view in three columns instead of two (widescreen only)."},
    /* 0.8.0 slice 21 (issue 122): read when a profile is built (groups.c). */
    [OPT_HIDDEN_ATTRIBUTES] = {"hidden_attributes", KIND_SWITCH, "off", NULL,
        "hidden_attributes = on adds a button to the attribute table of the profile. It shows a second page with the attributes that the original hides (injury proneness, consistency, ambition, loyalty and others). It turns the attribute groups layout on for the profile."},
    [OPT_CLEAN_SHEETS] = {"clean_sheets", KIND_SWITCH, "off", NULL,
        "clean_sheets = on counts the clean sheets of goalkeepers from now on and shows them in the column CS of their statistics, in place of the shots on target percentage. The counts go into the saved game."},
    [OPT_SCOUT_RATING] = {"scout_rating", KIND_SWITCH, "off", NULL,
        "scout_rating = on keeps the stars of the last scout report on each player from now on and shows them on the profile. The ratings go into the saved game."},
    /* Read at each attribute label (columns.c); the browser page sets it from its Help box (rt_web_attribute_scheme). */
    [OPT_ATTRIBUTE_SCHEME] = {"attribute_scheme", KIND_ENUM, "green", "green|red",
        "attribute_scheme = green colours the best attribute numbers (16 to 20) green and the lowest (1 to 5) red. red turns it round: the best red, the lowest green."},
    /* Read at each profile (uncap.c): only the screen changes, never the game. */
    [OPT_UNCAPPED_ATTRIBUTES] = {"uncapped_attributes", KIND_SWITCH, "off", NULL,
        "uncapped_attributes = on shows a player's attributes above 20 on his profile, as the old Uncap 20s patch did, in blue. These are values the original hides (the game caps what it shows at 20); the game itself plays the same."},
    /* Read at each search (school_search.c): only the list of the search changes, never the game. */
    [OPT_SCHOOL_WONDERKIDS] = {"school_wonderkids", KIND_SWITCH, "off", NULL,
        "school_wonderkids = on makes the search code School (Find, Player) list wonderkids only: players aged 19 or younger with a potential ability of 180 or more. off lists every player under 18, as the original. The potential is a value the original hides; the game itself plays the same."},
    [OPT_NO_CLUB_BEST] = {"no_club_best", KIND_SWITCH, "off", NULL,
        "no_club_best = on makes the search code No Club (Find, Player) list good players only: players without a club with a current or potential ability of 150 or more. off lists every player without a club, as the original. The abilities are values the original hides; the game itself plays the same."},
    /* Read at each staff profile (manager_attributes.c): only what the profile shows changes, never the game. */
    [OPT_MANAGER_ATTRIBUTES] = {"manager_attributes", KIND_SWITCH, "off", NULL,
        "manager_attributes = on shows a human manager's own attributes on his profile, as the Human Manager Attributes patch (Xeno) did; the other managers' attributes show in the original too. These are values the original hides; the game itself plays the same."},
    /* Read at each build of the Job Information list (all_jobs.c, all_jobs.py): only the list changes, never the game. */
    [OPT_ALL_JOBS_TOGETHER] = {"all_jobs_together", KIND_SWITCH, "off", NULL,
        "all_jobs_together = on makes Job Information list the jobs of every nation together: each nation's page lists the vacancies and insecure jobs of the clubs of every nation you chose, and International lists them with the national sides, as the All Available Jobs In One Place patch (John Locke) did. off lists one nation's clubs, as the original. The game itself plays the same."},
    /* Read at each staff profile and club staff list (chairman_attributes.c, chairman_attributes.py): only those screens change, never the game. */
    [OPT_CHAIRMAN_ATTRIBUTES] = {"chairman_attributes", KIND_SWITCH, "off", NULL,
        "chairman_attributes = on shows a chairman's attributes on his profile (Business Acumen, Discipline, Interference, Man Handling, Patience, Resources, Ambition), and his name in a club's Non-Playing Staff list opens that profile, as the Chairman Attributes patch of the CM0102 Patcher community did; other non-players such as Managing Directors show nothing new. These are values the original hides; the game itself plays the same."},
    /* Read each time the board of a human's club finds a fee unrealistic (board_veto.c, board_veto.py). */
    [OPT_BOARD_ALLOWS_ANY_FEE] = {"board_allows_any_fee", KIND_SWITCH, "off", NULL,
        "board_allows_any_fee = on stops your board cancelling your transfers because they think the offer is unrealistic (a fee too high or above the club's money when you buy, too low when you sell), as the Don't Reject Offers patch of the CM0102 Patcher community did. The board's confidence in you still drops; a failed medical and a squad too small still cancel a deal. This changes the game: deals the original board would cancel go through."},
    /* Read at each row of Player History (history_apps.c, callsites.py history_apps): only that column's text changes, never the game. */
    [OPT_HISTORY_APPEARANCES] = {"history_appearances", KIND_ENUM, "split", "split|total|league",
        "history_appearances = total shows a player's appearances on Player History as one number (20 for 10 (10)), and league shows his league appearances only, as the CombineApps and CombineAppsLeagueOnly patches (hodgy) did; the other columns and the lower part of the screen stay as they are. split shows starts (subs), as the original. The game itself plays the same."},
    /* Read at each build of a player's profile while your bid for him waits for his answer to your contract, and at
     * each Offer Contract (contract_back.c, contract_back.py). */
    [OPT_CONTRACT_BACK] = {"contract_back", KIND_SWITCH, "off", NULL,
        "contract_back = on lets you go back to a contract you offered a player you are buying and change it: his Action menu keeps Offer Contract until he answers, and the screen opens with your offer filled in, as the original already does for your own players' contracts. His answer is then due 1 to 5 days after your last offer, as for any offer. And in any contract talks, when a player has no interest in the squad status you chose, Offer Contract lets you choose another one at once while no offer of yours waits for his answer (the original keeps the first status of the talks). off leaves only Withdraw Transfer Bid there and the first status, as the original. This changes the game: you can improve an offer before he answers, and try another squad status."},
    /* Read at each build of the match screen (quick_result.c): off, the screen is the original's, without the button. */
    [OPT_QUICK_RESULT_BUTTON] = {"quick_result_button", KIND_SWITCH, "on", NULL,
        "quick_result_button = off takes the Quick Result button off the match screen, so it cannot be pressed by accident; the match is played with Kick Off, as in the original. on shows it before kick off (Bosman Edition 0.8.0). It applies when the match screen is built next. The game itself plays the same."},
    /* Read at each choice of Compare Players in a profile's Action menu (compare_ask.c). */
    [OPT_COMPARE_WITHOUT_ASKING] = {"compare_without_asking", KIND_SWITCH, "off", NULL,
        "compare_without_asking = on sets a player as player 1 or 2 of the comparison at once when you choose it under Compare Players in his Action menu. off asks first, as the original. The game itself plays the same. In an online game it works on the host's own screens only: a guest sees the original's."},
    /* Read at each build of the bid screen and of Set Transfer Status (bid_list.c). */
    [OPT_MORE_OFFER_AMOUNTS] = {"more_offer_amounts", KIND_SWITCH, "off", NULL,
        "more_offer_amounts = on adds 125, 150 and 175 million to the lists of amounts of a bid, and gives the Asking Price list of Set Transfer Status the same long list (up to 175 million instead of 20). off keeps the lists as they are. In an online game the host's setting holds for every manager."},
    /* Read at each label of an attribute (columns.c, compare.c; attr_display.h). */
    [OPT_ATTRIBUTE_DISPLAY] = {"attribute_display", KIND_ENUM, "numbers", "numbers|stars|hidden",
        "attribute_display = stars shows attributes as one to five stars (1 to 4 is one star, 17 to 20 five) instead of numbers, and hidden shows none of them, only a dash, for a harder game: on profiles, squad lists, the player search, training and the comparison. A chairman's numbers stay. A list still sorts by the values, and the site's Squad Hub keeps its numbers. numbers is the original's. The game itself plays the same. In an online game it works on the host's own screens only: a guest sees the original's."},
    /* Read at each build of a player's Transfer tab (future_line.c). */
    [OPT_CLEAR_FUTURE_LINE] = {"clear_future_line", KIND_SWITCH, "off", NULL,
        "clear_future_line = on draws the line of a player's Future (his Transfer tab) that names a team mate like the other lines, without the darker band and the thicker letters. off keeps the original's. The game itself plays the same. In an online game it works on the host's own screens only: a guest sees the original's."},
    /* Read at each build of the tactics screen (columns.c). */
    [OPT_TACTICS_POSITIONS] = {"tactics_positions", KIND_SWITCH, "off", NULL,
        "tactics_positions = on shows each player's position(s) on the tactics screen in every entry of its View menu (Goals, Form, Average Rating, Passing, Tackling and the rest), between his name and the value; off shows them in Position(s), and where match_columns shows them. The game itself plays the same. In an online game it works on the host's own screens only: a guest sees the original's."},
    /* Read at each build of the match screen and of a past match's screen (scoreboard.c). */
    [OPT_MIDDLE_SCORES] = {"middle_scores", KIND_SWITCH, "off", NULL,
        "middle_scores = on puts the two scores at the top of the match screens side by side in the middle, between the names of the teams; off keeps each score at the right end of its team's name, as the original. The game itself plays the same. In an online game it works on the host's own screens only: a guest sees the original's."},
    /* Read each time the game looks at an unsettled player's asking price (price_complaints.c, price_complaints.py). */
    [OPT_NO_PRICE_COMPLAINTS] = {"no_price_complaints", KIND_SWITCH, "off", NULL,
        "no_price_complaints = on stops the players of your club getting upset about the asking price you set for them (Thinks the club's valuation of him is unrealistic): in the original an unsettled player does when the price is far above his value. One who complains about it already stops within days. Every other complaint stays, and so does a transfer request already made. off is the original's. This changes the game. In an online game the host's setting holds for every manager."},
    /* Read when a transfer (not a loan) to a human's club is completed (keep_notes.c). */
    [OPT_KEEP_NOTES] = {"keep_notes", KIND_SWITCH, "off", NULL,
        "keep_notes = on keeps your manager's note on a player when you buy him. The original deletes it on the day he joins. A note with the reason Transfer Prospect then has the reason None, and one with that reason and no text goes. A note on a player you take on loan stays either way. A note that is gone already does not come back. off is the original's. In an online game the host's setting holds for every manager."},
    /* Read each time the game asks if a club may bid for a player (loan_bids.c, loan_bids.py). */
    [OPT_NO_BIDS_ON_LOAN] = {"no_bids_on_loan", KIND_SWITCH, "off", NULL,
        "no_bids_on_loan = on stops every club, yours and the computer's, bidding for a player who is out on loan at another club, the club that has him too: Approach To Buy then says that he is on loan. It ends with the loan. A free transfer at the end of his contract stays possible, and so do a bid and a deal from before the loan. off is the original's: any club may bid for him. This changes the game; it can be switched at any time. In an online game the host's setting holds for every manager."},
    /* Read at each build of a profile's Contract tab (any_squad_status.c, any_squad_status.py). */
    [OPT_ANY_SQUAD_STATUS] = {"any_squad_status", KIND_SWITCH, "off", NULL,
        "any_squad_status = on shows the squad status of a computer club's player on the Contract tab of his profile, as for your own players: what his club thinks of him. Nothing shows where his club has not judged him yet (small clubs of leagues that are not loaded), nor at the club of another human manager. off shows it for your own players only, as the original. The game itself plays the same. In an online game it works on the host's own screens only: a guest sees the original's."},
    /* Read at each Auto Save and at the end of a load (auto_save.c). */
    [OPT_AUTO_SAVE_OWN_FILE] = {"auto_save_own_file", KIND_SWITCH, "off", NULL,
        "auto_save_own_file = on makes the game's Auto Save (Game Options, Game Settings) write a file of its own, <name> (auto).sav, in place of the one before it (<name> (auto 2).sav when a save of your own has that name); the save you made yourself stays as you saved it, and Exit Game asks to save as long as it is behind. The auto file takes the room of one more save, and save_backups keeps no copies of it. off saves over the save you play, as the original. Auto Save itself is off until you choose how often. The game itself plays the same."},
    /* On from the start for everyone who has it (the owner). Its early access must not open it, so locked it is off. */
    [OPT_SQUAD_SELECTION_PRESETS] = {"squad_selection_presets", KIND_SWITCH, "on", NULL,
        "squad_selection_presets = on adds a drop-down and a Save button to the squad screen of your own squads: save the selection on the screen (the eleven, the bench, the captain, the takers and the tactic) as a preset, up to ten for each squad, and put a preset in place with a click. off takes them away; the presets stay in the saved game.", 0, "off"},
    /* Read at each build of a club's General Info view (facilities_number.c, facilities_number.py). */
    [OPT_FACILITIES_NUMBER] = {"facilities_number", KIND_SWITCH, "off", NULL,
        "facilities_number = on shows a club's training facilities also as a number out of 20 on its General Info, after the words, as in Good facilities (15/20). The words go by the size of the club, the number does not. off shows the words only, as the original. The game itself plays the same. In an online game it works on the host's own screens only: a guest sees the original's."},
    /* 0.8.0 slice 5: the Rules tab sets them on the start screen, and a new game takes them (rules.c). */
#define X(NAME, id, heading, key, values, first, label) [OPT_RULE_##NAME] = {key, KIND_ENUM, "off", values, \
        key " = " values " (" label "). A rule option of a new game. Each game keeps the value it started with."},
    RULE_LIST(X)
#undef X
};

#define TEXT_MAX 1100
static char text_value[OPT_COUNT][TEXT_MAX];   /* the current text of each option */
static int present[OPT_COUNT];                 /* the file has a line for the option */
static int loaded;
static char file_path[TEXT_MAX];               /* the settings file of options_load */
/* A value the browser page gave the running game (options_set_running): applied again after each options_load, so
 * the page's choice counts whichever comes first, the page's call or main()'s read of settings.txt (win_read_settings,
 * display.c). A value written to the file (options_set) ends it. */
static char running_value[OPT_COUNT][TEXT_MAX];
static int has_running[OPT_COUNT];

static void lower(char *s)
{
    for (; *s; s++) *s = (char)tolower((unsigned char)*s);
}

/* 1 or 0 for a switch word, -1 for any other word. */
static int parse_switch(const char *v)
{
    static const char *const yes[] = {"on", "yes", "true"}, *const no[] = {"off", "no", "false"};
    for (int i = 0; i < 3; i++) {
        if (!strcmp(v, yes[i])) return 1;
        if (!strcmp(v, no[i])) return 0;
    }
    return -1;
}

/* The index of word v in the list "a|b|c", or -1. */
static int parse_enum(const char *list, const char *v)
{
    size_t n = strlen(v);
    int index = 0;
    for (const char *p = list; ; index++) {
        const char *end = strchr(p, '|');
        size_t len = end ? (size_t)(end - p) : strlen(p);
        if (len == n && !strncmp(p, v, n)) return index;
        if (!end) return -1;
        p = end + 1;
    }
}

/* A word of an option that was a switch before and is a choice now: on gives the old look. attribute_colours
 * was a switch up to 0.7.x, so its on, yes and true read as bosman and its off, no and false as off. */
static void legacy_word(int id, char *word)
{
    if (id != OPT_ATTRIBUTE_COLOURS && id != OPT_PAUSE_MINOR_INJURY) return;
    int on = parse_switch(word);
    if (on >= 0) snprintf(word, TEXT_MAX, "%s", on ? (id == OPT_ATTRIBUTE_COLOURS ? "bosman" : "on") : "off");
}

/* The first values of an option that a lock of its new values leaves open; 0 for an option without such values. */
static int open_of(int id) { return id == OPT_RULE_RESTRICTED_TACTICS ? 2 : defs[id].open; }

/* Under a partial lock (options_lock_open), whether the word is one of the values still waiting. */
static int lock_refuses(int id, const char *word);

/* A rule option of off and on takes the words of a switch too. */
static void rule_switch_word(const OptionDef *d, char *word)
{
    if (d->kind != KIND_ENUM || (strcmp(d->values, "off|on") && d != &defs[OPT_RULE_RESTRICTED_TACTICS])) return;
    int on = parse_switch(word);
    if (on >= 0) strcpy(word, on ? "on" : "off");
}

static void reset(void)
{
    for (int id = 0; id < OPT_COUNT; id++) {
        snprintf(text_value[id], TEXT_MAX, "%s", defs[id].def);
        present[id] = 0;
    }
    loaded = 1;
}

/* A custom data set: "folder:" and a name. The name keeps its case. */
static int is_custom_database(int id, const char *v)
{
    return id == OPT_DATABASE && !strncmp(v, "folder:", 7) && v[7];
}

/* Sets option id from the word in the file. A word that does not fit keeps the default. */
static void set_value(const char *path, int id, const char *value)
{
    const OptionDef *d = &defs[id];
    char word[TEXT_MAX];
    snprintf(word, sizeof word, "%s", value);
    if (d->kind == KIND_TEXT) {
        snprintf(text_value[id], TEXT_MAX, "%s", word);
        return;
    }
    if (is_custom_database(id, word)) {
        snprintf(text_value[id], TEXT_MAX, "%s", word);
        return;
    }
    lower(word);
    legacy_word(id, word);
    rule_switch_word(d, word);
    int ok = d->kind == KIND_SWITCH ? parse_switch(word) >= 0 : parse_enum(d->values, word) >= 0;
    if (ok) {
        snprintf(text_value[id], TEXT_MAX, "%s", word);
    } else {
        snprintf(text_value[id], TEXT_MAX, "%s", d->def);
        fprintf(stderr, "cm0102_recomp: %s: unknown value \"%s\" for %s, so the default %s is used.\n", path,
                value, d->name, d->def);
    }
}

/* Reads one line. Sets present[] and the value for a known option. Other lines have no effect. */
static void read_line(const char *path, char *line)
{
    char *p = line;
    while (isspace((unsigned char)*p)) p++;
    if (*p == '#' || !*p) return;
    char key[64];
    size_t n = 0;
    while (isalnum((unsigned char)*p) || *p == '_') {
        if (n < sizeof key - 1) key[n++] = (char)tolower((unsigned char)*p);
        p++;
    }
    key[n] = 0;
    while (*p == ' ' || *p == '\t') p++;
    if (!n || *p != '=') return;
    p++;
    while (isspace((unsigned char)*p)) p++;
    char *end = p + strlen(p);
    while (end > p && isspace((unsigned char)end[-1])) end--;
    *end = 0;
    for (int id = 0; id < OPT_COUNT; id++) {
        if (strcmp(key, defs[id].name)) continue;
        present[id] = 1;
        set_value(path, id, p);
        return;
    }
}

static int lock_on[OPT_COUNT];                    /* 0, LOCK_WHOLE or LOCK_NEW (options_lock) */
static char lock_kept[OPT_COUNT][TEXT_MAX];      /* the value of a locked option, back when it unlocks */

static const char *locked_value(int id) { return defs[id].locked ? defs[id].locked : defs[id].def; }

static void load_file(const char *path);

/* Whether settings.txt has been read (main: win_read_settings); a change before that would be read over. */
int options_loaded(void) { return loaded; }

void options_load(const char *path)
{
    load_file(path);
    for (int id = 0; id < OPT_COUNT; id++) {
        if (has_running[id]) snprintf(text_value[id], TEXT_MAX, "%s", running_value[id]);
        if (lock_on[id] == LOCK_WHOLE) {                  /* still locked (options_lock): the file's value aside */
            snprintf(lock_kept[id], TEXT_MAX, "%s", text_value[id]);
            snprintf(text_value[id], TEXT_MAX, "%s", locked_value(id));
        }
    }
}

static void load_file(const char *path)
{
    reset();
    snprintf(file_path, sizeof file_path, "%s", path);
    int missing_file = 0, ends_with_newline = 1;
    FILE *f = host_fopen(path, "r");
    int open_err = f ? 0 : errno;
    if (!f && open_err == ENOENT) {
        /* A write that stopped half way on Windows can leave the old file as settings.txt.bak. Use it. */
        char bak[TEXT_MAX + 8];
        snprintf(bak, sizeof bak, "%s.bak", path);
        if (host_rename(bak, path) == 0) f = host_fopen(path, "r");
    }
    if (!f) {
        if (open_err != ENOENT) return;      /* the file exists and cannot be opened: write nothing */
        missing_file = 1;
    } else {
        char line[TEXT_MAX + 128];
        int c, len = 0, too_long = 0;
        /* Read by character, so that a long line is cut and not read as two. */
        while ((c = fgetc(f)) != EOF) {
            ends_with_newline = c == '\n';
            if (c == '\n') {
                line[len] = 0;
                if (!too_long) read_line(path, line);
                len = 0;
                too_long = 0;
            } else if (len < (int)sizeof line - 1) {
                line[len++] = (char)c;
            } else {
                too_long = 1;
            }
        }
        if (len && !too_long) {
            line[len] = 0;
            read_line(path, line);
        }
        fclose(f);
    }

    /* The test switch RECOMP_SEASON_CODE=off (Q342, season.c) writes no season line: the file stays as a
     * build without the season code leaves it. */
    const char *season_code = getenv("RECOMP_SEASON_CODE");
    int no_season_line = season_code && !strcmp(season_code, "off") && !present[OPT_SEASON];
    if (no_season_line) present[OPT_SEASON] = 1;
    int missing = 0;
    for (int id = 0; id < OPT_COUNT; id++) missing += !present[id];
    if (no_season_line) present[OPT_SEASON] = 0;
    if (!missing) return;

    /* A new file gets a header. A file of the player only gets the lines that it lacks, at the end. */
    f = host_fopen(path, missing_file ? "w" : "a");
    if (!f) return;
    if (missing_file) {
        fputs("# CM 01/02: Bosman Edition settings.\n"
              "# Each option has one line: name = value. A switch takes on or off. Yes, no, true and false work too.\n",
              f);
    } else if (!ends_with_newline) {
        fputc('\n', f);
    }
    for (int id = 0; id < OPT_COUNT; id++) {
        if (present[id] || (no_season_line && id == OPT_SEASON)) continue;
        fprintf(f, "# %s\n%s = %s\n", defs[id].comment, defs[id].name, defs[id].def);
    }
    fclose(f);
}

int options_bool(OptionId id)
{
    if (!loaded) reset();
    return id < OPT_COUNT && defs[id].kind == KIND_SWITCH && parse_switch(text_value[id]) == 1;
}

const char *options_string(OptionId id)
{
    if (!loaded) reset();
    return id < OPT_COUNT ? text_value[id] : "";
}

int options_enum(OptionId id)
{
    if (!loaded) reset();
    if (id >= OPT_COUNT || defs[id].kind != KIND_ENUM) return 0;
    if (is_custom_database((int)id, text_value[id])) return DATABASE_CUSTOM;
    int index = parse_enum(defs[id].values, text_value[id]);
    /* A value that waits: the last open one; of a rule whose first values are another rule (LOCK_NEW), the default. */
    if (lock_on[id] == LOCK_NEW && index >= open_of(id)) index = defs[id].open ? open_of(id) - 1 : 0;
    return index;
}

/* The option name of a line, in lower case, or "" for a comment or another line. */
static void option_key(const char *line, char *key, size_t room)
{
    const char *p = line;
    size_t n = 0;
    while (*p == ' ' || *p == '\t') p++;    /* not a line break: a blank line is not part of the next line */
    while (isalnum((unsigned char)*p) || *p == '_') {
        if (n < room - 1) key[n++] = (char)tolower((unsigned char)*p);
        p++;
    }
    while (*p == ' ' || *p == '\t') p++;
    key[*p == '=' ? n : 0] = 0;
}

/* The value to write for option id, from the word that the caller gives: switches become on or off,
 * enums become lower case, text loses the spaces at its ends. Returns 0 when the word does not fit. */
static int normalise(int id, const char *value, char *out)
{
    const OptionDef *d = &defs[id];
    if (!value || strlen(value) >= TEXT_MAX) return 0;
    snprintf(out, TEXT_MAX, "%s", value);
    /* A line break in a value would write a second line into the file. */
    for (const char *c = out; *c; c++)
        if ((unsigned char)*c < 0x20 && *c != '\t') return 0;
    char *end = out + strlen(out);
    while (end > out && isspace((unsigned char)end[-1])) *--end = 0;
    char *start = out;
    while (isspace((unsigned char)*start)) start++;
    memmove(out, start, strlen(start) + 1);
    if (d->kind == KIND_TEXT) return 1;
    if (is_custom_database(id, out)) return 1;
    lower(out);
    legacy_word(id, out);
    rule_switch_word(d, out);
    if (d->kind == KIND_SWITCH) {
        int on = parse_switch(out);
        if (on < 0) return 0;
        snprintf(out, TEXT_MAX, "%s", on ? "on" : "off");
        return 1;
    }
    return parse_enum(d->values, out) >= 0;
}

/* The whole file at path in one block (NUL at the end), or NULL with *missing set to 1 when the file
 * does not exist, or NULL with *missing 0 when it cannot be read. */
static char *read_whole(const char *path, size_t *size, int *missing)
{
    *missing = 0;
    FILE *f = host_fopen(path, "rb");
    if (!f) { *missing = errno == ENOENT; return NULL; }
    size_t cap = 65536, n = 0;
    char *text = malloc(cap + 1);
    while (text) {
        size_t got = fread(text + n, 1, cap - n, f);
        n += got;
        if (n < cap) break;
        char *bigger = realloc(text, cap * 2 + 1);
        if (!bigger) { free(text); text = NULL; break; }
        text = bigger;
        cap *= 2;
    }
    int ok = text && !ferror(f);
    fclose(f);
    if (!ok) { free(text); return NULL; }
    text[n] = 0;
    *size = n;
    return text;
}

/* Puts the new file in place of the old one. The old file stays whole when this fails. */
static int replace_file(const char *tmp_path, const char *path)
{
    if (host_replace(tmp_path, path) == 0) return 1;
    /* Fallback: move the old file aside, then restore it if the second move fails. */
    char bak_path[TEXT_MAX + 8];
    snprintf(bak_path, sizeof bak_path, "%s.bak", path);
    host_unlink(bak_path);
    if (host_rename(path, bak_path) != 0) return 0;
    if (host_rename(tmp_path, path) != 0) {
        host_rename(bak_path, path);
        return 0;
    }
    host_unlink(bak_path);
    return 1;
}

/* Writes the option to the settings file. 1 when the file is written or already has the value. */
static int write_option(int id, const char *value)
{
    if (!file_path[0]) return 1;
    size_t n = 0;
    int missing = 0;
    char *text = read_whole(file_path, &n, &missing);
    if (!text) {
        if (!missing) {
            fprintf(stderr, "cm0102_recomp: cannot read %s, so %s is not saved\n", file_path, defs[id].name);
            return 0;
        }
        text = calloc(1, 1);      /* the file is gone: write a new one with this option */
        if (!text) return 0;
    }
    /* Refuse a file that is not plain text: a NUL (UTF-16) or a bare CR (old Mac line ends). */
    int plain = strlen(text) == n;
    for (size_t k = 0; plain && k < n; k++)
        if (text[k] == '\r' && (k + 1 >= n || text[k + 1] != '\n')) plain = 0;
    if (!plain) {
        free(text);
        fprintf(stderr, "cm0102_recomp: %s is not plain text with LF or CRLF line ends, so %s is not saved\n",
                file_path, defs[id].name);
        return 0;
    }
    /* Build the new text in memory: the old text, with the option's lines replaced. */
    size_t matches = 0;
    for (char *line = text; *line;) {
        char *end = strchr(line, '\n');
        char key[64];
        option_key(line, key, sizeof key);
        matches += !strcmp(key, defs[id].name);
        line += end ? (size_t)(end - line) + 1 : strlen(line);
    }
    size_t room = n + matches * (strlen(defs[id].name) + strlen(value) + 8) + strlen(defs[id].comment) +
                  strlen(defs[id].name) + strlen(value) + 64;
    char *out = malloc(room);
    if (!out) { free(text); return 0; }
    const char *nl = strchr(text, '\n');
    const char *eol = nl && nl > text && nl[-1] == '\r' ? "\r\n" : "\n";   /* the file's own line end for added lines */
    size_t o = 0;
    int found = 0;
    for (char *line = text; *line;) {
        char *end = strchr(line, '\n');
        size_t len = end ? (size_t)(end - line) + 1 : strlen(line);
        char key[64];
        option_key(line, key, sizeof key);
        if (!strcmp(key, defs[id].name)) {
            const char *own = end ? (len > 1 && end[-1] == '\r' ? "\r\n" : "\n") : "";
            o += (size_t)snprintf(out + o, room - o, "%s = %s%s", defs[id].name, value, own);
            found = 1;
        } else {
            memcpy(out + o, line, len);
            o += len;
        }
        line += len;
    }
    if (!found) {
        if (n && text[n - 1] != '\n') { memcpy(out + o, eol, strlen(eol)); o += strlen(eol); }
        o += (size_t)snprintf(out + o, room - o, "# %s%s%s = %s%s", defs[id].comment, eol, defs[id].name, value, eol);
    }
    int same = o == n && !memcmp(out, text, n);
    free(text);
    if (same) { free(out); return 1; }

    char tmp_path[TEXT_MAX + 8];
    snprintf(tmp_path, sizeof tmp_path, "%s.tmp", file_path);
    FILE *f = host_fopen(tmp_path, "wb");
    if (!f) {
        free(out);
        fprintf(stderr, "cm0102_recomp: cannot write %s, so %s is not saved\n", tmp_path, defs[id].name);
        return 0;
    }
    int write_ok = fwrite(out, 1, o, f) == o && fflush(f) == 0 && host_sync(f) == 0 && !ferror(f);
    if (fclose(f) != 0) write_ok = 0;
    free(out);
    if (write_ok) write_ok = replace_file(tmp_path, file_path);
    if (!write_ok) {
        host_unlink(tmp_path);
        fprintf(stderr, "cm0102_recomp: cannot write %s, so %s is not saved\n", file_path, defs[id].name);
    }
    return write_ok;
}

int options_set(OptionId id, const char *value)
{
    if (!loaded) reset();
    if (options_locked(id)) return 0;                     /* early access: not for this player yet */
    char word[TEXT_MAX];
    if (id >= OPT_COUNT || !normalise((int)id, value, word) || lock_refuses((int)id, word)) return 0;
    snprintf(text_value[id], TEXT_MAX, "%s", word);       /* the running game has the value now */
    has_running[id] = 0;                                  /* the file's value counts again */
    int saved = write_option((int)id, word);
    if (saved) present[id] = 1;
    return saved ? 1 : -1;
}

int options_set_running(OptionId id, const char *value)
{
    if (!loaded) reset();
    if (options_locked(id)) return 0;
    char word[TEXT_MAX];
    if (id >= OPT_COUNT || !normalise((int)id, value, word) || lock_refuses((int)id, word)) return 0;
    snprintf(text_value[id], TEXT_MAX, "%s", word);
    snprintf(running_value[id], TEXT_MAX, "%s", word);    /* kept over the next options_load */
    has_running[id] = 1;
    return 1;
}

int options_set_enum(OptionId id, const char *value)
{
    if (id >= OPT_COUNT || defs[id].kind != KIND_ENUM) return 0;
    return options_set(id, value);
}

int options_open_values(OptionId id, int locked)
{
    if (id >= OPT_COUNT || !locked) return 0;
    return defs[id].open || locked == LOCK_NEW ? open_of((int)id) : 0;
}

int options_lock(OptionId id, int locked)
{
    if (!loaded) reset();
    if (id >= OPT_COUNT) return 0;
    int to = !locked ? 0 : options_open_values(id, locked) ? LOCK_NEW : LOCK_WHOLE;
    if (lock_on[id] == to) return 0;
    if (lock_on[id] == LOCK_WHOLE) snprintf(text_value[id], TEXT_MAX, "%s", lock_kept[id]);
    if (to == LOCK_WHOLE) {                               /* LOCK_NEW: the value stays, options_enum caps it */
        snprintf(lock_kept[id], TEXT_MAX, "%s", text_value[id]);
        snprintf(text_value[id], TEXT_MAX, "%s", locked_value(id));
    }
    lock_on[id] = to;
    return 1;
}

int options_locked(OptionId id) { return id < OPT_COUNT && lock_on[id] == LOCK_WHOLE; }

int options_lock_open(OptionId id) { return id < OPT_COUNT && lock_on[id] == LOCK_NEW ? open_of((int)id) : 0; }

int options_open_value(OptionId id, const char *value)
{
    char word[TEXT_MAX];
    if (id >= OPT_COUNT || !open_of((int)id)) return 1;
    return normalise((int)id, value, word) && parse_enum(defs[id].values, word) < open_of((int)id);
}

static int lock_refuses(int id, const char *word)
{
    return lock_on[id] == LOCK_NEW && parse_enum(defs[id].values, word) >= open_of(id);
}

int options_find(const char *name)
{
    for (int id = 0; name && id < OPT_COUNT; id++)
        if (defs[id].name && !strcmp(defs[id].name, name)) return id;
    return -1;
}

int options_check(OptionId id, const char *value)
{
    char word[TEXT_MAX];
    return id < OPT_COUNT && value && normalise((int)id, value, word) && !lock_refuses((int)id, word);
}

const char *options_name(OptionId id)
{
    return id < OPT_COUNT ? defs[id].name : "";
}
