# Adding leagues to a career save: feasibility study and prototype (18 December 2026)

The owner's idea: a player has a career save made with one league selected (no background leagues). In Squad Hub
the player picks that save and a database (the original's), and the page makes a **new** save in which more leagues
are played. The original save is never changed.

Research only. Branch `claude/merge-leagues-study`; nothing on main changes. Original: `cm0102.exe` 3.9.68 as the site
serves it (`/game/cm0102.exe`, SHA-256 `0c78e7da…bff86`), virtual addresses, read with capstone. Function names from
`docs/research/function-map/` are hints; every address cited here was read in the code or seen in a run. Terms:
`GLOSSARY.md`. Starting point: `docs/research/2026-12-15-add-league-study.md` (branch `claude/add-league-study`), whose
claims are re-checked below where this study relies on them.

## Verdict: GO with limits

- **GO, for a save whose people are all in it** (a career made with the rule option **Load every player**). The
  prototype switched Holland on in an England-only save of that kind with four edits. The engine loaded the new save,
  built the Dutch competitions itself, and played 75 days into the Dutch season. That tool is 2 to 3 weeks of work
  with review.
- **NO-GO for now, for the owner's exact case** (a normal one-league save, made without Load every player). New game
  creation dropped that nation's people and clubs, so the merge must put them back. That means:
  - adding rows to about 35 parts of the save;
  - about 20 of those parts are lists with staff and club ids whose formats have not been studied;
  - rules for the years between the database and the save.

  It is 2 to 3 months of risky work on saves. Making a new save instead of changing the running one removes the
  risk to the player's original save, but not the work: the work is in the formats.

What a player could no longer see or do: nothing. The tool only makes a new save; the original stays as it was.

## The prototype

The scripts are in `tools/research/merge_leagues/` (README in each docstring). Saves were made with the native build
of this branch's base (main), on the game files the site serves, with the test clock and `-seed 1`. No player's save
was used.

| Save | How it was made | People, players, clubs |
|---|---|---|
| `start.sav` | `tests/fixtures/fixtures.py make`: England only, Arsenal, 14.7.01 | 9,520 / 7,214 / 2,086 |
| `eng_hol.sav` | `make_game.py --click "390 429"`: England and Holland | 11,848 / 8,460 / 2,373 |
| `eng_fra.sav`, `eng_hol_ger.sav` | England with France; England, Holland, Germany | for the size fits |
| `eng_all.sav` | England only, `load_all_players = on` | 173,608 / 143,173 / 7,500 |

Each test save was loaded with `play.py` (`fixtures.py play`, Go on Holiday, save after N days).

**P1, switch Holland on in `eng_all.sav`** (`p1_switch_on.py`). Each run added one fix to the run before it:

| Run | Edits | Result |
|---|---|---|
| p1a | nation +0x11c = 2 only | stops: `ruling_body..cpp 116` (box at 0x7e7938) |
| p1c | + one empty rule body in discipline.dat | stops: `year_ratings..cpp 115` (0x9314a8): the awards stream is out of step |
| p1d | + 150 guessed award bytes | stops: `month_ratings..cpp 98` (0x767d3c): wrong edges |
| p1e | + Holland's award object, 1,136 bytes at the exact place (from a read trace) | stops: `hol_super..cpp 199` (0x5f8dff): no history for the Dutch Super Cup |
| **p1f** | + Holland's 243 history rows from the database, club ids mapped | **loads, plays 7 days and saves** |
| **p1g** | the same save, 75 days | **loads, plays to late September, saves.** The Dutch league, First Division and Cup files grow as the English ones do (Dutch Premier Division 7,673 → 23,558 bytes). The engine built them itself: `Dutch Premier Division_22.tmp` and the other three are in the new save |

**P2, the same four edits on the normal `start.sav`.** It stops at `hol_prm..cpp 74` (0x5f77f1): the save holds only
19 Dutch clubs, and 17 of the 36 in the two Dutch leagues. It also holds only 118 Dutch people, where the
England+Holland game holds 2,146. This is the owner's case: the people and clubs must come back first.

Not tested:
- a season change after the switch-on;
- a save later than the first day;
- a season game (start after 2001, or changing rules on);
- the new league on screen. The Dutch files grow, but no screen was looked at.

## 1. Which parts of a save change, and in what order

A save holds 129 parts (`tools/save/savfile.py`). The sizes of five saves (`member_sizes.txt`) sort them by what they
are made of. Each fit below is exact (maximum error 0 bytes) unless it says about.

**A. Database tables.** Game creation shortened them (0x524d70 people, 0x5267c0 clubs). New rows go at the end.

| Part | Row | Note |
|---|---|---|
| `staff.dat` | 110 a person | rows are the database's in order, then the generated people (section 2) |
| `player.dat`, `nonplayer.dat` | 70 a player / non-player | linked from staff +0x61, +0x69 |
| `Preferences.dat` | about 62 a player | linked from staff +0x65 |
| `club.dat` | 581 a club | ids = row; the club fields of the database inventory |
| `officials.dat` | 43 an official | trimmed by nation too: 1,246 rows with England, 1,296 with Holland added |
| `index.dat` | 4 a club + 3,655 | the counts, and the club map of the writer 0x52dad0 (load-all research) |
| `club_comp_history.dat` | 26 a row | rows of byte-0 nations dropped at creation (0x539ae0); sorted by competition, then year down; rows keep their database id |

Not changed: the name tables, cities, stadiums, colours, nations, all competition tables and
`nation_comp_history.dat`. They are the same size in every save, so creation does not trim them, and their ids
match the database.

**B. One fixed record per person.**
- `discipline.dat`: 0x1d a person, then the rule bodies.
- `awol.dat` and `dispute.dat`: 1 byte a person.
- `fog.dat`: 9 bytes a person.
- `general.dat`: its staff state table, 79 bytes a person, count at +4003. It holds the rows of the person's contracts
  (`web/savedit.js` `staffState`).
- `injury.dat`: 31 bytes a person, plus lists.
- `training.dat`: 6 bytes a player.

**C. One fixed record per club.**
- `finance.dat`: 359 bytes a club.
- `tactics.dat`: 145.
- `club history.dat`: 16.
- `fine.dat`: 1.
- `club_dates.tmp`: 2.
- `man_conf.dat`: about 73.

**D. Lists that hold staff and club ids.** Their sizes follow no single count. Their formats are not studied, except
contracts (`2026-12-02-contracts-bids-0.8.0.md`) and finances (`2026-11-26-club-finances.md`):
- `contract.dat`, `staff records.dat`, `player stats.dat`, `club records.dat`, `transfer.dat`;
- `national_teams.dat`, `retire.dat`, `simulated_stats.dat`, `media.dat`;
- `injury_history.tmp`, `player stats history.tmp`, `staff history.tmp`, `ban_history.tmp`;
- `Stadium.tmp`, `computer events1.tmp`;
- the year ratings at the end of `awards.dat` (21 bytes an entry, 931 entries in `eng_all.sav`).

**E. One fixed-order object per selected nation.** These are the parts that stop a load (P1):
- the nation byte (`nation.dat` +0x11c);
- one or two rule bodies in `discipline.dat`;
- one award object in `awards.dat`.

The add-league study named club records, staff records and national teams as readers of the byte. P1 loaded with
none of them changed, so they do not stop a load. Whether they work well for the new nation over a season was not
tested.

**F. Left to the engine.** It rebuilds these on load:
- **The competitions.** With no `.tmp` file, the constructor builds the competition fresh (`League::load_from_temp_file`
  0x687b10, 0x687bef). Seen: the four Dutch `.tmp` parts appear in the first save after the load.
- **The fixture store.** It is sized from the active entries (0x669140, 0x5a9cf0). Seen: `fixtures_2001.tmp` grows
  from 170,486 to 186,049 bytes.
- **The competition object table** (0x8386f0).

**Order for a merge** (each step uses the ids of the step before):
1. append the clubs, with the club map in `index.dat`;
2. append the people, players, non-players, preferences and officials, with their links;
3. add fixed records for the new rows (B, C);
4. add list rows for the new people and clubs (D). Contracts first, because `general.dat` points at their rows;
5. add the history rows;
6. set the nation byte, then add the rule body and the award object (E);
7. write the counts.

Competitions and fixtures are left to the load (F).

For a Load every player save, steps 1 to 4 are not needed: the people and clubs are already there. That is why P1
needed only steps 5 and 6.

## 2. Identity: rows in the save against rows in the database

**Clubs.** `database_trim_club_table` 0x5267c0 walks the database's clubs in order (0x526d76..0x526e44). A kept club
takes the next slot (`esi += 0x245`); a dropped club gets 0 in the map (0x526e31). Then the club pointers of each club
are rewritten through that map (0x526e62..). So a save's clubs are the database's, in the same order, with the dropped
rows removed.

`dbmap.subsequence_map` walks both lists in order, by name and nation. Clubs kept only for their history lose their
nation (−1), so for those it matches the name alone. Result: every club maps in all three saves (2,086, 2,373 and
7,500 of 7,500), and the stadium ids agree.

**People.** The rows are the database's in order: no order inversions among the matched rows. After them comes a
block the new game generated: the extra staff of 0x527240 and the virtual players (load-all research).
- On `start.sav`, 8,922 rows map and 598 form that block.
- The key is the three name ids (staff +4, +8, +0xc). They are never renumbered: the name tables are whole in a save.
- The date of birth cannot be part of the key. About a quarter of the people have a placeholder date in the database
  (day 31 of 1900), and creation gives them a real one (2,264 of 9,520 rows of `start.sav`).
- 255 mapped rows show another nation at +0x1a than the database row. The cause was not looked for. A tool must
  check them.

**Duplicates.** Compared through the database rows:
- 7,706 people are in both `start.sav` and `eng_hol.sav`;
- 2,938 are only in the England+Holland game (1,425 Dutch, 243 English, then Belgians and others);
- 1,216 are only in the England-only game.

The last group exists because the creation keep loop has random draws (0x90cfc0) in its exception tests. So a merge
must:
- add only database rows that the career save does not hold;
- keep the career's row where both have one: it is the newer state;
- never add a person who passes a creation exception test: a club of reputation 7,500 or more (0x5255ff), b22
  (0x525661), a national team manager (0x5255d5). Such a person was probably kept, and is missing now because they
  retired.

**References to rewrite.** New rows go at the end, so no existing id changes. Only the new rows' own references must
point into the career save, through the maps above:
- staff +0x1a, +0x1e (nations; not renumbered);
- staff +0x24, +0x39 (clubs);
- staff +0x61, +0x65, +0x69 (player, preferences and non-player rows);
- club +0x9b..+0x1e0: chairman, directors, manager, squad, coaches, scouts, physios, team (staff); +0xb3.. (clubs);
- history rows +0x0a..+0x19 (clubs);
- every list of group D for the new rows: contracts (staff, club), transfers, injuries, relationships (`man_conf.dat`),
  national team squads (`national_teams.dat`), staff records and statistics.

One trap is known: the 16 places of the save summary in `general.dat` count from the end of the staff table
(`count - 1 - row`, `web/savedit.js`). The game writes them again at its next save.

## 3. The time gap (a save of 2008, a database of 2001)

The database's people are as they were in 2001. Proposed rule:
1. Add only people of the new nation that game creation certainly dropped. Their nation, second nation and club's
   nation were all byte 0, and they pass no exception test (section 2). Leave out anyone the save already holds.
2. Age them to the save's date. Staff +0x18 holds the age in a save (`2026-11-10-save-editor.md`). Leave out players
   older than 34 and non-players older than 65 at that date.
3. Move contract end dates that are before the save's date to the end of the current season plus the years they had
   left in 2001.
4. Take history rows up to the database's season only.

Effects a player would notice:
- The new league's players have their 2001 ability and reputation, seven years on. The young ones did not develop.
  The league is weaker than the career's own, and its stars are the 2001 stars.
- With old players left out, squads are short. AI clubs fill them through the market and new players. Short squads
  in a played league once stopped Tier A runs (open item 92, `docs/TESTING.md`).
- Its history has a gap from 2002 to the save's year: the Super Cup asks for last season's winners (0x4afd80). Not
  tested in a later year; it may need the last row moved to the year before the save.
- Its competitions start fresh in the save's year. If the save's date is after the nation's start date of that
  season, the fixtures already due were never played. The prototype was on 14 July, before the Dutch start, so
  this was not seen. A tool should allow the merge only between seasons.

So the merge is clean only when the save and the database are of the same season. A later save gets a weaker,
older league.

## 4. Awards and other fixed-order parts

**Awards: yes. The merge can write them so the load works.** Proven by p1f.

- **The load.** `AWARD_MANAGER` load 0x413fe0 opens `awards.dat` and calls `create_nation_awards` 0x4135b0 with the
  file (0x4140c2). That function builds one object per slot in a fixed order (30 slots, 0x4135cc), each behind a test:
  - the first ones behind tests that are not a nation's byte (in these saves, three objects come before England's);
  - then one per nation, behind its byte (0x4136e8, 0x413735, … 0x413f87). Each constructor reads its
  object from the file. For example 0x66e030 calls `NationAwards::load` 0x76a280, which reads:
  - the items (vtable[0], 0x66e170);
  - a flag (0x76a2b5);
  - with the flag, a `MONTH_RATINGS` (0x767af0).

  Then come two year-ratings lists (0x414111; reads at 0x9313b0, 0x93144c).
