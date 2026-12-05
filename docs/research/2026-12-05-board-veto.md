# The board cancelling a transfer: what the game checks, and what DontRejectOffersV2 changes

5 December 2026. Asked by Mike through the orchestrator session after a player's request: "is there a patch to stop the
board refusing deals". The player pointed to Nick's CM0102Patcher, `Misc Patches/DontRejectOffersV2.patch`
(docs/features/patcher/rules-transfers-and-money/README.md). Nothing of the patcher is copied (its repository has no
licence). Every address below is read in the code of cm0102.exe 3.9.68.

**This patch changes a game decision**, unlike the five display patches before it
(`2026-12-03-patch-options.md`, `2026-12-04-jobs-and-chairman-options.md`): with it, deals that the original cancels go
through. So this note stops before the build, as Mike asked for any such patch.

## The patch's byte

File offset 0x4cdc56, 01 -> 00. In the exe that is the immediate of `mov eax, 1` at 0x8cdc55 (bytes b8 01 00 00 00):
the return value of one branch of the function below, 1 (veto) becomes 0 (no veto). The reason code is still written
before it (0x8cdc4f).

## The function: TRANSFER_MANAGER::check_board_veto 0x8cdb80

The function map lists it at 0x8cdb80 with 85 bytes; the code runs from 0x8cdb80 to 0x8cdc7e (ret 0x18 at 0x8cdc3f,
0x8cdc5b, 0x8cdc77, 0x8cdc7e). Arguments (thiscall, `this` unused): offer, buying club, selling club, player, deciding
club, `short *reason_out`.

1. It values the offer, `TRANSFER_OFFER::get_weighted_value` 0x8e7b50 (0x8cdb92), when the offer has no exchange
   player (0x8cdb9b..0x8cdbaa; else the value is 0, 0x8cdbca).
2. It asks `MANAGER_MANAGER::check_board_transfer_veto` 0x696b10 (0x8cdbc3) with the player, the deciding club, that
   value and "deciding club is the buyer" (0x8cdbb4 `sete`).
3. It turns the answer's flags into a reason:
   - bit 0x2000 (0x8cdbcc): reason 0x24 (36), returns 1; it also scales three values of the player's +0x61 record
     (+0x9, +0xb, +0xd) by the double at 0x9689d8 (0x8cdbde..0x8cdc34);
   - bit 0x800 (0x8cdc42): reason **0x17 (23)**, returns 1 at **0x8cdc55**: the patch's branch;
   - bit 0x200 (0x8cdc5e): reason 0x18 (24), returns 1 at 0x8cdc71;
   - else returns 0 (0x8cdc7b).

Its only caller is `TRANSFER_MANAGER::check_offer_restrictions` 0x8cfc90 (0x8cfe06), for an offer of a playing staff
member (`database_is_player_job` 0x53b620 at 0x8cfdad) and not when its skip flag is set (0x8cfd9a); a veto makes it
return 2 (0x8cfe0f), and the offer collapses with the reason.

## What 0x696b10 checks (its code runs to 0x697235, not the 574 bytes the map lists)

- Medical, for the buying club only (is_buying, 0x696b25): when the player has an injury (`Injury::get_player_injury`
  0x62ed70 at 0x696b3a) of more than 20 days (+0x28, 0x696b4b), each of three staff of the club (+0x1cf) may fail him
  on random rolls against their rating (`non_player_attribute_rating` 0x544410, rolls 0x90cfc0): 0x2000 (0x696de2).
  This applies to every club, human or not.
