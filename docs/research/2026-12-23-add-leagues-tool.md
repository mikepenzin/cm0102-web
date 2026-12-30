# Add leagues to a career: the tool for saves with every player (stage 1)

`web/addleagues.js` makes a new saved game from a career, with more nations' leagues in it. The first saved game does not
change. This is for a career made with "Load every player" (`load_all_players`); a normal career lacks the people and
most of the clubs (below, "What stage 2 has to add"). The two studies before it: `2026-12-15-add-league-study.md` and
`2026-12-18-merge-leagues-study.md`. Addresses are of cm0102.exe 3.9.68.

## What the tool changes

| Part | Change | Why |
| --- | --- | --- |
| `nation.dat` | league byte (+0x11c) = 2 | the load builds the leagues of each nation whose byte is not 0 (0x669180); without a `.tmp` part a competition makes its season new (0x687bef) |
| `awards.dat` | the nation's object, in its place of 30 | a stream with no names in a fixed order (0x4135b0) |
| `discipline.dat` | the nation's rule bodies, empty (6 bytes each) | the same kind of stream (0x55d420, body 0x7e78a0) |
| `club.dat` | division and place of last season (+0x5b, +0x5f) of the nation's clubs, from the database | a new game clears them for nations that are not selected; the German League Cup asks for the first 6 (0x5dc750), an Italian cup fills 32 places by them (0x63faf0) and never ends without |
| `club_comp_history.dat`, its count in `index.dat` | the nation's past winners, from the database, with the career's club ids | a new game drops them (0x539ae0); cups look up their last winner |

Three traps met on the way:

- The clubs' database ids are in `index.dat` at 1943, not at its end. Read from the end, the history named wrong clubs.
- Joined divisions (Belgium's third, Germany's regional leagues, Finland's first, Turkey's Category B): the constructors
  join them, and keep the old division at +0x60, only when the season is 2001 (0x4224ec, 0x5db23e). For that season the tool
  must leave them; joining first breaks the load. For a later season the tool joins Belgium's and Germany's.
- `slice()` of a Node `Buffer` is a view: the first version changed the caller's database. A test holds it now.

## Which nations

26 nations can be selected beside the first. From an England career of 14 July 2001 with every player:

- **17 can be added**: Argentina, Australia, Belgium, Germany, Greece, Holland, Italy, Northern Ireland, Norway, Portugal,
  Russia, Scotland, South Korea, Spain, Sweden, United States, Wales.
- **9 are refused**, because the career lacks clubs that their competitions count at the load. It holds 7,500 of the
  database's 13,214 clubs; a game started with the nation holds all of that nation's clubs.

| Nation | It asks for | The career has | Without them |
| --- | --- | --- | --- |
| Brazil | 56 clubs in the Third Division | 53 | error box |
| Croatia | 16 in the Second Division South | 15 | error box |
| Denmark | 92 Danish clubs (0x551254) | 74 | error box |
| Finland | 10 in each half of the First Division (0x593a82) | 9 in the North | error box |
| France | 222 French clubs (0x5baa64) | 197 | error box |
| Japan | 80 Japanese clubs (0x662510) | 57 | error box |
| Poland | 36 whose last season was in the lower division (0x7c86a0) | 33 | error box |
| Republic of Ireland | 5 of each regional league (0x634969) | 2 in Connacht, 3 in Munster, 1 in Ulster | never ends |
| Turkey | 10 in each group of Category B (0x90089d) | 9 in group 5 | error box |

`nationsToAdd` counts these before anything is written. Its answer was the same as the engine's for all 26. The counts of
Denmark, France and Japan are the size of the cup read in the code, so a career just above them was not seen.

## When

An added nation starts in the season of the year of the save's date (0xae2c92, 0x832682), and its fixtures of days gone by
are played at once. So a nation added in December gets a short season; one added from 1 January gets the next one.

Refused, with a reason and no file:

- A career whose start season or first day is not of 2001, and one with changing rules from 1 July 2002 on. A new game makes the clubs and
  league sizes of such a season for the nations it starts with, so an added Serie A had the 18 clubs of 2001 in 2005.
- Nations with a calendar-year season (Brazil, Finland, Japan, Norway, Russia, South Korea, Sweden) from 1 August of the
  first year on. Their constructors take the year of the career's first day (0xdd6eca, for example 0x83816f), and the game
  puts all matches between today and the end of that season. **Corrected on 23 December:** this rule allowed them until
  December 2001, because the test games played on with no error; the matches themselves (`check_fixtures.py`) show Norway,
  Russia, South Korea and Sweden right on 25 July, and 24 to 28 matches of a club in a week on 11 December.
