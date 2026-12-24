# The Squad planner's fields in a saved game

What `web/planner.js` reads for the Squad planner (`docs/features/ideas/squad-planner/`), and where each field comes from:
where the page reads it today, or the code of the original, 3.9.68, read for this in the disassembly of the clean
`cm0102.exe` (sha256 as in `tools/clean_files/manifest.tsv`). It only reads; nothing here is written.

Checked on a disposable new game (Italy, Juventus, a made-up manager, 29 July 2001; not in the repo): 13,654 staff rows,
10,187 players.

## Read by the page today

| Field | Place | Read today by |
|---|---|---|
| Name, club, current ability, age | staff.dat, player.dat; the club is staff +0x39, the age +0x18 | `SaveGame.players`, `SaveGame.read` (`savedit.js`) |
| The twelve position ratings | player +0x0f..+0x1a | `SaveGame.read`; the Position ratings of the player's form |
| A position counts from 15 | | the Scout, `RATED` (`scout.js`); `positionText` (`savedit.js`) |
| Main contract and loan | contract.dat, by the rows of general.dat's staff state (+0x00, +0x04); club +0x04, end +0x2d | `readMore`; `2026-11-26-condition-retirement-fields.md`, "Loan Contract" |
| First team or reserves | staff +0x5e bits 1 and 2 | `readMore` (Club Main, Club Reserve); `2026-11-26-player-editor-fields.md` |
| The game's date | general.dat +0xf85 | `shortlist.js` |

## Loans: which club a row names

- A loan writes the borrowing club into the staff row: `CONTRACT_MANAGER::sign_loan_contract` 0x4d01e0 calls
  `database_add_staff_to_club` 0x53bd10 (at 0x4d041f), which stores the club at staff +0x39 (0x53c136).
- The main contract keeps the club he belongs to: `CONTRACT_MANAGER::end_loan` 0x4d07e0 takes the club of the main contract
  (+0x04, 0x4d0ab5) and writes it back to staff +0x39 (0x4d0ad0).
- Main contract +0x35 bit 0x40: he was not in the first team when he left (staff +0x5e bit 1 clear at 0x4d0391, set at
  0x4d039e, cleared at 0x4d03d6), and `end_loan` puts him into the reserves again when it is set (0x4d0ae3..0x4d0b2b).

So a player is out on loan when he has a loan contract and the main contract names our club while the row names another; in
on loan the other way round. On the save all 3 loans read so. A player of a club's B team (Spain, Germany, Portugal) has no
loan contract and is not in the squad of the first club.

## The season of a contract's end

The planner's own rule, from the last days in the save's contracts. Most end on 30 June (Italy 771, Germany 181, Spain 117,
England 87), many on 1 July (Italy 306, Holland 51, England 35) and Portugal's on 31 July. So a season is counted to
30 June, and the July after it goes with it. In the leagues of one calendar year (`SUMMER`, `seasonrules.js`) contracts
end in November and December, or in the first days of January: the year, with the January after it.

The planner takes injuries and bans from `web/unavailable.js` (`2026-12-23-injuries-and-bans-in-a-save.md`). What follows was read
for the planner on its own, before; a reader made from it gave the same for every player of both saves here (243 and 704
injured or back in training, 2 and 125 banned).

## Injuries: injury.dat

`Injury::save` 0x62b2d0 writes 31 bytes a staff row (0x62b366), an int32 count, then 48 bytes an injury (load
0x62ad00..0x62ad0a). On the save the rest of the member after the count holds the 2,500 injuries of the count.

| Field | Place | Code |
|---|---|---|
| His injury | person +0x0e, int32: its row, -1 none | 0x62c49c; out of range counts as none 0x62c7cf |
| Kind | injury +0x00; 0x51 is a holiday | `is_player_on_holiday` 0x631550, 0x631564 |
| Start | injury +0x20, a date | 0x62c4d6 |
| Days until back in training | injury +0x2a, int16 | 0x62c4ea: fewer days since the start is "injured" (2) |
| Days until over | injury +0x28, int16 | 0x62c4fb: fewer is "back in training" (1), else fit (0) |

`Injury::get_player_injury_status` 0x62c400 is the reader followed. The planner says "injured" or "back in training", not
the days left. On the save: 152 injured, 91 back in training.

## Bans: discipline.dat

`Discipline::save` 0x555dd0 writes, in this order:

