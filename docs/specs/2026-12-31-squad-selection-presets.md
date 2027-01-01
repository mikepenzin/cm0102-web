# Squad selection presets

Built on 1 January 2027 (squad_presets.c, presets_store.c, team_fill.c, picker.c `picker_fill`). The owner wants the squad selection
of today kept under a name, several of them (Big matches, League, Cup), and chosen from a drop-down as a tactic is. Key and option
`squad-selection-presets`, Club Legends first. This text says what was built; an earlier plan (saved teams in the Assistant menu, with a
box to manage them) was replaced by the owner's decision of 1 January 2027 before any release.

Read in the clean `cm0102.exe` 3.9.68 (SHA-256 0c78e7da…ff86) unless marked **map** (a name of the function map only).

## What the player gets

The squad screen of every squad the manager has (first team, reserves, national, B, under-21), in the row View | Sort By | … | Assistant |
Filter, at the free place between x 0x169 and 0x211 of the classic picture:

- **A drop-down.** Its label is the name of the preset in use, with " *" once the selection differs from it, and "Squad selection presets" when
  none is in use. Its list: the presets, the one in use ticked; a line; Save..., Rename..., Delete; Undo while there is something to
  take back. Rename... and Delete are there for the one in use only. With no preset yet: Save... alone.
- **Save** beside it, live as soon as the selection differs from the preset in use or none is in use; grey while it equals it, and while
  nobody is selected. Save... in the list is the same, grey at the same times.
- **The box of Save**: the name, filled with the one in use, Cancel, Save. The same name replaces, another makes a new one, and a line says so.
  Ten for each squad; then only an old name can be saved, and the line says that. Rename: the same box. Delete: a question, Yes / No.
- **Choosing one** sets it at once: the eleven, the bench, captain, playmakers, set pieces, shootout and tactic. Whoever cannot play is
  replaced, and one box with Ok says who, why and who plays. The preset keeps the man it was saved with for the next time; the
  selection differs from it now, so Save is live.
- The Assistant menu is as it was. With the option off, or locked before its day, so is the whole row.

## How the game keeps a selection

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

**The shootout order changes by itself.** The tactics screen of the manager's own club makes it again each time it is opened (0x8a9370, called from the
screen's constructor 0x8a7440 at 0x8a7bfc; it writes with the setter 0x898150), also when it is left with Cancel.

## "Differs": what lights Save

Compared with the preset in use: the players and their places, as far as the next match has places on the bench; the captain, the
playmakers, the set pieces, the shootout; of the tactic the positions, arrows, places and instructions (+0x12d up to +0x5eb). Not compared:

- the rest of the tactic (+0x5eb up to +0x187b), a lookup that the game makes from the places (0x5b7160);
- a shootout order that the game made itself. The preset keeps the last such order beside its own (`made`, the wrap of 0x8a9370), and a
  selection with either is the preset's. An order that the player sets is a change;
- the tactic, while the rule Restricted tactics is on, as then no preset brings one, and for a preset that has none.

So a day that passes, a game saved and loaded, and the tactics screen opened and left with Cancel or Ok do not light Save (case `quiet`).
Which preset is in use is kept in the save.

## Choosing one, step by step

1. Each saved player is looked up in the squad of now (`rt_squad_slots`, the extra places too). A place that was saved empty stays empty.
2. Can he play the next match? The tests of picker.c `load`: injured 0x62c400, away 0x7757d0, then the squad screen's own 0x45cbe0.
   They run inside `picking`, so no daily update runs and no random number is drawn.
3. The reasons, short ones of our own, as the original's are whole sentences. The codes of 0x8cf5e0, read from their sentences in 0x7260f0: 1 cup-tied, 2 not
   eligible, 3 a trialist, 4 a second club, 5 to 7 signed too late, 8 not registered for Europe, 9 absent without permission, 10 and 11 his loan. On loan 0x4cf6d0 with
   0x4cf5a0, banned 0x55d270, work permit 0x8c7560, left the club: not in the squad.
