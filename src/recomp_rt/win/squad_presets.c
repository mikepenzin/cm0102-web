/* Squad selection presets (docs/specs/2026-12-31-squad-selection-presets.md; option squad_selection_presets): the manager
 * keeps up to ten selections for each of his squads. On the squad screen, between Sort By and Assistant, stand a drop-down
 * with his presets and the button Save (squad_presets_row, called by assistant.c).
 *
 * The game keeps the team of a club in a row of 0x91 bytes at [store + 0x601], the row number from 0x8982b0 (club, team):
 *   +0x02 the 20 staff ids (0x896985, 0x896b98), +0x52 the captain (0x897971), +0x56 two playmakers (0x897e44), +0x5e the
 *   five set pieces with a first and a second choice (0x897a47), +0x86 eleven shootout takers, each a place 0 to 19
 *   (0x8980c2). +0x00 is not the team's (0x8967d0) and is never copied.
 * The tactic is the block of 0x18e3 bytes that 0x896660 (club, team) gives; the tactics screen writes it back as one copy,
 * its lookup included (0x8a80f7..0x8a810a), and so does this file.
 *
 * Saving reads the row. Choosing writes the selection at once with the game's own functions, every field, the empty ones
 * too: the clear 0x896fe0 empties only the 20 players. Players who cannot play are replaced (picker_fill), and a box says
 * who and why. 0x896a90 drops the game's own undo copy (0x896b9c..0x896bd4), which has no tactic either, so Undo has a
 * copy here.
 *
 * Not while the club's match is under way: each side of a match writes its own copy of the row back when it is taken away
 * (0x6dbb10 from 0x6b9863; in_match).
 *
 * "Changed" (Save live, the star): differs(). The tactics screen makes the order of the shootout again whenever it is opened
 * (0x8a9370, called at 0x8a7bfc), so the order that the game made is kept with the preset and counts as its own (takers_made).
 *
 * The boxes are screens of the runtime on the game's stack, pushed with flag 1 as Game Settings (0x8238bb). The host of an
 * online game builds the screens of its guests too, so what a box knows is kept for each player slot, and the presets are
 * those of the slot's manager. All texts are in the runtime's own memory: a block on the game's heap would move later
 * ones and change later days (assistant.c). */
#include "win.h"
#include "options.h"
#include "own_screen.h"
#include "rules.h"
#include "squad_presets.h"
#include "squad_size.h"
#include "presets_store.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SCREENS 0xb74450u
#define PUSH 0x7fe600u              /* thiscall on S (build, input, flag, leave, exit) */
#define BACKGROUND_OFF 0x41c0d0u
#define COLOUR 0x5e4800u
#define BOX_TEXT 0x803fd0u
#define AREA_CREATE 0x55fba0u
#define WIDGET_CREATE 0x55f990u
#define CELL_BUTTON 0x8040a0u
#define CELL_LABEL 0x804100u
#define TEXT_WIDTH 0x5e5ad0u        /* cdecl (font, text): the width in screen pixels */
#define POPUP_COLOUR 0xae31aau       /* u16 colours that the Filter items use (0x458b45, 0x458bb6) */
#define ITEM_HIGHLIGHT 0xaebdecu
#define ITEM_TEXT 0xaebdeau
#define PLAYER_SLOT 0xb77c7au
#define PLAYER_MANAGER 0xb74c26u
#define WIDGETS 0xba95eu
#define WIDGET_SIZE 0x18cu
#define TEXT_YELLOW 0xaebdecu
#define TEXT_TITLE 0xaebdeau
#define TEXT_LIGHT 0xae3154u
#define FIELD_COLOUR 0xaebe04u
#define BUTTON_COLOUR 0xae317eu
#define BUTTON_TEXT 0xae3184u

#define STORE 0xde1d08u
#define ROWS_AT 0x601u
#define ROW_SIZE 0x91u
#define ROW_PLAYERS 0x02u
#define ROW_CAPTAIN 0x52u
#define ROW_PLAYMAKERS 0x56u
#define ROW_PIECES 0x5eu
#define ROW_SHOOTOUT 0x86u
#define ROW_OF 0x8982b0u            /* thiscall (club, team) */
#define TACTIC_OF 0x896660u         /* thiscall (club, team) */
#define T_POSITION 0x12du           /* the 11 positions; after them the arrows, the places and the instructions */
#define T_LOOKUP 0x5ebu             /* made from the places by 0x5b7160 whenever the tactics screen closes */
#define STAFF_COUNT 0xae2364u
#define STAFF_TABLE 0xae23bcu
#define STAFF_SIZE 0x6eu
#define CLUB_COUNT 0xae235cu
#define NATION_COUNT 0xae2350u      /* the last 2 x nations clubs are the national sides (0x53b97a..0x53b993) */
#define MATCH_DAY 0xb67a50u
#define TODAY 0xae2c90u
#define ELIGIBILITY 0xde1f54u

#define FIELD_ID 0x7d80u            /* ids that the original does not use */
#define BUTTON_ID 0x7d81u           /* data: the action, and a number (a staff id at most) from bit 8 on */
#define CLOSE 0xfffffff7u           /* -9 */
#define REBUILD 0xfffffff5u         /* -0xb */
#define NEW_SCREEN 0xfffffffcu      /* -4 */
#define NAME_MAX_LEN 24
#define SLOTS_MAX 16
#define ITEM_ID 0x60u               /* the items and Save on the squad screen: the id of the Assistant items (assistant.c PICK_ID) */

/* ---- the words, in the game's language ---- */

enum {
    L_NONE, L_NONE_SHORT, L_SAVE_ITEM, L_RENAME_ITEM, L_DELETE, L_UNDO, L_SAVE, L_CANCEL, L_SAVE_TITLE, L_RENAME_TITLE,
    L_DELETE_TITLE, L_DELETE_ASK, L_NOTE, L_TYPE, L_TAKEN_ALREADY, L_FULL, L_EMPTY, L_YES, L_NO, L_OK, L_MISSING,
    L_PLAYS, L_BENCH, L_NOBODY, L_NO_KEEPER, L_INJURED, L_AWAY, L_LOAN, L_BANNED, L_CUP_TIED, L_REGISTERED,
    L_ELIGIBLE, L_PERMIT, L_ABSENT, L_CANNOT, L_LEFT, L_LIMIT, L_FORMER, LABELS
};

#define LANGUAGES 10
#define GAME_LANGUAGE 0x9eb2dcu     /* s32, what 0x66f4d0 returns: 1 English, 2 French and on in this order (0x535930) */

