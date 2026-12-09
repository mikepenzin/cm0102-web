# Create your own club

Feature · Asked for by players (to build) · size L (more) · folder `create-your-own-club`

## What it gives

In the style of FIFA's "create a club": the player picks a league, then the club whose place the new club takes. They
make the new club from zero (name, short name, colours, stadium) and choose a club style. The page generates a whole
squad of new, made-up players to fit that style, the league and the country. The player can edit any generated player
(the Squad Hub's player editor), make one player or the whole squad again as often as they like, and then save. The
result is a data set; a new game on it starts with the new club in the league. The player can also create a new
player by hand (themselves as a 16-year-old wonderkid, say) and put him in the new club or any club.

## Why

Asked for by a supporter on Buy Me a Coffee (6 December 2026): "a way in the editor to add an entirely new team ...
throw a team in a low league with some funds and try and get them to the top". Mike made it a big, high-priority
feature and chose the FIFA way: a new club and new players, not a renamed club. Building a club from nothing is a
classic way to play CM 01/02, and no editor of the time could do it.

## What it builds on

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

## How it would work

Settled with Mike on 6 December 2026, confirmed on 7 December 2026 ("All as written, Create player gets its own tab"):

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
8. Data sets: the game's own data and Library data sets of the same format first; Update Team data sets later (done
   9 December 2026, the owner's "for all DBs": any data set in a layout the page knows, format 1 or the Update Team's
   format 2; `docs/research/2026-12-09-update-team-create.md`).
9. A data set, never a change to a save. Club Legends first (skill `early-access`).
10. Create a new player (added 6 December 2026, from the same supporter: "I could add myself as a 16 year old with
    200 potential into the new club just created"): a player made by hand, not generated: name, date of birth,
    nation, positions, CA and PA (up to the game's 200), attributes, and the club (the new club or any club), written
    with the same new-player writer as the generated squad. Mike (6 December): a PA up to 200 for anyone, yes (the
    player editor already allows it: `web/savedit.js`, `web/dataset.js` clamp CA and PA to 200);
    any club, yes; in the Squad Hub a tab of its own, "Create player" (Mike, 7 December 2026).

The owner's decisions of 7 December 2026 on the generator (part 2's three choices, accepted as built):

11. Youth-driven: the young players' CA follows the game's youth rule (0.25·PA + rand(0.6·PA), from
    `PLAYER_REGEN::regenerate_as_youth_player` 0x7abac0), capped by age and also at the league's median CA, so the
    squad starts low even in a weak league; ages 17 to 21 (as point 1).
12. Names of a nation with 100 name rows or fewer: a random row of that nation's own rows. The game takes another
    nation's names there (its group's jump table, 0x539df0..0x539f0e); the tool keeps the club's own country.
13. The made club's defaults by style: reputation = the median reputation of the league's clubs x 1.0 (Professional),
    0.9 (Youth-driven), 0.8 (Semi-professional) or 0.65 (Amateur), rounded to 50; cash 30%, 25%, 20% or 10% of what
    the game uses at that reputation (below 1.5 x reputation squared); status 1, 1, 2, 3. All changeable (point 5).

## Where to start

The build, in parts (sizes from the research): the club takeover in the data-set writer (M), the squad generator (M),
the writer of new player rows (S), the Squad Hub screens: a tab of its own, "Create club" (Mike, 7 December 2026: pick a league and a club,
make the club, choose a style, generate and make again, edit), and the "Create player" tab (M), editor wording (S), the checks (M). Overall L, no engine change.

Start from the two research notes and `web/dataset.js`, `web/savedit.js`, the Squad Hub (`web/README.md`). Every text a
player reads in ten languages (skill `web-languages`); before pushing, skill `web-checks`.

## Checks

- A new game on a made data set starts, plays a season, saves and loads, on both engines (native and the browser).
- Every byte outside the made club, its new players and the released players is unchanged.
- Same save: a new game on the original data is the same game as before.
- A key club cannot be picked; each style's squad lands in its CA band for the league.

Every feature goes to Club Legends first: skill `early-access`. GLOSSARY words; `GLOSSARY.md` gets a new term if one
is needed.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- The supporter who asked (Ant, Buy Me a Coffee) offered to test it: Mike promised to tell him when it is ready to try.
- Later: a "Galacticos" style; a truly new club record (season_records.c), not a replaced one.
