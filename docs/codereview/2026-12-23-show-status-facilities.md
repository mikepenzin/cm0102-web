# Review: claude/show-status-facilities @ 5d47ec1c

Date: 23 December 2026 (UTC).

**Verdict: not yet. One finding, C291 (P3): a youngster the game has just created shows as "an important first team player" at a computer club, a value nobody at the club gave him. The rest holds.**

**Read:** all of the diff. Of the original: the Contract tab 0x87cd90, the assessment 0x83cb40 and its callers (0x83a227, 0x83a730, 0x84ad7a), its day loop 0x5cdcc3, every write of the contract's byte +0x4f, 0x600a50, 0x600c90, 0x8cca10, 0x4cf5a0, 0x4cf720, 0x85e960, 0x7a6f10, 0x461506 to 0x4615d6.

**Run:**
- a count over nine saves of 2002 from four games with different leagues: what the row shows, and what the club says of the same player in the next save of the same game;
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

### The cases asked for

| Case | What shows | Right? |
|---|---|---|
| on loan from a computer club | the lender's status, from its last assessment before the loan (the lender's squad list +0xd7 no longer has him) | yes, but it can be old |
| agreed move | nothing for a 2, else the status from before | yes |
| leaving on a Bosman (+0x49) | the status from before he decided; the assessment passes over him (0x83d26e) | yes, but it can be old |
| new signing, free transfer | the status in the club's own offer | yes |
| new youngster | 2 | **no, C291** |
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
