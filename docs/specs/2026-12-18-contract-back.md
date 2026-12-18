# Contract Back (option `contract_back`)

A player's request, the owner's yes (orchestrator, 18 December 2026): "After you offer a player a contract on the Offer
Contract screen, you should be able to go back and change the offer, instead of only withdrawing it."

Early access: `web/features.js` key `contract-back`, Club Legends first. Branch `claude/contract-back`.

## A patch of the PC community?

None by this name. The CM0102Patcher's notes (`docs/features/patcher/`, `docs/research/2026-12-05-more-patch-candidates.md`)
and a web search find no "Contract Back" patch. The nearest is fairedinkum's AllowInstantSquadStatusBiddingReset (2 bytes
at 0x4dd265 and 0x4dda31): it lifts the wait after a refused squad status, a different thing
(`docs/features/ideas/squad-status-at-once`). So the rule here is the original's own: what the original already lets a
manager do with his own player's contract, it lets him do with a player he is buying. Nothing goes beyond that.

## What the original does today

Read in `cm0102.exe` 3.9.68 (the clean file, SHA-256 0c78e7da…ff86) and seen in the running game (start.sav, Linux
build of main cb3d4db, `tests/smoke/contract_back_run.py`).

**Own player (a new contract).** Henry's Action menu, Offer New Contract, Offer, Yes. Open Offer New Contract again: the
Offer Contract screen comes back with the offer filled in and three buttons, Back, Cancel and Offer. The manager can
change the terms and offer again. So the original already has "go back and change" for a renewal.

**A player being bought.** Shearer of Margate: Approach To Buy, Margate accept, Offer Contract (from the news or the
Action menu), Offer, Yes. From then on the news item has no button ("Arsenal have offered a contract.") and Shearer's
Action menu has **Withdraw Transfer Bid** and no Offer Contract. That is the player's complaint: the only thing left is
to withdraw.

## The code

Screens (`contract_screens.cpp`):

- `contract_screens_offer_contract_to_staff` 0x4dd0f0 (Staff*, TRANSFER_OFFER** or null, open, force role screen): the
  squad status and job; the talks record of a refused squad status (`find_talks_record` 0x4ca2a0 at 0x4dd258, the date
  test 0x4a7f20 at 0x4dd282) can send the manager to Set Role At Club first. Then the Offer Contract screen:
  `open_offer_contract_screen` 0x4de1f0 or, with a transfer offer, `open_offer_contract_screen_for_transfer` 0x4de5d0.
- The builder 0x4deac0: on its first build (screen param 2, the player's demand, still 0) it fills the manager's draft
  (`HUMAN_MANAGER::get_contract_offer` 0x5fd930) from his **pending offer** when there is one:
  `CONTRACT_MANAGER::find_contract_offer` 0x4cc9e0 (staff id, club id) at 0x4ded0f, the copy at 0x4ded33..0x4dee41.
  Buttons: with a transfer offer (screen param 3) Back 0x1b, Cancel 2, Offer 1 (0x4dfe42..0x4dff3a); without one, Back,
  Cancel, Offer when the pending offer's state (+0x50) is neither 1 nor 4 (0x4dff53..0x4e0065), else Cancel (0x1b) and
  Offer.
- The handler 0x4e01e0: Back 0x1b clears the draft and returns -10 (0x4e04b8..0x4e04dd), the pending offer stays as it
  was. Cancel 2 withdraws (the confirm dialog with its withdraw flag, 0x4e046e; with a transfer offer the bid dialog
  0x8ef1e0 at 0x4e044d). Offer 1 checks the transfer offer (club +0x24, state +0x2c not 2 or 3, else the offer changed
  screen 0x8f2470 at 0x4e0610) and opens the confirm dialog 0x4e4730 (call 0x4e0640).
- The confirm dialog: builder 0x4e4820 ("Offer contract to …?", or "Withdraw the contract offer to …?" with the flag at
  0x4e4b9c), handler 0x4e4ea0. Yes (0x14) withdraws with `remove_contract_offer` 0x4cca70 (call 0x4e4fa4), or adds the
  offer: `CONTRACT_MANAGER::add_contract_offer` 0x4cc490 (call 0x4e52cd, schedule decision 1), then the draft is
  cleared and it returns -10.

The data (`contract_manager.cpp`):

- `add_contract_offer` 0x4cc490 walks the offer list (+0x34, next 0x68d1b0) for the same staff and club (0x4cc531,
  0x4cc535). Found: it **replaces the terms** (0x4cc5f6..0x4cc6f9), sets the state +0x50 to 2 (0x4cc707), the date +0x51,
  the transfer slot and value (+0x59, +0x5d, +0x61). Not found: a new entry, and the staff's count of offers (byte +8 of his 0x4f-byte row in the table at
  [0xae2d0c]) +1 (0x4cc787..0x4cc7a1). Then, with a transfer slot, `TRANSFER_MANAGER::note_terms_offered_to_main_player` 0x8c1f80 (0x4cc7c4):
  the bid's state 5 or 7 becomes 7 (6 becomes 8, 0x8c2040..0x8c204a). Last, `schedule_offer_decision` 0x4cd230
  (0x4cc7e9).
