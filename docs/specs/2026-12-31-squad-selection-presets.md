# Saved teams: the plan

31 December 2026; built on 1 January 2027 (squad_presets.c, presets_store.c, picker.c `picker_fill`). "As built" at the end says what
was read for it and where it differs from the plan. The owner wants several teams of the player's own (Big matches, League, Cup),
chosen before a match. Key `squad-selection-presets`, Club Legends first.

Sketches: [desktop](2026-12-31-squad-selection-presets/desktop.svg), [phone](2026-12-31-squad-selection-presets/phone.svg). Own drawings, invented names.

Read in the clean `cm0102.exe` 3.9.68 (SHA-256 0c78e7da…ff86) unless marked **map** (a name of the function map only) or **unknown**.
Nothing was run for this plan.

## What the player gets

- Squad, Assistant: the saved teams stand in the drop-down by name, under the three picks. One click on the name, as Pick best team.
- **Save this team...** keeps the eleven, the bench, the captain, the takers and, if wanted, the tactic. Names: Big matches, League and
  Cup are ready to choose, or the player types one. At most 6 for each squad.
- **Saved teams...** (there once one is saved): use, replace with today's, rename, delete, tactic yes or no.
- Everybody can play: the team is set at once. Somebody cannot: a box says who, why and who comes in. Change picks another. Use this team or Back.
- **Undo team** stands in the drop-down until the manager changes the team or the tactic, or the next day comes; leaving the squad screen does not end it. It gives back the team and the tactic from before.
- Everything of today stays: Pick best, most match-fit, under-21, Clear squad, Team views.

## How the game keeps a team

The store is `[0xde1d08]`, its rows at +0x601, 0x91 bytes each, the row number from 0x8982b0 (club, team).

| Row | What | Read at |
|---|---|---|
| +0x00 | s16, the tactic of a computer club (**map**, 0x8967d0). Never copy it | |
| +0x02 | 20 staff ids, -1 empty: 0 to 10 the eleven, 11 up the bench | 0x896985, 0x896b98 |
| +0x52 | the captain, a staff id | 0x897750 |
| +0x56 | 2 playmakers | 0x897e44 |
| +0x5e | set pieces: 5 kinds, first and second choice | 0x897a47 |
| +0x86 | 11 shootout takers, each a **place** 0 to 19, not a player | 0x8980c2 |

- 0x8982b0: a human's first team has its club's row. His reserves (or a national B team) have a row of his own after the clubs' rows.
- The match keeps a copy (0x6dbafc) and `save_team_selection` 0x6dbb10 writes a row back with 0x8984d0. That is the destructor of the match's sides (0x6b9863), so the row comes back when the match is taken away, not at the whistle.
- It is saved in `tactics.dat` (0x8995d0).

**The tactic** is a block of 0x18e3 bytes. Each human has 5 (first team 0, reserves 1, national 2, national B 3, one more kind of side 4:
`select_tactic_slot` 0x5fbe20). `get_club_tactic` 0x896660 (club, team) gives the right one and makes it active, as the squad screen does (0x456c52).
The tactics screen writes it back as one plain copy of the whole block (0x8a80f7 to 0x8a810a), after making the lookup (0x8a80f2). So a saved block goes back the same way, lookup and all.

**The original does this once already.** Holiday's "use current team" stores 16 players and their positions (0x5feb60, from 0x5fec51). On return it clears the
team and puts back each player who is still at the club (0x762600 to 0x76267b). It leaves holes; ours does not.

## Choosing a team, step by step

1. Find each saved player in the club's squad now (`rt_squad_slots`, squad_size.c, the extra places too). A place saved as empty is
   filled by the rule of step 4, and nobody is called missing for it.
2. Can he play the next match? The tests of picker.c `load`: injured 0x62c400, away 0x7757d0, then the squad screen's own 0x45cbe0 (loaned out, banned,
   not eligible, no work permit). Run them inside `picking`, so that no daily update runs and no random number is drawn.
