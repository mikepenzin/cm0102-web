# Review: claude/show-status-facilities @ 5d47ec1c, second look @ 561053b8

Date: 23 December 2026 (UTC).

**Verdict (second look, 561053b8): ready to merge. C291 is Fixed.**

First look (5d47ec1c): **not yet. One finding, C291 (P3): a youngster the game has just created shows as "an important first team player" at a computer club, a value nobody at the club gave him. The rest holds.**

**Read:** all of the diff. Of the original: the Contract tab 0x87cd90, the assessment 0x83cb40 and its callers (0x83a227, 0x83a730, 0x84ad7a), its day loop 0x5cdcc3, every write of the contract's byte +0x4f, 0x600a50, 0x600c90, 0x8cca10, 0x4cf5a0, 0x4cf720, 0x85e960, 0x7a6f10, 0x461506 to 0x4615d6.

**Run:**
- a count over nine saves of 2002 from three games with different leagues: what the row shows, and what the club says of the same player in the next save of the same game;
- the game itself on a save of 29 March 2002: Robbie Carroll of Manchester United (C291);
- the author's `squad_facilities_run.py --languages`: ten languages, classic and widescreen, all with room;
- `guest_profile_run.py --host-squad` (a host and three joiners): PASS; with both options on at the host, a guest gets the original's Contract tab and General Info;
- `extras_test` passes. CI is green on 5d47ec1c.

**Not run:** the same-save set and the search check (the author reports PASS), `squad-facilities-check.mjs` in the browser.

## C291: a new youngster of a computer club shows as an important first team player

**Where:** `src/recomp_rt/win/squad_facilities.h`, `squad_status_says`; `any_squad_status.c`, the comment on the 2 of every contract.

**What goes wrong:** the branch hides the 2 that every contract starts with (0x85e9c1) for clubs never assessed and for players with an agreed move. A third group has it too. When the game creates a youngster during the season, `player_regen_sign_for_club` 0x7a6f10 gives him a contract that starts with 2. For a human's club it corrects that to 6, Decent Young, at once (0x7a7084 to 0x7a70b3). For a computer club it does not (the jump at 0x7a708e). His 2 stays until the club's next assessment, which comes some 30 to 100 days after the last one (0x5cdcee to 0x5cdd10).

**Run:** the save of 29 March 2002, both options on, Find, Player, Carroll, Robbie Carroll (Man Utd), Contract. He is 16, joined on 24 March 2002 for £425 a week, has no appearances, and the row says "This player is an important first team player". In the save of 28 May of the same game his club has assessed him: Decent Young.

How many, in that save: 204 players born in 1983 or later joined an assessed club after its last assessment, and 150 of them have a 2; 16 of the 150 are at clubs of reputation 5000 or more. In the other eight saves the number with a 2 is 1 to 38.

What the club says of a player with a 2 at its next assessment (players still at the same club):

| Saves | Young, joined since the last assessment | Everyone else |
|---|---|---|
| March to July 2002 | 53 of 150 become 6 or 7 (35%) | 2 to 4% |
| August to October 2002 (another game) | 16 of 32 (50%) | 2% |

Older new signings are fine: 2 to 4% become 6 or 7, as for everyone. Their status comes from the offer that the club made.

**Severity:** P3. Wrong information about a player, for some weeks, most of all after the intake of late March. Nothing in the game changes.

**How sure:** certain.

**Fix:** show no row for a 2 when the contract began (+0x25) after the club's last assessment. The club's entry has the days since then in byte +8 (0x5cdcce; set to 0 at 0x83cbc4). Two things to know: that byte is also set to 0 when a small club is passed over (0x83cc68 to 0x83ccc5), and it stops at 200. An older new signing with a 2 would lose the row too, unless the rule asks for his age as well: the assessment itself treats players under 20 apart (0x83d28d).

### Fix agent answer

Taken, with another rule than the suggested one: **no row for a 2 while the player still has the contract he was created with.** Any other status in it shows.

