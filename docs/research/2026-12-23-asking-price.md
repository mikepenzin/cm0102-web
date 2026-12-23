# A player upset about his asking price: when the original does it, and the option `no_price_complaints`

23 December 2026. A player of the site asked, through the owner: "There's a patch I think to stop players getting unhappy when
raising their transfer value, could you add it? Or check if there's one." No patch of the CM0102 Patcher does this, under
any name (`docs/features/patcher/`, every folder read again), so this is an option of our own.

Every address is read in the code of cm0102.exe 3.9.68. Fields: the asking price is staff +0x52; the contract has the
happiness at +0x44 (signed byte), the grievances at +0x45 and "Club Unhappiness" at +0x40
(`2026-11-26-condition-retirement-fields.md`).

## Setting the price upsets nobody at once

The Set button of Set Transfer Status calls `TRANSFER_MANAGER::set_player_squad_status` 0x8ce0e0 (0x8f7fbc). It writes the
price (0x8ce1e9) and nothing else about it. The happiness it changes (+0x3d, +0x44) is for the squad status and for the
transfer list. There is no news and no talk about the price.

## The price is judged later, in the daily look at each player

`game_daily_staff_update` 0x5ce2d0, the block 0x5d0e27..0x5d10df. A player of a reputation of 0x128e (4,750) or more is looked at
every day, many others every 7th day (0x5ce47b..0x5ce496). A player injured for more than 30 days is passed over (0x5cfa85).

**Only an unsettled player judges it**: he wants to leave (0x866f60), or his happiness is below -25 (0x5d0e32), or he
complains about the price already (0x5d0e3f). A content player accepts any price.

**The most he accepts** starts from his value (0x4d0c60):

| Value | Before the factor |
|---|---|
| below 500,000 | 4 times the value |
| below 2.5M | 2M and 2 times the part above 500,000 |
| 2.5M and more | 6M and 1.25 times the part above 2.5M |

times a factor from a score of the player:

| Score | above 10 | 9, 10 | 6 to 8 | 4, 5 | 2, 3 | 1 | 0 | -1, -2 | below -2 |
|---|---|---|---|---|---|---|---|---|---|
| Factor | 0.9 | 0.95 | 1 | 1.1 | 1.25 | 1.5 | 1.75 | 2 | 2.5 |

The score: any grievance +5, and +5 more for "wants to move to a bigger club" or "wants a new challenge" (0x101); ambition 20 +2,
16 to 19 +1; loyalty 1 +3, 2 to 4 +1, 16 to 19 -1, 20 -3; the club among his favourites -2, among those he dislikes +2; younger
than 20 -4, than 23 -2. At a club of a reputation above 5,750, with +0x3d above 0, the most he accepts is 1.05 to 1.2 times
higher by his squad status (0x5d0fd2..0x5d107b).

At Arsenal on 14.7.01 the limit was between 2.2 times the value (Henry, worth 14.5M) and 8.5 times (Tavlaridis, worth 1.2M), with no
grievance: a cheap, young or loyal player bears more, a dear or ambitious one less, and a grievance lowers it further. Refused bids count only through the grievance they leave.

**He gets upset** when the price is above 250,000 (0x5d10b7) and above that limit (0x5d10be), by a chance of 1 in temperament + 5 each
time he is looked at (0x5d10ca): set_flags(8) 0x867560 at 0x5d10da. **He stops** when the price is under the limit again,
unless a draw against his professionalism gives 0 (0x5d109b..0x5d10b0). No other code sets or clears that flag.

## What follows

- His Transfer tab, Future: "Thinks the clubs valuation of him is unrealistic", or "Is outraged / disappointed / upset by the clubs
  unrealistic valuation of him", "Feels pressured by the clubs high valuation of him" (0x8807d1..0x880891). The squad list marks
  him as unhappy (0x4850ed).
- set_flags itself makes a transfer request when he wants to leave and nothing stands against it (0x867637..0x8676bf). The news of the
  request never names the price (0x4d8990).
- The asking price the game itself reckons for him is 5% lower (0x4d3f38, in the code from 0x4d2070 on), and the flag is one of the
  tests in the review of a bid (0x8c0c55, `review_ai_club_bid`).

Not the same, and left alone: "Feels the manager is obstructing any chance of his leaving the club" (grievance 0x800000,
`review_ai_club_bid` 0x8c0e4c), when a buyer walks away from the fee you ask in the talks.

## Which clubs

A computer's club has its players' prices put back to the value (`CONTRACT_MANAGER::daily_update` 0x4c8030), so in practice only a
human's players complain. A holiday puts a human's prices back too (0x84ae1d, `rebuild_club_shortlist` from the menu, 0x762513),
unless "Reject all offers below asking price" is on for it.

## Proof in a game

start.sav (Arsenal, 14.7.01), the original's code, 21 days of holiday with that setting on, the 26 players of a reputation of 4,750 or
more made unsettled in the save (happiness -100). How many were upset at the end, by the price as a multiple of the value:

| Price | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| Upset | 0 | 0 | 0 | 1 | 4 | 9 | 11 | 9 | 9 |

Every one of them had a price above the limit reckoned from the tables above. One (Pascal Cygan at 4 times) had first got a grievance,
which lowers his limit. With the same players content (happiness 0) nobody was upset at 10 times.

On the real screens: Igors Stepanovs, valued at 1.3M and unsettled, at 2.5M says nothing; at 10M his Transfer tab has "Thinks the clubs
valuation of him is unrealistic" on 7.8.01, and with the option on it has not, while his other two complaints stay.

## The option

`no_price_complaints`, off by default (`src/recomp_rt/win/price_complaints.c`, `tools/recomp/price_complaints.py`), for the players of a
club a human manages, on holiday or not (0x600a50 with ignore_holiday 1, as 0x4c7f82 asks):

- 0x5d10d4: the flag is not set. The draw before it is still made.
- 0x5d108e: a player who has the flag loses it the next time he is looked at (an injured one when he is nearly fit).

It is a plain switch, read when it acts, so it works in a running game at once. It changes the game's decisions, so in an online game
the host's setting holds for every manager: the host's program runs the game. A transfer request already made is not taken back. Off,
both jumps are the original's.

Check: `tests/smoke/price_complaints_run.py`.
