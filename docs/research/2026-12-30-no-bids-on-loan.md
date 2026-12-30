# No bids for a player who is out on loan: what the original does, and the option `no_bids_on_loan`

30 December 2026. A tester's request: "I think there's a patch for when a player is on loan you can't bid on them."

## Answer

1. **The original has no such rule.** 3.9.68 lets any club, yours or the computer's, buy a player who is out on loan. In a test game
   with every player on loan put on the transfer list, computer clubs made 19 bids for them in 28 days.
2. **The patch the tester means is of other versions of the game** (known from outside as loan protection). The patcher in
   docs/features/patcher/rules-loans/ only takes it out of such an exe. Nothing of it is used here.
3. **The option `no_bids_on_loan` makes the rule**, off by default, with code of our own (section 2).

## 1. The original's code

All read in the disassembly of the clean 3.9.68.

- `TRANSFER_MANAGER::can_club_bid_for_player` 0x8ce990 (player, club, short *reason, ignore open offers) answers 1 or 0 with a
  reason. It asks about North American rules (0x27), an agreed contract (0x21), a part exchange (7), the list at +0x92c (1), a deal
  about to be completed (0x12, 0x20) and the Basque and foreign rules (0x19, 0x28, 0x1a). It does not ask about a loan.
- People reach it from a profile (Approach To Sign 0x8891fd, Approach To Buy 0x889284, Offer Trial 0x88931a, Approach To Loan
  0x8893cb). A no opens the dialog 0x8f0e40. The comparison screen's input 0x889c30 has a copy of that code (0x88a9ec, 0x88aa73,
  0x88aaf7, 0x88ab7c), but no button of the screen leads to it: played, it has none for a transfer.
- Computer clubs reach it when they fill a shortlist (0x840601, 0x842fed), ask if they want a player (0x843956) and bid (0x84a31f in
  `make_club_bids` 0x84a020). There a no with the reason 9 is passed over (0x84a328). The papers' rumours ask it at 0x754baa. Two more look for a club for
  a regenerated player (0x7ad1b4, 0x7ad694); a player with a loan contract is not regenerated (0x7a5ac6).
- `get_loan_contract` 0x4cf6d0: the row at +4 of the 79 bytes a person has at [0xae2d0c], -1 when he is not on loan.
- A loan of a player on loan is refused already: `can_loan_player` 0x8d0040 at 0x8d00de, and the profile leaves Approach To Loan
  out (0x872804). Offer Trial is for a player with no club only (0x8724a7).
- `build_bid` 0x8e5d60 makes a bid with money, or an offer of a contract (+0x2f = 1) when `is_compensation_deal` 0x84b6f0 says so:
  the contract is in its last months in a country with free transfers (`get_expiry_band` 0x867d30, 0x8d0a70), or it is not protected
  (0x868210) and compensation is enough.
- The bid screen 0x8e9350 opens from Approach To Buy after 0x8ce990, but from the news (Respond to a
  counter-offer 0x8f18d5, Re-Negotiate 0x8f1c04) and the
  profile's item for a bid already made (0x88918e) without it.

## 2. The option

`src/recomp_rt/win/loan_bids.c`, with one instruction in `tools/recomp/loan_bids.py`. Three functions are wrapped, and the original's
code runs first in each, so its own refusals stay as they are.

- 0x8ce990: a yes becomes a no while the player has a loan contract, with a reason of ours (0x60).
- 0x8e5d60, for a computer club's bid only (return address 0x84a713): an offer that is a bid with money is not made.
- 0x8e9350: the bid screen does not open for a new bid; the refusal opens in its place.
- The refusal is the original's dialog ("Bid for Webber cancelled") with the original's own sentence 0xa179c8, "Danny Webber is
  currently on loan to Watford.", used at 0x726816 before. The game has it in its languages, so there is no new text in the game.

What was decided:

| Case | With the option on | Why |
|---|---|---|
| Approach To Buy | Stays in the menu and says why not | As the original does for its other refusals |
| The club that has him on loan | May not bid either | The rule is the same for every club |
| A contract that is not protected (compensation) | Refused | It would take him from the loan as a bid does |
| A free transfer at the end of his contract | Allowed, as in the original | Else he could not find a club |
| A bid made before the loan | Goes on: the club answers it, and it can be changed | It was allowed when it was made |
| A deal agreed before the loan | Goes on | The same |
| A release clause | Gives no way round | It sets a fee; it is still a bid |
| A part exchange | Nothing changes | The original leaves a player with a loan contract out of one already (0x47ebcc for yours, 0x8c8c22 for a computer club's), option on or off. One thing is new: a player who goes on loan while already part of an open bid is not wanted any more (0x8c843b, 0x843956) |
| The loan ends early | Bids are allowed at once | The loan contract is gone |

**When it can be changed: at any time.** It is a plain switch in settings.txt, read each time the game asks. Nothing goes into the save: no
list, no mark and no reason. A save made with it on goes on with it off. In an online game the host runs the game, so the host's
setting holds for everybody.

**Off** the three functions return what the original's code gave them.

A computer club can keep a player on loan on its shortlist from before the option was switched on. It makes no bid for him until the loan ends.

Re-Negotiate is on the news of a bid that a nation's rules have put on hold (`post_offer_on_hold_news` 0x8e1150), only while that bid
is open (state 1, 0x783eaf). It gives 0x8e9350 the open bid, as Respond does, so it goes on with the option on.

## 3. Checks

`tests/smoke/no_bids_on_loan_run.py`, games from start.sav. It reads the new offers from the log of `RECOMP_TRANSFER_LOG=1`, which
has a line for them since this change (`transfer_log.c`). Its first lines say what each game plays: a bid refused and made, a loan at
its end, a recall, a release fee, a bid raised, a deal completed from before, computer clubs for 28 days. `--online` adds two network
games (the host's setting decides, whatever the guest's is), `--years` a contract that is not protected any more.

Played once besides: two years on holiday with the option on. Computer clubs made 17 new offers for players on loan, every one a contract
for the end of a contract, none with money.

Read, not played: Re-Negotiate (no bid was put on hold), and a part exchange with players to choose from (Milan, Inter, Liverpool, América
and Margate were "not interested in a part-exchange deal", so the list stayed empty).