- The United States. Added on 25 July 2001, clubs play up to 10 matches in a week, some two on a day; from 26 July the MLS
  All-Star match also stops the game (0x90a900, 0x90d4c1). It was allowed before 26 July until this correction.
- Argentina and France in November and December (right on 20 October), and the Republic of Ireland from 2003.

- A damaged save: every part that is read must have the size that `index.dat` counts for it, `general.dat` 4,007 + 79 for
  each person + 10 for each team, `awards.dat` and `discipline.dat` (writer 0x555dd0) must end to the byte. The game stops at
  the load of a save with a short table (0x767d3c), and the tool would hide it by writing a count of its own.
- A database that is not the career's own: fewer than 95% of the career's clubs have their name under their id. That refuses
  November 2007 (90%) and October 2024 (13%), not October 2003 or September 2005 (99%): **the page must know the career's
  data set** and pass that one.

## Known differences from a game started with the nation

- Past winners that the career does not hold as clubs are left out (Holland: 44 of 243 rows, such as DWS Amsterdam). An
  old runner-up is left empty.
- Officials: a career holds few of the other nations' (Holland: 50 fewer). The game then uses the nation's own (0x79c8af).
- The engine also makes extra staff and players for the clubs of a selected nation at a new game (Holland: 720 and 14).

## Proof

Made with `tools/research/merge_leagues/add.mjs`, played by `run.py` on the native engine, from careers with every
player (England, Arsenal, if nothing else is said). Two added divisions were looked at on screen for Italy (menu, tables). "Quick" is `RECOMP_SEASON_JUMP`: the real day loop with results made without the match engine.

| Run | Nations | Result |
| --- | --- | --- |
| First day, 3 days | each of the 17 alone | all ok; the nine others fail as in the table above |
| First day, 800 days, quick | Holland, Belgium, Germany, Italy, Spain | ok, two season changes; then 30 days with the match engine |
| First day, 800 days, quick | Norway, Sweden, Russia, South Korea, United States, Argentina, Australia | the same; then 45 days |
| First day, 800 days, quick | Scotland, Wales, Northern Ireland, Portugal, Greece | the same; then 45 days |
| First day, 60 days, match engine | 14 nations at once (a career can have 15) | ok |
| December 2001, 3 days | each of the 17 alone | ok, but for the United States (now refused) |
| December 2001, 290 days, quick | Holland | ok, 2001/02 champions, then 2002/03 |
| December 2001, 500 days, quick | Norway, Sweden, Russia, South Korea | ok, then 45 days with the match engine |
| June 2002, 3 days | each of the 12 that can be added then | ok |
| June 2002, 500 days, quick | those 12 at once | ok, a season change, then 45 days with the match engine |
| Changing rules on, 2001, 500 days, quick | Holland, Italy, Scotland | ok, a season change |
| A Holland career, 450 days, quick; 90 days, match engine | England, Italy, Germany | ok, a season change |

After two seasons every added division had its right number of clubs, squads of 17 to 51, fixtures, and a champion for each
season.

The player's own club (`own_club.py`), career against career with leagues added, both loaded and saved once: board, club,
manager, squad, players, contracts, staff state, finance, fixtures, past winners, club history and records are byte for byte
the same, with 14 nations on the first day and with 12 nations in June 2002. After two played seasons the two careers have
different results, as any two do, so there only the state is compared:

| 20 September 2003 | Squad | Contracts | Balance | Past winners up to 2000 |
| --- | --- | --- | --- | --- |
| No league added | 66 | 63 | 49.1m | 1,227 of 1,227 |
| Five added (Holland, Belgium, Germany, Italy, Spain) | 64 | 61 | 56.6m | 1,227 of 1,227 |
| Seven added (Norway, Sweden, Russia, South Korea, United States, Argentina, Australia) | 66 | 63 | 59.6m | 1,227 of 1,227 |
| Five added (Scotland, Wales, Northern Ireland, Portugal, Greece) | 63 | 60 | 45.3m | 1,227 of 1,227 |

A save puts the last club rows of the past winners into `nation_comp_history.dat`: the filter of a new game (0x539ae0) leaves
the count at 0xae2384 as it was. The original's own careers do it too, nothing is lost, and a comparison must read both parts.

Holland against the engine's own England + Holland game: the award object is byte for byte the same; division, last division
and last place are the same for all 115 Dutch clubs that both hold.

Unit tests: `web/test/addleagues.test.js`, on an invented career.

## Not tested

The browser build (the page is stage 3), careers of another first nation than England and Holland, careers where a second nation was
selected at the start, and more than two season changes.
