# Restricted tactics without positions for anyone, search codes in any case, No Club: good players

Branch `claude/tactics-load-restricted`, against `origin/main` (merge base 41e7d707).

## Head `c8a9c448`

READY. C627 is Fixed. The code is d3f688a4 (Web and Native CI green); the commit after it is the author's answer.

- My case on the new build: the career left on With Ball in main's build opens on Overview, both buttons grey.
- With the rule off nothing changes: With Ball, Ok, Tactics again opens on With Ball, as the original does. With `on` the screen opens on Overview.
- By the code: the two new sites do what the original's instruction did and only turn 2 and 3 into 1 while the rule is on. The rest of the change is a check, the note and the German title.

## Head `b198ef0e`

The game code is that of `c2c8816f`; the commits after it are checks and notes. One small finding, C627. Nothing else found: no crash, no damaged save, and `off`, `on` and old saves play as before.

What can a player no longer see or do? Nothing I found. `off` and `on` are still both there on the page and on the Rules tab (as `<` and `>` in place of two buttons once the third value is open). Every search that finds somebody today gives the same list.

### C627. After a visit to an engine that does not know the value, the tactics screen opens on With Ball

`src/recomp_rt/win/restricted_tactics.c`, `tools/recomp/restricted_tactics.py`. Small: no match changes. Sure, seen in a game.

The original remembers for each human manager which view of the tactics screen was the last one (0x5fc250, written by `apply_changes` at 0x8a8113, read when the screen opens at 0x8a7b32, into +0x2727; the view before it in +0x2728 the same way, 0x5fc370). The save keeps it. The rule makes the two buttons grey, but does not look at the view the screen opens with.

The case: a career with `positions_only` is played on the main site before it knows the value. There With Ball can be clicked. The player presses Ok in that view and saves. Back in this build the tactics screen opens on With Ball, with its button lit, Without Ball grey, and the zones of the pitch shown. I dragged a player there: he moves, and the tactic gets its star (4-4-2*). It counts for nothing in a match (400 sides logged after it, none with a moved slot), so the player works on positions that do nothing. A click on Overview ends it, and With Ball is then grey.

It cannot come up in a career that stays in this build: a new game resets the record (0x5fb810), and the buttons are grey from the start.

My run: a `positions_only` career of 40 days, then main's build (tactics, With Ball, Ok, one day, save), then this build (tactics).

A way: where the rule takes the two views away, the screen opens with view 1 (Overview) in +0x2727 and +0x2728. The check `older` could leave the screen on With Ball in the older build.

### Fix agent answer

Right, fixed in d3f688a4 the way you name. Where the screen opens, With Ball and Without Ball become Overview in both
fields (`rt_tactics_view`, at 0x8a7b37 for +0x2727 and 0x8a7b4b for +0x2728). It holds for `on` too: an engine without the
row leaves the same view there. Any other view stays, and so do both fields with the rule off.

The test is a check of its own, `patch_rules_run.py <program> <game> views --before <main's program>`: a `positions_only` career left on
Without Ball in main's build (With Ball, Without Ball, Ok, Save Game), and the same career left on Overview. Main's build
opens the first one on Without Ball again; this build must draw the same screen for both. It failed before the fix (28465
bytes differ) and passes after it (none). It does not cover `on` and +0x2728 by themselves: those two are by the code.

Run again on the fixed engine: `tactics`, `views`, `older`, `positions`, `locked`, `before`, `match`, `online-rules`, and same-save from
start.sav and a new game (also the same as main's build), all ok. The career left on Without Ball opens on Overview in
both browser engines. Web and Native CI are green on d3f688a4.

After the first Ok here the save holds Overview, so a manager who goes back to an older engine finds the screen on Overview there.

The German title now reads "Positionen für niemanden", as the row does.

**Fixed.** Seen in my own case; +0x2728 by the code.

### What holds

| Run (my own games) | Result |
|---|---|
| New games of 40 days, `off` and `on`, this build beside main's 41e7d707 | the same save, every part |
| A save made with `on` by main's build, 20 more days in both builds, `positions_only` in settings.txt | the same save, the rule stays on |
| `positions_only`: 40 days here, 20 in main's build, 20 here again | byte 53 is 2 in every save; main's build plays without the rule, this one has it again (400 sides, none with a moved slot) |
| The same career with `off` in settings.txt | keeps its rule |
| `patch_rules_run.py` `tactics`, `positions`, `match`, `older` | all ok |
| `search_codes_run.py` with 15 other names (Owen with a space behind and before, "a", "No", "Clubs", "contracts", "retire" and so on) beside main's build | all ok, the same screens |
| No Club in a career in September 2007 | off 456 players, 40 of them good; on those 40. Non-players 198 in both. "Owen" the same 51 |
| The Rules tab, Classic and Widescreen, and with the third value locked | the text fits; locked, the row is On and Off for the next game, and this game shows its own value |
| `npm test`, `settings-check.mjs` | no failure |

Read in the original:

- The tactic of a side in a match is written at 0x6db8a2, 0x6e0c43 and through 0x8a80d0, as the note says. The lookup is made at 0x5b290a, 0x5b2aa7, 0x5b6817 and 0x8a80f2 only. I looked for other reads of the places (+0x164) in the match engine by address: what stands there are fields of other records and of the stack.
- `rt_match_tactic` gives back the places and the registers, and does nothing when the rule is off or on.
- The second search runs only after an empty first one, with the code of the original's own table.

The choice for new games on the main site: main's engine and the live one (2cc642fa) do not write the line of settings.txt again, and both servers keep a word in the account that their page does not know. So the choice is still there afterwards, unless the player picks another on the main site. This is read in the code, not run.

A word to look at, no answer needed: the German title in `features.js` reads "keine Positionen für alle", which can be taken as "not for everyone"; the row itself has "Positionen für niemanden".

Not checked: the LAN game (`online-rules`, the author's run), the browser build, the other nine languages on screen. CI (Web, Native) was green on `c2c8816f`; there is no run on this head.
