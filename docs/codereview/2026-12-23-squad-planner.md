# Review: claude/squad-planner @ dc57992d

23 December 2026 (UTC), by the second reviewer. The difference to claude/hub-state bcc7d29f, on which it stands.

**Verdict:** at e0c2fcbe C336 is Fixed and CI is green: ready to merge after claude/hub-state. At dc57992d: not yet, C336 (P2).

**Read:** the whole diff, and the original's code at the addresses that decide what is shown: the club a loan writes back (0x4d0ab5 to 0x4d0ad3), the reserves flag (0x4d0391 to 0x4d03d9, 0x4d0ae3), injured or back in training (0x62c49c to 0x62c506), a ban to come, by days and by matches (0x7e8696 to 0x7e88a3). They say what the research note says.

**Run here:** planner, review, early and app-size checks: all ok (planner and app-size on a45de279, the same code). planner, unavailable, features and i18n unit tests: 40 pass. And my own runs:

- Three real saves (17.6 to 18.6 MB, July 2001), the squads of about 716 clubs in each: every player of a club is there once, each under one best position, loans both ways with club and end, no contract with a strange date.
- The tab in the browser on a real career (Arsenal): there in 0.23 s; at 320 px nothing is wider than the window; a change of ability not saved yet shows; opened and closed, nothing counts as changed; after Close the save is out of memory, also when closed while it reads.

**Not run:** page-check, an old browser, a real phone, Safari; a career some seasons on.

## C336: most clubs are told that they have no defensive midfielder, and Vieira is one who "can cover"

- Where: web/planner.js, `placesOf` (the order of equal ratings) and `plan` (the gap `cover`).
- What goes wrong: the game's data gives a player 20 at several positions. Between equal ratings the better side decides, and `dm` and `st` have no side, so theirs counts as 0 and they lose every tie; the order in `TIES` (the middle of the pitch before the sides) is not reached for them. Hamann, Vieira, Di Biagio and Cristiano Zanetti (DM 20, M 20, centre 20) all stand under Central midfielders. In a real save, of 345 players whose highest rating is DM, alone or with others, 65 stand there. The tab then says "Defensive midfielders: nobody first; Patrick Vieira and 4 others can cover". Of the 116 clubs with 24 players or more, 77 get that line, and 47 and 45 get it for the left and right midfielders.
- Severity: P2. The gaps are what the tab is for, and at most clubs the first one named is not one.
- How sure: run, on t0's start.sav.
- Fix: a tie is not a gap. `cover` only when nobody there has the position as one of his best (`rating` equal to `places[0].rating`): "nobody first" goes from 245 lines to 22 over those 116 clubs (dm 6, am 12, lm 2, rm 1, rb 1). And for `dm` and `st` take the side they are played on, the centre, so that `TIES` decides: then Vieira stands under Defensive midfielders. A test with DM 20, M 20, C 20.

### Fix agent answer

Fixed in 42ae1f16 (claude/squad-planner), tests first: three failed before the fix.

- `placesOf`: dm, st and a sweeper take the centre as their side, so `TIES` decides. Vieira, Hamann and Cristiano Zanetti now
  stand under Defensive midfielders. In my July 2001 save 433 of the 679 players with DM as their highest rating stand there.
- `cover` only when nobody here plays there as well as in his best place. One difference from the proposal: where a position has a
  side, the side must be equal too, not only the rating. By the rating alone, M 20, centre 20, left 16 would fill the left of midfield,
  and the 16 is why he is only cover there.
- Clubs with 24 players or more: "nobody first" goes from 304 lines to 81 (193 clubs, July 2001) and from 604 to 79 (272 clubs, February
  2002). By the rating alone they would be 50 and 52.
- The position's own section agrees with the gap: "Nobody plays here first" stands there only when it is so.
- An older test had AM L before the attacker for AM 20, F 20, centre 20, left 20. He is equal in all, so it is now the middle before
  the sides, as `TIES` says.
- Tests: `planner.test.js` (DM 20, M 20, C 20; a place as good as the best; a tie is not a gap), `hub-planner.spec.ts` (the section and
  the gap line).

### Reviewer verdict (23 December 2026): Fixed (42ae1f16)

Run on the same save and the same 116 clubs: "nobody first" goes from 245 lines to 42 (dm from 77 to 6, lm from 47 to 6, rm from 45 to 4). Arsenal has no gap now, and Vieira stands under Defensive midfielders. That the side must be equal too is the better rule: a left side of 16 beside a centre of 20 is cover. Merged with claude/injuries-bans-board 8d93f055 (no conflict): planner, unavailable and app-size checks all ok, 34 unit tests pass.

### Reviewer verdict (23 December 2026): Fixed (e0c2fcbe)

The rule that from 18 a player plays well at a place, the side too. Run on two new games and on the first one played on to August 2002 (116, 116 and 118 clubs with 24 players or more), with the rule written a second time by me from the players' ratings: "nobody first" goes from 42, 43 and 33 lines to 35, 35 and 25, and none is left where one of the first team has 18 or more there. At 42ae1f16 there were 7, 8 and 8 such lines, for example Sheffield Wednesday's defensive midfield with Steven Haslam at 18. No other kind of gap changes, but for one "only one" more in each new game. The 10 unit tests of the planner pass.

## Small points (no answer needed)

- The number beside a position's name counts those out on loan too ("Right backs 2": one of them plays at Beveren).
- web/usage.js counts the uses of the Scout by its tab; the Planner has no such line. If the owner wants to know who uses it, it is one row.

## What can a player no longer see or do after it?

Nothing. A sixth tab stands between Scout and Staff; on a phone the row scrolls. The planner shows the current ability, which the Players list shows to everyone today, no potential and no hidden attribute. With Show attributes as: Hidden the number is away and the order is by name.

## The old code beside the new

It writes nothing: no save, no setting, nothing on the server.
