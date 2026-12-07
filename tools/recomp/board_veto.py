"""The board's "offer unrealistic" veto, lifted with the option board_allows_any_fee (src/recomp_rt/win/board_veto.c).

TRANSFER_MANAGER::check_board_veto 0x8cdb80..0x8cdc7e asks MANAGER_MANAGER::check_board_transfer_veto 0x696b10, which
answers only for a club a human manages (0x600a50 at 0x696d9a). Its flag 0x800 (0x8cdc42) is the board finding the fee
unrealistic: too high or over the club's money when buying (0x6970cf, 0x697220), too low when selling (0x69707b). The
branch writes reason 0x17 (0x8cdc4f) and returns 1 (veto) at 0x8cdc55; the news then says the board cancelled the
transfer because the offer is unrealistic (0x8de980, 0x8dec7a).

As the DontRejectOffersV2 patch of the CM0102 Patcher community (file offset 0x4cdc56, 01 -> 00), with the option on the
return at 0x8cdc55 is 0: the deal goes on. Board confidence has already dropped in 0x696b10, and the reason is written,
as in the patch. The failed medical (0x24) and the squad size (0x18) stay. docs/research/2026-12-05-board-veto.md.

Since 0.8.1 the Bosman Edition lifts the same veto at the same instruction with its rule option fewer_rejections
(rule_transfers.py, a rule of each game). The site is the rule's: its C code calls rt_board_veto_unrealistic, which lifts
the veto when either is on (board_veto.c), so this file adds no instruction of its own.
"""

INSNS = {}