- Then the board, **only for a club a human manages**: `human_manager_is_human_club` 0x600a50 (0x696d9a); for any
  other club, and for a player without a contract or with contract type 1 or 3 (0x696d60..0x696d80), it returns 0
  (0x69722c). A threshold from the club's +0x80 (squared, times 0x968918) is clamped to 150,000..2,000,000
  (0x696daa..0x696df5).
  - Selling (the human's club sells): if the club's squad (`database_count_club_squad` 0x53c590) has fewer than 15
    players (0x696e46) and further club tests hold (+0x53, +0x11c, +0x57): board confidence drops (-1250, -1250,
    -500 at +0x6, +0x14, +0x16 of the club's row of the table at [this], 0x696e4a..0x696e7e) and 0x200 (0x696ea7).
    Else the fee is compared with the asking price (`contract_manager_calc_asking_price` 0x4d1600, 0x696ec5) and the
    player's value (`contract_manager_calc_player_value` 0x4d0c60, 0x696f0d, 0x696f2d): a fee well under them, with
    the size tests at 0x696f46..0x697014, cuts confidence (-1250/-1250/-500 or -500/-500/-250) and returns 0x800
    (0x69707b).
  - Buying (the human's club buys, 0x696e03): a fee above a twelfth-and-a-tenth sum of the club's finances
    (`FinanceTable::get_club_finance` 0x5a0590, 0x598800, 0x945e40, 0x945e80; 0x697087..0x6970ca) gives 0x800
    (0x6970cf) with no confidence change; else a fee far above the player's value (0x4d0c60, by the club's finance
    state 0x5986b0: 0x6970eb..0x6971c1) cuts confidence (-250, -500, -500) and gives 0x800 (0x697220).

## What the player reads (TRANSFER_MANAGER::write_offer_collapsed_news_text 0x8de980)

- 0x24 (0x8debe8): "The X board have cancelled the transfer of P ... after the player failed a medical." (0xa9b3bc,
  0xa9b328)
- **0x17** (0x8dec7a): "The X board have cancelled the transfer of P [from / to Y] because they think the offer is
  unrealistic." (0xa9b25c, 0xa9b1b8, 0xa9b0f0)
- 0x18 (0x8ded68): "The X board have cancelled the transfer of P ... because they think the squad is not large
  enough." (0xa9b020, 0xa9af78, 0xa9aeac)

Players' "the board refused/cancelled the deal" is 0x17: the board of the human's club cancelling a fee it finds too
high (or over its money) when buying, or too low when selling. That is the one the patch removes.

## What the patch does, then

With 0x8cdc55 returning 0, a deal the human's own board finds "unrealistic" goes through. 0x696b10 has already run:
the board's confidence still drops as in the original (the board dislikes the deal but no longer stops it), and the
reason 0x17 is written to `reason_out` but the caller does not act on it. The medical (0x24) and the squad size
(0x18) stay. AI clubs' deals never reach the board part (0x696d9a), so they are not affected.

What this lets a human do that the original does not: buy above the money test of 0x697087 (the club's balance can go
further down) and above the value test, and sell below value. It changes the game's outcome only when such a deal
happens; with the option off the code is the original's.

## Recommendation

- **Reason 23 (0x17) only**, as the patch: it is the one players mean, and the medical and squad size are different
  reasons a human can see coming. Skip the medical: an injured player's failed medical is not "the board".
- Do it our way at 0x8cdc45, not at the return: with the option on, `je 0x8cdc5e` always jumps, so 0x8cdc5e tests 0x200
  (never set together with 0x800: 0x696b10 returns one flag) and returns 0; `reason_out` is then not written. Same
  outcome as the patch, cleaner state.
- An option, off by default, early access first: suggested key `board_allows_offers` ("Board allows any fee",
  note "Bids and sales go through; board confidence still drops"). The settings line should say it changes the game:
  a human's deals the original board would cancel go through.
- Same-save: with the option off (and on, while no such deal happens) the saves must equal normal; a run with a deal
  the board cancels, on and off, differs by design and needs its own check (a saved game with an over-budget bid).

Mike decides whether this rule change comes in, and with which wording.

## Decision and build (5 December 2026)

Mike: "as in the original patch. Same thing". So the option returns 0 at 0x8cdc55, as the patch's byte does, and the
reason 0x17 is still written (0x8cdc4f), not the cleaner jump at 0x8cdc45 suggested above.

- Option `board_allows_any_fee`, a switch, off by default (options.c; settings.txt says that it changes the game).
- tools/recomp/board_veto.py: 0x8cdc55 `mov eax, 1` becomes `eax = rt_board_veto_unrealistic();`
  (src/recomp_rt/win/board_veto.c): 1 with the option off, 0 with it on. Each time the game reaches the branch the log
  says "recomp: board veto, offer unrealistic: stands" or "lifted"; the log writes nothing into the game.
- The game's Options box: a fifth tab, Transfers (the Squads tab was full), placed third so the tab clicks of the
  checks (x 244 and 304, 394, 534 and 584, 664 and 680) still reach Graphics, Squads, Game and Network. Label "Board
  allows any fee", note "Deals go through; board confidence still drops".
- The page: Settings, Patches, a group Transfers with the row (key `board-allows-any-fee`, Club Legends first), the
  three texts in the ten languages; kept with the player (gameoptions.js KEPT_OPTIONS).

## Seen

start.sav (Test Smoke at Arsenal, 14.7.01), tests/smoke/board_veto_run.py: a £5M bid for Lee Shearer of Margate
(valued at 18,000; the board allows up to £3.2M). Margate accept, the contract is agreed, on 16.7.01 the deal can be
completed and Arsenal confirm it. On completion the board checks it:

- off: news "Shearer deal vetoed", the log line once with "stands";
- on: news "Arsenal get Shearer", the log line once with "lifted".

## The game plays the same with the option off

- smoke_run.py --same-save, start.sav: normal, again, off (every option off), board-on, board-off and locks (the
  options of early access locked) give the same save: PASS. In these runs the board never meets an unrealistic deal,
  so the option on changes nothing either.
- --options (the box, now with five tabs): PASS.
- A run with such a deal differs on and off by design (the deal goes through): board_veto_run.py checks it by the log.
- Not run: the match check (--match), which needs prematch.sav; board-on/off are in MATCH_RUNS for it.