3. The reason, in the order and words of the original's check before a match (0x7260f0): international duty, loan, cup-tied, not registered for Europe, banned,
   injured, no work permit. A player who is not in the squad: "has left the club". Which code gives which text there is still to be read (step A).
4. Replacement: first the saved bench, then the rest of the squad, by the Assistant's own rule and inside the limit on foreign players (`match_limit`, 0x8cf880). The
   others keep their places. No keeper left: the place stays empty, as Pick best team does, and the box says so.
5. The bench is as long as the next match allows (fixture +0x4d, low 4 bits; 5 with no match in 30 days, at most 9, as picker.c). Longer saved bench: the first
   ones. Shorter: filled by the same rule, and the box says so only when somebody is missing.
6. The tactic, if saved with the team. If not, today's tactic stays; when its positions (+0x12d) differ from those at the save, the same eleven are placed again by the Assistant's rule.
7. Write with the original's functions, **every field, the empty ones too**: the clear 0x896fe0 empties only the 20 players, so without this the takers of the team before would stay.
   In this order:
   - clear 0x896fe0, then the players 0x896a90;
   - captain 0x897880, never without a player (it opens the game's error box). Captain missing: the original's best choice (0x6e1cf0, as picker.c);
   - playmakers 0x897ee0 and set pieces 0x897bb0. A first choice who is missing: the second moves up. Empty places: the second choice first, then the first, since emptying the first
     moves the second up (0x897fab, 0x897c83);
   - shootout 0x898150, last: for each of the 11 saved **players**, the place where he stands now. One who is missing: the place of his replacement. Not in the eleven: -1, empty.

**Restricted tactics** (the rule of the game, restricted_tactics.c) still holds. On: no tactic can be loaded, so a saved team brings the players only and the tick is not shown.
`positions_only`: a saved tactic gets the same treatment as a loaded one. A tactic kept before the rule was changed must not be a way round it: a check of its own.

Undo: 0x896a90 throws the game's own undo copy away (0x896b9c to 0x896bd4), so the runtime keeps its own row and tactic.

## Where it is stored

A part of the save of our own, `bosman_teams.dat`, as `bosman_rules.dat` (`save_part.h`; the order of the writes in season.c `add_parts`). Written only when a team is saved.

- One entry: the human's number, first team or not, club or nation, name (32 bytes), flags, the ids above, the 11 positions, and the tactic block if wanted.
  About 6.6 KB with a tactic, under 0.3 without.
- **The shootout order is kept as 11 player ids**, not as the game's places: step 6 can put the same eleven in other places.
- **A temporary grey player** (staff id at or above the staff count `[0xae2364]`) is never saved: his place, and any role he has, is saved as empty. His id is used again for others.
- **In memory** the teams go with each new game, each load without the part and each failed load, at the places in season.c where `player_log_reset` stands. A failed write of the part counts as the
  player log's: the save is whole without it. It comes last in `add_parts`.
- **The human's number** is counted back from the end of the staff list, never his staff id: Add leagues puts new people in before the humans (leaguesmerge.js 332). **A national
  team** is kept by its nation: its club id moves too when clubs are added.
- **A player's id can be used again** by a new youngster after he retires (0x7abac0). The hook exists: `PlayerStats::reset_player` 0x7c6650 (clean_sheets.c). There the id leaves every saved team.
- A new human in the same place: `player_log_forget_manager`'s site (scout_rating.c) empties his teams.
- A damaged part or a later version: the game loads without saved teams and says so; a later version's bytes are kept and written back.

| Case | What happens |
|---|---|
| Save, load, save backup, Cloud Saves, another device | It travels inside the save |
| PC game 3.9.68, or an edition without this | It loads and skips our part. Its next save has none: the saved teams are gone, the team picked at that moment stays. No wrong value anywhere |
| Download for the PC game (pcsave.js) | The part is copied as it is |
| Add leagues | Needs its row in `leaguessites.js`, and a look at `moveManager`, which searches every part for the manager's id |
| More managers in one game | Each has his own |
| Change of club | The teams of the old club are not shown at the new one. They are there again if he comes back; players who left count as missing |
| National team, B team, reserves | Lists of their own. A player not called up is missing |
| Network, host | As alone |
| Network, joiner | The host's game builds his screens and keeps his teams, in the host's save. He has it when the host has it. Typing a name on his screen is to be tried in step A |
| During a match | Not offered while the match exists, whatever screen is open: the match writes its copy of the row back when it is taken away (0x6dbb10, from 0x6b9863), over any team chosen before that. The tactics screen is as today |

## Texts, phone, gate

- The Assistant's labels are plain English in the code today (assistant.c). The new ones, and the old ones beside them, get a table in the ten languages (about 25 short lines), so that one drop-down has one
  language. The reasons use the original's own sentences through 0x66f4e0, in the game's language where its file has them. Page texts: skill `web-languages`.
- Names: letters the game can draw (cp1252), 1 to 24. The original's text entry (0x55f990 with flag 0x10018, as Send Message 0x789aa2); the page's "Tap to type" serves it on a phone.
- Phone: Saved teams and the box have rows of double height. The drop-down's rows are the game's; if they are too small to tap, the same list is one tap further, in Saved teams.
- Option `squad_selection_presets`, a row in Settings, Patches with the key `squad-selection-presets`. **Trap:** a locked option runs at its **default** (web_options.c). On by default would open it to everybody before its day, so
  either it is off by default, or the lock learns to force it off. See the owner's questions.
- GLOSSARY: **Saved team**. README: its section, and its line in Features and their checks. `PLACES` in feature-places.mjs.

## Same save

- Unused, no part is written and nothing is read.
- **Trap:** a new text on the game's heap moves later blocks and changes days (assistant.c `text`). Make all labels at the first use with the option on and off alike, and show with `--ref-build` whether the new build differs from main.
  Better: keep the new labels out of the game's heap.
- Compare the same clicks: Pick best team, against a saved copy of that same team chosen from the drop-down. The later days must be equal but for the parts the skill `same-save-check` lists.

## Checks

1. Unit tests: the part (empty, full, damaged, later version, 16 humans), the replacement rule, a used-again id, a grey player, the shootout order after
   the eleven moved, a second career in the same run, bench 5, 7 and 9.
2. Game run: save three teams, one of them with no takers. Start from a row with every field filled, choose each, compare all 0x91 bytes but the first two and the tactic; save, load, compare again; play a match and compare.
3. One run for each reason: injured, banned, sold, loaned out, away, not registered for Europe, no keeper, foreign limit.
4. Reserves, national team, two managers, change of club, Add leagues, the PC game's file.
5. Network: host and joiner each save and choose; the joiner reconnects.
6. Same-save, off, on and unused; page checks (gate, locked line, "it is there"), ten languages, phone and desktop pictures.
7. Restricted tactics, all three values, with a tactic saved before the change.
8. Nothing taken away: the drop-down with the option off is today's.

## Steps and hours (agent hours, estimates)

| Step | Hours |
|---|---|
| A. Trial first: save and choose one team in memory, type a name, on a phone and as a joiner; read the reason codes | 4–6 |
| B. The save part, ids, managers, Add leagues | 6–9 |
| C. Choosing: tests, replacements, bench, takers, tactic, undo | 8–12 |
| D. Drop-down, Saved teams, the box, the table of labels | 8–13 |
| E. Option, gate, page texts, README, GLOSSARY | 3–5 |
| F. Checks and one review round | 6–10 |
| **All** | **35–55** |

More than the 15–30 of the idea list: that figure had no tactic, no replacements with reasons, no reserves or national teams and no network.
A smaller first version (first team only, ready names only, no Change button) is about 22–32.

**Later, not now:** the game suggests the team by competition: 6–10 hours more. The next match gives the competition (fixture +0x14).

## Risks

- A saved tactic replaces the one in use, and changes to it that were not saved are gone. Hence Undo team, and the box names the tactic.
- Saves: medium. It is our own part and the original's functions write the team, but a wrong id would pick a wrong player: hence the test that he is in the squad now, and the hook at 0x7c6650.
- Network and national teams: medium, little tested so far with our own screens.
- Results: nothing changes but the team the player chose.

## Only the owner can decide

1. **Tactic with the team:** ticked or not when saving? Proposed: ticked.
2. **Somebody missing:** ask first with the box, or set the team at once and only tell? Proposed: ask, only when somebody is missing.
3. **On from the start** for everybody who has the feature, or to be switched on in Settings? Proposed: on (the lock then needs a small change).
4. **The whole thing at once, or the smaller first version?** Proposed: the whole, since the save part is the same work.

## As built (1 January 2027)

The owner's answers: up to 6 teams for each squad; the tactic ticked, and it can be left out; the box only when somebody is missing;
on from the start; the whole feature. So that "on" does not open it before its day, a locked `squad_selection_presets` runs at off (the
`locked` field in options.c).

**Differences from the plan**

- **When it is offered.** The plan said "not while the match exists". The match day `[0xb67a50]` and its entry for the club are there
  before the match, when the game asks the manager for a team (0x7260f0), which is the moment to choose one. What holds a copy of
  the team is the entry's engine at +0x57, made at 0x6b531c once every manager has gone on, its sides filled at 0x6dbafc and
  written back at 0x6dbb6c when it is taken away (0x6b549e). So saved teams are offered until the club's own entry has its engine.
  The entries: `[+0x19]`, 0x69 bytes each, `[+0x21]` of them, the clubs at +0x20 and +0x24 (0x6b5a31 to 0x6b5a46).
- **Reasons**: short ones of our own in ten languages, as the original's are whole sentences too long for a row. The codes of
  0x8cf5e0, read from their sentences in 0x7260f0: 1 cup-tied, 2 not eligible, 3 a trialist, 4 a second club, 5 to 7 signed too
  late, 8 not registered for Europe, 9 absent without permission, 10 and 11 his loan. The others: away 0x7757d0, on loan 0x4cf6d0
  with 0x4cf5a0, banned 0x55d270, injured 0x62c400 == 2, work permit 0x8c7560.
- **A number that goes to another person** (0x7c6650, called when a player retires, 0x7a59e0, and for the new one in his place,
  0x7abac0) leaves a mark in the team, not an empty place: the box then says "A former player, has left the club".
- **Undo team** stands while the team and the tactic are still those that the choice wrote, on the same day; leaving the squad
  screen does not take it away.
- **No** on the tactic of a saved team keeps the saved tactic aside, so Yes brings the same one back.
- **Another formation than at the save**: the eleven are first completed on the saved positions, then placed again on today's.
- **Who is out by the limit on foreign, non-EU or older players** is settled before the manager's choices (team_fill.c `settle`): the saved
  players who can play, then the last counted ones over the limit go out, the bench first, then the choices of Change. A man who
  comes up from the bench by a choice is still in the team and still counts, so he makes no room: who is out by the limit stays out.
  The stand-ins that the game takes come last, inside the room that is left; they never put out a saved player or a choice.
- **What the box offers** and what a choice does are one rule in one file. Everybody in the list, once chosen, plays in that place.
  The list leaves out who already plays in the eleven, and a counted man when the saved players, the choices and the eleven's other
  stand-ins fill the limit, so that no choice costs another place its only man. The bench's stand-ins give way to a choice.
- **The drop-down's old words** (Assistant, the three picks, Clear squad, Team views) stay in English beside ours in the game's language. The plan
  wanted a table for them too. Built and measured: in Dutch or any language where they have another length, their copies move the
  game's heap, and a game without one saved team then goes on differently from main's. The same save comes first.
- A part with the same player twice in a team is a damaged part.

**Shown by** `ctest -R 'presets_store|team_fill'` (team_fill: 3000 made-up squads, every player that the box offers), `tests/smoke/squad_presets_run.py` (the real game, every case above), `tests/online/squad_presets_net_run.py` (online: a team never reaches another manager's screen, memory or files) and
`web/test/squadpresets-check.mjs` (a phone and a computer; its pictures in a folder).