static const char *const labels[LABELS][LANGUAGES] = {
    [L_NONE] = {"Squad selection presets", "Présélections d'équipe", "Aufstellungsvorlagen", "Preset di formazione",
        "Alineaciones predefinidas", "Skabeloner til holdet", "Opstellingspresets", "Lagoppstillingsmaler",
        "Predefinições de equipa", "Laguttagningsmallar"},
    /* The same in few letters, for the classic picture where the whole words do not fit. */
    [L_NONE_SHORT] = {"Selection presets", "Présélections", "Vorlagen", "Preset", "Alineaciones", "Skabeloner", "Presets", "Maler",
        "Predefinições", "Mallar"},
    [L_SAVE_ITEM] = {"Save...", "Enregistrer...", "Speichern...", "Salva...", "Guardar...", "Gem...", "Opslaan...",
        "Lagre...", "Guardar...", "Spara..."},
    [L_RENAME_ITEM] = {"Rename...", "Renommer...", "Umbenennen...", "Rinomina...", "Renombrar...", "Omdøb...",
        "Hernoemen...", "Nytt navn...", "Mudar nome...", "Byt namn..."},
    [L_DELETE] = {"Delete", "Supprimer", "Löschen", "Elimina", "Eliminar", "Slet", "Wissen", "Slett", "Apagar",
        "Radera"},
    [L_UNDO] = {"Undo", "Annuler", "Rückgängig", "Annulla", "Deshacer", "Fortryd", "Ongedaan maken", "Angre", "Anular",
        "Ångra"},
    [L_SAVE] = {"Save", "Enregistrer", "Speichern", "Salva", "Guardar", "Gem", "Opslaan", "Lagre", "Guardar",
        "Spara"},
    [L_CANCEL] = {"Cancel", "Annuler", "Abbrechen", "Annulla", "Cancelar", "Annuller", "Annuleren", "Avbryt",
        "Cancelar", "Avbryt"},
    [L_SAVE_TITLE] = {"Save squad selection preset", "Enregistrer la présélection d'équipe",
        "Aufstellungsvorlage speichern", "Salva preset di formazione", "Guardar alineación predefinida",
        "Gem skabelon til holdet", "Opstellingspreset opslaan", "Lagre lagoppstillingsmal",
        "Guardar predefinição de equipa", "Spara laguttagningsmall"},
    [L_RENAME_TITLE] = {"Rename squad selection preset", "Renommer la présélection d'équipe",
        "Aufstellungsvorlage umbenennen", "Rinomina preset di formazione", "Renombrar alineación predefinida",
        "Omdøb skabelon til holdet", "Opstellingspreset hernoemen", "Gi lagoppstillingsmalen nytt navn",
        "Mudar nome da predefinição de equipa", "Byt namn på laguttagningsmall"},
    [L_DELETE_TITLE] = {"Delete squad selection preset", "Supprimer la présélection d'équipe",
        "Aufstellungsvorlage löschen", "Elimina preset di formazione", "Eliminar alineación predefinida",
        "Slet skabelon til holdet", "Opstellingspreset wissen", "Slett lagoppstillingsmal",
        "Apagar predefinição de equipa", "Radera laguttagningsmall"},
    [L_DELETE_ASK] = {"Delete the squad selection preset %s?", "Supprimer la présélection d'équipe %s ?",
        "Die Aufstellungsvorlage %s löschen?", "Eliminare il preset di formazione %s?",
        "¿Eliminar la alineación predefinida %s?", "Slet skabelonen til holdet %s?", "De opstellingspreset %s wissen?",
        "Slette lagoppstillingsmalen %s?", "Apagar a predefinição de equipa %s?", "Radera laguttagningsmallen %s?"},
    [L_NOTE] = {"The same name replaces it. Another name makes a new one.",
        "Le même nom la remplace. Un autre nom en crée une nouvelle.",
        "Derselbe Name ersetzt sie. Ein anderer legt eine neue an.",
        "Lo stesso nome lo sostituisce. Un altro ne crea uno nuovo.",
        "El mismo nombre la sustituye. Otro nombre crea una nueva.",
        "Samme navn erstatter den. Et andet navn laver en ny.",
        "Dezelfde naam vervangt hem. Een andere naam maakt een nieuwe.",
        "Samme navn erstatter den. Et annet navn lager en ny.", "O mesmo nome substitui-a. Outro nome cria uma nova.",
        "Samma namn ersätter den. Ett annat namn gör en ny."},
    [L_TYPE] = {"Type a name.", "Tapez un nom.", "Namen eingeben.", "Scrivi un nome.", "Escribe un nombre.",
        "Skriv et navn.", "Typ een naam.", "Skriv et navn.", "Escreva um nome.", "Skriv ett namn."},
    [L_TAKEN_ALREADY] = {"Another preset has this name.", "Une autre présélection porte ce nom.",
        "Eine andere Vorlage heißt so.", "Un altro preset ha questo nome.", "Otra alineación tiene ese nombre.",
        "En anden skabelon har dette navn.", "Een andere preset heeft deze naam.", "En annen mal har dette navnet.",
        "Outra predefinição tem esse nome.", "En annan mall har det namnet."},
    [L_FULL] = {"10 are saved, the most there can be. Use one of their names.",
        "10 sont enregistrées, le maximum. Reprenez un de leurs noms.",
        "10 sind gespeichert, mehr geht nicht. Nimm einen der Namen.",
        "10 sono salvati, il massimo. Usa uno dei loro nomi.", "Hay 10 guardadas, el máximo. Usa uno de sus nombres.",
        "10 er gemt, flere kan der ikke være. Brug et af navnene.",
        "Er zijn er 10 opgeslagen, het maximum. Gebruik een van de namen.",
        "10 er lagret, flere går ikke. Bruk et av navnene.", "Há 10 guardadas, o máximo. Use um dos nomes.",
        "10 är sparade, fler får inte plats. Använd ett av namnen."},
    [L_EMPTY] = {"There is no selection to save.", "Il n'y a pas de sélection à enregistrer.",
        "Es gibt keine Aufstellung zum Speichern.", "Non c'è una formazione da salvare.",
        "No hay ninguna alineación que guardar.", "Der er ikke udtaget et hold.",
        "Er is geen opstelling om op te slaan.", "Det er ikke tatt ut noe lag.", "Não há equipa para guardar.",
        "Det finns ingen laguttagning att spara."},
    [L_YES] = {"Yes", "Oui", "Ja", "Sì", "Sí", "Ja", "Ja", "Ja", "Sim", "Ja"},
    [L_NO] = {"No", "Non", "Nein", "No", "No", "Nej", "Nee", "Nei", "Não", "Nej"},
    [L_OK] = {"Ok", "Ok", "Ok", "Ok", "Ok", "Ok", "Ok", "Ok", "Ok", "Ok"},
    [L_MISSING] = {"Not everybody can play", "Des joueurs ne peuvent pas jouer", "Nicht alle können spielen",
        "Non tutti possono giocare", "No todos pueden jugar", "Ikke alle kan spille", "Niet iedereen kan spelen",
        "Ikke alle kan spille", "Nem todos podem jogar", "Alla kan inte spela"},
    [L_PLAYS] = {"%s plays", "%s joue", "%s spielt", "%s gioca", "%s juega", "%s spiller", "%s speelt", "%s spiller",
        "%s joga", "%s spelar"},
    [L_BENCH] = {"%s on the bench", "%s sur le banc", "%s auf der Bank", "%s in panchina", "%s en el banquillo",
        "%s på bænken", "%s op de bank", "%s på benken", "%s no banco", "%s på bänken"},
    [L_NOBODY] = {"Nobody", "Personne", "Niemand", "Nessuno", "Nadie", "Ingen", "Niemand", "Ingen", "Ninguém",
        "Ingen"},
    [L_NO_KEEPER] = {"No goalkeeper", "Pas de gardien", "Kein Torwart", "Nessun portiere", "Sin portero",
        "Ingen målmand", "Geen keeper", "Ingen keeper", "Sem guarda-redes", "Ingen målvakt"},
    [L_INJURED] = {"Injured", "Blessé", "Verletzt", "Infortunato", "Lesionado", "Skadet", "Geblesseerd", "Skadet",
        "Lesionado", "Skadad"},
    [L_AWAY] = {"International duty", "En sélection", "Bei der Nationalelf", "In nazionale", "Con la selección",
        "På landshold", "Bij het nationale team", "På landslaget", "Na seleção", "Med landslaget"},
    [L_LOAN] = {"On loan", "En prêt", "Ausgeliehen", "In prestito", "Cedido", "Udlejet", "Uitgeleend", "Utlånt",
        "Emprestado", "Utlånad"},
    [L_BANNED] = {"Banned", "Suspendu", "Gesperrt", "Squalificato", "Sancionado", "Karantæne", "Geschorst",
        "Utestengt", "Suspenso", "Avstängd"},
    [L_CUP_TIED] = {"Cup-tied", "Déjà joué la coupe", "Im Pokal gebunden", "Ha già giocato la coppa",
        "Ya jugó esta copa", "Spillet for anden klub", "Speelde voor andere club", "Spilt for annen klubb",
        "Já jogou nesta taça", "Spelat för annan klubb"},
    [L_REGISTERED] = {"Not registered", "Pas inscrit", "Nicht gemeldet", "Non iscritto", "No inscrito",
        "Ikke tilmeldt", "Niet ingeschreven", "Ikke påmeldt", "Não inscrito", "Inte anmäld"},
    [L_ELIGIBLE] = {"Not eligible", "Non qualifié", "Nicht spielberechtigt", "Non schierabile", "No puede alinearse",
        "Ikke spilleberettiget", "Niet speelgerechtigd", "Ikke spilleklar", "Não elegível", "Inte spelklar"},
    [L_PERMIT] = {"No work permit", "Sans permis de travail", "Keine Arbeitserlaubnis", "Senza permesso di lavoro",
        "Sin permiso de trabajo", "Ingen arbejdstilladelse", "Geen werkvergunning", "Ingen arbeidstillatelse",
        "Sem visto de trabalho", "Inget arbetstillstånd"},
    [L_ABSENT] = {"Absent", "Absent", "Abwesend", "Assente", "Ausente", "Fraværende", "Afwezig", "Fraværende",
        "Ausente", "Frånvarande"},
    [L_CANNOT] = {"Cannot play", "Ne peut pas jouer", "Kann nicht spielen", "Non può giocare", "No puede jugar",
        "Kan ikke spille", "Kan niet spelen", "Kan ikke spille", "Não pode jogar", "Kan inte spela"},
    [L_LEFT] = {"Has left the club", "A quitté le club", "Nicht mehr im Verein", "Ha lasciato il club",
        "Ha dejado el club", "Har forladt klubben", "Heeft de club verlaten", "Har forlatt klubben", "Deixou o clube",
        "Har lämnat klubben"},
    [L_LIMIT] = {"Foreign player limit", "Limite d'étrangers", "Ausländerlimit", "Limite stranieri",
        "Cupo de extranjeros", "Udlændingegrænse", "Limiet buitenlanders", "Utlendingsgrense",
        "Limite de estrangeiros", "Utlänningsgräns"},
    [L_FORMER] = {"A former player", "Un ancien joueur", "Ein früherer Spieler", "Un ex giocatore", "Un exjugador",
        "En tidligere spiller", "Een oud-speler", "En tidligere spiller", "Um antigo jogador", "En tidigare spelare"},
};

