# Review: claude/patch-rules-1 @ 922544f4

23 December 2026 (UTC), by the fourth reviewer (findings from C400). Nine rule options for a new game, off by default, and the Rules tab that greys
a locked rule. Against origin/main (30b37853).

**Verdict:** not ready. C400 takes two players off a full European squad. It is a small fix; nothing else stands in the way.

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
