"""The texts of docs/features/ideas and docs/features/system (tools/research/idea_folders.py)."""

FEATURE_GROUPS = {
    'asked': 'Asked for by players (to build)',
    'game': 'In the game (options, off by default)',
    'hub': 'On the page: Squad Hub and the Scout',
    'career': 'Season review and the career',
    'community': 'Community',
    'account': 'The account and the app',
}

SYSTEM_GROUPS = {
    'speed': 'Speed and the engine',
    'crashes': 'Crashes and error reports',
    'saves': 'Saves and storage',
    'server': 'The server',
    'checks': 'Checks and the code',
}


def idea(slug, group, size, title, short, what, why, builds, how, start, checks, questions):
    return dict(slug=slug, group=group, size=size, title=title, short=short, what=what, why=why, builds=builds,
                how=how, start=start, checks=checks, questions=questions)


GAME_OPTION_START = """
Find the function of the original that does the nearest thing (the function map, `docs/research/function-map/`: names
are hints) and read it; write the research note `docs/research/<date>-<slug>.md` with the addresses cited (CLAUDE.md).
Then the option: `src/recomp_rt/win/options.c` (a KIND_SWITCH, off by default, its settings.txt text), a runtime file
in `src/recomp_rt/win/`, its call sites in `tools/recomp/callsites.py`, `tests/options`.
"""