/* The label in the game's language and its letters: cp1252 has the letters of the table at the number of Unicode. */
static const char *label(int i)
{
    static char made[LABELS][72];
    static uint8_t made_in[LABELS];
    uint32_t language = rd32(g_mem, GAME_LANGUAGE);
    if (language < 1 || language > LANGUAGES) language = 1;
    if (made_in[i] == language) return made[i];
    size_t n = 0;
    for (const char *s = labels[i][language - 1]; *s && n < sizeof made[i] - 1; s++) {
        uint8_t c = (uint8_t)*s;
        made[i][n++] = (char)(c < 0x80 ? c : (c & 3) << 6 | ((uint8_t)*++s & 0x3f));
    }
    made[i][n] = 0;
    made_in[i] = (uint8_t)language;
    return made[i];
}


/* ---- calls into the game ---- */

static uint32_t scratch;            /* the runtime's memory: a text and the columns of an area */

static uint32_t call_this(uint32_t fn, uint32_t self, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    cpu.ecx = self;
    uint32_t r = rt_callback(fn, n, args);
    cpu = saved;
    return r;
}

static uint32_t call(uint32_t fn, int n, const uint32_t *args)
{
    Cpu saved = cpu;
    uint32_t r = rt_callback(fn, n, args);
    cpu = saved;
    return r;
}

static uint32_t text(const char *s)
{
    if (!scratch) scratch = win_static_alloc(0x210);
    win_put_str(scratch, s, 0x200);
    return scratch;
}

static uint32_t staff_record(int32_t id)
{
    return id >= 0 && (uint32_t)id < rd32(g_mem, STAFF_COUNT) ? rd32(g_mem, STAFF_TABLE) + (uint32_t)id * STAFF_SIZE : 0;
}

static int32_t id_of(uint32_t staff) { return staff ? (int32_t)rd32(g_mem, staff) : -1; }

/* ---- what each player slot has open ---- */

typedef enum { BOX_NONE, BOX_SAVE, BOX_RENAME, BOX_DELETE, BOX_MISSING } BoxKind;

typedef struct {
    BoxKind kind;
    uint32_t club, team, date;
    int n;                          /* the preset that Rename and Delete are about */
    int missing;                    /* who could not play, why, and who stands in for him (-1 nobody, -2 no goalkeeper) */
    struct { int32_t who, in; uint8_t why, bench; } miss[TEAM_PLAYERS];
    uint32_t field;                 /* the text field's buffer */
    const char *note;
    uint32_t pressed;
} Box;
static Box boxes[SLOTS_MAX];

typedef struct {
    int valid;
    uint32_t club, team, date;
    char used[TEAM_NAME];           /* the preset that was in use before, or "" */
    uint8_t made[TEAM_ELEVEN];      /* its order of the shootout by the game */
    uint8_t row[ROW_SIZE], after[ROW_SIZE], tactic[TEAM_TACTIC_SIZE], tactic_after[TEAM_TACTIC_SIZE];
} Undo;
static Undo undos[SLOTS_MAX];

static int slot(void) { return (int16_t)rd16(g_mem, PLAYER_SLOT) & (SLOTS_MAX - 1); }

/* ---- the game's team and tactic ---- */

