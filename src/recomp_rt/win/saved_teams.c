/* Saved teams (docs/specs/2026-12-31-saved-teams.md; option saved_teams): the manager keeps up to six teams for each of
 * his squads and chooses one in the Assistant drop-down of the squad screen (assistant.c).
 *
 * The game keeps the team of a club in a row of 0x91 bytes at [store + 0x601], the row number from 0x8982b0 (club, team):
 *   +0x02 the 20 staff ids (0x896985, 0x896b98), +0x52 the captain (0x897971), +0x56 two playmakers (0x897e44), +0x5e the
 *   five set pieces with a first and a second choice (0x897a47), +0x86 eleven shootout takers, each a place 0 to 19
 *   (0x8980c2). +0x00 is not the team's (0x8967d0) and is never copied.
 * The tactic is the block of 0x18e3 bytes that 0x896660 (club, team) gives; the tactics screen writes it back as one copy,
 * its lookup included (0x8a80f7..0x8a810a), and so does this file.
 *
 * Saving reads the row. Choosing fills the places of players who cannot play (picker_fill), asks with a box when there are
 * any, and writes with the game's own functions, every field, the empty ones too: the clear 0x896fe0 empties only the 20
 * players. 0x896a90 drops the game's own undo copy (0x896b9c..0x896bd4), so Undo team has a copy here.
 *
 * Not while a match day exists ([0xb67a50], set at 0x5cd2e9 and cleared at 0x5cd37c): each side of a match writes its own
 * copy of the row back when it is taken away (0x6dbb10 from 0x6b9863).
 *
 * The boxes are screens of the runtime on the game's stack, pushed with flag 1 as Game Settings (0x8238bb). The host of an
 * online game builds the screens of its guests too, so what a box knows is kept for each player slot, and the teams are
 * those of the slot's manager. All texts are in the runtime's own memory: a block on the game's heap would move later
 * ones and change later days (assistant.c). */
#include "win.h"
#include "options.h"
#include "own_screen.h"
#include "rules.h"
#include "saved_teams.h"
#include "squad_size.h"
#include "teams_store.h"

#include <stdio.h>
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
#define T_POSITION 0x12du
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
#define PAGE 8                      /* the rows of a page of the missing box */
#define CHOICES 14                  /* the players on a page of Change */

/* ---- the words, in the game's language ---- */

enum {
    L_ASSISTANT, L_PICK_BEST, L_PICK_FIT, L_PICK_U21, L_CLEAR, L_UNDO_CLEAR, L_VIEWS, L_SAVE_THIS, L_SAVED,
    L_LIST_TITLE, L_UNDO, L_SAVE_TITLE, L_RENAME_TITLE, L_BIG, L_LEAGUE, L_CUP, L_WITH_TACTIC, L_YES, L_NO, L_SAVE,
    L_CANCEL, L_USE, L_REPLACE, L_RENAME, L_DELETE, L_TACTIC, L_CLOSE, L_SURE, L_TAKEN, L_TAKEN_ALREADY, L_TYPE,
    L_FULL, L_EMPTY, L_MISSING, L_CHANGE, L_USE_TEAM, L_BACK, L_MORE, L_NOBODY, L_CHOOSE, L_INJURED, L_AWAY, L_LOAN,
    L_BANNED, L_CUP_TIED, L_REGISTERED, L_ELIGIBLE, L_PERMIT, L_ABSENT, L_CANNOT, L_LEFT, L_LIMIT, L_FORMER,
    L_TACTIC_NOTE, L_NO_KEEPER, LABELS
};

#define LANGUAGES 10
#define GAME_LANGUAGE 0x9eb2dcu     /* s32, what 0x66f4d0 returns: 1 English, 2 French and on in this order (0x535930) */