FEATURES = [
    # ------------------------------------------------------------------ asked for by players
    idea('no-complaints-new-position', 'asked', 'S', 'No complaints about training a new position',
         'players no longer complain when trained in a new position (a CM0102Patcher patch; asked for 5 December 2026)',
         """
A player trained in a new position no longer comes to the manager to complain about it. The training goes on as
usual.
""", """
Asked for by a player (5 December 2026). Retraining a player is common (a full back made a winger), and the complaints
spoil it. The CM0102Patcher community has the patch ("No Complaining About Training New Positions").
""", """
- The patch's notes: `docs/features/patcher/rules-fitness-and-training/README.md` (8 bytes in 4 places; the hints
  `STAFF_CONTRACT::apply_event_flags` 0x867700 and `TRAINING_MANAGER::update_player_training` 0x8b1750, names to be
  checked by reading the code).
- Nothing of the patcher is copied (no licence): the Bosman Edition makes the same change in its own code.
""", """
An option `no_position_complaints` = off (default) / on. On: the event that makes a player complain about his new
position is not raised; everything else of training stays as it is.
""", GAME_OPTION_START + """
Read the code at the patch's addresses first: what the 4 places decide, and whether one of them is shared with other
complaints (which must stay).
""", """
- Same save with the option off. On: a player set to train in a new position goes a season without the complaint;
  other complaints (playing time, contract) still come.
""", """
- Max: an option (off by default), or the way for everyone?
"""),
    idea('squad-status-at-once', 'asked', 'S', 'Change the squad status offer at once',
         'in contract talks, the squad status offer (Squad Rotation, say) can be changed at once, without the wait '
         '(a CM0102Patcher patch; asked for 5 December 2026)',
         """
In contract talks, the manager can change the squad status he offers (to Squad Rotation, say) and offer again at once,
instead of waiting before the player hears a new one.
""", """
Asked for by a player (5 December 2026). The wait makes a talk that failed on the squad status alone drag on, or the
player go elsewhere. The CM0102Patcher community has the patch (fairedinkum's "AllowInstantSquadStatusBiddingReset").
""", """
- The patch's notes: `docs/features/patcher/rules-transfers-and-money/README.md` (2 bytes in 2 places; the hints
  `contract_screens_offer_contract_to_staff` 0x4dd0f0 and near `contract_screens_build_set_role_screen` 0x4dd6c0,
  names to be checked by reading the code).
- Nothing of the patcher is copied (no licence): the Bosman Edition makes the same change in its own code.
""", """
An option `squad_status_at_once` = off (default) / on. On: the contract screen lets the squad status be set again and
the offer made again at once; the player's answer follows the game's own rules.
""", GAME_OPTION_START + """
Read the code at the patch's addresses first: what the wait is (a flag, a date) and whether the AI's own offers use it.
""", """
- Same save with the option off. On: an offer refused for its squad status can be changed and sent again the same
  day; the AI clubs' talks are unchanged.
""", """
- Max: does it change how players answer (an offer sent again and again until one is taken)? Then a limit per day.
"""),
    idea('create-your-own-club', 'asked', 'L', 'Create your own club',
         'BIG FEATURE, HIGH PRIORITY (Mike, 6 December 2026; build starts 7 December): a new club of your own in the '
         'place of a club you pick, with a generated squad of new players by club style, and new players made by hand '
         '(asked for by a supporter)',
         """
In the style of FIFA's "create a club": the player picks a league, then the club whose place the new club takes. They
make the new club from zero (name, short name, colours, stadium) and choose a club style. The page generates a whole
squad of new, made-up players to fit that style, the league and the country. The player can edit any generated player
(the Squad Hub's player editor), make one player or the whole squad again as often as they like, and then save. The
result is a data set; a new game on it starts with the new club in the league. The player can also create a new
player by hand (themselves as a 16-year-old wonderkid, say) and put him in the new club or any club.
""", """
Asked for by a supporter on Buy Me a Coffee (6 December 2026): "a way in the editor to add an entirely new team ...
throw a team in a low league with some funds and try and get them to the top". Mike made it a big, high-priority
feature and chose the FIFA way: a new club and new players, not a renamed club. Building a club from nothing is a
classic way to play CM 01/02, and no editor of the time could do it.
""", """
Research (both reviewed, the addresses of the original read and cited):
- `docs/research/2026-12-06-create-your-own-club.md`: a club's place can be taken over in a data set with no engine
  change (Exeter renamed, money set, played on both engines); the money is used only below 1.5 x reputation squared;
  372 key-club entries (`g_key_club_chain`, `key_ids_table.c`) must never be replaced; in a season game a renamed
  club keeps its division unless that division has a club list for the season (England: the Conference from 2006/07).
- `docs/research/2026-12-06-own-club-generated-players.md` (with the CA/PA tables of every league): 25 made-up
  players added by the page's own writer (`web/dataset.js`) played a season natively and 150 days in the browser, with
  no engine change. The game sets 18 attributes from CA at a new game (0x535a80) and fills zero attributes from a
  donor, so a generated player needs CA, PA, positions, age, nation and name; names reuse the nation's own name rows
  (0x539750, pickers 0x539c60 and 0x53a1b0); the replaced club's players are released, never deleted (ids are rows).
- The name-row fix of `web/dataset.js` (C22, live) that this feature depends on.
""", """
Settled with Mike on 6 December 2026 (to confirm at the start of the build):

1. Club styles, each relative to the chosen league's own CA percentiles (the research's tables): Amateur (weak, older),
   Semi-professional (below the league's level), Professional (about the league's level), Youth-driven (17 to 21, low
   CA, high PA). More later (for example "Galacticos": the top of the league).
2. Players: mostly of the club's nation, foreigners at about the league's usual share; names from each nation's own
   name rows; positions covering the whole team. Squad of 22 by default, 16 to 30.
3. Attributes written by the generator, so the editor shows them and edits stay; the editor says that for a data set
   CA sets the level and the attributes the shape.
4. Make again: the whole squad, or one player, as often as wanted before saving.
5. The new club: name, short name, colours, stadium name and capacity; money and reputation from the style, changeable
   within the game's limit (the money needs the reputation to count).
6. The replaced club's players are released as free agents.
7. Never replace a key club (the game's own table); warn (or refuse) where a season's club list would move the club.
8. Data sets: the game's own data and Library data sets of the same format first; Update Team data sets later.
9. A data set, never a change to a save. Club Legends first (skill `early-access`).
10. Create a new player (added 6 December 2026, from the same supporter: "I could add myself as a 16 year old with
    200 potential into the new club just created"): a player made by hand, not generated: name, date of birth,
    nation, positions, CA and PA (up to the game's 200), attributes, and the club (the new club or any club), written
    with the same new-player writer as the generated squad. Mike (6 December): a PA up to 200 for anyone, yes (the
    player editor already allows it: `web/savedit.js`, `web/dataset.js` clamp CA and PA to 200);
    any club, yes; in the Squad Hub maybe a tab of its own ("Create player"). Details on 7 December.
""", """
The build, in parts (sizes from the research): the club takeover in the data-set writer (M), the squad generator (M),
the writer of new player rows (S), the Squad Hub screens (pick a league and a club, make the club, choose a style,
generate and make again, edit; create a player by hand) (M), editor wording (S), the checks (M). Overall L, no engine change.

Start from the two research notes and `web/dataset.js`, `web/savedit.js`, the Squad Hub (`web/README.md`). Every text a
player reads in ten languages (skill `web-languages`); before pushing, skill `web-checks`.
""", """
- A new game on a made data set starts, plays a season, saves and loads, on both engines (native and the browser).
- Every byte outside the made club, its new players and the released players is unchanged.
- Same save: a new game on the original data is the same game as before.
- A key club cannot be picked; each style's squad lands in its CA band for the league.

Every feature goes to Club Legends first: skill `early-access`. GLOSSARY words; `GLOSSARY.md` gets a new term if one
is needed.
""", """
- Mike to confirm the nine points above at the start of the build (7 December 2026).
- The supporter who asked (Ant, Buy Me a Coffee) offered to test it: Mike promised to tell him when it is ready to try.
- Later: a "Galacticos" style; Update Team data sets; a truly new club record (season_records.c), not a replaced one.
"""),
    # ------------------------------------------------------------------ in the game
    idea('autosave-by-date', 'game', 'M', 'Autosave by date',
         'the game saves itself every month (or week) of game time, to its own slot',
         """
The game saves itself on the first day of each month (or each week) of game time, to a slot of its own
("<save> autosave"), besides the saves the player makes.
""", """
A browser tab can close, a phone can kill it, a crash can come (the error reports show sudden stops): the player loses
everything since the last save. `save_backups` keeps copies of saves the player makes, but makes none itself.
""", """
- `save_backups` (`src/recomp_rt/win/options.c`): copies on each save, the folder `backups`.
- The page's vault (`web/vault.js`) and Cloud Saves (`web/cloud.mjs`) take any file in the saves folder: an autosave
  goes to the cloud like any save.
- The original's save code (the function map: saving the game) and the day loop (`src/recomp_rt/win/hot_loops.c`,
  `faster_days`).
""", """
An option `autosave` = off (default), `monthly`, `weekly`. On the first game day of the period, after the day's
matches and before the next day, the runtime calls the game's own save to the autosave slot. One autosave per career
(it is replaced each time), never over a save the player made. A message in the news or the status line says it
saved.
""", GAME_OPTION_START + """
Find where the game's Save does its work and whether it can be called from the day loop without a screen.
""", """
- Same save: the option off gives the same game; on, the autosave file loads and plays on to the same game as the
  save made by hand on that day.
- The page: the autosave shows in Saved games and syncs to Cloud Saves; a big save (600 MB) does not stall the day.
""", """
- Monthly only, or weekly too? Mike.
- Does saving change the game in the original (a save writes and re-reads state)? The same-save runs tell.
- Should the page keep autosaves out of Cloud Saves' space count?
"""),
    idea('deadline-day-summary', 'game', 'M', 'Deadline day summary',
         "on the last day of each transfer window, one news item with every transfer of the player's leagues",
         """
On the last day of each transfer window, one news item lists every transfer of the window in the player's leagues:
player, from, to, fee.
""", """
Transfers between other clubs come as single news items (or not at all, by the player's news settings) and are easy
to miss; a summary is what fans read on deadline day.
""", """
- The transfer windows per nation (`docs/research/2026-10-16-sweep-rulebooks.md`, section 3.1: 12-byte records in the
  rules constructors).
- The game's transfer history (the save's transfers; Season review reads the biggest signing and sale:
  `web/career.js`).
- The news item code of the original (the function map: news).
""", """
An option `deadline_summary`, off by default. On the last day of a window of a nation whose league the player plays
in, the runtime builds a news item from the window's transfers in that nation's leagues, sorted by fee.
""", GAME_OPTION_START + """
Find how the game adds a news item (its type, its text lines) and where the window's last day is known.
""", """
- Same save with the option off; with it on, the item appears on the last day only, once per window and nation.
- A window with no transfers: no item (or "no transfers").
""", """
- One item per nation, or one for all the player's leagues?
- Long lists: the news screen's room. Cut at the top 20 by fee?
"""),
    idea('contract-expiry-reminder', 'game', 'S', 'Contract expiry reminder',
         'a news item months before a squad player has six months left',
         """
A news item when a player of the squad reaches a chosen time before his contract ends (e.g. 9 months), so no one
leaves on a free by surprise.
""", """
Under the Bosman ruling (the edition's name) a player can sign elsewhere six months before his contract ends; the
original warns late or not at all (check this first).
""", """
- The save's contracts (Squad Hub's player details, `web/savedit.js`; the game's contract records).
- The news item code of the original.
""", """
An option `contract_reminder` = off (default) or a number of months (6, 9, 12). Once a month the runtime looks at the
human manager's squad and adds one news item listing the players whose contracts end within that time and were not
listed before.
""", GAME_OPTION_START + """
Check first whether the original already warns (the assistant's news): read its news types.
""", """
- Same save with the option off. On: each player listed once, not again after a renewal unless the new date comes
  near.
""", """
- Does the original already warn? Then this may be only a matter of timing.
"""),
    idea('youth-intake-news', 'game', 'M', 'Youth intake news',
         "one news item with the club's new youth players and the coach's view of them",
         """
When the club's new youth players come in, one news item lists them: name, age, position and the youth coach's view
(a star rating from the coach's judgement, not the hidden potential).
""", """
New youngsters arrive silently; players find them by chance in the squad. Every modern football game makes this a
moment of the season.
""", """
- Regens are made at a known point of the season (`patcher/rules-regens`, the regen code; the function map).
- The coach's judgement of a player (the game's scouting reports).
""", """
An option `youth_news`, off by default. After the game makes the human club's new youth players, the runtime adds one
news item with them. The view uses what the game's coach would say, never the hidden potential itself (the rule that
no option shows a hidden value, unless Mike makes an exception).
""", GAME_OPTION_START + """
Find where regens of a club are created and how the game's scouting report words a player.
""", """
- Same save with the option off; on: one item per intake, with the same players the squad gets.
""", """
- Mike: may the item hint at potential (stars), or only age and position?
"""),
    idea('bigger-text-on-phones', 'game', 'M', 'Bigger text on phones',
         "the game's text one size up on a small screen",
         """
On a phone, the game's text is drawn one size bigger, so it reads without zooming.
""", """
The game is 800 by 600 drawn onto a phone's width: its text is small. Players on phones are a large share (the
statistics' devices).
""", """
- HD text (0.5.1, `docs/specs/2026-10-16-hd-text-0.5.1-spec.md`, `docs/specs/2026-10-13-text-and-fonts-spec.md`).
- The picture fill and display scale (`src/recomp_rt/win/display_scale.c`, `web/layout.js`).
- The patch idea `../patcher/bigger-fonts`.
""", """
A display option `text_size` = normal (default) or bigger; the page sets it on a phone the first time (the player can
change it). Text that no longer fits its box is cut by the game's own drawing, so each screen needs a look.
""", """
Read how HD text picks its font size; try one size up on the main screens (inbox, squad, player, tactics, match) at a
phone's width and list the screens that cut text.
""", """
- Pictures of the main screens at 360 px width, normal and bigger, in English and German (long words).
- Same save: a display option changes no game state.
""", """
- Is it worth it, or is pinch zoom enough? The statistics' phone share decides.
"""),
    idea('challenge-modes', 'game', 'M', 'Challenge modes',
         'a new game with a rule the player chooses: youth only, a fee cap, blind mode, no scouting',
         """
At Start new game the player can pick one or more challenges: no signing above a fee, youth only (no signings over
21), blind mode (no attributes on the player screen), no scouting reports. The game keeps them; the Season review
names them.
""", """
Long-time players set themselves such rules by hand (forum challenges). Built in, the game enforces them and the
review can show "won the league with youth only".
""", """
- New-game settings kept by the game: `changing_rules` ("each game keeps the value it started with").
- `../patcher/blind-mode`.
- The transfer offer code (the bid screen: `transfer_screens_build_bid_screen` 0x8e9760, a hint).
- Season review (`web/review.js`, `web/career.js`).
""", """
Settings chosen at Start new game, stored with the save, never changed later. Each challenge blocks one action with a
message ("Youth only: you cannot sign a player over 21"). The review reads them from the save and shows a badge.
""", GAME_OPTION_START + """
Start with one challenge (the fee cap: one check in the bid screen) to settle where the setting lives in the save.
""", """
- Same save with no challenge chosen.
- Each challenge: the blocked action shows the message; everything else plays as before.
""", """
- Which challenges first? Mike.
- Where in the save do the settings live, so an older Bosman Edition can still load the save?
"""),
    # ------------------------------------------------------------------ Squad Hub
    idea('progress-between-saves', 'hub', 'M', 'Progress between two saves',
         "pick two saves of one career: each player's ability and attributes then and now, the biggest risers first",
         """
In Squad Hub, pick two saves of one career (or a save and an older copy): each player of the club, and the Scout's
players, with ability and attributes then and now, the biggest risers first. "Who grew this season?"
""", """
The game shows a player as he is now only; how he developed is hard to see. Players keep older copies already (the
vault's older copies, Cloud Saves).
""", """
- The save reader: `web/savedit.js` (`rating`, `shown`), the Scout's rows (`web/scout.js` `scoutIndex`).
- Older copies of a save in the vault (`web/vault.js`) and Cloud Saves.
- Squad Hub's lists (`web/editor.js`).
""", """
A tab "Progress" in Squad Hub when a save is open: choose the other save (same career: the same human manager and
start date). The page reads both and matches players by id; a table with then, now and the change, sorted by the
change of ability or of one attribute. Read only.
""", """
Read `web/scout.js` (`scoutIndex`) and `web/savedit.js` (`read`, `rating`); check that player ids stay the same
across saves of one game. The Scout's tests (`web/test/scout.test.js`) show how a save is faked in a test.
""", """
- Unit test with two faked saves: changes computed, players only in one save shown as joined or left.
- `web/test/editor-check.mjs`-style browser check of the tab.
- Memory: two big saves open at once (the 690 MB measurements: `web/README.md`).
""", """
- Hidden values: show the change of current ability (hidden) or only of the attributes the game shows? Mike (the same
  exception as hidden attributes).
- Squad Player and up (like the full Scout), or free?
"""),
    idea('value-for-money', 'hub', 'S', 'Value for money',
         'the Scout sorts by ability or potential for the asking price and wage',
         """
The Scout gets a sort "value for money": players with the most ability (or attributes the player chose) for their
value and wage come first, so a bargain shows at the top.
""", """
The Scout finds good players; the question after is "which can my club afford". Today the player compares by hand.
""", """
- The Scout (`web/scout.js`: `scout`, its filters and order), its columns in `web/editor.js`.
- A player's value and contract in the save (`web/savedit.js`).
""", """
A sort choice in the Scout: rating divided by value (with a floor so free players do not all come first), and a filter
"value up to". The value is the game's own (what the game shows on the player screen).
""", """
Read `scout()` and its order; find where the value and wage of a player are in the save (Squad Hub's player details
already read the contract).
""", """
- `web/test/scout.test.js`: the order for a few faked players; a free player and a 0 value.
""", """
- The formula: ability per million, or a mix with age? Try a few on a real save and pick with Mike.
"""),
    idea('squad-planner', 'hub', 'M', 'Squad planner',
         'the squad by position and age, with contracts ending, loans out and the gaps',
         """
A view of the club's squad by position (goalkeepers, defenders by side, ...) and age, marking contracts that end this
season or next, players out on loan, and the gaps ("no left back under 30").
""", """
Planning a squad is the core of the game; the game's own squad screen is a list. A planner shows the shape at a glance,
and works on a phone.
""", """
- Squad Hub's Players list and player details (`web/editor.js`, `web/savedit.js`: `positionText`).
- The save's contracts and loans.
""", """
A tab "Planner" in Squad Hub for the human manager's club: a column per position, a card per player (name, age,
rating, contract end), colours for ending contracts and loans; a line of gaps under it.
""", """
Read how Squad Hub lists a club's players and their positions (`positionText`), and where the contract end date is.
""", """
- Unit test of the grouping (a player with two positions shows in both or in his best one: decide).
- Browser check at phone width.
""", """
- Which position counts for a player with several? His best rating, as the Scout's position filter.
"""),
    idea('injuries-and-bans-board', 'hub', 'S', 'Injuries and bans board',
         'every injured or banned player of the club, with the days left',
         """
One list of the club's injured and banned players, with the injury, the days left and the matches of the ban.
""", """
The game spreads this over the squad screen and the news; before a match the player wants it in one place.
""", """
- The save's injuries (`src/recomp_rt/win/injury_init.c` touches them) and bans (`discipline_ban.c`).
- Squad Hub (`web/editor.js`).
""", """
A box in Squad Hub's club view: injured and banned players, sorted by return date.
""", """
Find where a player's injury and ban are in the save (the research notes on injuries and discipline).
""", """
- Unit test from a faked save; a save with no injuries shows "none".
""", """
- Also the other clubs (an opponent's injuries before a match)?
"""),
    idea('club-finances-over-seasons', 'hub', 'M', 'Club finances over seasons',
         "the club's balance, income and wages season by season, as a chart",
         """
A chart of the club's balance, income and wage bill across the seasons, from the saves and older copies the player
kept.
""", """
The game shows this season only. A chart shows whether the club grows or slides.
""", """
- `club-finances` in Squad Hub (`web/savedit.js` `clubFinances`).
- Older copies (`web/vault.js`), Cloud Saves.
- The page draws charts nowhere yet: a small SVG, no library.
""", """
The page reads each kept save of the career (one value per save: its game date and the finances), and draws one
point per save. Only saves the player kept; a hint says so.
""", """
Read `clubFinances()`; decide how saves of one career are found (as in `progress-between-saves`).
""", """
- Unit test of the points from faked saves; one save only shows a single point and a hint.
""", """
- Does the save keep last season's finances itself? Then even one save gives two points.
"""),
    idea('export-to-spreadsheet', 'hub', 'S', 'Export to a spreadsheet',
         "the Scout's or the Players list's rows as a CSV file",
         """
A button "Download as CSV" under the Scout's results and the Players list: the rows with their columns, for a
spreadsheet.
""", """
Players who plan in spreadsheets copy numbers by hand today.
""", """
- The Scout's and Players list's rows (`web/scout.js`, `web/editor.js`).
- The page already saves files (Season review's picture, Download all).
""", """
The page builds the CSV from the rows on screen (with the same columns and the shown values), in UTF-8 with a BOM so
Excel reads accents, and saves it.
""", """
Read how the Scout builds its rows and how the page saves a file (`web/review.js` Save picture).
""", """
- Unit test: quoting of names with commas and quotes, accents.
""", """
- Free, or Squad Player like the full Scout? The free Scout is cut (`freeCut`): export only what is shown.
"""),
    idea('shortlist-both-ways', 'hub', 'S', 'Shortlist to Squad Hub and back',
         "the game's Short List shown in Squad Hub, kept in step both ways",
         """
Squad Hub shows the manager's Short List from the save, and a player removed or added there is changed in the save
as well (adding exists: Scout to shortlist).
""", """
Scout to shortlist adds players; the player cannot see or tidy the list without the game.
""", """
- `web/shortlist.js` (Scout to shortlist, `shortlist` in `web/features.js`), its tests.
""", """
A Short List tab in Squad Hub: the list from the save, with remove; changes written as Scout to shortlist writes them.
""", """
Read `web/shortlist.js` and how it writes the save.
""", """
- `web/test/shortlist.test.js`: read, add, remove, a full list.
""", """
- Also the game's other lists (Scouting assignments)?
"""),
    # ------------------------------------------------------------------ career
    idea('career-diary', 'career', 'L', 'Career diary',
         'BIG FEATURE CANDIDATE (Mike, 6 December 2026; to discuss): every career kept as a diary built from the save '
         'itself, season by season, club by club and trophy by trophy, with player pages, rankings and a hall of fame',
         """
A diary of the player's careers, built by the page from the save with no typing: a manager page (name, nation,
favourite club, motto), and for each career its clubs, its seasons and its trophies. A season page has the league
finish with the 2nd and 3rd, each cup final and its opponent, the manager and player awards, money spent and taken in,
the players bought and sold (the highest fee marked), the squad on a pitch (new and left marked) and a note the player
writes. A player page has his career stats by season, his awards and his transfers. Over the careers: rankings by
points, a manager of the month, themed rankings (one-club man, journeyman, zero to hero) and a hall of fame of careers
the player has closed. Pictures to share for a career and a season.
""", """
A community member showed a site of this kind for CM 01/02 in the CM 01/02 World Facebook group (29 November 2026):
"a social platform that works as a proper career diary for our favorite game, so your best saves stop disappearing on
your hard drive every time you hit New Game ... you upload your save file, and the system automatically pulls the data
and lays out your entire history season by season, club by club, and trophy by trophy. Rankings, challenges, and
competitive features are on the way too". He was looking for two or three testers. Mike sent the post and its
screenshots as a feature candidate. Here the saves are
already on the page and in Cloud Saves, so the diary can fill itself after every save, with no upload. Long careers are
what players are proudest of, and a diary keeps them after a new game.
""", """
- Season review and its readers (`web/review.js`, `web/career.js`: `openCareer` reads every season), share pictures
  and links (`web/shares.mjs`), Cloud Saves (the server keeps the saves).
- `docs/research/2026-12-03-season-review-in-save.md`: what a save keeps of past seasons.
- This takes in three smaller ideas: Career review, Hall of fame and Milestones (below), and links to Save of the week.
""", """
To discuss first. A guess at the parts: what the save holds (finals and opponents, awards, transfers with fees, a
player's stats by season: research, M); the diary's store on the server, one record per save and season (M); manager,
career, season and player pages (L); rankings, manager of the month, themed rankings and the hall of fame (M);
pictures (S); the checks (M). No engine change expected.
""", """
Discuss with Mike. Then research what the save holds for each part of the season page and the player page, reading the
original's functions and citing their addresses (CLAUDE.md).
""", """
- Unit tests of the readers on saves of several seasons (a manager who changed clubs, a player who left and came back);
  a page check of each page; the rankings from faked careers.
""", """
- Our own diary in the page and on the server, or work with the community member's site (an export to it)? It is
  someone else's work: no copy of its name or look either way.
- Public pages (anyone can open a manager's diary) or private to the player, or the player chooses?
- Points for the rankings: how a title, a cup and a finish count.
- Only seasons played on this site, or also a save brought in from the PC game?
- Club Legends first (skill `early-access`), like every feature.
"""),
    idea('career-review', 'career', 'M', 'Career review',
         'every season of a save on one page, and one picture for the whole career',
         """
A Career review next to the Season review: every season of the save in one view (club, league finish, trophies, top
scorer), totals (trophies, wins), and one picture to share for the whole career.
""", """
Season review shows one season; long careers (20 seasons) are what players are proudest of.
""", """
- Season review (`web/review.js`, `web/career.js`: `openCareer` reads every season already), share links
  (`web/shares.mjs`).
""", """
A "Whole career" choice at the top of Season review's season list. The picture: 1200 by 675 as Season review, with a
row per season (or the best ones when there are many).
""", """
Read `openCareer` and `drawPicture`; see what each season's record holds.
""", """
- `web/test/career.test.js`, `review-check.mjs` with a career of many seasons (and a manager who changed clubs).
""", """
- How many seasons fit the picture? The best ten, or a strip of finishes?
"""),
    idea('hall-of-fame', 'career', 'M', 'Hall of fame',
         "the players who played, scored and won most for the player's club across the career",
         """
A Hall of fame for the club: most appearances, most goals, most trophies won with the club, across the career.
""", """
Club legends (the player's, not the membership) are part of a long career's story.
""", """
- The save's player histories (the game shows them on the History tab), Season review's readers (`web/career.js`).
""", """
A tab in Season review: three short lists for the human manager's club, from the players' histories.
""", """
Read how a player's history is kept in the save (the research note on season review in the save:
`docs/research/2026-12-03-season-review-in-save.md`).
""", """
- Unit test from faked histories; a player who left and came back counted once.
""", """
- Only players of the human manager's time, or the club's whole history in the save?
"""),
    idea('milestones', 'career', 'S', 'Milestones',
         'a line when the career passes a mark: 100th win, first title, ten seasons at one club',
         """
Season review marks milestones: the 100th win, the first title, ten seasons at one club, a promotion in each of three
seasons. Each is a line in the review and can be shared.
""", """
Small moments to share between the big ones; they bring players back to the review.
""", """
- Season review's facts (`web/review.js`), share text (`shareText`).
""", """
The page computes milestones from the seasons it reads; a list of rules (count of wins, titles, seasons at a club). A
milestone shows in the season it was passed.
""", """
Read Season review's data; write the milestone rules as a pure function with tests.
""", """
- Unit tests per rule; a season that passes two milestones.
""", """
- Which milestones? A first list of ten, Mike picks.
"""),
    idea('save-of-the-week', 'career', 'M', 'Save of the week',
         'players enter a season review; the admin picks one and the site shows it',
         """
A player may enter a shared Season review for "Save of the week". The admin page lists the entries; Mike picks one,
and the site's start page shows it for a week.
""", """
Community and a reason to share; the site gets a fresh story each week.
""", """
- Share links (`web/shares.mjs`: the picture and text are on the server already), the admin page (`web/admin.html`).
""", """
An "Enter Save of the week" button on a share; entries kept on the server (one per account per week); the admin page
has a list with Pick; the start page shows the picked one with its link.
""", """
Read `web/shares.mjs` (what a share keeps, its owner, its limits) and the admin page's sections.
""", """
- Server tests: enter, one per week, pick, delete with the account.
""", """
- Privacy: the entry shows the manager's name? Only what the share shows (the player chose to share it).
- Legal pages: does a new use of shared content need a sentence? Mike approves each changed sentence.
"""),
    # ------------------------------------------------------------------ community
    idea('shared-tactics', 'community', 'M', 'Shared tactics',
         'send a tactic as a link; the receiver adds it to the game',
         """
Share a tactic as a link (like a Season review share): the receiver opens it and adds the tactic to the game's
tactics.
""", """
Tactics are shared on forums as files; a link is easier, works on phones, and brings new players to the site.
""", """
- Tactics in Cloud Saves (`web/tacticsync.js`, `web/tactics.js`), share links (`web/shares.mjs`).
""", """
"Share" on a tactic in the page's tactics list: the server keeps the tactic file with a picture of the formation; the
link page shows the picture and "Add to my game". Adding writes it where `tacticsync.js` puts tactics.
""", """
Read `web/tactics.js` (the tactic file and its name) and `web/shares.mjs`.
""", """
- Server tests (size limit, file check), a browser check of add.
""", """
- Draw the formation from the tactic file: where are the positions in it?
"""),
    idea('community-databases', 'community', 'M', 'Community databases',
         'players send a database to the Library; the admin approves it first',
         """
A player can send a database (an edited data set) to the Library; the admin page approves it before others see it.
""", """
The forum makes many databases; bringing them to the Library makes the site the place to find them.
""", """
- The Library (`web/library.mjs`, its admin section), data sets (`web/dataset.js`, `web/datasets.js`).
""", """
"Send to the Library" on a data set (Squad Player and up): the zip goes to a waiting area; the admin page lists it with
its sender, Approve (with name, picture, description) or Refuse. The sender is told.
""", """
Read `web/library.mjs` (how a database is added by the admin today) and `inspectSetZip` (`web/cloud.mjs`).
""", """
- Server tests: send, size limit, approve, refuse, the sender's account deleted.
""", """
- Rights: the sender must own or be allowed to share the data. A sentence in the terms: Mike approves.
"""),
    idea('monthly-challenge', 'community', 'L', 'Monthly challenge',
         "one challenge a month, checked from the player's save; those who made it shown on the site",
         """
One challenge a month ("promote a club from the lowest English league in three seasons"). Players send their save; the
page checks it and lists those who made it.
""", """
A reason to come back each month, and a community moment.
""", """
- The save reader (`web/savedit.js`), Season review's readers (`web/career.js`), the monthly draw's page and mails
  (`web/draw.mjs`).
- `challenge-modes` for rules the game enforces.
""", """
Each challenge is a check function over the save (club, seasons, results). The player sends the save; the browser runs
the check (the save never leaves the browser) and sends only the result with a few facts; the server lists it.
""", """
Read Season review's readers; write the first challenge's check as a pure function with tests.
""", """
- Unit tests per check; an edited save (the save editor exists) must not pass: compare with the save's own history.
""", """
- Cheating: a save edited with Squad Hub. Accept it as a game of honour, or check the history?
"""),
    idea('online-leagues', 'community', 'L', 'Online leagues over weeks',
         "a league of friends' clubs over weeks, each playing when they can",
         """
A long online game: friends each manage a club in one save; each plays their turn when they can, the game moves on
when all are done (or after a day).
""", """
Online play (0.7.0) runs one game with everyone present at once; friends rarely are.
""", """
- Online play (`docs/specs/2026-10-27-online-play-0.7.0-spec.md`, `docs/specs/2026-11-13-online-games-page-spec.md`,
  `src/recomp_rt/win/lobby.c`), Cloud Saves.
""", """
The save lives on the server; each turn (a game week) a player downloads it, makes their club's decisions and sends
it back; the server merges or runs turns in order. This is design work first: the original's network game is the
model.
""", """
Read the online play spec and how a network game hands turns over; write a design note.
""", """
- Design first; same-save rules for the turn order.
""", """
- Merge decisions of several players, or one player at a time? A design question for Max and Mike.
"""),
    # ------------------------------------------------------------------ account and app
    idea('whats-new', 'account', 'S', "What's new",
         'after a new version, a short card of what changed, in the player\'s language',
         """
After a new version loads, a short card lists what changed for players (two to five lines), in their language.
""", """
The reload prompt (`web/release.js`) says only that a version is new; players do not see what they got, and Club
Legends miss early features.
""", """
- `web/release.js` (the version), `/version.json`, `CHANGELOG.md`, the i18n tables.
""", """
A short list of player lines per release in a file the server serves with the version; the page shows the card once
after loading a new version (remembered in the browser).
""", """
Read `web/release.js` and how `/version.json` is made (`web/deploy/release.sh`).
""", """
- Unit test: the card once per version; no card on the first visit.
""", """
- Who writes the lines? Part of each release (skill `release-posts` writes the forum posts already).
"""),
    idea('notifications', 'account', 'M', 'Notifications',
         'phone notifications the player turned on: Cloud Save in, a new database, a new feature',
         """
Notifications on the phone or computer, each kind turned on by the player: "your Cloud Save is in", "a new database in
the Library", "Club Legends: a new feature".
""", """
Brings players back; the installed app can show them.
""", """
- The installed app and its service worker (`web/sw.js`), the server's mails (`web/mail.mjs`) as the model of what is
  sent.
""", """
Web Push: the page asks permission only after the player turns one on; the server keeps the subscription per account
and sends with VAPID keys. Safari on iPhone needs the app installed to the home screen.
""", """
Read `web/sw.js`; check the Web Push support of each browser the page supports (`web/README.md` Browser requirements).
""", """
- Server tests of subscribe and send; a browser check with a faked push.
""", """
- Which notifications first? The privacy page needs a sentence: Mike approves.
"""),
    idea('give-a-membership', 'account', 'M', 'Give a membership',
         'buy a Squad Player month for a friend',
         """
Buy a Squad Player month (or more) for a friend by email; the friend gets a mail and the level when they sign in.
""", """
Players recommend the game to friends; a gift is an easy way in.
""", """
- The admin page's gifts (`grants/<id>.json`, levels: `web/levels.mjs`), Buy Me a Coffee (`web/billing.mjs`, its webhook in `web/cloud.mjs`), mails.
""", """
A gift paid on Buy Me a Coffee (Paddle was removed on 7 December 2026); its webhook makes a gift for the email given; the server mails the
friend; signing in with that email gives the level for the time paid.
""", """
Read how gifts are kept and how `levelOf` reads them, and the Buy Me a Coffee webhook in `web/cloud.mjs`.
""", """
- Server tests: the webhook makes the gift, the level shows, it ends on time; a refund takes it back.
""", """
- Terms and refunds pages: new sentences, Mike approves.
"""),
    idea('pinch-zoom-on-phones', 'account', 'M', 'Pinch to zoom the game on phones',
         'a pinch zooms the game in and out; two fingers pan while zoomed',
         """
Built (5 December 2026): `web/touch.js`, features.js `pinch-zoom`, web/README.md "On an iPad or another touch
device". What follows is the plan it was built from.

On a phone or tablet, two fingers moving apart zoom into the game's picture, moving together zoom out (back to the
whole screen at 1x). While zoomed, two fingers pan the picture; one finger still taps, drags and long-presses as
today, on the zoomed picture.
""", """
The game is 800 by 600 drawn onto a phone's width: text and small buttons are hard to read and hit. Pinch is what
every phone user tries first, and today it does nothing (zoom is off on purpose: web/README.md "Zoom stays off").
""", """
- Touch input (`web/touch.js`): two fingers are the mouse wheel (a drag) and the right button (a short tap); Safari's
  own pinch is stopped (`gesturestart`).
- `user-scalable=no` in `web/index.html` (stays: the page itself must not zoom, only the game's picture).
- The canvas layout (`web/layout.js`), the touch ring and pings drawn over the canvas.
""", """
- Telling a pinch from a scroll: once two fingers are down (touch.js's `scroll` mode), compare how much the distance
  between them changes with how much their centre moves. The distance changing by more than a threshold (say 24 CSS
  px) first makes it a pinch for the rest of the gesture; the centre moving first keeps it a scroll, as today. A short
  two-finger tap stays the right click.
- Zoom: a CSS transform (scale and translate) on the canvas, about the pinch's centre, between 1x and 3x; the frame
  around it clips. Touches map to the game through the canvas's rectangle, which a transform changes too: check that
  every `send()` lands on the same game pixel at 2x (a test).
- Panning while zoomed: two fingers pan. The wheel then needs another way while zoomed: two fingers whose distance
  holds and whose centre moves scroll as now when the picture is at an edge, or a zoomed picture pans and the lists
  scroll with one finger on their scroll bar (decide with a try on a real phone).
- Back to 1x: pinch in below 1.1x snaps to 1x; a double tap with two fingers could reset too. The zoom is kept per
  visit, not saved.
- The on-screen keyboard and the typing row: zoom resets (or pans to the field) when the keyboard opens.
""", """
Read `web/touch.js` from `onStart` to `onEnd` (the `pending`, `scroll`, `drag` and `right` modes) and its tests
(the touch runs of `web/test/sdl-check.mjs` with the probe `web/test/sdlprobe.c`, which prints the button
and place the game gets, and `web/test/page-check.cjs`); then `web/layout.js` for how the canvas is sized. Try the transform by
hand in a phone emulation first: does SDL's mouse mapping follow the transformed rectangle?
""", """
- Gesture runs in `sdl-check.mjs`: a pinch, a two-finger scroll, a two-finger tap, a pinch that starts as a scroll
  (stays a scroll); the probe shows where each click lands.
- A browser check with touch emulation: pinch to 2x, tap a button, the game gets the click on that button.
- Real phones: an iPhone (Safari) and an Android (Chrome), with the tactics board (drags) and a long list (scroll).
- Early access: its key in `web/features.js` (e.g. `pinch-zoom`), the gate in touch.js (no zoom until open).
""", """
- How does the wheel work while zoomed? Try both ways on a phone and pick.
- Highest zoom: 2x or 3x?
- Tablets too, or phones only (a small screen)?
- A small "1x" button in the bar while zoomed, for players who do not find the pinch back?
"""),
]

