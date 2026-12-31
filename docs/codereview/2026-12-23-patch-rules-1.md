# Review: claude/patch-rules-1 @ 922544f4

23 December 2026 (UTC), by the fourth reviewer (findings from C400). Nine rule options for a new game, off by default, and the Rules tab that greys
a locked rule. Against origin/main (30b37853).

**Verdict (third pass, 205483f7):** ready to merge. C400 and C406 are Fixed, and both merges with main are right.

First verdict (922544f4): not ready, for C400.

**Read:** the whole diff of src, tools, tests, docs and web; in the original 0x85a9b0, 0x85aae0, 0x85b020, the registration screen's
buttons (0x47ade0, 0x47b182, 0x47bbb8), 0x76c120, 0x76d430, 0x90dae0, 0x8d0530, 0x8ceba5, 0x899ea0 at the hooked places.

**Run** (native build, games of my own; the first two with England, Spain and Italy, all nine on, changing rules on):
- A new game of 30 days, then 330 days more from its save with `RECOMP_GUARD=1`: all three registrations and the finals of 2002. No error box, no write outside, saved.
- The same save in main's engine (its src and tools are those of `deploy/engine`, which the live site runs), 40 days, then back in this branch, 15 days: see "The live engine".
- A career of main with changing rules, `no_foreign_limits` and `manager_potential_grows` on, opened by both: see "A career already started".
- The Auto-pick button at the winter registration (C400).
- In web/: `npm test` (1156 pass, 7 skipped) and settings-check.mjs (all ok). GitHub has no CI run for this head.

**Not run:** the other browser checks, a network game, the Rules tab on screen, the registration and national squad screens under a person's hand, the browser build.

## C400: Auto-pick at the winter registration leaves a full squad two players short