- `schedule_offer_decision` 0x4cd230: takes out the staff's answer date (type 3) of the next 14 days (0x4cd2b1..
  0x4cd2c8) and sets a new one 1 to 5 days ahead (random 0..4 at 0x4cd310, `Date::add_days` 0x4cd324).

What blocks the bought player: the profile builder `staff_screens_build_profile_screen` 0x870700. For the human's own
bid for the player (the slot at [esp+0x70], 0x872165) it adds **Offer Contract** (item 0xc, the slot as its data,
0x872197..0x872279) only while the bid's state is 5, accepted (`cmp byte [ecx+0x2c], 5` at 0x872173, `jne 0x87227e` at
0x872177), and no future transfer is agreed (`get_future_transfer` 0x8cca10 at 0x87218a). The contract offer moves the
bid to 7, so the item is gone. The handler `staff_screens_handle_profile_action` 0x888260 answers item 0xc with
0x4dd0f0 (staff, slot, 1, 0) at 0x889077.

## The answer, the counters and the reactions

A revised offer goes through the same code as the first one, and as a renewal's second offer in the original:

- **The player's answer.** `schedule_offer_decision` draws a new answer day, 1 to 5 days ahead, at each offer. That is
  the original's rule for any offer, a renewal's revision included. The answer itself is made on that day from the
  terms then pending; a revision replaces the terms, it does not add an answer.
- **No second offer.** `add_contract_offer` finds the pending offer for the same player and club and updates it: the
  staff's count of offers (0x4cc79f) does not grow, the offer list holds one entry.
- **The bid.** 7 stays 7 (0x8c1f80). The fee, the selling club's acceptance and the bid's own dates are not touched. The
  Offer button still sends the manager to the offer changed screen when the bid has since gone (0x4e05fc..0x4e0624).
- **The squad status.** The way in is 0x4dd0f0, so a squad status the player refused still sends the manager to Set
  Role At Club, with the original's wait (the talks record).
- **No revision after the answer.** The item comes back only while the player's answer is still to come: the bid is in
  state 7 and the offer that `find_contract_offer` gives for the player and the human's club is in neither state 1 nor 4
  (the original's own test for its Cancel button, 0x4dff60..0x4dff6d). An accepted deal has a future transfer
  (0x8cca10), and the item stays away.
- **Agents.** The game has none in contract talks.

So the option lets a manager do for a player he is buying exactly what the original lets him do for his own player.

## The change (the smallest)

`tools/recomp/contract_back.py`, one instruction: `jne 0x87227e` at 0x872177 becomes "not state 5 and not
`rt_contract_back(offer)`". `src/recomp_rt/win/contract_back.c`: `rt_contract_back` gives 1 only with the option on,
the bid in state 7, and the pending offer above for the bid's player (+0xc) and the club of the human manager now
playing (screen manager slot +0x39, as the builder reads it at 0x4dec30). With the option off it reads nothing and
returns 0 at once: the game is the original's, byte for byte.

The rest is the original's: the same Offer Contract item opens the same screens, with the offer filled in and Back,
Cancel and Offer. Back leaves the offer as it was; Cancel does what it does today (the bid dialog 0x8ef1e0 with action 2); Offer
updates the offer.

Not changed: the news item (one way in is enough: the Action menu is where the manager looks for the player); the
Compare screen.

## The option

- settings.txt: `contract_back = off` (default) or `on`. The Transfers tab of the options box, "Contract back".
- The page: Settings, Options, Patches group (beside Board allows any fee), Club Legends first.

## Checks

- `tests/options`: the default and the line with its comment.
- `tests/smoke/contract_back_run.py`: start.sav, the Shearer bid of `board_veto_run.py`, the contract (£4,011 a week),
  then his Action menu. Off: Withdraw Transfer Bid only, and nothing logged (the hook reads nothing). On: Offer Contract;
  it opens the screen with the offer filled in; + on the wage three times (£4,300), Offer, Yes; Offer Contract again
  shows £4,300; the log line of each menu gives the pending wage and the number of offers for him (4011, then 4300; one
  offer). Back leaves it; two days later "Shearer set for Arsenal", and his menu has no Offer Contract any more. The
  check fails on main (no Offer Contract) and passes on the branch.
- Same save: `contract-on` and `contract-off` in `SAME_SAVE_RUNS` and `MATCH_RUNS`, `contract_back` in the `off` run and
  in `PATCH_OPTIONS` (the `locks` run).

## A real run (option on)

Linux build of the branch, start.sav, `CONTRACT_BACK_KEEP=<folder> python3 tests/smoke/contract_back_run.py`:

1. Off, after the contract offer: ![](2026-12-18-contract-back/1-off-menu.png)
2. On, the same moment: ![](2026-12-18-contract-back/2-on-menu.png)
3. Offer Contract opens with the offer filled in (£4,000 shown for £4,011): ![](2026-12-18-contract-back/3-on-open.png)
4. After + three times, Offer, Yes, and Offer Contract again: ![](2026-12-18-contract-back/5-on-reopened.png)
5. His answer, two days later: ![](2026-12-18-contract-back/6-on-answer.png)
6. His menu after the answer, as the original: ![](2026-12-18-contract-back/7-on-after-answer.png)

Nothing a player has today goes: the option is off by default, and on it only adds a menu item.