static uint32_t row_at(uint32_t club, uint32_t team)
{
    uint32_t store = rd32(g_mem, STORE), a[2] = {club, team};
    if (!store || !club) return 0;
    uint32_t n = call_this(ROW_OF, store, 2, a);
    return rt_unwinding || n == 0xffffffffu ? 0 : rd32(g_mem, store + ROWS_AT) + n * ROW_SIZE;
}

static uint32_t tactic_at(uint32_t club, uint32_t team)
{
    uint32_t a[2] = {club, team};
    return call_this(TACTIC_OF, rd32(g_mem, STORE), 2, a);
}

static PresetSquad squad_of(uint32_t club, uint32_t team)
{
    uint32_t manager = rd32(g_mem, PLAYER_MANAGER + (uint32_t)slot() * 0x300u), id = rd32(g_mem, club);
    uint32_t national = rd32(g_mem, CLUB_COUNT) - 2 * rd32(g_mem, NATION_COUNT);
    PresetSquad s = {0, team != 0, id >= national, id >= national ? id - national : id};
    s.human = manager ? (uint8_t)(rd32(g_mem, STAFF_COUNT) - 1 - rd32(g_mem, manager)) : TEAM_HUMANS;
    return s;
}

/* A temporary grey player (an id at or above the staff count, 0x90d4f0) is never saved: his id is used again. */
static int32_t saved_id(uint32_t at)
{
    int32_t id = (int32_t)rd32(g_mem, at);
    return id >= 0 && (uint32_t)id < rd32(g_mem, STAFF_COUNT) ? id : TEAM_EMPTY;
}

static int tactics_allowed(void) { return rule_value(RULE_RESTRICTED_TACTICS) != 1; }   /* on: no tactic can be loaded */

/* The selection of now. t->tactic points into the game's memory. 0 when there is no player in it. */
static int capture(uint32_t club, uint32_t team, Preset *t)
{
    uint32_t row = row_at(club, team), tactic = row ? tactic_at(club, team) : 0;
    int players = 0;
    if (!row || !tactic) return 0;
    t->squad = squad_of(club, team);
    for (int s = 0; s < TEAM_PLAYERS; s++) {
        t->player[s] = saved_id(row + ROW_PLAYERS + 4 * (uint32_t)s);
        players += t->player[s] >= 0;
    }
    t->captain = saved_id(row + ROW_CAPTAIN);
    for (uint32_t i = 0; i < 2; i++) t->playmaker[i] = saved_id(row + ROW_PLAYMAKERS + 4 * i);
    for (uint32_t i = 0; i < TEAM_PIECES; i++) t->piece[i] = saved_id(row + ROW_PIECES + 4 * i);
    for (uint32_t i = 0; i < TEAM_ELEVEN; i++) {
        int place = (int8_t)rd8(g_mem, row + ROW_SHOOTOUT + i);
        t->shootout[i] = place >= 0 && place < TEAM_PLAYERS ? t->player[place] : TEAM_EMPTY;
        t->position[i] = (uint16_t)rd16(g_mem, tactic + T_POSITION + 2 * i);
    }
    t->tactic = tactics_allowed() ? g_mem + tactic : NULL;
    return players;
}

static int at_club(uint32_t club, int32_t id)
{
    for (uint32_t i = 0, n = rt_squad_slots(club); i < n; i++) {
        uint32_t at = rt_squad_slot(club, i), staff = at ? rd32(g_mem, at) : 0;
        if (staff && id_of(staff) == id) return 1;
    }
    return 0;
}

/* The order of the penalty shootout is the preset's, or the one that the game made itself since (below). */
static int same_takers(const Preset *now, const Preset *t)
{
    int saved = 1, made = t->made[0] != TEAM_NOT_MADE;
    for (int i = 0; i < TEAM_ELEVEN; i++) {
        saved &= now->shootout[i] == t->shootout[i];
        made = made && now->shootout[i] == (t->made[i] < TEAM_PLAYERS ? now->player[t->made[i]] : TEAM_EMPTY);
    }
    return saved || made;
}

/* The tactics screen of a manager's own club puts the best takers of the day into the row whenever it is opened (0x8a9370
 * from 0x8a7bfc), over the order that stood there. The manager changed nothing, so the preset in use remembers that order.
 * thiscall: the club at +0, the team at +8. */
void o_008a9370(void);
RT_WRAP(008a9370, takers_made)
{
    uint32_t screen = cpu.ecx;
    o_008a9370();
    if (rt_unwinding || !options_bool(OPT_SQUAD_SELECTION_PRESETS)) return;
    Cpu saved = cpu;
    uint32_t club = rd32(g_mem, screen), team = rd32(g_mem, screen + 8), row = row_at(club, team);
    if (row) {
        PresetSquad squad = squad_of(club, team);
        Preset *t = presets_at(&squad, presets_used(&squad));
        if (t) memcpy(t->made, g_mem + row + ROW_SHOOTOUT, TEAM_ELEVEN);
    }
    cpu = saved;
}

/* The selection on the screen is not the preset's any more: the eleven and their places, the bench in its order as far as the
 * next match has one, the captain and the other roles, and of the tactic what a manager sets: the positions, the arrows,
 * the places and the instructions. Not its lookup, which the game makes again by itself. */
static int differs(const Preset *now, const Preset *t, int slots)
{
    return memcmp(now->player, t->player, (size_t)slots * sizeof *t->player) || now->captain != t->captain ||
           memcmp(now->playmaker, t->playmaker, sizeof t->playmaker) || memcmp(now->piece, t->piece, sizeof t->piece) ||
           !same_takers(now, t) ||
           (now->tactic && t->tactic && memcmp(now->tactic + T_POSITION, t->tactic + T_POSITION, T_LOOKUP - T_POSITION));
}

/* The preset with its missing players replaced. Returns how many of them cannot play. */
static int plan(uint32_t club, uint32_t team, const Preset *t, TeamFill *f)
{
    uint32_t tactic = tactic_at(club, team);
    uint16_t now[TEAM_ELEVEN];
    for (uint32_t i = 0; i < TEAM_ELEVEN; i++)
        now[i] = t->tactic ? (uint16_t)(t->tactic[T_POSITION + 2 * i] | t->tactic[T_POSITION + 2 * i + 1] << 8)
                           : (uint16_t)rd16(g_mem, tactic + T_POSITION + 2 * i);
    memset(f, 0, sizeof *f);
    memcpy(f->want, t->player, sizeof f->want);
    f->was = t->position;
    picker_fill(club, team, now, f);
    int missing = 0;
    for (int s = 0; s < f->slots; s++) missing += f->why[s] != 0;
    return missing;
}

/* The staff record of a taker, or 0: he is missing when the box says so, or when he left the club. */
static uint32_t taker(uint32_t club, const TeamFill *f, int32_t id)
{
    if (id < 0) return 0;
    for (int s = 0; s < f->slots; s++)
        if (f->want[s] == id && f->why[s]) return 0;
    return at_club(club, id) ? staff_record(id) : 0;
}

