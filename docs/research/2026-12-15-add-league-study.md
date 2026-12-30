# Adding a league during a career: feasibility study (15 December 2026)

The wish, from a community post: start a career with one league, and later add or switch on another league so you
can manage big clubs there.

Original: `cm0102.exe` as the page serves it (`/game/cm0102.exe`), virtual addresses, read with objdump. Every
address below was read in the code. The function names come from `docs/research/function-map/` and are only hints.
Terms: `GLOSSARY.md`. "Background" and "foreground" are the original's own words from the Select League(s) screen
(the BACKGROUND button, 0x81daa4).

## Verdict

**The wish is already mostly met with what ships today. No new engine work is needed for it.**

- Before the career starts: on Select League(s), mark the league you may want later as **BACKGROUND**. A background
  league keeps all its people, clubs and history. Its competitions are built and played all season, with quick
  results.
- During the career: switch on the rule option **Manage any team**. It ships in 0.8.0, and the Rules tab can switch
  it on for the game in play (early access `rules-this-game`). Then apply for the big club's job. When you are
  appointed, the original itself moves that nation from background to foreground (0x69f508..0x69f5ac).
- What we would build: **docs and words only.** A help line, plus an answer for the community post. Size: under a
  day. On Sonnet, as docs.

**Adding a nation that was not loaded at the start of the career is NO-GO** for now. New game creation destroys
most of that nation's people, clubs and competition history. Its competitions also never exist. Rebuilding all of
that inside a running save is new engine and save-format work, and the risk is high. Sizes are in section 5, if the
owner ever wants it.

A possible small extra is "play a background league in full" without taking a job there (section 5, item B). It
is a GO, but only if players ask for it.

## 1. What choosing a league builds, and where the save keeps it

### The per-nation flag

Nation record +0x11c holds one byte of league flags at run time (start-new-game inventory, table of the nation
record):

- value 1: background
- value 2: selected (foreground)
- value 4: the extra division

Select League(s) writes the byte (input 0x81dc30). The nation table goes into the save with the database tables:
the database writer 0x52dad0 writes the nation rows at 0x52df80..0x52e07d. So the flags travel with the save.

### Game creation (`create_game` 0x828110)

Every step below keys on the byte not being 0. Background and foreground are treated the same here.

| What | Where | What it does with nations whose byte is 0 |
|---|---|---|
| People (database size) | `database_trim_staff_tables` 0x524d70, the keep loop 0x525331..0x525952 | Keeps a person whose nation (+0x1a, test at 0x52549c), second nation (+0x1e, 0x525502) or club's nation (club +0x53, 0x525572) has the byte set. Anyone else is dropped, with these exceptions: a person at a club of reputation 7,500 or more (0x5255ff), a person with b22 set (0x525661; inference: international caps), and national team managers (0x5255d5). Those exceptions apply only when the database size is not 1 or 2 (0x524e8c..0x524e9c). Rows are compacted and renumbered, and the tables shrink with `realloc`. |
| Clubs | `database_trim_club_table` 0x5267c0 | Keeps clubs whose nation has the byte set (0x526df0..0x526e22). Other clubs stay only when a kept person or a history row names them. Otherwise their slot is set to 0 (0x526e31). |
| Competition history | `database_prune_comp_history_table` 0x539ae0 | Drops history rows of competitions whose nation (comp +0x5d) has byte 0 (0x539b0a), then shrinks the table. |
| Extra staff, player setup | 0x527240, 0x535a80 | Both read the byte. |
| Competitions | `key_nation_create_all_comps` 0x669180 | Over the 35 entries of the league table (0xb63d60, 0x48 bytes each): if an entry has no nation, or its nation's byte is not 0 (0x669196), it calls the entry's setup function (entry +8, 0x6691a7). For England that is 0x833750. It makes 10 objects, or 8 when value 4 is not set (0x833838..0x833846), and puts them in entry +0x10 with the count at +0xc. It also writes the entry's year fields (+0x35, +0x44, from the game year 0xae2c92) and the update day (+0x15 at 0x833c9f). |
| Each league's first season | e.g. `EngPrm::EngPrm` 0x573380 | First it tries `League::load_from_temp_file` 0x687b10: `CM3_TEMP\<name>_<id>.tmp` (format 0x99b838 at 0x687b94). With no file (0x687bef), it runs `set_up_rules` (0x573406), makes the table (0x574a20) and the fixtures (`League::create_fixtures` 0x6835c0 at 0x57347b), then sorts (0x6827d0). |
| Active entry numbers | `key_nation_number_active_entries` 0x669140 | Gives each active entry a running index at +0x14, and the count at 0xb64738. |
| Fixture store | `FIXTURE_MANAGER::FIXTURE_MANAGER` 0x5a9cf0 | Builds, for each of 366 days, lists per active entry index: the loop bound 0xb64738 at 0x5a9fcd. Fixtures are written to `fixtures_<year>.tmp` (`save_fixtures` 0x5ac060) and read back by `load_fixtures` 0x5ac3b0. |
| Competition objects by id | `build_comp_object_table` 0x8386f0 | Fills [0xadadfc] from the entry arrays. |
| Awards | `AWARD_MANAGER::create_nation_awards` 0x4135b0 | Makes one award object per active nation, reading the byte (e.g. 0x4136e8, 0x413735). |
| Start date and run-in | 0x830520, `game_run_to_start_date` 0x5cc850 | Plays every day from 1 January to the start date (game-creation inventory 3f). |