4. The limit on foreign, non-EU or older players (`match_limit`, the game's own check 0x8cf880): the last counted ones over it go out, the bench first.
5. Who stands in: first the saved bench, then the rest of the squad, by the Assistant's rule and inside the limit. He never puts out a saved player.
   No goalkeeper left: the place stays empty, as Pick best team leaves it, and the box says so.
6. The bench is as long as the next match allows (fixture +0x4d, low 4 bits; 5 with no match in 30 days, at most 9). Of a longer saved bench the first ones come.
7. Written with the original's functions, **every field, the empty ones too**, as the clear 0x896fe0 empties only the 20 players: the clear, the players 0x896a90, the captain
   0x897880 (never without a player: it opens the game's error box; the original's best choice 0x6e1cf0 when he is missing), the playmakers 0x897ee0 and set pieces 0x897bb0
   (a missing first choice: the second moves up), the shootout 0x898150 last, for each saved **player** the place where he stands now.
8. The tactic: the whole block, as the tactics screen writes it back. Restricted tactics on: none comes, and a preset saved again under the rule keeps the tactic it had.
   `positions_only`: a tactic saved before the rule is treated in the match as a loaded one.

**Undo** gives back the selection, the roles, the tactic which preset was in use, and its order of the shootout by the game. The game's own undo (0x897250, 0x896fe0) has only the 20
players, and 0x896a90 throws it away (0x896b9c to 0x896bd4), so the runtime has a copy. It is offered on the same day, until the selection
or the tactic is changed; opening the tactics screen does not take it away.

**Not offered while the club's match is under way.** The match keeps a copy of the row from its start (0x6b531c, 0x6dbafc) and writes it back at its end
(0x6dbb6c, from 0x6b549e). What holds the copy is the engine at +0x57 of the club's entry in the match day `[0xb67a50]` (entries at `[+0x19]`, 0x69 bytes each, `[+0x21]` of them, the clubs at
+0x20 and +0x24, 0x6b5a31 to 0x6b5a46). Before that, when the game asks for a team (0x7260f0), they are offered: that is the moment to choose one.

## Where it is stored

A part of the save of our own, `bosman_teams.dat` (presets_store.h has its layout), written only once a preset is saved. One entry: the manager, first team
or reserves, club or nation, flags (one: in use), the name (1 to 24 letters of cp1252), the ids, the 11 positions, `made`, and the tactic block: 252 bytes, about 6.6 KB with the tactic.

- The manager is counted back from the end of the staff list: Add leagues puts new people in before the managers. A national side is kept by its nation.
- A temporary grey player (staff id at or above `[0xae2364]`) is saved as an empty place. A player's number that goes to another person (0x7c6650, when he retires, 0x7a59e0 and 0x7abac0)
  leaves a mark: the box then says "A former player, has left the club". In his roles the mark says which place he had, so that they go on as
  for a player who was sold: the best captain, the second corner taker, the stand-in's penalty.
- A new manager in an old one's slot gets none of his. A damaged part: the game loads without presets and says so. A newer part goes back as it was.

| Case | What happens |
|---|---|
| Save, load, backup, Cloud Saves, another device | It travels inside the save |
| PC game 3.9.68, or an edition without this | It loads and skips the part. Its next save has none: the presets are gone, the selection of that moment stays |
| Add leagues | Its row in `leaguessites.js`: the clubs' and players' new numbers |
| More managers in one game | Each has his own |
| Change of club | The presets of the old club are not shown at the new one, and are there again when the manager comes back |
| Online | The host's game keeps the presets of all, in the host's save; nobody's reach another's computer. The option and the early access are the host's, as for every option of the game |

## Width

168 points of the classic picture for both. Save is 44 wide for a finger (65 of the 1186 pixels of a wide picture), or less where
the words of the drop-down need the room, never less than its own word; the drop-down has the rest. "Squad selection presets" fits in all
ten languages in widescreen, and in the classic picture in English, Italian, Danish, Dutch, Norwegian and Swedish. In French, German,
Spanish and Portuguese the words need 170 to 188 points there, so a shorter one stands in the drop-down: Présélections, Vorlagen, Alineaciones,
Predefinições. A long name is cut with a point at its end.

## The same save

With no preset saved nothing is written, and all texts are in the runtime's own memory: another length on the game's heap would move later
blocks and change later days (assistant.c `text`). For the same reason the Assistant's words stay English beside ours.

## Checks

- `ctest -R 'presets_store|team_fill'`: the part, and who stands in, over made-up squads.
- `tests/smoke/squad_presets_run.py`, the real game; its head says what each case shows. Real situations there: injured, away, on loan, not registered, no work permit, banned, cup-tied, over the
  limit of a league match, sold, no goalkeeper. **Only in the code, not seen in a run:** absent without permission, signed too late.
- `tests/online/squad_presets_net_run.py` (two computers), `tests/online/browser_friend_password.mjs` (two browsers: a guest types the name at once).
- `web/test/squadpresets-check.mjs`: a phone and a computer, both engines, its pictures in a folder.
- `smoke_run.py --same-save`, runs `squad-selection-presets-on` and `-off`.