static const char *const labels[LABELS][LANGUAGES] = {
    [L_ASSISTANT] = {"Assistant", "Adjoint", "Assistent", "Assistente", "Asistente", "Assistent", "Assistent",
        "Assistent", "Adjunto", "Assistent"},
    [L_PICK_BEST] = {"Pick best team", "Meilleure équipe", "Beste Mannschaft", "Squadra migliore", "Mejor equipo",
        "Bedste hold", "Beste team", "Beste lag", "Melhor equipa", "Bästa laget"},
    [L_PICK_FIT] = {"Pick most match-fit team", "Équipe la plus en forme", "Fitteste Mannschaft",
        "Squadra più in forma", "Equipo más en forma", "Hold i bedst form", "Fitste team", "Lag i best form",
        "Equipa em melhor forma", "Laget i bäst form"},
    [L_PICK_U21] = {"Pick under-21 team", "Équipe des moins de 21 ans", "U21-Mannschaft", "Squadra under 21",
        "Equipo sub-21", "U21-hold", "Team onder 21", "U21-lag", "Equipa sub-21", "U21-laget"},
    [L_CLEAR] = {"Clear squad", "Vider l'équipe", "Aufstellung leeren", "Svuota squadra", "Vaciar equipo",
        "Ryd holdet", "Team leegmaken", "Tøm laget", "Limpar equipa", "Rensa laget"},
    [L_UNDO_CLEAR] = {"Undo clear", "Annuler le vidage", "Leeren rückgängig", "Annulla svuotamento",
        "Deshacer vaciado", "Fortryd rydning", "Leegmaken ongedaan", "Angre tømming", "Anular limpeza",
        "Ångra rensning"},
    [L_VIEWS] = {"Team views", "Vues de l'équipe", "Mannschaftsansichten", "Viste squadra", "Vistas del equipo",
        "Holdvisninger", "Teamweergaven", "Lagvisninger", "Vistas da equipa", "Lagvyer"},
    [L_SAVE_THIS] = {"Save this team...", "Enregistrer l'équipe...", "Team speichern...", "Salva squadra...",
        "Guardar equipo...", "Gem dette hold...", "Team opslaan...", "Lagre dette laget...", "Guardar equipa...",
        "Spara laget..."},
    [L_SAVED] = {"Saved teams...", "Équipes enregistrées...", "Gespeicherte Teams...", "Squadre salvate...",
        "Equipos guardados...", "Gemte hold...", "Opgeslagen teams...", "Lagrede lag...", "Equipas guardadas...",
        "Sparade lag..."},
    [L_LIST_TITLE] = {"Saved teams", "Équipes enregistrées", "Gespeicherte Teams", "Squadre salvate",
        "Equipos guardados", "Gemte hold", "Opgeslagen teams", "Lagrede lag", "Equipas guardadas", "Sparade lag"},
    [L_UNDO] = {"Undo team", "Annuler l'équipe", "Team rückgängig", "Annulla squadra", "Deshacer equipo",
        "Fortryd hold", "Team ongedaan maken", "Angre lag", "Anular equipa", "Ångra lag"},
    [L_SAVE_TITLE] = {"Save this team", "Enregistrer l'équipe", "Team speichern", "Salva squadra", "Guardar equipo",
        "Gem dette hold", "Team opslaan", "Lagre dette laget", "Guardar equipa", "Spara laget"},
    [L_RENAME_TITLE] = {"Rename team", "Renommer l'équipe", "Team umbenennen", "Rinomina squadra", "Renombrar equipo",
        "Omdøb hold", "Team hernoemen", "Gi laget nytt navn", "Mudar nome da equipa", "Byt namn på laget"},
    [L_BIG] = {"Big matches", "Grands matchs", "Topspiele", "Big match", "Grandes partidos", "Store kampe",
        "Topwedstrijden", "Storkamper", "Grandes jogos", "Stora matcher"},
    [L_LEAGUE] = {"League", "Championnat", "Liga", "Campionato", "Liga", "Liga", "Competitie", "Serie", "Campeonato",
        "Liga"},
    [L_CUP] = {"Cup", "Coupe", "Pokal", "Coppa", "Copa", "Pokal", "Beker", "Cup", "Taça", "Cup"},
    [L_WITH_TACTIC] = {"Save the tactic with it", "Enregistrer aussi la tactique", "Taktik mitspeichern",
        "Salva anche la tattica", "Guardar también la táctica", "Gem også taktikken", "Tactiek ook opslaan",
        "Lagre også taktikken", "Guardar também a tática", "Spara även taktiken"},
    [L_YES] = {"Yes", "Oui", "Ja", "Sì", "Sí", "Ja", "Ja", "Ja", "Sim", "Ja"},
    [L_NO] = {"No", "Non", "Nein", "No", "No", "Nej", "Nee", "Nei", "Não", "Nej"},
    [L_SAVE] = {"Save", "Enregistrer", "Speichern", "Salva", "Guardar", "Gem", "Opslaan", "Lagre", "Guardar",
        "Spara"},
    [L_CANCEL] = {"Cancel", "Annuler", "Abbrechen", "Annulla", "Cancelar", "Annuller", "Annuleren", "Avbryt",
        "Cancelar", "Avbryt"},
    [L_USE] = {"Use", "Choisir", "Nehmen", "Usa", "Usar", "Brug", "Kies", "Bruk", "Usar", "Använd"},
    [L_REPLACE] = {"Replace", "Remplacer", "Ersetzen", "Sostituisci", "Sustituir", "Erstat", "Vervangen", "Erstatt",
        "Substituir", "Ersätt"},
    [L_RENAME] = {"Rename", "Renommer", "Umbenennen", "Rinomina", "Renombrar", "Omdøb", "Hernoemen", "Nytt navn",
        "Mudar nome", "Byt namn"},
    [L_DELETE] = {"Delete", "Supprimer", "Löschen", "Elimina", "Eliminar", "Slet", "Wissen", "Slett", "Apagar",
        "Radera"},
    [L_TACTIC] = {"Tactic", "Tactique", "Taktik", "Tattica", "Táctica", "Taktik", "Tactiek", "Taktikk", "Tática",
        "Taktik"},
    [L_CLOSE] = {"Close", "Fermer", "Schließen", "Chiudi", "Cerrar", "Luk", "Sluiten", "Lukk", "Fechar", "Stäng"},
    [L_SURE] = {"Sure?", "Sûr ?", "Sicher?", "Sicuro?", "¿Seguro?", "Sikker?", "Zeker?", "Sikker?", "Certeza?",
        "Säker?"},
    [L_TAKEN] = {"A team has this name. Save again to replace it.",
        "Ce nom existe déjà. Enregistrez encore pour remplacer l'équipe.",
        "Der Name ist vergeben. Nochmals speichern ersetzt das Team.",
        "Questo nome esiste già. Salva di nuovo per sostituirla.",
        "Ese nombre ya existe. Guarda otra vez para sustituirlo.",
        "Navnet findes allerede. Gem igen for at erstatte holdet.",
        "Deze naam bestaat al. Sla nog eens op om te vervangen.",
        "Navnet finnes allerede. Lagre igjen for å erstatte laget.",
        "Esse nome já existe. Guarde outra vez para substituir.",
        "Namnet finns redan. Spara igen för att ersätta laget."},
    [L_TAKEN_ALREADY] = {"Another team has this name.", "Une autre équipe porte ce nom.",
        "Ein anderes Team heißt so.", "Un'altra squadra ha questo nome.", "Otro equipo tiene ese nombre.",
        "Et andet hold har dette navn.", "Een ander team heeft deze naam.", "Et annet lag har dette navnet.",
        "Outra equipa tem esse nome.", "Ett annat lag har det namnet."},
    [L_TYPE] = {"Type a name, or choose one:", "Tapez un nom ou choisissez-en un :", "Namen eingeben oder wählen:",
        "Scrivi un nome o scegline uno:", "Escribe un nombre o elige uno:", "Skriv et navn, eller vælg et:",
        "Typ een naam of kies er een:", "Skriv et navn, eller velg et:", "Escreva um nome ou escolha um:",
        "Skriv ett namn eller välj ett:"},
    [L_FULL] = {"Six teams are saved. Replace or delete one.",
        "Six équipes sont enregistrées. Remplacez-en ou supprimez-en une.",
        "Sechs Teams sind gespeichert. Ersetzen oder löschen Sie eines.",
        "Sei squadre sono salvate. Sostituiscine o eliminane una.",
        "Hay seis equipos guardados. Sustituye o elimina uno.", "Seks hold er gemt. Erstat eller slet et.",
        "Er zijn zes teams opgeslagen. Vervang of wis er een.", "Seks lag er lagret. Erstatt eller slett et.",
        "Há seis equipas guardadas. Substitua ou apague uma.", "Sex lag är sparade. Ersätt eller radera ett."},
    [L_EMPTY] = {"There is no team to save.", "Il n'y a pas d'équipe à enregistrer.",
        "Es gibt kein Team zum Speichern.", "Non c'è una squadra da salvare.", "No hay ningún equipo que guardar.",
        "Der er intet hold at gemme.", "Er is geen team om op te slaan.", "Det er ikke noe lag å lagre.",
        "Não há equipa para guardar.", "Det finns inget lag att spara."},
    [L_MISSING] = {"Not everybody can play", "Des joueurs ne peuvent pas jouer", "Nicht alle können spielen",
        "Non tutti possono giocare", "No todos pueden jugar", "Ikke alle kan spille", "Niet iedereen kan spelen",
        "Ikke alle kan spille", "Nem todos podem jogar", "Alla kan inte spela"},
    [L_CHANGE] = {"Change", "Changer", "Ändern", "Cambia", "Cambiar", "Skift", "Wijzigen", "Bytt", "Mudar", "Byt"},
    [L_USE_TEAM] = {"Use this team", "Choisir cette équipe", "Dieses Team nehmen", "Usa questa squadra",
        "Usar este equipo", "Brug dette hold", "Dit team kiezen", "Bruk dette laget", "Usar esta equipa",
        "Använd laget"},
    [L_BACK] = {"Back", "Retour", "Zurück", "Indietro", "Atrás", "Tilbage", "Terug", "Tilbake", "Voltar", "Tillbaka"},
    [L_MORE] = {"More", "Suite", "Weitere", "Altri", "Más", "Flere", "Meer", "Flere", "Mais", "Fler"},
    [L_NOBODY] = {"Nobody", "Personne", "Niemand", "Nessuno", "Nadie", "Ingen", "Niemand", "Ingen", "Ninguém",
        "Ingen"},
    [L_CHOOSE] = {"In place of", "À la place de", "Anstelle von", "Al posto di", "En lugar de", "I stedet for",
        "In plaats van", "I stedet for", "Em vez de", "I stället för"},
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
    [L_TACTIC_NOTE] = {"The saved tactic comes with the team.", "La tactique enregistrée vient avec l'équipe.",
        "Die gespeicherte Taktik kommt mit.", "La tattica salvata arriva con la squadra.",
        "La táctica guardada viene con el equipo.", "Den gemte taktik følger med holdet.",
        "De opgeslagen tactiek komt mee.", "Den lagrede taktikken følger med.", "A tática guardada vem com a equipa.",
        "Den sparade taktiken följer med."},
    [L_NO_KEEPER] = {"No goalkeeper", "Pas de gardien", "Kein Torwart", "Nessun portiere", "Sin portero",
        "Ingen målmand", "Geen keeper", "Ingen keeper", "Sem guarda-redes", "Ingen målvakt"},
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

const char *saved_teams_label(int i) { return label(i); }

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

typedef enum { BOX_NONE, BOX_SAVE, BOX_LIST, BOX_RENAME, BOX_MISSING, BOX_CHANGE } BoxKind;

typedef struct {
    BoxKind kind;
    int from_list;                  /* the missing box came from Saved teams: Back goes there */
    uint32_t club, team, date;
    int n;                          /* the team that the box is about */
    int with_tactic, taken;         /* Save this team: the tick, and the name that a second Save replaces */
    int sure, sure_n;               /* Saved teams: the button that waits for a second click, and its team */
    int page, place;                /* the missing box: the page, and the place that Change is about */
    int32_t swap[TEAM_PLAYERS];
    uint32_t field;                 /* the text field's buffer */
    const char *note;
    uint32_t pressed;
} Box;
static Box boxes[SLOTS_MAX];

typedef struct {
    int valid;
    uint32_t club, team, date;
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

static TeamSquad squad_of(uint32_t club, uint32_t team)
{
    uint32_t manager = rd32(g_mem, PLAYER_MANAGER + (uint32_t)slot() * 0x300u), id = rd32(g_mem, club);
    uint32_t national = rd32(g_mem, CLUB_COUNT) - 2 * rd32(g_mem, NATION_COUNT);
    TeamSquad s = {0, team != 0, id >= national, id >= national ? id - national : id};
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

/* The team of now. t->tactic points into the game's memory. 0 when there is no player in it. */
static int capture(uint32_t club, uint32_t team, int with_tactic, SavedTeam *t)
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
    t->tactic = with_tactic && tactics_allowed() ? g_mem + tactic : NULL;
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

/* The saved team n with its gaps filled. Returns how many of its players cannot play, or -1 when there is none. */
static int plan(const Box *b, SavedTeam *t, TeamFill *f)
{
    TeamSquad squad = squad_of(b->club, b->team);
    const SavedTeam *saved = teams_at(&squad, b->n);
    uint32_t tactic = tactic_at(b->club, b->team);
    uint16_t now[TEAM_ELEVEN];
    if (!saved || !tactic) return -1;
    *t = *saved;
    if (!tactics_allowed() || !t->use_tactic) t->tactic = NULL;
    for (uint32_t i = 0; i < TEAM_ELEVEN; i++)
        now[i] = t->tactic ? (uint16_t)(t->tactic[T_POSITION + 2 * i] | t->tactic[T_POSITION + 2 * i + 1] << 8)
                           : (uint16_t)rd16(g_mem, tactic + T_POSITION + 2 * i);
    memset(f, 0, sizeof *f);
    memcpy(f->want, t->player, sizeof f->want);
    memcpy(f->swap, b->swap, sizeof f->swap);
    f->was = t->position;
    picker_fill(b->club, b->team, now, f);
    f->was = NULL;
    int missing = 0;
    for (int s = 0; s < f->slots; s++) missing += f->why[s] != 0;
    return missing;
}

/* The staff record of a taker, or 0: he is missing when the box says so, or when he left the club. */
static uint32_t taker(const Box *b, const TeamFill *f, int32_t id)
{
    if (id < 0) return 0;
    for (int s = 0; s < f->slots; s++)
        if (f->want[s] == id && f->why[s]) return 0;
    return at_club(b->club, id) ? staff_record(id) : 0;
}

/* Writes the filled team with the game's functions, in the order of the plan: the players, the captain, the playmakers
 * and the set pieces, the shootout last. The second choice is emptied before the first is set: emptying the first moves
 * the second up (0x897fab, 0x897c83). */
static void apply(const Box *b, const SavedTeam *t, const TeamFill *f)
{
    uint32_t club = b->club, team = b->team, store = rd32(g_mem, STORE);
    uint32_t row = row_at(club, team), tactic = tactic_at(club, team);
    Undo *u = &undos[slot()];
    memcpy(u->row, g_mem + row, ROW_SIZE);
    memcpy(u->tactic, g_mem + tactic, TEAM_TACTIC_SIZE);

    uint32_t drop[4] = {club, team, 0, 1}, clear[4] = {club, team, 0, 0};
    call_this(0x896fe0u, store, 4, drop);
    call_this(0x896fe0u, store, 4, clear);
    uint32_t captain = taker(b, f, t->captain);
    int best = -1, players = 0;
    for (int s = 0; s < f->slots; s++) {
        if (!f->staff[s]) continue;
        uint32_t a[4] = {club, (uint32_t)s, f->staff[s], team};
        call_this(0x896a90u, store, 4, a);
        players++;
        uint32_t k[3] = {f->staff[s], 0, club};
        int v = s < TEAM_ELEVEN && !taker(b, f, t->captain) ? (int16_t)call(0x6e1cf0u, 3, k) : -1;   /* as the Assistant */
        if (v > best) { best = v; captain = f->staff[s]; }
    }
    if (captain) {
        uint32_t a[3] = {club, captain, team};
        call_this(0x897880u, store, 3, a);
    }
    for (int kind = -1; kind < TEAM_PIECES / 2; kind++) {       /* -1: the playmakers */
        const int32_t *id = kind < 0 ? t->playmaker : &t->piece[2 * kind];
        uint32_t one = taker(b, f, id[0]), two = taker(b, f, id[1]);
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
        for (int s = 0; s < f->slots && id >= 0; s++)           /* a missing taker: the one who stands in for him */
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
    fprintf(stderr, "recomp: saved team %s: %d players for club %#x team %u%s\n", t->name, players, club, team,
            t->tactic ? ", with its tactic" : "");
}

/* Another game: nothing of the one before can be undone. */
void saved_teams_reset(void)
{
    teams_reset();
    for (int i = 0; i < SLOTS_MAX; i++) undos[i].valid = 0;
}

/* Undo team stands while the team and the tactic are still the ones that the choice wrote, on the same day. */
static int undo_ready(uint32_t club, uint32_t team)
{
    const Undo *u = &undos[slot()];
    if (!u->valid || u->club != club || u->team != team || u->date != rd32(g_mem, TODAY)) return 0;
    uint32_t row = row_at(club, team), tactic = row ? tactic_at(club, team) : 0;
    return row && tactic && !memcmp(u->after + 2, g_mem + row + 2, ROW_SIZE - 2) &&
           !memcmp(u->tactic_after, g_mem + tactic, TEAM_TACTIC_SIZE);
}

static void undo(uint32_t club, uint32_t team)
{
    Undo *u = &undos[slot()];
    if (!undo_ready(club, team)) return;
    memcpy(g_mem + row_at(club, team) + 2, u->row + 2, ROW_SIZE - 2);
    memcpy(g_mem + tactic_at(club, team), u->tactic, TEAM_TACTIC_SIZE);
    u->valid = 0;
    fprintf(stderr, "recomp: saved team undone\n");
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

/* ---- the boxes ---- */

enum { A_CANCEL = 1, A_SAVE, A_READY, A_TACTIC, A_USE, A_REPLACE, A_RENAME, A_DELETE, A_TEAM_TACTIC, A_CHANGE, A_TAKE, A_GO,
       A_BACK, A_MORE };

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

static uint32_t act(int action, int n) { return (uint32_t)action | (uint32_t)n << 8; }

/* A button of a row: as the two at the foot, with smaller text. */
static void small(int a, int column, const char *s, uint32_t data)
{
    uint32_t b[11] = {(uint32_t)a, (uint32_t)column, 0, 0x30, colour16(BUTTON_COLOUR), 0xc, 2, colour16(BUTTON_TEXT), text(s),
                      BUTTON_ID, data};
    call_this(CELL_BUTTON, SCREENS, 11, b);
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

static void save_build(const Box *b)
{
    uint32_t light = colour16(TEXT_LIGHT);
    int save = b->kind == BOX_SAVE;
    frame(175, 120, 714, save ? 479 : 400, label(save ? L_SAVE_TITLE : L_RENAME_TITLE));
    box_text(190, 178, 700, 204, 1, 0, 1, 2, b->note ? colour16(TEXT_YELLOW) : light, b->note ? b->note : label(L_TYPE));
    name_field(b, 190, 210, 699, 256);
    static const int ready[3] = {L_BIG, L_LEAGUE, L_CUP};
    int a = area(190, 268, 699, 308, 3, NULL, 1, 0);
    for (int i = 0; i < 3; i++) small(a, i, label(ready[i]), act(A_READY, ready[i]));
    if (save && tactics_allowed()) {
        static const uint8_t weights[2] = {70, 30};
        a = area(190, 340, 699, 380, 2, weights, 1, 0);
        plain(a, 0, label(L_WITH_TACTIC), light);
        small(a, 1, label(b->with_tactic ? L_YES : L_NO), act(A_TACTIC, 0));
    }
    a = area(185, save ? 430 : 351, 704, save ? 469 : 390, 2, NULL, 1, 0);
    button(a, 0, label(L_CANCEL), act(A_CANCEL, 0));
    button(a, 1, label(L_SAVE), act(A_SAVE, 0));
}

static void list_build(const Box *b)
{
    static const uint8_t with[6] = {34, 11, 15, 16, 14, 18}, without[5] = {40, 14, 18, 19, 17};
    TeamSquad squad = squad_of(b->club, b->team);
    const SavedTeam *t;
    int tactics = tactics_allowed(), y = 124;
    frame(115, 50, 774, 549, label(L_LIST_TITLE));
    for (int n = 0; (t = teams_at(&squad, n)); n++, y += 56) {
        int a = area(125, y, 764, y + 44, tactics ? 6 : 5, tactics ? with : without, 1, 0);
        int sure = b->sure_n == n ? b->sure : 0;
        char tactic[64];
        plain(a, 0, t->name, colour16(TEXT_YELLOW));
        small(a, 1, label(L_USE), act(A_USE, n));
        small(a, 2, label(sure == A_REPLACE ? L_SURE : L_REPLACE), act(A_REPLACE, n));
        small(a, 3, label(L_RENAME), act(A_RENAME, n));
        small(a, 4, label(sure == A_DELETE ? L_SURE : L_DELETE), act(A_DELETE, n));
        snprintf(tactic, sizeof tactic, "%s: %s", label(L_TACTIC), label(t->tactic && t->use_tactic ? L_YES : L_NO));
        if (tactics) small(a, 5, tactic, act(A_TEAM_TACTIC, n));
    }
    if (b->note) box_text(130, 470, 760, 495, 1, 0, 1, 2, colour16(TEXT_YELLOW), b->note);
    button(area(125, 505, 764, 539, 1, NULL, 1, 0), 0, label(L_CLOSE), act(A_CANCEL, 0));
}

static void missing_build(Box *b)
{
    static const uint8_t weights[4] = {30, 30, 30, 18};
    SavedTeam t;
    TeamFill f;
    char name[64];
    int missing = plan(b, &t, &f), row = 0, y = 150;
    frame(115, 50, 774, 549, label(L_MISSING));
    if (missing < 0) return;
    if (b->page * PAGE >= missing) b->page = 0;
    snprintf(name, sizeof name, "%s", t.name);
    box_text(130, 112, 450, 140, 1, 0, 1, 2, colour16(TEXT_YELLOW), name);
    if (t.tactic) box_text(430, 112, 760, 140, 1, 0, 1, 2, colour16(TEXT_LIGHT), label(L_TACTIC_NOTE));
    for (int s = 0; s < f.slots; s++) {
        if (!f.why[s] || row++ / PAGE != b->page) continue;
        int a = area(125, y, 764, y + 38, 4, weights, 1, 0);
        staff_name(f.want[s], name, sizeof name);
        plain(a, 0, name, colour16(TEXT_LIGHT));
        int why = reason(b->club, &f, s);
        plain(a, 1, label(why), colour16(TEXT_LIGHT));
        fprintf(stderr, "recomp: saved team misses %d: %s, in %d\n", f.want[s], labels[why][0], id_of(f.in[s]));
        if (f.in[s]) staff_name(id_of(f.in[s]), name, sizeof name);
        else snprintf(name, sizeof name, "%s", label(s < TEAM_ELEVEN && (t.position[s] & 1) ? L_NO_KEEPER : L_NOBODY));
        plain(a, 2, name, colour16(TEXT_YELLOW));
        small(a, 3, label(L_CHANGE), act(A_CHANGE, s));
        y += 43;
    }
    int more = missing > PAGE, a = area(125, 505, 764, 539, 2 + more, NULL, 1, 0);
    button(a, 0, label(L_BACK), act(A_BACK, 0));
    if (more) button(a, 1, label(L_MORE), act(A_MORE, 0));
    button(a, 1 + more, label(L_USE_TEAM), act(A_GO, 0));
}

static void change_build(Box *b)
{
    SavedTeam t;
    TeamFill f;
    char name[64], title[128];
    uint32_t who[75];
    frame(115, 50, 774, 549, label(L_CHANGE));
    if (plan(b, &t, &f) < 0) return;
    f.was = t.position;
    int n = picker_fill_options(b->club, b->team, &f, b->place, who, 75);
    if (b->page * CHOICES >= n) b->page = 0;
    staff_name(t.player[b->place], name, sizeof name);
    snprintf(title, sizeof title, "%s: %s", label(L_CHOOSE), name);
    box_text(130, 112, 760, 140, 1, 0, 1, 2, colour16(TEXT_LIGHT), title);
    for (int i = 0; i < CHOICES / 2; i++) {
        int a = -1;
        for (int c = 0; c < 2; c++) {
            int k = b->page * CHOICES + i + c * (CHOICES / 2);
            if (k >= n) continue;
            if (a < 0) a = area(125, 150 + 49 * i, 764, 150 + 49 * i + 42, 2, NULL, 1, 0);
            staff_name(id_of(who[k]), name, sizeof name);
            small(a, c, name, act(A_TAKE, id_of(who[k])));
        }
    }
    int more = n > CHOICES, a = area(125, 505, 764, 539, 1 + more, NULL, 1, 0);
    button(a, 0, label(L_BACK), act(A_BACK, 0));
    if (more) button(a, 1, label(L_MORE), act(A_MORE, 0));
}

/* The build, cdecl, no arguments. */
static void box_build(void)
{
    Box *b = &boxes[slot()];
    if (b->kind == BOX_LIST) list_build(b);
    else if (b->kind == BOX_MISSING) missing_build(b);
    else if (b->kind == BOX_CHANGE) change_build(b);
    else save_build(b);
    fprintf(stderr, "recomp: saved teams box %d built for slot %d\n", b->kind, slot());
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

static uint32_t use(Box *b)
{
    SavedTeam t;
    TeamFill f;
    memset(b->swap, 0xff, sizeof b->swap);
    b->page = 0;
    int missing = plan(b, &t, &f);
    if (missing > 0) {
        b->kind = BOX_MISSING;
        return 1;
    }
    if (!missing) apply(b, &t, &f);
    return 0;
}

static uint32_t save_click(Box *b)
{
    TeamSquad squad = squad_of(b->club, b->team);
    SavedTeam t, *old;
    char name[NAME_MAX_LEN + 1];
    typed_name(b, name);
    b->note = NULL;
    if (!*name) return REBUILD;
    int n = teams_find(&squad, name);
    if (b->kind == BOX_RENAME) {
        if (n >= 0 && n != b->n) {
            b->note = label(L_TAKEN_ALREADY);       /* renaming never replaces */
            return REBUILD;
        }
        if ((old = teams_at(&squad, b->n))) snprintf(old->name, TEAM_NAME, "%s", name);
        b->kind = BOX_LIST;
        return REBUILD;
    }
    if (n >= 0 && b->taken != n) {
        b->taken = n;
        b->note = label(L_TAKEN);
        return REBUILD;
    }
    memset(&t, 0, sizeof t);
    if (!capture(b->club, b->team, b->with_tactic, &t)) b->note = label(L_EMPTY);
    else {
        t.use_tactic = t.tactic != NULL;
        snprintf(t.name, TEAM_NAME, "%s", name);
        if (teams_put(n, &t)) {
            fprintf(stderr, "recomp: saved team %s kept%s\n", name, t.tactic ? " with its tactic" : "");
            return CLOSE;
        }
        b->note = label(L_FULL);
    }
    return REBUILD;
}

static uint32_t list_click(Box *b, int action, int n)
{
    TeamSquad squad = squad_of(b->club, b->team);
    SavedTeam *t = teams_at(&squad, n), now;
    int sure = b->sure == action && b->sure_n == n;
    b->sure = 0;
    b->note = NULL;
    if (!t) return REBUILD;
    b->n = n;
    if (action == A_USE) {
        b->from_list = 1;
        return use(b) ? REBUILD : CLOSE;
    }
    if (action == A_RENAME) {
        b->kind = BOX_RENAME;
        win_put_str(b->field, t->name, NAME_MAX_LEN + 8);
    } else if (action == A_TEAM_TACTIC) {
        /* No keeps the saved tactic aside, so Yes brings the same one back. A team saved without one takes the tactic of now. */
        memset(&now, 0, sizeof now);
        if (!t->tactic && capture(b->club, b->team, 1, &now) && now.tactic) {
            SavedTeam with = *t;
            with.tactic = now.tactic;
            with.use_tactic = 1;
            t->tactic = NULL;
            teams_put(n, &with);
        } else t->use_tactic = !t->use_tactic;
    } else if (!sure) {
        b->sure = action;
        b->sure_n = n;
    } else if (action == A_DELETE) {
        teams_remove(&squad, n);
        if (!teams_count(&squad)) return CLOSE;
    } else if (action == A_REPLACE) {
        memset(&now, 0, sizeof now);
        if (!capture(b->club, b->team, t->tactic && t->use_tactic, &now)) b->note = label(L_EMPTY);
        else {
            now.use_tactic = now.tactic != NULL;
            memcpy(now.name, t->name, sizeof now.name);
            teams_put(n, &now);
        }
    }
    return REBUILD;
}

static uint32_t missing_click(Box *b, int action, int n)
{
    SavedTeam t;
    TeamFill f;
    if (b->kind == BOX_CHANGE) {
        if (action == A_MORE) { b->page++; return REBUILD; }
        if (action == A_TAKE) b->swap[b->place] = n;
        b->kind = BOX_MISSING;
        b->page = 0;
        return REBUILD;
    }
    if (action == A_MORE) b->page++;
    else if (action == A_CHANGE && n < TEAM_PLAYERS) {
        b->kind = BOX_CHANGE;
        b->place = n;
        b->page = 0;
    } else if (action == A_BACK) {
        if (!b->from_list) return CLOSE;
        b->kind = BOX_LIST;
    } else if (action == A_GO) {
        if (plan(b, &t, &f) >= 0) apply(b, &t, &f);
        return CLOSE;
    }
    return REBUILD;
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
    if ((uint16_t)rd32(g_mem, at) != BUTTON_ID) r = 0;
    /* Online the days go on while a guest has the box open: the team of another day, or one in a match, is not touched. */
    else if (b->date != rd32(g_mem, TODAY) || !saved_teams_offered(b->club, b->team)) r = CLOSE;
    else {
        int action = (int)(data & 0xff), n = (int)(data >> 8);
        if (own_screen()) b->pressed = win_press_count();
        if (b->kind == BOX_MISSING || b->kind == BOX_CHANGE) r = missing_click(b, action, n);
        else if (action == A_CANCEL) {
            r = b->kind == BOX_RENAME ? REBUILD : CLOSE;
            if (b->kind == BOX_RENAME) b->kind = BOX_LIST;
            b->note = NULL;
        } else if (b->kind == BOX_LIST) r = list_click(b, action, n);
        else if (action == A_READY) {
            win_put_str(b->field, label(n), NAME_MAX_LEN + 8);
            b->note = NULL;
            r = REBUILD;
        } else if (action == A_TACTIC) {
            b->with_tactic = !b->with_tactic;
            r = REBUILD;
        } else if (action == A_SAVE) r = save_click(b);
    }
    rt_ret_cdecl(r);
}

static uint32_t open_box(Box *b)
{
    uint32_t p[5] = {rt_host_fn("saved_teams_build", box_build), rt_host_fn("saved_teams_input", box_input), 1, 0, 0};
    if (own_screen()) b->pressed = win_press_count();
    return call_this(PUSH, SCREENS, 5, p) ? NEW_SCREEN : REBUILD;
}

/* ---- the drop-down ---- */

/* The club's match is under way: its engine has a copy of the team from its start (0x6b531c, 0x6b53ba to 0x6dbafc) to its
 * end (0x6b549e), and then writes the copy over the team of the store (0x6dbb6c), so a team chosen now would be lost. The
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

int saved_teams_offered(uint32_t club, uint32_t team)
{
    return options_bool(OPT_SAVED_TEAMS) && !teams_locked() && club && !in_match(club) && row_at(club, team) &&
           tactic_at(club, team);
}

int saved_teams_items(uint32_t club, uint32_t team, const char **items, int *kind, int max)
{
    TeamSquad squad = squad_of(club, team);
    const SavedTeam *t;
    int n = 0, teams;
    for (teams = 0; n < max - 3 && (t = teams_at(&squad, teams)); teams++) {
        items[n] = t->name;
        kind[n++] = TEAMS_USE + teams;
    }
    items[n] = label(L_SAVE_THIS);
    kind[n++] = TEAMS_SAVE;
    if (teams) { items[n] = label(L_SAVED); kind[n++] = TEAMS_LIST; }
    if (undo_ready(club, team)) { items[n] = label(L_UNDO); kind[n++] = TEAMS_UNDO; }
    return n;
}

uint32_t saved_teams_click(uint32_t club, uint32_t team, int kind)
{
    Box *b = &boxes[slot()];
    uint32_t field = b->field ? b->field : win_static_alloc(NAME_MAX_LEN + 8);
    if (!saved_teams_offered(club, team)) return REBUILD;
    if (kind == TEAMS_UNDO) {
        undo(club, team);
        return REBUILD;
    }
    memset(b, 0, sizeof *b);
    b->field = field;
    b->club = club;
    b->team = team;
    b->date = rd32(g_mem, TODAY);
    b->taken = -1;
    b->with_tactic = 1;
    memset(g_mem + field, 0, NAME_MAX_LEN + 8);
    if (kind >= TEAMS_USE) {
        b->n = kind - TEAMS_USE;
        return use(b) ? open_box(b) : REBUILD;
    }
    TeamSquad squad = squad_of(club, team);
    b->kind = BOX_SAVE;
    if (kind == TEAMS_LIST || teams_count(&squad) >= TEAMS_PER_SQUAD) {
        b->kind = BOX_LIST;
        if (kind == TEAMS_SAVE) b->note = label(L_FULL);
    }
    return open_box(b);
}
