# Review: claude/pick-best-foreign-limit @ c669a539

23 December 2026 (UTC), by the fourth reviewer. The Assistant's three picks stay inside the next match's limit on foreign or non-EU players. Against origin/main (merge base 852e91fa); it merges with
3f66e51a without a conflict.

**Verdict (second pass, 51c1a6e1):** ready to merge. C407 is Fixed. Main (fa0940c9) is in the branch and the merge is what git makes by itself; the Native run on GitHub is green.

First pass (c669a539): ready once C407 was answered; it does what it says for the first team.

**Read:** the whole diff; in the original 0x8cf880, 0x8cf7e0, 0x8cf6b0, 0x8d2fa0, the rules of Scotland 0x7f64c0 and Turkey 0x9021d0, and the start of a match 0x725f70 to 0x7274e6. The record's bytes are as the author
says (+0 the kind, +4 the players that count, +5 the limit), and the eleven has no limit of its own.

**Run** (native build, games of my own, a scratch build for the first two):

| Run | Before | Now |
|---|---|---|
| Pick best team, 4-4-2, for every club with a next match (624) in a game of eight nations on 22 August 2001; the game's own check 0x8cf880 asked of the squad. 413 have a limit | 30 refused | 0 refused |
| The same clubs: places left empty by the limit | | none |
| The 211 clubs without a limit | | the same pick |

- The 30 are in four nations: 14 clubs with a limit of 3, 16 with a limit of 4.
- 299 made-up cases of Arsenal's squad, three picks each: any share of the players counted, limits 0 to 8, in every seventh case all keepers. The author's independent search in picker_check.py finds no problem: never over the
  limit, always the best eleven inside it, then the best subs.
- A real save with a limit of 3, and the same with `--limited --limit 2`: ok. In two saves the three picks are the same players as main's.
- 40 days on holiday in a new game: the save is main's, byte for byte.
- The match record that the pick holds lies in a small set of slots which the game uses again. For all 628 picks it was still the same match when the limit was asked.

**Not run:** the Assistant's button and Continue Game under a person's hand, the browser build. GitHub has no CI run for this head.

## C407: the pick for the reserves still ignores the older players' limit

- Where: src/recomp_rt/win/picker.c, `compute`: `fixture = team_index ? 0 : next_fixture(club)`, so `match_limit` returns -1 for the reserves.
- The limit on older players exists only in the reserve competition `[0x9cf684]`: Scotland, at most 3 over 21, when the home club is in the division `[0x9cf5dc]` (0x7f64fb); Turkey, none over 21 (0x902219). `next_fixture` asks for
  first team matches only, so the picks never meet it. That is why nobody has seen it.
- What a player notices: a manager in Scotland or Turkey uses Pick best team on the reserves and gets players over 21. The start of a match reads the reserve squad when the match's flag +0x40 or +0x41 is 0 (0x7260a6, then
  0x8968f0 with team 1) and asks the same check (0x7272cd), so the refusal that this change removes can still come there.
- Severity: P3 (as before the change; two nations; the message says what is wrong). How sure: read, not run.
- Fix: ask for the reserves' next match for the limit (the last argument of 0x5acbe0 is 0 for them), or say in the head of picker.c and in the note that the reserves' pick does not look at a limit.

### Fix agent answer

Fixed as proposed, head 51c1a6e1ba0a5832239243686d9d29e623ad9731. The reserves' pick asks for their own next match (last argument of 0x5acbe0: 0) and uses it for the limit only.

- The game adds a reserve match only about two days before its day (0x7e6380). Earlier there is none in the list, so no limit; that is in the head of picker.c and in the note.
- Scottish game of my own, 23 August 2001, Celtic v Hibernian (reserves), `picker_check.py --reserves --limited`: without the change no limit (fails), with it 3 of 3 players over 21 in the best and the most match-fit pick, the best squad
  inside the limit by the check's own search (ok). The save is made on holiday, so the check was run with the steps of "return from holiday" before it.
- Turkey not run: the same check, limit 0.

### Reviewer, 51c1a6e1: Fixed

Read: the search 0x5acbe0 compares its last argument with +0x40 or +0x41 (0x5acdc9, 0x5acdd0); Scotland 0x7f64fb and Turkey 0x902219 as cited. The new question is reached only from the Assistant's button (assistant.c:167) and the test.

Run on this head, with main in it, in a new game of my own (Scotland and Turkey):

| Pick for the reserves, 4-4-2, all three picks, 22 August 2001, every club with a reserve match | Without the limit | With it |
|---|---|---|
| Scotland, at most 3 over 21: Celtic, Dundee, Dundee Utd, Hearts, Hibs, Livingston (18 picks) | 12 refused by the game's own check 0x8cf880 | 0 refused |
| England, at most 3 non-EU players: 79 clubs (237 picks) | 0 refused | 0 refused |
| Scotland's other 29 clubs, no limit (87 picks) | 0 refused | 0 refused |

- No place in an eleven is left empty by the limit. Of three later days tried, two had a few English clubs with a match (none refused) and one had none.
- The author's check on that save, `--reserves --limited`, the same with `--limit 0` (as Turkey's rule), and for the first team: ok.
- No Turkish reserve match came up on those four days, so Turkey's own rule is read, not run.

## A squad that cannot be filled inside the limit

Places stay empty, and the game then says "You have only selected N outfield players. You must select eleven" (0x7273ab), where it said "You have selected N non-EU players" before. The match does not start with a short team.
None of the 413 clubs came to that. In made-up squads it needs fewer than 11 players that the limit lets in, or a limit already used up when every keeper counts.

One thing to know, no finding: the eleven comes first, so when it uses the whole limit and every other keeper counts, the bench has no keeper, also where another eleven would have left room. No real club had this from the limit.

**What can a player no longer see or do after it?** Nothing: a squad over the limit was refused at the match. Best XI and the squad depth are as before. The pick does not say that it left a better player out for the limit.