/* Writes the filled preset with the game's functions, in the order of the plan: the players, the captain, the playmakers
 * and the set pieces, the shootout last. The second choice is emptied before the first is set: emptying the first moves
 * the second up (0x897fab, 0x897c83). */
static void apply(uint32_t club, uint32_t team, const Preset *t, const TeamFill *f)
{
    uint32_t store = rd32(g_mem, STORE);
    uint32_t row = row_at(club, team), tactic = tactic_at(club, team);
    Undo *u = &undos[slot()];
    memcpy(u->row, g_mem + row, ROW_SIZE);
    memcpy(u->tactic, g_mem + tactic, TEAM_TACTIC_SIZE);

    uint32_t drop[4] = {club, team, 0, 1}, clear[4] = {club, team, 0, 0};
    call_this(0x896fe0u, store, 4, drop);
    call_this(0x896fe0u, store, 4, clear);
    uint32_t captain = taker(club, f, t->captain);
    int best = -1, players = 0, choose = !captain && t->captain != TEAM_EMPTY;      /* as the Assistant */
    for (int s = 0; s < f->slots; s++) {
        if (!f->staff[s]) continue;
        uint32_t a[4] = {club, (uint32_t)s, f->staff[s], team};
        call_this(0x896a90u, store, 4, a);
        players++;
        uint32_t k[3] = {f->staff[s], 0, club};
        int v = s < TEAM_ELEVEN && choose ? (int16_t)call(0x6e1cf0u, 3, k) : -1;
        if (v > best) { best = v; captain = f->staff[s]; }
    }
    if (captain) {
        uint32_t a[3] = {club, captain, team};
        call_this(0x897880u, store, 3, a);
    } else wr32(g_mem, row + ROW_CAPTAIN, 0xffffffffu);         /* saved without one: 0x897880 takes no "nobody" */
    for (int kind = -1; kind < TEAM_PIECES / 2; kind++) {       /* -1: the playmakers */
        const int32_t *id = kind < 0 ? t->playmaker : &t->piece[2 * kind];
        uint32_t one = taker(club, f, id[0]), two = taker(club, f, id[1]);
        if (!one) { one = two; two = 0; }
        const uint32_t order[3] = {0, one, two};
        for (int k = 0; k < (two ? 3 : 2); k++) {
            uint32_t i = k != 1, who = order[k];
            uint32_t a[5] = {club, (uint32_t)kind, i, who, team}, p[4] = {club, i, who, team};
            if (kind < 0) call_this(0x897ee0u, store, 4, p);
            else call_this(0x897bb0u, store, 5, a);
        }
    }
    uint32_t placed = 0;
    for (int i = 0; i < TEAM_ELEVEN; i++) {
        int32_t id = t->shootout[i];
        int place = -1;
        if (id <= TEAM_GONE) id = TEAM_GONE - id < f->slots ? id_of(f->in[TEAM_GONE - id]) : -1;    /* his number is another man's: his place */
        else for (int s = 0; s < f->slots && id >= 0; s++)      /* a missing taker: the one who stands in for him */
            if (f->want[s] == id && f->why[s]) id = id_of(f->in[s]);
        for (int s = 0; s < f->slots && id >= 0; s++)
            if (f->staff[s] && id_of(f->staff[s]) == id) place = s;
        if (place >= 0 && (placed >> place & 1)) place = -1;    /* a stand-in who takes one already */
        if (place >= 0) placed |= 1u << place;
        uint32_t a[4] = {club, (uint32_t)i, (uint32_t)place, team};
        call_this(0x898150u, store, 4, a);
    }
    if (t->tactic) memcpy(g_mem + tactic, t->tactic, TEAM_TACTIC_SIZE);

    u->valid = 1;
    u->club = club;
    u->team = team;
    u->date = rd32(g_mem, TODAY);
    memcpy(u->after, g_mem + row, ROW_SIZE);
    memcpy(u->tactic_after, g_mem + tactic, TEAM_TACTIC_SIZE);
    fprintf(stderr, "recomp: preset %s: %d players for club %#x team %u%s\n", t->name, players, club, team,
            t->tactic ? ", with its tactic" : "");
}

/* Another game: nothing of the one before can be undone. */
void squad_presets_reset(void)
{
    presets_reset();
    for (int i = 0; i < SLOTS_MAX; i++) undos[i].valid = 0;
}

/* Undo stands while the selection and the tactic are still the ones that the choice wrote, on the same day. */
static int undo_ready(uint32_t club, uint32_t team)
{
    const Undo *u = &undos[slot()];
    if (!u->valid || u->club != club || u->team != team || u->date != rd32(g_mem, TODAY)) return 0;
    uint32_t row = row_at(club, team), tactic = row ? tactic_at(club, team) : 0;
    /* not the shootout and the lookup: a look at the tactics screen makes both again */
    return row && tactic && !memcmp(u->after + 2, g_mem + row + 2, ROW_SHOOTOUT - 2) &&
           !memcmp(u->tactic_after, g_mem + tactic, T_LOOKUP);
}

static void undo(uint32_t club, uint32_t team)
{
    Undo *u = &undos[slot()];
    if (!undo_ready(club, team)) return;
    memcpy(g_mem + row_at(club, team) + 2, u->row + 2, ROW_SIZE - 2);
    memcpy(g_mem + tactic_at(club, team), u->tactic, TEAM_TACTIC_SIZE);
    u->valid = 0;
    PresetSquad squad = squad_of(club, team);
    presets_use(&squad, *u->used ? presets_find(&squad, u->used) : -1);
    Preset *t = presets_at(&squad, presets_used(&squad));
    if (t) memcpy(t->made, u->made, TEAM_ELEVEN);
    fprintf(stderr, "recomp: preset undone\n");
}

/* The reason in the order of the game's own check before a match (0x7260f0); FILL_MATCH is the squad screen's test. */
static int reason(uint32_t club, const TeamFill *f, int s)
{
    if (f->why[s] == FILL_INJURED) return L_INJURED;
    if (f->why[s] == FILL_AWAY) return L_AWAY;
    if (f->why[s] == FILL_LEFT) return L_LEFT;
    if (f->why[s] == FILL_LIMIT) return L_LIMIT;
    uint32_t staff = staff_record(f->want[s]), one[1] = {staff}, contracts = rd32(g_mem, 0xae1050u), rules = rd32(g_mem, ELIGIBILITY);
    uint32_t loan = call_this(0x4cf6d0u, contracts, 1, one) ? call_this(0x4cf5a0u, contracts, 1, one) : 0;
    if (loan && rd32(g_mem, loan + 4) == rd32(g_mem, club)) return L_LOAN;
    if (!f->fixture) return L_CANNOT;
    /* 0x8cf5e0 (staff, fixture): the codes' sentences are in 0x7260f0. 1 cup-tied, 2 in-eligible, 3 a trialist, 4 a second
     * club, 5 to 7 signed too late, 8 not registered for Europe, 9 absent without permission, 10 and 11 his loan. */
    static const uint8_t word[12] = {0, L_CUP_TIED, L_ELIGIBLE, L_ELIGIBLE, L_CUP_TIED, L_REGISTERED, L_REGISTERED,
                                     L_REGISTERED, L_REGISTERED, L_ABSENT, L_LOAN, L_LOAN};
    uint32_t e[2] = {staff, f->fixture}, ban[4] = {staff, rd32(g_mem, f->fixture + 0x14), 1, 0}, permit[3] = {staff, club, 0};
    uint32_t code = call_this(0x8cf5e0u, rules, 2, e) & 0xff;
    if (code) return code < 12 ? word[code] : L_ELIGIBLE;
    if (call_this(0x55d270u, rd32(g_mem, 0xae28f0u), 4, ban)) return L_BANNED;
    if (call_this(0x8c7560u, rules, 3, permit)) return L_PERMIT;
    return L_CANNOT;
}

