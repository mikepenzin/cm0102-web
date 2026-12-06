# Create your own club

Feature · Asked for by players (to build) · size M (a week or two) · folder `create-your-own-club`

## What it gives

A player makes a club of their own in a data set: a name, a stadium, the money to start with and, if they want, an
empty or a fresh squad, in a low league of their choice. Then they start a new game with that data set and manage the
club up the leagues.

## Why

Asked for by a supporter on Buy Me a Coffee (6 December 2026): "a way in the editor to add an entirely new team ...
throw a team in a low league with some funds and try and get them to the top". Mike made it high priority. A
"build your own club" career is a classic way to play CM 01/02, and the editors of the time could not do it either:
players renamed an existing club by hand.

## What it builds on

- The Squad Hub and data sets on the page: `web/dataset.js` (reads and writes a data set; `GAME_START` already names
  "a new club"), `web/savedit.js`, Club finances (a club's balance, wages, stadium and crowds).
- The Library's data sets (a made club travels as a data set of its own).
- The club and competition data of the original: `club.dat` and its references (competitions, stadiums, staff, the
  nation), and the season code that renames clubs and moves them between leagues
  (`docs/research/2026-10-17-club-moves-and-names.md`, `src/recomp_rt/win/season_clubs.c`, `season_names.c`).

## How it would work

Two ways, which the research decides between:

1. Take over a club (smaller): the player picks a club in a low league and the page makes it theirs: a new name
   (long and short), colours if the data has them, the stadium's name and size, the bank balance, and the squad
   kept, cleared (with free agents released) or filled with generated youngsters. The record and its place in the
   league stay, so every reference the game holds stays valid.
2. A new club record (larger): a club added to `club.dat`, with every reference the game needs (nation, competition
   entry, stadium, staff, kits) and a place in a league whose club count stays right (one club out, or a league that
   allows it).

Either way the result is a data set (a copy of the original or of a Library data set), never a change to a save.

## Where to start

Research first (`docs/research/<date>-create-your-own-club.md`, addresses of the original cited as CLAUDE.md asks):
- Which fields of a club record the page can change safely (names, stadium, balance, reputation), and which the game
  derives or checks at a new game (the club-count checks of the competitions, `docs/research/2026-10-16-sweep-rulebooks.md`).
- What clearing or replacing a squad needs (contracts, the staff's club, the minimum squad for the league).
- Whether a new club record is possible: what refers to a club by index, what a new index breaks.
- A plan for each way with its size, and a recommendation.

## Checks

- A new game on the made data set starts, plays a season and saves and loads, on both engines.
- The original data set and every other club are unchanged (a byte compare outside the made club).
- Same save: a new game on the original data set is the same game as before.

Every feature goes to Club Legends first: skill `early-access`. Every text a player reads in ten languages: skill
`web-languages`. Before pushing: skill `web-checks`. GLOSSARY words; `GLOSSARY.md` gets a new term if one is needed.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- Take over a club first, and a new club record later or never? Mike, after the research.
- How much can the player set (reputation, facilities, a generated squad)? Mike.
- A generated squad touches how players are made: Max, if it changes the game's own rules.