1. 29 bytes a staff row (0x555ea4): slots of 5 bytes, a rule set byte (0xff: empty) and an int32 entry number
   (`get_slot_value` 0x55cae0). The slot is the ruling body's kind (+0x04): 0 and 1 domestic, 2 continental, 3 international.
2. The ruling bodies the game has, at most 43 (0x555f2e..0x555f4a), each by `RulingBody::save` 0x7e7b80: int32 n, n entries of
   14 bytes, uint16 m, m records of 0x70 bytes. No body's class adds bytes of its own (the vtable slot +0x1c of each is the
   bare return 0x583470).
3. int16 count and 20 bytes a ban (0x555f4c, 0x555fad); int16 count and 8 bytes a nation; uint16 count and 10 bytes of what
   is held back. The member ends there.

The number of bodies is not in the file: the place where the three last lists end on the member's last byte says it. On the save
one place fits (6 bodies, 5 bans).

| Field | Place | Code |
|---|---|---|
| Whose entry | entry +0x00, int32 staff id | 0x7e84a4 |
| His ban | entry +0x06, int16 row of the bans, -1 none | 0x7e8696 |
| Matches, served | ban +0x00, +0x01, int8 | over when they are equal 0x556f30; 0x7e88a3 |
| Days | ban +0x02, int16, -1 for a ban of matches | 0x7e884c; over at start + days 0x7e8887, 0x556f76..0x556fb2 |
| Start | ban +0x04, a date, which can be to come | 0x7e86c7..0x7e86fa |

`RulingBody::is_player_banned` 0x7e85b0 is the code followed. On the save 2 of the players are banned, one match each.

Slot 3 is the international body (`RbInternational` 0x7df180, kind 3, number 0). Its ordinary bans are served in his national
team's matches (`serve_international_bans` 0x557120) and are not shown. A world-wide one is: an assault on the referee
(`Discipline::handle_referee_assault` 0x55e300, offence 0x0c) gives 90 or 180 days (0x55e3e9, 0x55e423) to body 0 with bit 2 of
ban +0x13 (0x55e448, 0x55e47e), and `Discipline::is_player_banned` 0x55d270 asks body 0 before every match for bans with
that bit (0x55d2b8..0x55d2c1, 0x7e86c2). No other caller that makes a ban of days was looked for.

A ban can hold for some competitions only (its four scope bytes, +0x0c): the planner says he has a ban, not in which match.

## A second save: a league of one calendar year

A disposable game of Rosenborg (Norway, with Brazil, Finland and England), on 9 February 2002:

- Contracts: Norway's end in November most often (1.11, 11.11, 24.11), Finland's on 15.11, Brazil's in December, England's on 30.6
  and 1.6. The planner says "this season" for those of November 2002 and "next season" for those of 2003, June 2003 too.
- Bans: 11 bodies, 137 bans, one place fits. 112 players are banned for matches from now, 12 for matches from a later day.
- One ban of days: the world-wide one of slot 3 (body 0, 90 days from 1 January 2002, bit 2 of +0x13 set), over on 1 April
  2002. The game's own Injuries & Bans tab says "2 months global ban (Misconduct)" for him.
- Two of the twelve bans to come, in the game's own Injuries & Bans tab: "1 match English ban starting on 17.2.02 (5 yellow
  cards)" (Beckham, Manchester United) and "3 match English ban starting on 17.2.02 (Red card)" (Watson, Everton). The planner
  reads the same matches and the same day for both.

## A third save: the fourth season

A disposable game of Ajax (Holland alone), played on holiday to 30 November 2004, against the game's own pages of the club:

- Contract Info: the ends of the 15 players on its first page are the planner's, among them players the game made since the start.
- Squad: the two in blue are the two out on loan (both at Fortuna; one opened: "On loan from Ajax", a centre back of 22), the
  three with Inj the two injured and the one back in training.
- Gaps: none for Ajax. Of the 38 clubs with 24 players or more one has "nobody first" (AS Roma, left midfield: M 20 with left 15 is the best).
- 12 of 2,738 players looked at have a contract that ended in 2002 or 2003; the 8 that were listed are at small clubs, none Dutch
  (Holland is the only league played). The planner would call such an end "this season".

## Not confirmed

- A ban of days that is not world-wide: none in either save, and no caller that makes one was looked for.
