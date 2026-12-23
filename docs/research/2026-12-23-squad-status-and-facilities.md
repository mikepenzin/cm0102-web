# The squad status of every player, and the training facilities as a number

23 December 2026. Addresses are of cm0102.exe 3.9.68, read in the disassembly; function names are hints
(docs/research/function-map/). Two options, both off by default: `any_squad_status` (src/recomp_rt/win/any_squad_status.c) and
`facilities_number` (src/recomp_rt/win/facilities_number.c). Neither is in the patchers of docs/features/patcher.

## Squad status on the Contract tab

- The Contract tab is drawn at 0x87cd90, its row "Squad Status" at 0x87d382 to 0x87d470. The original hides it on purpose for
  a player of another club: 0x87d333 asks 0x600c90 (does the human in front of the screen manage this club), 0x87d33d jumps
  over the row. It is also not there for staff who do not play (0x87d351), on a trial (contract type 5, 0x87d37c), or without
  a contract (0x87d2f9). Your own player gets a button (0x87d442); the code for a plain text is there too (0x87d46b).
- The value is the high nibble of the contract's byte +0x4f, 1 to 7: names at 0x867ef0, sentences at 0x84b330, both
  in the game's own ten languages. 0 is no status.

**Computer clubs do set it.** `assess_club_squad` 0x83cb40 sorts the squad: Decent Young or Not Needed first
(0x83d28a to 0x83d2cc), then 1 to 5 by how the club sees each player. It runs for every club at the start of a game (0x83a227)
and in the day loop (0x5cdd15, 0x83a730). It leaves a human's club at 0 (0x83d2c4).

**Where it is not a judgement.** Every contract starts with 2, First Team (0x85e9c1). Small clubs (reputation under 4000) in
leagues that are not running are passed over most times (0x83cc68 to 0x83ccc5). The game marks a club that was assessed:
the first slot of its shortlist, byte +0x23, is 0xff until then (0x83b082; asked at 0x83cbb4, kept in a save at 0x83b5cd).
An assessment also passes over a player who has agreed a move (0x83d261).

Clubs, and players by status, in a new game with England's leagues only, from its save
(`node tests/smoke/squad_facilities_save.mjs <save> survey`):

| Clubs | Number | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|---|
| assessed, reputation from 4000 | 230 | 4 | 215 | 989 | 637 | 609 | 106 | 798 | 242 |
| assessed, under 4000 | 102 | 0 | 154 | 379 | 0 | 370 | 40 | 219 | 35 |
| never assessed, under 4000 | 374 | 0 | 0 | 2057 | 0 | 0 | 0 | 0 | 0 |
| never assessed, from 4000 | 6 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |

After 45 days of play 351 clubs were still never assessed, after 150 days 249, and their players were all 2.
So the 2 of a club never assessed says nothing, and the option shows no row there.

**The option** shows the row for a club that was assessed and that no human manages, with a status of 1 to 7. It shows none for:
a club never assessed; a 2 of a player with an agreed move; no club; another human's club (0 anyway).

**On loan** a player has two contracts. Staff +0x39 is the club that borrowed him; the tab shows the main contract
(0x4cf5a0), the lender's, with the line of the loan under it (0x87d47b). So the row says what the lender thinks of him.

The tab has 12 rows in classic mode. The row is one more; a tab with more than 12 gets a scroll bar, as the original's own
(seen with three bonuses and all five clauses; the longest tab of the saves above has 10 rows).

The squad list's own Status column stays as the original has it.

## Training facilities

- A club's level is its byte +0x7f. In the save above it is 1 to 20 for every club, never 0.
- General Info writes it in words at 0x461506 to 0x4615a9, for every club but national sides (0x4614c5). Over 15 it is "Top
  facilities plus youth academy". Below that the words go by the club's reputation divided by the level: up to 400
  Good, 600 Adequate, 800 Need some investment, 1000 Need major investment, else Awful. So "Good" at a small club can be
  1 of 20, which the words alone do not tell.

**The option** writes the number after the words, as in (19/20). The words stay, they say something else; the number needs no
translation. The other choice was the number in place of the words.

## What does not change

Both only draw: no value of the game is written. The screens are the player's own (own_screen.h): in an online game they act
on the host's screens, and a guest sees the original's.