static void staff_name(int32_t id, char *out, size_t room)
{
    uint32_t staff = staff_record(id);
    snprintf(out, room, "%s", label(L_FORMER));
    if (!staff) return;
    uint32_t common = rd32(g_mem, staff + 0xc), first = rd32(g_mem, staff + 4), second = rd32(g_mem, staff + 8);
    if (common && g_mem[common]) snprintf(out, room, "%s", win_str(common));
    else if (second && g_mem[second])
        snprintf(out, room, first && g_mem[first] ? "%s, %.1s" : "%s", win_str(second), first ? win_str(first) : "");
}

static int offered(uint32_t club, uint32_t team);

/* ---- the boxes ---- */

enum { A_CANCEL = 1, A_SAVE, A_DELETE };

static uint16_t colour16(uint32_t at) { return (uint16_t)rd16(g_mem, at); }

static int area(int x1, int y1, int x2, int y2, int columns, const uint8_t *weights, uint32_t flags, uint32_t colour)
{
    text("");
    if (weights) memcpy(g_mem + scratch + 0x200, weights, (size_t)columns);
    uint32_t a[11] = {(uint32_t)x1, (uint32_t)y1, (uint32_t)x2, (uint32_t)y2, (uint32_t)columns,
                      weights ? scratch + 0x200 : 0, 1, 0, flags, colour, 0xffffffffu};
    return (int16_t)call_this(AREA_CREATE, slot_display(), 11, a);
}

static void box_text(int x1, int y1, int x2, int y2, uint32_t style, uint32_t colour, uint32_t flags, uint32_t font,
                     uint32_t text_colour, const char *s)
{
    uint32_t a[11] = {(uint32_t)x1, (uint32_t)y1, (uint32_t)x2, (uint32_t)y2, style, colour, flags, font, text_colour,
                      text(s), 1};
    call_this(BOX_TEXT, SCREENS, 11, a);
}

static void button(int a, int column, const char *s, uint32_t data)
{
    uint32_t b[11] = {(uint32_t)a, (uint32_t)column, 0, 0x30, colour16(BUTTON_COLOUR), 0xc, 3, colour16(BUTTON_TEXT), text(s),
                      BUTTON_ID, data};
    call_this(CELL_BUTTON, SCREENS, 11, b);
}

static void plain(int a, int column, const char *s, uint32_t colour)
{
    uint32_t l[9] = {(uint32_t)a, (uint32_t)column, 0, 1, 0, 1, 2, colour, text(s)};
    call_this(CELL_LABEL, SCREENS, 9, l);
}

/* The cover and the box of 0x823950, with its title. */
static void frame(int x1, int y1, int x2, int y2, const char *title)
{
    area(0, 0, 0x31f, 0x257, 1, NULL, 2, 0);
    uint32_t off[1] = {0};
    call(BACKGROUND_OFF, 1, off);
    uint32_t c[4] = {0, 0x38, 0, 0};
    area(x1, y1, x2, y2, 1, NULL, 0x30, call(COLOUR, 4, c) & 0xffff);
    box_text(x1 + 10, y1 + 10, x2 - 10, y1 + 50, 0x30, colour16(TEXT_TITLE), 0xc, 4, colour16(BUTTON_TEXT), title);
}

static void name_field(const Box *b, int x1, int y1, int x2, int y2)
{
    uint32_t w[18] = {0x10018, (uint32_t)x1, (uint32_t)y1, (uint32_t)x2, (uint32_t)y2, 0, 0, 0x22, colour16(FIELD_COLOUR), 0,
                      0xc, 4, colour16(BUTTON_TEXT), b->field, NAME_MAX_LEN, FIELD_ID, 0, 0xffffffffu};
    call_this(WIDGET_CREATE, slot_display(), 18, w);
}

static void name_build(const Box *b)
{
    int save = b->kind == BOX_SAVE;
    frame(140, 160, 749, 400, label(save ? L_SAVE_TITLE : L_RENAME_TITLE));
    name_field(b, 155, 226, 734, 272);
    const char *note = b->note ? b->note : !save ? NULL : label(b->n < 0 ? L_TYPE : L_NOTE);
    if (note) box_text(155, 290, 734, 320, 1, 0, 1, 2, colour16(b->note ? TEXT_YELLOW : TEXT_LIGHT), note);
    int a = area(150, 351, 739, 390, 2, NULL, 1, 0);
    button(a, 0, label(L_CANCEL), A_CANCEL);
    button(a, 1, label(L_SAVE), A_SAVE);
}

static void delete_build(const Box *b)
{
    PresetSquad squad = squad_of(b->club, b->team);
    const Preset *t = presets_at(&squad, b->n);
    char ask[160];
    frame(140, 190, 749, 370, label(L_DELETE_TITLE));
    snprintf(ask, sizeof ask, label(L_DELETE_ASK), t ? t->name : "");
    box_text(150, 258, 739, 300, 1, 0, 0xc, 2, colour16(TEXT_LIGHT), ask);
    int a = area(150, 321, 739, 360, 2, NULL, 1, 0);
    button(a, 0, label(L_NO), A_CANCEL);
    button(a, 1, label(L_YES), A_DELETE);
}

/* Who could not play, why, and who stands in: the preset is in place already. */
static void missing_build(const Box *b)
{
    static const uint8_t weights[3] = {33, 30, 37};
    int h = b->missing > 9 ? 340 / b->missing : 36, tall = b->missing * h, top = (600 - tall - 130) / 2, y = top + 64;
    char name[64], line[96];
    frame(115, top, 774, top + tall + 124, label(L_MISSING));
    for (int i = 0; i < b->missing; i++, y += h) {
        int a = area(125, y, 764, y + h - 1, 3, weights, 1, 0);
        staff_name(b->miss[i].who, name, sizeof name);
        plain(a, 0, name, colour16(TEXT_LIGHT));
        plain(a, 1, label(b->miss[i].why), colour16(TEXT_LIGHT));
        staff_name(b->miss[i].in, name, sizeof name);
        if (b->miss[i].in >= 0) snprintf(line, sizeof line, label(b->miss[i].bench ? L_BENCH : L_PLAYS), name);
        else snprintf(line, sizeof line, "%s", label(b->miss[i].in == -2 ? L_NO_KEEPER : L_NOBODY));
        plain(a, 2, line, colour16(TEXT_YELLOW));
    }
    button(area(125, top + tall + 75, 764, top + tall + 114, 1, NULL, 1, 0), 0, label(L_OK), A_CANCEL);
}

