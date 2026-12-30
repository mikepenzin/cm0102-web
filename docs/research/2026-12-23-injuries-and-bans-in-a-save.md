# Injuries and bans in a saved game

What `web/unavailable.js` reads for Squad Hub's tab Injuries and bans. Read from the code of cm0102.exe 3.9.68 (addresses
below), and compared with the game's own screens on a test save.

## Injuries: `injury.dat` (load 0x62ab00)

| Part | Size | Content |
| --- | --- | --- |
| fitness | staff count x 31 | +0x0e int32: the row of his injury, -1 none |
| int32 n, then the injuries | n x 0x30 | +0x00 the kind (0x62ef19), +0x20 the date, +0x28 int16 days until he is fit, +0x2a int16 days until he trains lightly |
| the rest | | news still to come (0x16 each), outbreaks (0x11 each), an int16 count of 6-byte rows |

- Status (0x62c400), from the days since the date: fewer than +0x2a, injured; fewer than +0x28, in light training; else fit. The
  record of a healed injury can stay, so the date decides.
- The 82 kinds and their names: 0x62ef30, from the tables 0x63044c (with an article) and 0x630594 (without). The profile
  (0x876500) has words of its own for 0x4d to 0x51: faith healing, physiotherapy, surgery, radiotherapy ("for the foreseeable
  future", so the tab says "not known") and leave.
- The time left in words, 0x7e5780 (called through 0x630af0). It is all the game tells, so the tab says no exact days:

| Days | Words | Days | Words |
| --- | --- | --- | --- |
| 1 | one day | 28 to 39 | about a month |
| 2 to 5 | a few days | 40 to 364 | about n months, n = days / 30 + 1 |
| 6 to 8 | about a week | 365 to 449 | about a year |
| 9 to 13 | about ten days | 450 to 629 | about 18 months |
| 14 to 27 | about n weeks, n = days / 7 | 630 to 909 | about 2 years; then days / 365 |

## Bans: `discipline.dat` (load 0x555860)

| Part | Size |
| --- | --- |
| a record a staff id | staff count x 29 |
| the ruling bodies (0x55d420, each read by 0x7e78a0) | each: int32 n, n x 14 (+0 int32 staff id, +6 int16 the row of his ban); int16 m, m x 0x70 bans still to be given |
| int16 n, the bans | n x 20 |
| int16 n, the international index | n x 8 |
| int16 n, held bans | n x 10 |

- The bodies in slots 0, 1 and 2 are always there; the others only when their nation's league byte (nation.dat +0x11c) is set. The
  file does not say how many there are. The reader tries each count from 3 to 43 and takes the one where the three lists
  after the last body end exactly at the end of the file. If none does, the tab says that it can't read the bans.
- A ban: +0x00 matches, +0x01 served, +0x02 int16 days (a ban by time), +0x04 the start, +0x0c to +0x0f its ruling bodies (0xff none),
  +0x10 the reason, +0x11 int16 its number (5 yellow cards), +0x13 bit 2: every competition.
- Reasons (0x55d0a0): 0 penalty points, 1 yellow cards, 2 red cards, 3 misconduct, 4 yellow cards in a row, 5 a banned substance,
  6 an invalid passport, else unprofessional behaviour.
- Which matches it is for: 0x55ce40, from the bodies. The table of bodies is in `2026-10-16-sweep-rulebooks.md`.
- The game's own text: 0x7e88d0; "starting on" when the start is later. Is he banned now: 0x7e85b0.
- `web/addleagues.js` reads the same file independently, with the same sizes.

## What the game tells about another club

The tab shows the next opponent's players only because the game's screens do, for any club:

- the profile's tab Injuries & Bans: the injury block 0x875ab0 to 0x875c95 (0x62c400, the name 0x62ee30 at 0x875b61, the time 0x630af0 at
  0x875b7e) and the bans (0x55d3c0 at 0x87618a) ask nowhere whether the club is a human's;
- the squad screen's status (0x4849f0);
- a club's Next match tab (0x45ccf0), which names the injured and suspended of both teams.

"One yellow card away from a ban" is known to the game too. The tab leaves it out.

## Compared with the game

Two disposable test careers, played by the native engine on holiday: England alone (9,520 staff, 11 November 2001: 403 injured, 35 banned)
and England, Italy, Germany and France (31,577 staff, 22 October 2001: 102 banned). In both, `discipline.dat` ends where the reader says.
In the first the board was compared with the game's screens on the same day. The next match was the same (Arsenal v Liverpool, 17
November), and so were four profiles:

| Player | The game | The tab |
| --- | --- | --- |
| Keown, Arsenal | 1 match English ban starting on 24.11.01 (Red card) | 1 match, domestic matches, starts on 24 November; 1 red card |
| Van Bronckhorst, Arsenal | Out for about 7 months with damaged cruciate ligaments | Damaged cruciate ligaments, about 7 months |
| Heskey, Liverpool | 1 match European ban (3 yellow cards) | 1 match, continental matches; 3 yellow cards |
| Henchoz, Liverpool | Out for about ten days with a bruised thigh | Bruised thigh, about ten days |

A player on loan stands under the club he plays for: staff +0x39 was the loan club for all 82 loans of that save.
