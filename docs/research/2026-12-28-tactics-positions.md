# Where With Ball and Without Ball live, and a rule that takes only them away

A testing player wants a career in which nobody, no human and no computer manager, plays with With Ball and Without Ball positions, and in which his own saved tactics still load. The rule `restricted_tactics` (id 53, [its first note](2026-12-22-patch-rules-small.md)) takes the positions away on the tactics screen and Load with them. This note is read in the disassembly of `cm0102.exe` 3.9.68; the idea is an outside patch's, and nothing of it is copied.

## Where a tactic keeps them

A tactic (`Formation`) is a block of 0x18e3 bytes:

| Offset | What |
|---|---|
| +0 | the name |
| +0x12d | the positions of the 11 slots, 16 bits each (+0x143 the order on the screen) |
| +0x14e | the positions their arrows point to |
| +0x164 | the places: 0x420 bytes, for 11 slots, 2 phases (0 Without Ball, 1 With Ball), 3 x 4 zones of the ball, a pair of 16-bit numbers x 0 to 26 and y 0 to 35. Index ((phase + slot * 2) * 3 + x) * 4 + y |
| +0x584 | the team's instructions, and each player's |
| +0x5eb, +0xf33 | the lookup, 0x948 bytes, and the same mirrored for the other side |
| +0x187b | the shape |

There is no mark for "this place was moved". `is_slot_coordinate_customised` 0x5b4b70 compares a place with the one that the formation gives, `formation_get_default_coordinate` 0x5b7e60 (position, phase, zone). For a slot with an arrow the deeper of the two positions is the one without the ball and the other the one with it (0x5b4c80).

`build_position_lookup` 0x5b7160 makes the lookup out of the places, in cells of 3 x 3 steps, so a slot that was moved by one step can give the same lookup. It is called by the constructors (0x5b290a, 0x5b2aa7), by the load of a file (0x5b6817) and when a human manager changes the tactic (0x8a80f2).

## What a loaded file or a preset brings

`load_from_disk` 0x5b5d10 reads a `.tct` and a `.pct` (the preset ones) the same way: positions, arrows, all the places (0x420 bytes) and the instructions. The lookup is not in the file, it is made after the load. So a file brings its places always, and there is no part of it that says so.

## Who reads them in a match

The match engine reads the lookup and never the places. `init_match` 0x6b7f20 points at the lookup of each side ([+0xf56e], [+0xf572]); the readers are 0x6c2a40, 0x6c2be0, 0x6c4290, 0x6c4470, 0x6c4820, 0x6c4ec0 and 0x6c51e0. Matches in the background run through the same function.

A side gets a copy of its tactic at [MATCH_MAN+0x2b]:

- a human manager at the start of a match, in 0x6db500 (the copy is 0x6db8a2);
- a computer manager at the start and when he changes it, in `choose_computer_tactic` 0x6e0230 (the copy is 0x6e0c43), called at 0x6dd057 and 0x6e1ae8;
- a human manager who changes something during the match, in `apply_changes` 0x8a80d0.

## Do computer managers use them

Yes. They choose from the 17 presets and 28 tactics of their own, by positions, shape, instructions and result, and never look at the places when they choose. But the places come with the tactic they take: 21 of the 40 files the game ships have moved ones, 352_v1 238 of its 264. In 40 days of matches with one human manager, 233 of the first 400 sides had at least one moved slot.

## What is left when they are dropped

Positions, arrows, instructions and shape are other fields, so the formation, the arrows and every instruction stay. Each slot goes where the formation and its arrow send it, as in a tactic in which nobody moved anything.

## The option

A third value of the same row, `positions_only`. The rule has one byte in the save (`bosman_rules.dat`), so the value fits as 2: `off` and `on` keep their bytes and what they do, in old saves too. An engine from before reads a 2 as off and keeps it.

- With Ball and Without Ball are grey, on the same path as with `on`. Load, the presets and the saved tactics are the original's.
- As soon as a side gets its copy (`rt_match_tactic`, `restricted_tactics.c`), the lookup is made from default places. The places themselves stay in the tactic, so a tactic that is loaded and saved again still has them, and so has the player's file.
- `apply_changes` makes the lookup the same way for a tactic changed during a match.
- The box that marks a moved slot in the overview (0x8a9fa0) is not drawn: the move does not count.

What it changes for `on`: nothing. `on` still lets computer managers play with the places of their tactics, as it always did.

## In a running career

It would be safe. Nothing of it stays from one match to the next: the lookup is made again for every match, and the places are never touched. Switched on, the next match has it; switched off, the next has the original's again. It is a rule for a new game all the same, because this row is one today, for `on` and `off` too, and a rule that can be switched during a career is no longer something a career was played with. Opening it for the game in play is a decision for the owner, not a technical one.

## Online

The host runs the game, so the host's rule holds for everybody: the joiner's screen, drawn at the host, has the same grey buttons. What the joiner chose for himself is not used.

## Proof

`tests/smoke/patch_rules_run.py`:

- `tactics`: the tactics screen and its menu with the three values;
- `positions`: 40 days with each value. `off` and `on` give the same save but for the rule itself; with `positions_only` no side of a match has a moved slot, only the lookup changed, and the matches are other matches;
- `match`: the manager's own match, played twice with the same end;
- `locked` and `online-rules`: the value locked by the page, and a LAN game.

`tests/options` and `tests/rules`: the words, the byte of the save, the lock of the third value alone.

## A career with the value on a site that does not know it

The older engine plays the career as with off (positions and all) and its save keeps the value, so the rule is back when
an engine that knows it opens the career. `rules.c` counts an unknown id or value as off and writes its byte back. Proof:

- main's build (41e7d707, knows the row with off and on): `patch_rules_run.py <program> <game> older --before <main's
  program>`. Two careers saved before their first match, off and positions_only, 30 days in the older build: the same
  save but for `bosman_rules.dat`, whose byte is still 2. Then 10 days in this build: 400 sides logged, none with a
  moved slot.
- The main site's own engine of 28 December 2026 (it has the rules part and not this row at all), by hand in Chromium:
  10 days, the byte in its save is still 2, and this build then has the rule again (400 sides, none with a moved slot).

The word `positions_only` in settings.txt is another matter: main's build says "unknown value" and uses off, for new games.

The save also keeps, for each human manager, the last view of the tactics screen and the one before it (0x5fc250 and
0x5fc370; written on Ok at 0x8a8113 and 0x8a8128, read when the screen opens at 0x8a7b32 and 0x8a7b46 into +0x2727 and
+0x2728). An engine that does not know the value can leave them on With Ball or Without Ball. Here those buttons are grey,
so with the rule at on or positions_only the screen opens on Overview (`rt_tactics_view`, at 0x8a7b37 and 0x8a7b4b). Proof:
`patch_rules_run.py <program> <game> views --before <main's program>`: left on Without Ball in main's build, main's build
opens on it again, and this build draws the same screen as for a career left on Overview.