### The save and the load (`load_game_data` 0x82a9c0)

- The load runs `key_nation_build_table` 0x667150 (0x82b845), then `key_nation_number_active_entries` 0x669140
  (0x82b8ab).
- Next comes the fixture store, which reads `fixtures_<year>.tmp`. Then `key_nation_create_all_comps` 0x669180
  (0x82c5aa), with the flags from the saved nation table. Each constructor loads its own `.tmp` part. Then
  `build_comp_object_table` 0x8386f0 (0x82c5f6).
- `AWARD_MANAGER::save` 0x4141a0 saves each of the 30 slots that hold an object (0x41426d..0x414287,
  `NationAwards::save` 0x76a380). The load builds the objects from the flags (0x4140c2 → 0x4135b0) and reads them
  from awards.dat in slot order.

So the saved flags decide which competitions, award objects and fixture lists a load rebuilds.

The season-update pass `game_season_update_pass` 0x5d5ae0 also runs a league table entry's season change only when
its nation's byte is not 0 (0x5d5be5).

## 2. Switching a nation on inside a running career

There are three cases. They differ by what game creation left in memory.

**a) Background to foreground. The original does this itself.** `MANAGER_MANAGER::appoint_manager_to_club`
0x69ebc0:

- If the human's new club is in a background nation (`test [nation+0x11c],1` at 0x69f513), that nation becomes
  foreground (0x69f5a0, 0x69f5ac).
- The nation of the old club goes back to background (0x69f573..0x69f585), unless another human still manages there
  (the loop 0x69f54b..0x69f571).

Nothing is rebuilt, because the byte stays not 0 the whole time. The competitions, award objects, fixture lists and
entry numbers all stay the same. Only the live readers change their answer:

- jobs: `club_can_be_managed` 0x544820 tests value 2 at 0x5448a4
- quick matches: 0x6b66a0
- news and manager screens
- about 60 named functions in all read the byte

**b) A nation with byte 0, in a game made with the rule option Load every player.** Its people are all still there,
and its clubs stay through them (`docs/research/2026-12-02-load-all-players-0.8.0.md`). But:

- it has no competitions
- its history rows are gone (0x539b0a)
- adding an active entry renumbers every later entry (0x669140), and the fixture store is sized by that count

A save-and-reload with the byte set would rebuild much of this with the original's own code:

- the comps would be built fresh, because no `.tmp` file exists (0x687bef)
- the fixture store would be rebuilt with the new count
- the object table would be rebuilt too

The load would still break on awards: a new award object would read the next nation's bytes from awards.dat
(0x4135b0 / 0x76a380 above). Other save parts that are written per active nation would need the same check: club
records, staff records and national teams all read the byte.

**c) A nation with byte 0 in a normal game.** On top of (b), its people and clubs were dropped and the rows
renumbered (0x524d70, 0x5267c0). A league needs its clubs: a league class with too few clubs in its division stops
at its assert (`docs/research/2026-10-18-league-sizes.md`, "Club counts"). Getting them back means merging rows from
the data files into a running save, with new ids. Those ids would be pointed to by history, contracts and squads.

**When.** If it is done at all, it belongs at the season change, before that entry's update day. The fresh
competitions then start a season of their own:

- the constructor takes the game year (0x833805, 0x833949)
- `all_stages_complete` is false for a new object, so the pass does not call `start_new_season` on it (0x5d5cab..)

Inference, not run: a fresh league's fixtures would start at that year's start date (league table entry +0x2a).

## 3. What this fork already has

- **Manage any team** (`RULE_MANAGE_ANY_TEAM`, `src/recomp_rt/win/manager_options.c`,
  `docs/research/2026-12-02-manager-options-0.8.0.md`). It opens Apply for Job, Take Control and the Job Information
  list to clubs of background nations (0x482cac, 0x482a6a, 0x6b0fff; sites from that research, not read again here).
  Tests: `tests/rules/test_manager_options.c`.