SYSTEM = [
    # ------------------------------------------------------------------ speed
    idea('engine-in-a-worker', 'speed', 'L', 'Engine in a Web Worker',
         "the page's buttons, progress and keyboard stay alive while the game works",
         """
The game runs in a Web Worker instead of the page's main thread: while it plays a day of matches or saves, the page
answers.
""", """
`web/README.md` "Not yet": the engine runs on the main thread; long work freezes the page (the progress during long
waits works around it).
""", """
- The engine loader (`web/loader.js`, `web/engine.js`), SDL's drawing to the canvas, the user folder (`web/vault.js`).
- OffscreenCanvas in the supported browsers.
""", """
The worker runs the engine and draws to an OffscreenCanvas; the page sends input and receives file changes and
messages. Every page part that calls the engine (FS reads by Squad Hub, saves, reports) talks through messages.
""", """
List every place the page touches the engine or its FS (`grep FS web/*.js`); a design note with the message list.
""", """
- Every browser check (page-check, cloud-check, editor-check) passes with the worker; speed measured before and after.
""", """
- Safari's OffscreenCanvas and the Asyncify engine in a worker.
"""),
    idea('asyncify-on-a-real-ipad', 'speed', 'M', 'Real Asyncify build on an iPad',
         "the Safari engine's size, speed and memory measured on a real iPad",
         """
The Asyncify engine (Safari, iPad) is built for real and measured on a real iPad: its size, the speed of a game day,
its memory.
""", """
`web/README.md` "Not yet": it is checked with the stand-in engine only.
""", """
- `build-web-asyncify` (`web/deploy/release.sh` needs it), `web/README.md` Other browsers.
""", """
Build it, load it on an iPad (Mike's or a test service), measure a new game, a game day and a save; write the numbers
in `web/README.md`.
""", """
Read the Other browsers section; build it here and run its checks.
""", """
- A real game day on the iPad; memory under Safari's limit.
""", """
- Which iPad? An older one shows the limits.
"""),
    idea('speed-per-device', 'speed', 'M', 'Measure speed per device',
         'loading, a game day and a save timed on each kind of device, on the admin page',
         """
The page times loading, a game day and a save, and sends the numbers with the statistics (with consent); the admin
page shows them per device kind and browser.
""", """
Slow devices show only when players complain; numbers tell before.
""", """
- Statistics and consent (`web/stats.js`, `web/stats.mjs`), the admin page.
""", """
The page measures with performance.now around the three steps and sends medians per visit; the server keeps a
distribution per device class; the admin page draws it.
""", """
Read what `web/stats.js` sends and how consent gates it.
""", """
- Stats tests: the new fields, no numbers without consent.
""", """
- The privacy page names what statistics hold: a sentence, Mike approves.
"""),
    idea('faster-first-load', 'speed', 'M', 'Faster first load',
         'the files a new game needs first, the rest while the player reads the first screens',
         """
The first visit loads the files the first screens need, then the rest in the background.
""", """
The first visit downloads the whole game before anything moves.
""", """
- `web/loader.js`, the game files and their versions (`web/retry.js` `gameFileBlob`), the service worker cache.
""", """
List the files the start screen and a new game read first (log the engine's opens); load those first, the rest after;
measure before and after on a slow connection.
""", """
Log which game files the engine opens in which order on a new game.
""", """
- page-check on a throttled connection; a file needed early but missing waits, never fails.
""", """
- How much is gained? Measure first.
"""),
    # ------------------------------------------------------------------ crashes
    idea('group-reports-by-cause', 'crashes', 'M', 'Group reports by cause',
         'the same crash counted once, with how many players had it',
         """
Error reports with the same cause are grouped; the admin page shows a group with its count of players and sets one
state for all of it.
""", """
One crash shows as many reports; the list hides how many players a bug hits.
""", """
- Reports and their states (`web/stats.mjs`: REPORT_STATES, states.json), the admin page's list.
""", """
A signature from the error text with numbers and addresses blanked, plus the last game function of the log; the list
groups by it; a state set on the group goes to every report in it, and a new report of a fixed group shows as
"again".
""", """
Read the report key and fields in `web/stats.mjs` and the admin page's list.
""", """
- Stats tests: two reports one group, a state on the group, a new one after Fixed.
""", """
- A signature that groups too much hides a second bug: show the group's reports on a click.
"""),
    idea('tell-the-player-when-fixed', 'crashes', 'S', 'Tell the player when it is fixed',
         'a player who sent a report hears that it is fixed',
         """
When a report goes to Fixed and the fix is deployed, the player who sent it is told at their next visit ("The problem
you reported on 3 December is fixed").
""", """
Players who send reports hear nothing back; a reply makes them send the next one.
""", """
- Report states (`web/stats.mjs`), the report's sender (`web/report.js`), the page's toasts; mails (`web/mail.mjs`).
""", """
The report keeps the sender's account (or a browser id); Fixed with a version; the page asks at load whether a report
of this player is fixed in the running version, and shows it once.
""", """
Read what a report keeps about its sender.
""", """
- Server test of the question; page test of the toast once.
""", """
- A mail too, for those who agreed to mails?
"""),
    idea('replay-a-crash-from-its-save', 'crashes', 'L', 'Replay a crash from its save',
         "a check loads a report's save, plays to the crash and says whether a new build still crashes",
         """
A tool loads a report's save in the engine (headless), plays the days to the crash and says whether the current build
still crashes there.
""", """
Each crash is reproduced by hand today; a tool makes a fix provable and keeps a test.
""", """
- The smoke runs (`tests/smoke/smoke_run.py`), the report's save and log (`/api/admin/report`).
""", """
A script: fetch the report (support token), unpack its save, run the smoke runner to the crash's game date, report
crash or no crash; a crash fixed becomes a test.
""", """
Read `tests/smoke/smoke_run.py`'s options (load a save, play N days).
""", """
- The tool on a known crash (the Intertoto Cup report) and on its fix.
""", """
- Saves are players' data: keep them only as long as the report (90 days) and never in the repo.
"""),
    idea('ask-claude-bundle', 'crashes', 'S', 'A bundle for "Ask Claude"',
         'one command fetches a report, its log tail and save into a folder for a session',
         """
One command fetches an Ask Claude report: the report, its log tail and its save into a scratch folder, with a short
summary, so a session starts from it.
""", """
Today a session reads the report through curl calls by hand.
""", """
- `GET /api/admin/errors?state=claude`, `GET /api/admin/report?key=&tail=N`, the support token (network secret on
  cm0102.app).
""", """
A script `tools/support/fetch_report.mjs <key>` (or all in the claude state) that writes the folder; then sets the
state back when done (PUT).
""", """
Read the admin routes in `web/server.mjs`.
""", """
- Unit test with a faked server.
""", """
- The save is a player's data: the folder is scratch, never committed.
"""),
    # ------------------------------------------------------------------ saves
    idea('check-a-save-after-writing', 'saves', 'M', 'Check a save after each write',
         'a save read back after writing; the older copy kept until it passes',
         """
After the game writes a save, the page reads back its header and size and keeps the older copy until the new one
passes.
""", """
A save broken by a full disk or a closed tab shows only when it is loaded, maybe weeks later.
""", """
- The vault (`web/vault.js`), older copies, the save reader's header (`web/savedit.js`), `save_backups`.
""", """
When a save is stored, check: size as written, the header readable, the parts listed; on failure, keep the older copy
as the current one and warn.
""", """
Read how the vault stores a save and its older copies.
""", """
- vault-check with a truncated save.
""", """
- How deep a check (header only, or every part)? The time on a 690 MB save.
"""),
    idea('storage-nearly-full', 'saves', 'S', 'Storage nearly full warning',
         "a warning at 80% of the browser's storage, with what takes the space",
         """
A warning when the browser's storage for the site is 80% full, with what takes the space (saves, older copies, data
sets) and a button to Saved games.
""", """
A browser that runs out of quota refuses writes or deletes data.
""", """
- `navigator.storage.persist()` (`web/loader.js`), the space used and left in Saved games (Big saves 3).
""", """
`navigator.storage.estimate()` at load and after each save; a warning above 80%, once a day.
""", """
Read the space display in Saved games.
""", """
- Unit test with a faked estimate.
""", """
- Safari's estimate is rough: test there.
"""),
    idea('cloud-saves-conflict', 'saves', 'M', 'Cloud Saves conflict',
         'two devices changed one save: show both and let the player choose',
         """
When two devices changed one save between syncs, the page shows both (date, game date, device) and lets the player
keep one or both, instead of the newer winning.
""", """
A player on a phone and a computer can lose a session's play.
""", """
- Cloud Saves sync (`web/cloud.mjs`, the page's account and sync code).
""", """
Each save keeps the version it was based on; a sync that finds the cloud's version newer than the base and the local
one changed too is a conflict; the dialog shows both and keeps "<name> (other device)" when both are kept.
""", """
Read how the sync decides which side wins today.
""", """
- cloud-check with two faked devices.
""", """
- How often does it happen? The statistics could count it first.
"""),
    # ------------------------------------------------------------------ server
    idea('server-backups', 'server', 'S', "Backups of the server's data",
         'a nightly copy of accounts, report states and statistics, and a tested restore',
         """
A nightly copy of the server's own data (accounts, grants, report states, statistics, early access days) to Tigris,
kept 30 days, and a tested restore.
""", """
The data is on one Fly volume; a lost volume loses accounts and gifts.
""", """
- `web/deploy/README.md` (the volume, Tigris), `web/s3.mjs`.
""", """
A timer in the server (or a Fly scheduled machine) zips the data folder and puts it in the bucket under backups/ with
the date; old ones deleted after 30 days. A restore command in the deploy README.
""", """
List what lives on the volume (the server's settings in `web/README.md`).
""", """
- A test of backup and restore into an empty folder.
""", """
- Keep backups in the same bucket as saves, or another? Another is safer.
"""),
    idea('check-after-deploy', 'server', 'S', 'A check after each deploy',
         'release.sh ends by checking the live site',
         """
`web/deploy/release.sh` ends with a check of the live site: the page loads, the engine starts, `/api/me` answers and
the version is the new one.
""", """
A deploy that breaks the page is found by players today.
""", """
- `web/deploy/release.sh`, `/version.json`, page-check (Playwright).
""", """
A short script after the deploy: curl the version and `/api/me`; a headless browser loads the page to the start
screen; on failure, say so loudly and print how to roll back.
""", """
Read the end of `release.sh`.
""", """
- Run it against staging.
""", """
- Roll back automatically, or only say so? Mike.
"""),
    idea('security-headers', 'server', 'S', 'Security headers',
         'a Content-Security-Policy and the other usual headers',
         """
The server sends a Content-Security-Policy (scripts from the site and Google sign-in only) and the other usual
headers (X-Content-Type-Options, Referrer-Policy, frame-ancestors).
""", """
The page sends none today: an injected script would run freely.
""", """
- `web/server.mjs` (`sendFile`), the page's outside scripts (Google).
""", """
Start in report-only mode for a week (reports to a route the admin page shows), then enforce.
""", """
List every outside script, style, image and connection the page uses (the browser's network list).
""", """
- server.test.js checks the headers; page-check, cloud-check and the payment checks pass with them.
""", """
- The engine's wasm needs 'wasm-unsafe-eval': check each browser.
"""),
    idea('limits-on-every-route', 'server', 'S', 'Limits on every route',
         'one limiter per account and address for every route that writes',
         """
Every route that writes (saves, reports, shares, library) has a limit per account and per address.
""", """
Some routes have limits (share links: 30 a day), others not; one bad client can fill the disk or the bucket.
""", """
- `web/server.mjs`, the share limits in `web/shares.mjs` as the model.
""", """
A small limiter (a count per key per window, in memory) used by each writing route; 429 with Retry-After.
""", """
List the writing routes in `web/server.mjs`.
""", """
- server tests: the limit, the window, admins not limited.
""", """
- The numbers per route: from the statistics of normal use.
"""),
    # ------------------------------------------------------------------ checks
    idea('nightly-long-checks', 'checks', 'M', 'Nightly long checks',
         'the same-save and match checks on main every night, with a message when one fails',
         """
A nightly CI run of the long checks (same-save, match, smoke) on main, with a message when one fails.
""", """
They run when someone remembers; a break shows days later.
""", """
- `.github/workflows/`, skill `same-save-check`, `tests/smoke/smoke_run.py`.
""", """
A scheduled workflow that builds and runs the long set; the result on the admin page or in a mail.
""", """
Read the existing workflows and how long the long set takes.
""", """
- The workflow run once by hand.
""", """
- CI minutes: the cost of a nightly run.
"""),
    idea('screens-in-every-language', 'checks', 'M', 'Screens in every language',
         "a picture of each main screen in each language, compared with the last good one",
         """
A picture of each main page screen in each of the ten languages at phone and desktop width, compared with the last
good one.
""", """
A long text breaks a layout in one language only (the ⋯ on a phone in German).
""", """
- `web/test/screens.mjs`, `review-check.mjs` (de/nl/fr/es at 360 px), the i18n tables.
""", """
Extend screens.mjs to all languages and widths; keep the good pictures as CI artifacts; a check that each row's
buttons stay on one line and nothing overflows.
""", """
Read `web/test/screens.mjs`.
""", """
- Runs in CI within its time.
""", """
- Compare pictures, or check the layout (overflow, wraps) only? The second is steadier.
"""),
    idea('name-more-functions', 'checks', 'M', 'Name more functions of the map',
         'a sweep of the functions near the patch addresses, so each patch feature starts from named code',
         """
A sweep that names the functions the patches touch (`../patcher/`), which the map does not name yet.
""", """
About 5,300 functions are named; most patch addresses fall in unnamed ones.
""", """
- The function map (`docs/research/function-map/`, `tools/research/function_map/`), `docs/features/patcher/`.
""", """
Collect the addresses of `../patcher/` whose function is unnamed, run the map's sweep on them, regenerate the map and
the patcher folders.
""", """
Read `tools/research/function_map/` and the map spec (`docs/specs/2026-10-16-function-map-spec.md`).
""", """
- The regenerated patcher folders name the functions.
""", """
- Screen patches first (they are the next options).
"""),
    idea('translations-on-admin-page', 'checks', 'S', 'Translations check on the admin page',
         'the admin page lists the texts each language lacks',
         """
The admin page lists, per language, the texts it lacks or that are older than the English, for Mike or a helper to
fill.
""", """
A missing text is found by CI only.
""", """
- The i18n tables (`web/i18n-*.js`), `web/test/i18n-table-check.mjs`.
""", """
The server reads the tables (as the check does) and the admin page shows the gaps.
""", """
Read `i18n-table-check.mjs`.
""", """
- A server test with a table missing a text.
""", """
- Let helpers send translations from the page? Later.
"""),
]