/* The build, cdecl, no arguments. */
static void box_build(void)
{
    const Box *b = &boxes[slot()];
    if (b->kind == BOX_MISSING) missing_build(b);
    else if (b->kind == BOX_DELETE) delete_build(b);
    else name_build(b);
    fprintf(stderr, "recomp: preset box %d built for slot %d\n", b->kind, slot());
    rt_ret_cdecl(0);
}

/* The name that was typed: no spaces at its ends, only letters the game draws. */
static void typed_name(const Box *b, char *out)
{
    const char *s = win_str(b->field);
    size_t n = 0;
    while (*s == ' ') s++;
    for (; *s && n < NAME_MAX_LEN; s++)
        if ((uint8_t)*s >= ' ') out[n++] = *s;
    while (n && out[n - 1] == ' ') n--;
    out[n] = 0;
}

/* The preset n is in place at once; 1 when somebody was missing, for the box. */
static int use(Box *b, int n)
{
    PresetSquad squad = squad_of(b->club, b->team);
    const Preset *saved = presets_at(&squad, n), *before = presets_at(&squad, presets_used(&squad));
    Preset t;
    TeamFill f;
    if (!saved || !row_at(b->club, b->team) || !tactic_at(b->club, b->team)) return 0;
    t = *saved;
    if (!tactics_allowed()) t.tactic = NULL;
    plan(b->club, b->team, &t, &f);
    b->missing = 0;
    for (int s = 0; s < f.slots; s++) {
        if (!f.why[s]) continue;
        int why = reason(b->club, &f, s), i = b->missing++;
        b->miss[i].who = f.want[s];
        b->miss[i].why = (uint8_t)why;
        b->miss[i].bench = s >= TEAM_ELEVEN;
        b->miss[i].in = f.in[s] ? id_of(f.in[s]) : s < TEAM_ELEVEN && (t.position[s] & 1) ? -2 : -1;
        fprintf(stderr, "recomp: preset misses %d: %s, in %d\n", f.want[s], labels[why][0], (int)b->miss[i].in);
    }
    snprintf(undos[slot()].used, TEAM_NAME, "%s", before ? before->name : "");
    if (before) memcpy(undos[slot()].made, before->made, TEAM_ELEVEN);
    apply(b->club, b->team, &t, &f);
    presets_use(&squad, n);
    b->kind = BOX_MISSING;
    return b->missing > 0;
}

static uint32_t save_click(Box *b)
{
    PresetSquad squad = squad_of(b->club, b->team);
    Preset t, *old;
    char name[NAME_MAX_LEN + 1];
    typed_name(b, name);
    int n = presets_find(&squad, name);
    b->note = label(L_TYPE);
    if (!*name) return REBUILD;
    if (b->kind == BOX_RENAME) {
        b->note = label(L_TAKEN_ALREADY);
        if (n >= 0 && n != b->n) return REBUILD;
        if ((old = presets_at(&squad, b->n))) snprintf(old->name, TEAM_NAME, "%s", name);
        return CLOSE;
    }
    memset(&t, 0, sizeof t);
    b->note = label(L_EMPTY);
    if (!capture(b->club, b->team, &t)) return REBUILD;
    snprintf(t.name, TEAM_NAME, "%s", name);
    old = presets_at(&squad, n);
    if (!t.tactic && old) t.tactic = old->tactic;       /* Restricted tactics: the one that it has stays aside in it */
    b->note = label(L_FULL);
    if (!presets_put(n, &t)) return REBUILD;
    presets_use(&squad, n >= 0 ? n : presets_count(&squad) - 1);
    fprintf(stderr, "recomp: preset %s kept%s\n", name, t.tactic ? " with its tactic" : "");
    return CLOSE;
}

/* The input, cdecl (s16 widget). One click for each press of this computer's mouse (options_screen.c); a guest's clicks
 * come as packets, one for each press, and are not counted here. */
static void box_input(void)
{
    int16_t w = (int16_t)rt_arg(0);
    Box *b = &boxes[slot()];
    if (w < 0 || (own_screen() && win_press_count() == b->pressed)) {
        rt_ret_cdecl(0);
        return;
    }
    uint32_t at = slot_display() + WIDGETS + 8 + (uint32_t)w * WIDGET_SIZE, r = 0, data = rd32(g_mem, at + 0x40);
    if ((uint16_t)rd32(g_mem, at) == BUTTON_ID) {
        if (own_screen()) b->pressed = win_press_count();
        PresetSquad squad = squad_of(b->club, b->team);
        /* Online the days go on while a guest has the box open: a selection of another day, or one in a match, is not saved. */
        if (data == A_CANCEL || b->date != rd32(g_mem, TODAY) || !offered(b->club, b->team)) r = CLOSE;
        else if (data == A_SAVE) r = save_click(b);
        else if (data == A_DELETE) {
            presets_remove(&squad, b->n);
            r = CLOSE;
        }
    }
    rt_ret_cdecl(r);
}

static uint32_t open_box(Box *b)
{
    uint32_t p[5] = {rt_host_fn("squad_presets_build", box_build), rt_host_fn("squad_presets_input", box_input), 1, 0, 0};
    if (own_screen()) b->pressed = win_press_count();
    return call_this(PUSH, SCREENS, 5, p) ? NEW_SCREEN : REBUILD;
}

/* ---- the row on the squad screen ---- */

/* The club's match is under way: its engine has a copy of the team from its start (0x6b531c, 0x6b53ba to 0x6dbafc) to its
 * end (0x6b549e), and then writes the copy over the team of the store (0x6dbb6c), so a preset chosen now would be lost. The
 * match day [0xb67a50] and its entries are there before that, when the game asks the manager for a team: [+0x19] the
 * entries, 0x69 bytes each, [+0x21] how many; of an entry +0x20 and +0x24 the clubs (0x6b5a31..0x6b5a46) and +0x57 the
 * engine (0x6b5332, 0x6b54ac). */
static int in_match(uint32_t club)
{
    uint32_t day = rd32(g_mem, MATCH_DAY);
    if (!day) return 0;
    uint32_t entry = rd32(g_mem, day + 0x19), count = rd32(g_mem, day + 0x21);
    for (uint32_t i = 0; entry && i < count; i++, entry += 0x69)
        if (rd32(g_mem, entry + 0x57) && (rd32(g_mem, entry + 0x20) == club || rd32(g_mem, entry + 0x24) == club)) return 1;
    return 0;
}

static int offered(uint32_t club, uint32_t team)
{
    return options_bool(OPT_SQUAD_SELECTION_PRESETS) && !presets_locked() && club && !in_match(club) && row_at(club, team) &&
           tactic_at(club, team);
}

#define ROW_WIDTH 168               /* from Sort By to Assistant */
#define ARROW 11                    /* of the drop-down, right of its text */
#define SAVE_WIDTH 44               /* wide enough for a finger, where the drop-down's words leave it */

