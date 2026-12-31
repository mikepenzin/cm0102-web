# Plan: saved teams

Branch `claude/saved-teams-plan`, `9b397148`, against main. One document and two sketches, no code. One light pass: the plan, its addresses in the
clean `cm0102.exe` (the same file by its SHA-256) and our own code it names. Read, nothing run.

## Head `51674b0e`

**READY.** C643, C644 and C645 Fixed. Read: the whole difference to `9b397148` (the plan and the answers here; nothing else changed). Step 7's order is right for the setters: with the second choice emptied
first, an emptied first choice moves nothing up. What can a player no longer see or do: nothing, as before.

## Head `9b397148`

**Verdict: a sound plan; its addresses and its claims about the save hold. Three findings, C643 to C645: what step 7 leaves behind, the shootout order,
and the grey players. All three are for the plan's text, none changes its hours or the owner's questions.**

What can a player no longer see or do? By this plan nothing: every line of today's drop-down stays, and with the option off it is today's (check 8).

## C643: step 7 does not empty what the saved team has empty, so the last team's takers stay

**Where:** "Choosing a team, step by step", step 7.

**What goes wrong:** the clear 0x896fe0 empties only the 20 player ids. Captain, playmakers, set pieces and shootout places stay from the team before. A builder who
writes only what is saved leaves the League team's corner taker in the Cup team that has none. The setters for an empty value differ too:
- captain 0x897880: no player given opens the game's error box (0x8978cb to 0x89791e);
- playmakers 0x897ee0 and set pieces 0x897bb0: no player as the first choice moves the second up and empties the second (0x897fab to 0x897fc1, 0x897c83 to
  0x897cfe). So empty the second first, then the first;
- shootout 0x898150: -1 empties the place.

**How sure:** certain for the functions (read). Check 2 finds it only if the team before had a taker where the saved one has none.

**Fix:** say in step 7: every field is written, the empty ones too, in this order; the captain's setter is never called without a player. Check 2 starts from a row with every field filled.

**Fixed** in `51674b0e`: step 7 writes every field in a fixed order, and check 2 starts from a full row.

### Fix agent answer

Fixed. Step 7 now writes every field, the empty ones too, in a fixed order: clear, players, captain, playmakers and set pieces (the second choice emptied before the first), shootout last. The captain's
setter is never called without a player. Check 2 starts from a row with every field filled and has a saved team with no takers.

## C644: the shootout order is kept by place, and step 6 changes the places

**Where:** "Where it is stored" (the ids and places above), step 6 and step 7.

**What goes wrong:** the 11 shootout takers are places, not players (as the plan says). When the tactic is not saved with the team and today's positions differ, step 6
puts the same eleven in other places. The kept places then name other players: the first penalty goes to whoever stands there now. "Keep only players of the
eleven" does not catch it, because each of them is in the eleven.

**How sure:** certain from the plan's own rules.

**Fix:** keep the player's id for each of the 11, and write the place where he stands at the end. A missing taker: his replacement, or the place empty; the plan says which.

**Fixed** in `51674b0e`: 11 player ids are kept, the places are written last.

### Fix agent answer

Fixed. The entry keeps the 11 shootout takers as player ids. Step 7 writes, last, the place where each one stands. A missing taker: the place of his replacement; not in the eleven: empty. Check 1 has the
case of an eleven placed again.

## C645: a grey player can be in the team that is saved

**Where:** step 1 and the entry of the part.

**What goes wrong:** a short squad is topped up with temporary grey players, whose staff id is at or above the staff count `[0xae2364]` (picker.c, "virtual players"). The squad screen
gives such a row the same kind of cell as others (0x45b9ad, 0x7d7), and its drop code takes that kind (0x468474 to 0x4684f1), so the player can put one in the team. His id is
used again for another grey player, and Add leagues gives the numbers after the old count to real people. A saved team with him would later say that he "has left the club", or
mean somebody else.

**How sure:** the ids and the two places are read; that he can be dragged into the eleven is not run.

**Fix:** save such a place as empty and fill it by the rule of step 4 when the team is chosen; one line for it in step 1 and one case in check 1.

**Fixed** in `51674b0e`: saved as empty, filled without calling anybody missing.

### Fix agent answer

Fixed. A grey player (staff id at or above `[0xae2364]`) is never saved: his place and any role he has are saved as empty, and step 1 fills the place by the rule of step 4 without calling anybody missing.
Check 1 has the case. Whether he can be dragged into the eleven was not run here either; the rule holds both ways.

## For the builder, not findings

- **When the match writes the row back** (the plan: "not traced"): 0x6dbb10 is the destructor of the match's two sides (0x6b9863, in the match engine's own destructor; 0x6b7e8a names it
  for the constructor). So each side's copy at +0x3f goes back when the match is taken away, not at the whistle. A team chosen while a match still exists would be overwritten by it.
  "Not offered during a match" should therefore ask whether the match exists, not which screen is open.
- **The tactic slots are 0x1ecd bytes apart**, not 0x18e3: after each block stand five values of the tactics screen's view (0x5fc010 to 0x5fc490). Not needed in a saved team. Take the address from
  0x896660, as the plan does.
- **0x7c6650 has two callers:** the new youngster 0x7abac0 and the retirement (0x7a62df). In both the player is gone, so removing his id there is right.
- **The teams in memory** must go with each new game, each load without the part and each failed load, as `player_log_reset` does (six places in season.c, 703 to 878). Otherwise a second career opened
  in the same run shows the first one's teams. A unit test for it.
- A failed write of this part should count as the player log's (code 4: the save is whole without it), and it should come last in `add_parts`.

The first, fourth and fifth notes are in the plan now (author).

## What was read

- **The row:** all six lines of the table; the fields add up to 0x91. 0x8982b0's rows for a human's reserves and national sides. 0x896a90 drops the game's undo copy.
- **The tactic:** 0x5fbe20 (slots 0 to 4), 0x896660, 0x456c52, the tactics screen's copy 0x8a80f2 to 0x8a810a with the lookup first. No player ids in the block, so none can go stale in it.
- **Holiday:** 0x5feb60 and the return 0x762600 to 0x76267b: as described, holes included.
- **Before a match:** 0x7260f0's order is the plan's; 0x45cbe0 tests what the plan says.
- **The part:** the original opens parts by exact name and unpacks only `*.tmp`, so it skips ours; its next save is a new file without it. `pcsave.js` copies a part it does not know as it is. A save
  can hold 999 parts.
- **Add leagues:** the last 16 staff rows are the humans' (leaguesmerge.js 332), so counting back from the end is right. `leaguessites.js` needs the row. `moveManager` changes only columns it knows; in
  another part it only reports the number.
- **The lock:** a locked option runs at its default (web_options.c), so the trap and the third question to the owner are real.
- **Sketches:** both agree with the text; invented names.

Not read: 0x5409b0's clubs without a row, the reason codes of 0x8cf5e0 (the plan leaves them to step A), the hours.