- Where: src/recomp_rt/win/european_squad.c, the wrap of 0x85aae0: `have = registered(squad, 0)`, with `euro_squad_target` stage 3.
- What goes wrong: at stage 3 the original first takes out up to two registered players who are not in its best 25 (0x85ace2 to 0x85ad4a; for a
  person's club they get state 4, "to be left out"), then adds new ones only while its count is under 25 (0x85ad93). With 26 to 30 registered it adds none or few. The
  wrap should fill the rest, but `registered(squad, 0)` counts state 4 as registered, so it thinks the squad is full.
  With 30 registered at least five are outside the best 25, so two always go, even when nobody new has come.
- Run: a scratch build that calls the function as the button does (stage 3, third argument 1) for each computer's club with 24 or more, notes the states and puts them back. 17 clubs:

  | Registered before | Left after the button | Clubs |
  |---|---|---|
  | 30 | 28 (2 out, 0 new) | 6 of 6 |
  | 29 | 28 (2 out, 1 new) | 2 of 2 |
  | 28 | 28 (2 out, 2 new) | 4 of 4 |
  | 26 or 27 | 25 to 27 | 5 |

  Each club with 28 or more had 15 or more others who could be registered. The same clubs without the button end at 30 of 30, as they should (there the player who goes gets state 0).
- What a player notices: they press the button before the later rounds and OK; two players are out for the rest of the cup (4 becomes 0, 0x47ae2f), two places stay empty. With the option off the button fills up to 25 again.
- The news does come with 30 registered: 0x85b0a0 passes over it only in stages 1 and 2 (`cmp bl, 3`, then `jmp 0x85b0b2`). The note 2026-12-22-patch-rules-squads.md and the head of squad_rules.py say that stage 3 sends none; that line is wrong.
- Severity: P2 (only with the option on, only with the button; the screen marks the two who go). How sure: run for the function, read for the button and OK.
- Fix: leave state 4 out of `have`. The stage's limit is on the number registered at the end (at most two more than before, at most 30), so 30 gives 28 + 2 and 28 gives
  26 + 4, as the original's button goes from 23 to 25. A test: stage 3 with the button, from 26, 28 and 30 registered.

### Fix agent answer
Fixed in 6cd139c2, as proposed: a player marked 4 no longer counts as registered in `have` (european_squad.c). In `before` he still counts, because
the original makes him 2 again at the next press (0x85abd5), and a 1 not yet confirmed does not.

Test first: `tests/smoke/patch_rules_run.py euro-button` calls 0x85aae0 as the button does (its 1s cleared first, third argument 1) for each computer's club
with 30 registered (13 clubs of England, Italy and Spain), and puts the states back. Players in the squad after OK:

| Registration | Before | Old code | Now |
|---|---|---|---|
| 1 | 0 | 30 | 30 |
| 2 | 20, 25 | 30 | 30 |
| 3 | 23 | 25 | 25 |
| 3 | 25 | 25 or 26 | 27 |
| 3 | 26 | 26 or 27 | 28 |
| 3 | 27 | 27 | 29 |
| 3 | 28, 29, 30 | 28 | 30 |

So the first and second registrations were right, and at the third every size from 25 to 30 was short, not only a full squad.

Not run: the registration screen itself, under a person's hand. The wrong line on the news (stage 3 always sends it) is corrected in the note and in squad_rules.py.

### Reviewer, 5dd6faba: Fixed
Read: `registered` leaves out 4 for `have` and 1 for `before`, as the original's reset does (0x85abc7 to 0x85abd9). `euro-button` in my build of 5dd6faba: all ok, 13 clubs in each of the ten cases,
30 left from 28, 29 and 30. A computer's club is as before (its player who goes gets 0 and can be picked again).

## C406: with nobody else to register, Auto-pick at the winter registration still takes two out of a squad of 27 to 30

- Where: src/recomp_rt/win/european_squad.c, the wrap of 0x85aae0, after its loop (`if (!best) break;`).
- What goes wrong: the original marks up to two who are not in its best 25 with 4 before it knows whether anyone can come in (0x85ace2 to 0x85ad4a). With 27 or more registered there
  are always two such players. When the club has no other player who can be registered, the loop ends at once and the two stay marked: 30 becomes 28.
- Run: the author's test in my build, with every other player of the club set to not eligible (0x10), or all but one. Squad after OK:

  | Registered before | Nobody else | One other |
  |---|---|---|
  | 30 | 28 (13 of 13 clubs) | 29 (10), 28 (3) |
  | 29 | 27 (15 of 15) | 28 (11), 27 (4) |
  | 28 | 26 (16 of 16) | 27 (11), 26 (5) |
  | 27 | 25 (18 of 18) | 26 (13), 25 (5) |
  | 25 | 23 (4), 24 (1), 25 (15 of 20) | 23 to 26 |

  The author's check counts only clubs with other players to choose from, so it does not see this.
- What a player notices: a squad of about 30, everybody registered; in the winter they press Auto-pick and OK, and two players are out for the rest of the cup for no one. The row of 25 shows that the original does it
  now and then; with the option on and a full squad it is every time.
- Severity: P3 (option on, the button, a squad with at most one player left over; the screen marks the two, and a click takes the mark off, 0x47bc20). How sure: run for the function, read for the button and OK.
- Fix: when the loop ends short of the target, give the best of those marked 4 their 2 back until the target is reached or none is left. A test: 30 registered and nobody else, 30 stay.

### Fix agent answer
Fixed in c0e7913a, as proposed: when nobody is left who can be registered, the best of those marked 4 get their 2 back until the target is reached.

Test first: `euro-button` now plays the winter registration also with nobody else to register and with one other (the rest not eligible, 0x10), from 23 and 25 to 30.
12 of these 14 cases failed on the old code. Now each ends at the number before plus the others, 30 at most, for all 13 clubs; the ten older cases are as they were.

### Reviewer, 205483f7: Fixed
Read: when nobody can come in, the loop goes on with the players marked 4 and gives them 2, best ability first, up to the target; a computer's club has no 4, so nothing changes there. `euro-button` in my build
of 205483f7: all ok, 24 cases of 13 clubs. The merge 1cd4267b (main at 3f66e51a): against git's own merge only the conflict marks in the nine tables are gone. ctest season_part passes; `npm test` in web/: 1414 pass, 0 fail, 7 skipped.

## The merge with main (5dd6faba)

Right. Against git's own merge of 6cd139c2 and 852e91fa only the conflict marks in the nine tables differ. In each table every text of both sides is there with its translation (1912), none lost or changed.
No src file was changed by both sides. In my build of the merge: 40 days with changing rules and all rules off, and with seven of the new rules on: no error box, saved. In web/: `npm test`, 1407 pass, 0 fail, 7 skipped.
Not run again: settings-check.mjs and the other browser checks. GitHub has no CI run for this head.

## The live engine opening a save made with these rules

It ignores them and keeps them. My save with all nine on: main's engine opened it and played 40 days to a normal save, no error box. Back in this branch the log names all nine
rules again with their values (`substitutes = 9_5`, `marking_limit = 100`, `no_foreign_limits_in = eu`). While it is played on the live site the career goes by the original's rules: a
player who switches between preview and live has 25 places in one and 30 in the other. That is so for every new rule option; it ends when this is on the live site.
The live engine at the winter registration with 30 already registered was not run.

## A career already started

Keeps its rules. A career made by main with changing rules, `no_foreign_limits` and `manager_potential_grows` on, 40 days in both builds (to 22 August, past the first registration), here with
`substitutes`, `european_squad_30`, `bigger_national_squads` and `marking_limit` on in settings.txt: all 117 parts of the two saves are the same, byte for byte.

## Room

- European squad: the wrap takes its own list of 50 below the stack pointer; a club holds 50. The original's stack masks are not touched.
- National squad: 30 masks end at esp + 0xac, the next local is at 0xd4; the picks have room for 50; a team has 50 slots. The top-up of short sides makes at most 25 (0x90ddbc).
- Substitutes: 9 and 5 fit the nibbles; the match engine stops at 9 (0x6b7feb, 0x6b800f), and seasons with changing rules have had both for a while.

## What can a player no longer see or do after it?

Nothing. A rule row that early access locks was a button that did nothing; now it is grey text. The six rules that can change in the game in play are the same six.