enum { K_SAVE = PRESETS_KIND, K_RENAME, K_DELETE, K_UNDO, K_USE = 16 /* + the n of the preset */ };

static void item(uint32_t popup, int ticked, int live, const char *s, uint32_t data)
{
    uint32_t w[18] = {ticked ? 0x2002 : 2, 0, 0, 0, 0, 0, 0, 0x10, colour16(POPUP_COLOUR), colour16(ITEM_HIGHLIGHT),
                      live ? 1 : 0x21, 1, colour16(ITEM_TEXT), text(s), 0, live ? ITEM_ID : 0, live ? data : 0, popup};
    call_this(WIDGET_CREATE, slot_display(), 18, w);
}

/* The line between the items, as the tactics menu's (0x89a646). */
static void line(uint32_t popup)
{
    uint32_t w[18] = {1, 0, 0, 0, 0, 0, 0, 0x1000010, colour16(POPUP_COLOUR), colour16(ITEM_HIGHLIGHT), 1, 1,
                      colour16(ITEM_TEXT), 0, 0, 0, 0, popup};
    call_this(WIDGET_CREATE, slot_display(), 18, w);
}

/* align: 0xc in the middle, 0xd from the left */
static uint32_t row_button(int a, int column, int live, int align, const char *s, uint32_t data)
{
    uint32_t b[11] = {(uint32_t)a, (uint32_t)column, 0, 0x30, colour16(BUTTON_COLOUR), live ? (uint32_t)align : 0x2c, 1,
                      colour16(BUTTON_TEXT), text(s), live && data ? ITEM_ID : 0, data};
    return (uint32_t)(int32_t)(int16_t)call_this(CELL_BUTTON, SCREENS, 11, b);
}

/* The width of a text in font 1 in classic numbers. The screens of an online guest are in them already (display.c). */
static int width(const char *s)
{
    int w = (int32_t)call(TEXT_WIDTH, 2, (uint32_t[2]){1, text(s)});
    return display_classic_joiner() ? w : (w * 800 + (int)rt_screen_w - 1) / (int)rt_screen_w;
}

/* The name of the preset in use, or what the list is, in room: a text wider than its widget would show nothing. */
static void row_label(char *out, size_t size, const Preset *used, int changed, int room)
{
    const char *star = used && changed ? " *" : "", *s = used ? used->name : label(L_NONE);
    if (!used && width(s) > room) s = label(L_NONE_SHORT);
    snprintf(out, size, "%s%s", s, star);
    for (int n = (int)strlen(s) - 1; n > 1 && width(out) > room; n--) {
        if (s[n - 1] != ' ') snprintf(out, size, "%.*s.%s", n, s, star);
    }
}

/* The free place of the row of View, Sort By (up to x 0x168, 0x456c93), Assistant and Filter (from 0x212, 0x458a27). */
void squad_presets_row(uint32_t club, uint32_t team, int y)
{
    if (!offered(club, team)) return;
    PresetSquad squad = squad_of(club, team);
    const Preset *t, *used = presets_at(&squad, presets_used(&squad));
    Preset now;
    char name[TEAM_NAME + 4];
    memset(&now, 0, sizeof now);
    int players = capture(club, team, &now), changed = !used || differs(&now, used, picker_slots(club, team));
    int live = players && changed, save = width(label(L_SAVE)) + 6;
    /* Save is as wide as its word at least, and up to SAVE_WIDTH as far as the words of a drop-down with no preset in use
     * still stand in the rest: the same width whatever the label is, so that the button does not move. */
    int words = width(label(L_NONE)), rest = ROW_WIDTH - ARROW - (words > ROW_WIDTH - ARROW - save ? width(label(L_NONE_SHORT)) : words);
    if (rest > SAVE_WIDTH) rest = SAVE_WIDTH;
    if (rest > save) save = rest;
    uint8_t weights[2] = {(uint8_t)(ROW_WIDTH - save), (uint8_t)save};
    int a = area(0x169, y, 0x169 + ROW_WIDTH, y + 0x14, 2, weights, 1, 0);
    row_label(name, sizeof name, used, changed, ROW_WIDTH - save - ARROW);
    uint32_t open = row_button(a, 0, 1, width(name) > ROW_WIDTH - save - 24 ? 0xd : 0xc, name, 0);     /* clear of the arrow */
    uint32_t p[11] = {0, 0, 0, 0, 0, 0, 0, 0, 0x130, colour16(POPUP_COLOUR), open};
    uint32_t popup = (uint32_t)(int32_t)(int16_t)call_this(AREA_CREATE, slot_display(), 11, p);
    for (int n = 0; (t = presets_at(&squad, n)); n++) item(popup, t == used, 1, t->name, K_USE + (uint32_t)n);
    if (presets_count(&squad)) line(popup);
    item(popup, 0, live, label(L_SAVE_ITEM), K_SAVE);
    if (used) {
        item(popup, 0, 1, label(L_RENAME_ITEM), K_RENAME);
        item(popup, 0, 1, label(L_DELETE), K_DELETE);
    }
    if (undo_ready(club, team)) item(popup, 0, 1, label(L_UNDO), K_UNDO);
    row_button(a, 1, live, 0xc, label(L_SAVE), K_SAVE);
    if (getenv("RECOMP_SCREEN_LOG")) {      /* tests (squad_presets_run.py): the label, Save, the row and the tactic */
        uint32_t row = row_at(club, team), sum = 0x811c9dc5u;
        fprintf(stderr, "recomp: presets row of slot %d: %s, Save %s, row ", slot(), name, live ? "live" : "grey");
        for (uint32_t i = 0; row && i < ROW_SIZE; i++) fprintf(stderr, "%02x", rd8(g_mem, row + i));
        for (uint32_t i = T_POSITION; now.tactic && i < T_LOOKUP; i++) sum = (sum ^ now.tactic[i]) * 0x01000193u;
        fprintf(stderr, ", tactic %08x\n", now.tactic ? sum : 0);
    }
}

uint32_t squad_presets_click(uint32_t club, uint32_t team, int kind)
{
    Box *b = &boxes[slot()];
    uint32_t field = b->field ? b->field : win_static_alloc(NAME_MAX_LEN + 8);
    if (!offered(club, team)) return REBUILD;
    if (kind == K_UNDO) {
        undo(club, team);
        return REBUILD;
    }
    PresetSquad squad = squad_of(club, team);
    memset(b, 0, sizeof *b);
    b->field = field;
    b->club = club;
    b->team = team;
    b->date = rd32(g_mem, TODAY);
    b->n = presets_used(&squad);
    const Preset *used = presets_at(&squad, b->n);
    win_put_str(field, used ? used->name : "", NAME_MAX_LEN + 8);
    if (kind >= K_USE) {
        if (!use(b, kind - K_USE)) return REBUILD;
    } else if (kind == K_SAVE) {
        b->kind = BOX_SAVE;
        if (presets_count(&squad) >= PRESETS_PER_SQUAD) b->note = label(L_FULL);
    } else if (used) b->kind = kind == K_RENAME ? BOX_RENAME : BOX_DELETE;
    else return REBUILD;
    return open_box(b);
}