- **Known by:** that contract runs to the same day a year later (0x85eda4 to 0x85edd3; `created_contract` in `squad_facilities.h`). In one game saved after 200, 262, 275, 300 and 330 days it names exactly the players whose record was used again for a new one, 173 of them at most.
- **Why not his age:** created players are 15 to 27. Of 166 created between 200 and 262 days, 74 were 20 or older.
- **Why not the days in byte +8:** transfers also set it to 100 (0x842b94, 0x84418d, 0x8ca0ce), and a player on loan while his club looks is passed over. Once he is back nothing in the save tells it: the loan keeps his joining date (0x4d0424 to 0x4d0434). So there is no sure sign that he was assessed.
- **What it hides:** at most 109 of about 2,000 players with a 2 at assessed clubs, just after the intake. After 330 days it hides 84, and at least 33 of those are real, assessed 2s. They get the row with their next contract. The table is in `docs/research/2026-12-23-squad-status-and-facilities.md`.
- **What is left:** a new contract at the same club takes the old status over (0x85fe14, 0x849fa4), and shows, as the club's own offer. A small club that is always passed over can offer the first 2 that way: at most 40 players after 640 days.

**Tests:** `squad_facilities_run.py` has a new line, "a player just created", with a created player's contract in a copy of start.sav. It failed on 5d47ec1c (the row showed) and passes now, with all its other lines. `extras_test` checks the contract test. Also seen in the real game of 262 days: two created players (15 and 25) have no row, an older one with a 2 keeps his.

The small point on loans is taken too: the facts file now says what the lender thought when it last had him.

### Reviewer verdict (23 December 2026): Fixed (561053b8)

**The rule is right.** In the original's code the first contract ends on the same day a year later (0x85eda4 to 0x85edd3). Counted on my own nine saves of three games, which the author did not have:

- 29 March 2002: of 150 young newcomers with a 2, one still shows (he had signed a new contract). All 53 whom their club later judged 6 or 7 are hidden.
- Of the players with a 2 who still show, 1 to 5% become 6 or 7 at the next assessment, new or old, as for any player.
- No hidden player had signed a later contract: his own end date (staff +0x46) differs from the contract's for all of them.

**It hides real 2s too:** 3 to 211 players a save, of 3,483 to 4,692 with a 2. In August 2002 (the second game) 194, of whom 127 joined before their club's last assessment. Accepted: no row is not a wrong row, and nothing in the save tells the real ones apart.

**The gap that is left, accepted:** a new contract at the same club takes the old 2 over (0x85fe14, 0x849f93 to 0x849faa). In October 2002, 18 of 4,414 players with a 2 are such: they were hidden in August and signed 33 days before the save. Nearly all are at very small clubs. That status stands in a contract that the club offered.

**Run on 561053b8:** Robbie Carroll's Contract tab has no row now; `squad_facilities_run.py` all ok, with the new line and the three pairs of equal saves; `extras` and `options` pass. Not run again: the ten languages and the guest check (their code did not change).

### The cases asked for

| Case | What shows | Right? |
|---|---|---|
| on loan from a computer club | the lender's status, from its last assessment before the loan (the lender's squad list +0xd7 no longer has him) | yes, but it can be old |
| agreed move | nothing for a 2, else the status from before | yes |
| leaving on a Bosman (+0x49) | the status from before he decided; the assessment passes over him (0x83d26e) | yes, but it can be old |
| new signing, free transfer | the status in the club's own offer | yes |
| new youngster | 2 (561053b8: nothing for a 2) | **no, C291** (561053b8: yes) |
| reserve or B club of a human's club | nothing (0x600a50 asks the parent club) | yes |
| club of a league that was not chosen | nothing until its first assessment, then its status | yes |
| club of another human manager, also on holiday | nothing | yes |

Reading writes nothing: 0x600a50 has no write, and the only one in 0x8cca10 goes through a pointer that the option passes as 0 (0x8ccb00). Neither calls an assessment.

## Small points (no answer needed)

- The facts file says of a loan "the row says what the lender thinks of him". It is what the lender thought when it last had him in its squad.
- By reading only: a manager who leaves a club leaves his own choices in the contracts. They show as the club's view until its next assessment.
- Online, the host sees statuses and facility numbers that guests do not, and the number also shows for a guest's club (`rt_facilities_number` does not ask whose club it is). The options say "on the host's own screens only". Whether one player may have that is the owner's choice.

## What can a player no longer see or do after it?

Nothing. Both options are off by default, and off draws the original's screens.