- **The save.** `AWARD_MANAGER::save` 0x4141a0 writes the slots that hold an object (0x41426d..0x414287), each with
  `NationAwards::save` 0x76a380.
- **The layout.** A gdb trace of every read (`trace_load.sh`, `read_trace.gdb.py`) gave the exact layout:
  - England+Holland: four objects to 6,605 (England's ends with its month ratings), Holland 6,605..7,741, then the
    year ratings;
  - England only: the year ratings start at 6,605.
- **Holland's fresh object** is 1,136 bytes: three id pairs, an award item (8 + 517 + 1 + 4 + 4), three pairs, a
  second item, two pairs, and the flag 0. Every id is −1 and every value is 0. It holds no ids, so a tool can write
  it from a per-nation template. The templates would be harvested once from new games, about 30 slots.
- **Where it goes.** Insert it where the next selected slot's object starts. For a later save, the edges of the
  objects before it must be read. Their items have fixed sizes, and a month ratings is a dword count, count × 12,
  then fixed bytes (0x767d60).

**Discipline: yes.**
- `Discipline::load` 0x555860 reads the staff table, then the rule bodies that `create_rule_sets` 0x55d420 builds (one
  or two per selected key nation, from the Nick patcher study). Then come the bans, the nation index and the held bans.
- Each body is a dword n with n × 14 bytes, then a word m with m × 0x70 bytes. The bodies of these classes add
  nothing of their own: England only has 5 bodies, England+Holland has 6, and the parse lands on the bans exactly.
- A fresh body is 6 zero bytes, and p1c passed with one.
- A later save may hold bookings in the bodies, so the place must come from the order of `create_rule_sets`.
  Holland's body comes after England's in that order.

**Other fixed-order parts.** P1 needed no others to load. A two-body nation (the add-league study lists them in
0x55d420, for example Argentina) and nations with other award classes were not tried.

## 5. Bosman Edition parts (saves of games begun after 2001)

- `bosman_season.dat` (`2026-10-17-season-save-part.md`) holds the start year and changing rules. The original never
  reads it. A merge leaves it as it is.
- **Club moves and league sizes** (`season_clubs.c`, `season_sizes.c`) run at a new game only, for the selected
  nations. A nation added later gets neither: its divisions keep the database's clubs and the class sizes.
- **Season rules** of the seasons it missed are not applied either. Its league changes only from the next rule that
  names it.
- **The database.** A season game needs the database it was made with. The editor's database signatures
  (`docs/research/rules-0.6.0/databases-signatures.tsv`) can tell which one that was.

Proposal: refuse season games in a first version. Later, run the nation's club moves and sizes of the save's season
as part of the merge. That is the same code as a new game, run on the merged tables.
- **Options.** The rule options (`rules.c`) are kept in the save as they are. Load every player is the condition of
  the first version.

## 6. Memory (iPhone) and the 15-nation limit

- **The merged save** is as big as a game made with those nations. England+Holland is 18.8 MB against England's
  17.6 MB at the start. Its load costs what that game costs. An England-only save with Load every player is 92 MB at
  the start (`eng_all.sav`), already the heaviest kind.
- **The tool in the page** must read about 40 parts of the save, where the Squad Hub editor reads 9. The unpacked
  parts are 1.8 to 2.7 times the file (`2026-12-07-save-size.md`). On a 400 MB ten-season save that is too much for
  an iPhone tab at once. The tool must work part by part and write the new file from slices of the old one, as
  `SaveFile.toBlob` does (`web/savedit.js`). The P1 tool needs 5 parts. The full merge needs most of the big ones
  (`transfer.dat`, `player stats history.tmp`).
- **15 nations.** Select League(s) compares the count of selected nations ([0xae2d04]) with 15 at 0x81d5dd before
  Select All. The add-league study reads it as a memory guard (inference). A merge must count the save's nations
  with a byte not 0 and refuse to pass 15.

## What would be built

| Version | What | Size | Model | Verdict |
|---|---|---|---|---|
| **A** | In the Squad Hub window: "Add a league" for a save made with Load every player, between seasons. Writes a new save with: the nation byte; the rule body (empty); the award object from a template table; the history rows of the save's database with the club map. Refuses: over 15 nations, a season game, a save without every player, a date after the nation's season start. Needs its line in `web/features.js` and the early-access gate, ten languages, a check that shows it on screen, and engine runs of the new save: through a season change, with save and load (`tests/seasons/full_play_run.py` style). Templates for the 30 award slots and the two-body nations | 2 to 3 weeks with review | strongest (saves) | **GO** if the owner wants it for these saves |
| B | A for season games: the nation's club moves and league sizes of the save's season, run on the merged tables | +1 to 2 weeks | strongest | after A |
| C | The owner's full case, a normal one-league save: everything of section 1 (A to D) for the new nation's people and clubs. Needs: the formats of about 20 lists; the identity and time-gap rules of sections 2 and 3; a donor new game made by the engine for the fresh records (or the creation code copied for each part); many test careers | 2 to 3 months, high risk to the saves it writes | strongest | **NO-GO** now |

C's size is the same as the add-league study's D. Writing a new save instead of changing a running game takes away
the risk to the player's own save, not the work.

## Risks

- **To saves.**
  - The tool writes a new file, so the career save is never at risk.
  - The new save can be wrong in ways that show up late: a part out of step stops the load with a box, which is at
    least loud. A list with a wrong id may crash at a season change or show a wrong name.
  - Every version needs engine runs over a season change before players get it.
- **Same game (Q152).** Not touched: the game code does not change, and a merged save is a different game by the
  player's choice.
- **Older builds** load the merged save as an ordinary game with those nations, if every part matches. This is the
  same as for any save.
- **Online play.** A merged save is just a save; a host can load it. Nothing changes.

What a player could no longer see or do after A, B or C: nothing. Each only adds a button that makes a new save.

## Not done

- The full merge (C) was not tried beyond the failure on `start.sav` (P2).
- No season change after a switch-on; no later save; no season game; no other nation than Holland; no screen
  checked.
- The formats of the group D lists were not read.
- The cause of the 255 people whose nation differs from the database (section 2) was not looked for.
- Glossary words, if A ships: **Add a league** (Squad Hub: make a new save of a career with one more nation's leagues
  played; the career's save stays as it was).