- **Rules of the game in play** (`docs/research/2026-12-14-rules-this-game.md`). Manage any team can be switched on
  in a running career, and it turns on only (`rule_game_can_turn`, `rules.c`). Test:
  `tests/smoke/rules_this_game_run.py`.
- **Load every player** (`load_all.c`). It keeps every person of every nation at a new game. This is the
  precondition for case (b).
- **Season change hooks** (`season_change.c`, `docs/research/2026-10-17-season-change.md`). They add a hook on each
  entry's update day, before the pass. `season_change_add_comp` puts a competition into an entry's array, and
  `season_change_news` posts a news item. Case (b) would use these if it were ever done in-session, not through a
  reload.
- **The season part of the save** (`bosman_season.dat`, `docs/research/2026-10-17-season-save-part.md`). It is a
  versioned part that the original never reads. A pending switch-on could be kept there.
- **Club moves and league sizes for season games** (`season_clubs.c`, `season_sizes.c`, `league_sizes.py`). In a game
  that starts after 2001, a nation switched on later would need the club moves of its season to fill its divisions.
  Today they run at a new game only.
- **The league-research skill** adds a league's seasons to the rules table. It does not help here: no new league and
  no new rows are involved.

## 4. Risks

- **Saves.**
  - Case (a) changes nothing in the save format. The original does it in every game where a human moves to a
    background league.
  - Case (b) changes which award objects, competition parts and fixture lists a save holds. An older build would then
    load the save with the new nation as an ordinary selected nation, which works only if every part matches. A
    half-done switch-on could break a save, and saves are risky work.
- **Same game (Q152).**
  - Case (a) adds nothing.
  - A new option for (b) or (B below) would be off by default, so the same-save run must stay the same with it off. A
    game where a nation is switched on is a different game by the player's choice.
- **Online play.** A network game runs on the host. Switching a nation on there changes the game for every human. Any
  new switch should be refused in a network game at first.
- **Bosman Edition rules.**
  - In a season game, a later nation needs its season's club moves and league sizes, which today run at a new game
    only.
  - Changing rules then apply from its next season change through the existing hooks.
  - Select League(s) offers Select All only below 15 selected nations (0x81d5dd), and creation checks free memory
    (game-creation inventory 1a). A switch-on should keep the same limit. Inference: 15 is a memory guard.
- **Memory in the browser.**
  - (a) costs nothing new. The background league already costs its memory and match time from day one.
  - (b) needs Load every player, which keeps about 16,000 more rows (`load_all.c`), plus the competitions. That is a
    few MB of heap on top of the engine's 1,856 MB address space (`docs/research/2026-12-09-iphone-engine-memory.md`).
    It is not a blocker, but iPhone is already tight.

## 5. Sizes

| Version | What | Size | Model | Verdict |
|---|---|---|---|---|
| A | Help text and a reply: "mark the league BACKGROUND at the start, switch on Manage any team on the Rules tab, apply". Optional: a one-line hint on Select League(s) in all ten languages (skill `web-languages`) | under 1 day | Sonnet | **GO** |
| B | A new game option, "Play background leagues in full": at the next season change, give a chosen background nation value 2 without a job there. That is the same byte change the original makes at 0x69f5ac. Needs: its line in `web/features.js` and the gate (skill `early-access`), a row in the Rules tab, a check that shows it on screen, a same-save run with it off, a refusal in network games | 3 to 5 days with review | strongest (game code) | GO if players ask; not needed for the wish |
| C | Switch on a byte-0 nation in a game made with Load every player, at the season change, by save-and-reload or in-session hooks. Needs a fresh start for each per-nation save part (awards first, then club records, staff records, national teams), the competition history rows from the data files, the club moves of a season game, and many test games | 3 to 5 weeks, with a 2-day prototype first to prove the reload of the awards and fixture store | strongest | not now; prototype only if the owner wants it |
| D | Switch on a byte-0 nation in any game: C plus merging the nation's people and clubs from the data files into a running save, with new ids | 2 to 3 months, high risk to saves | strongest | **NO-GO** |

What a player could no longer see or do after A or B: nothing. A only adds words. B only adds an option that is
off by default.

## 6. Not done in this study

- No game was run.
  - Case (a) is the original's own path, and the manager-options research and its tests cover it.
  - An end-to-end check (a new game with Spain in BACKGROUND, Manage any team on, apply to a Spanish club, see
    Spain's league become full) is the first check before the community reply goes out. It is about an hour with
    `tests/fixtures/fixtures.py`.
- The reads of the byte were found by a pattern search (`[reg+0x11c]`, 223 hits; some are other records at the same
  offset). Only the sites cited above were read.
- Proposed glossary words, if A ships: **Background league** (a league chosen as BACKGROUND on Select League(s): it is
  kept and played with quick results, and its clubs can be managed with Manage any team).
