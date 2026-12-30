# Which player is which in two saves of a career (23 December 2026)

For Progress between saves (`web/README.md`): can a player be found again in a later save by his number, and how are two saves
of different games told apart? Code: `web/squadread.js`, `web/squadchange.js` (`otherCareer`, `samePerson`).

## Short answers

- A player keeps his number (his row in the staff table) as long as he plays. When he is done the game gives the number to a
  youth player: **about one in twenty a season**. So the number alone is not enough: the names and the birth date must be the same too.
- A birth date can be changed in Squad Hub, a name of a save's player cannot. The same names with an *earlier* date are therefore
  the same person; with a *later* date he is a youth player who happens to have the name.
- Two saves are of one career when the staff table is as long in both **and** the people on the same numbers have the same
  potential. Within a career it never changed; two games agree on two in three at the most. The line is at nine in ten.
- The wage, the end of the contract and a lent player's own club must come from his **contract**, not from his staff row.

## The original's code

- A number is given again by `PLAYER_REGEN::regenerate_as_youth_player` (0x7abac0): its one argument is the staff row to use again
  (`2026-10-19-club-table-users.md`), and it writes a new person into it.
- `CONTRACT_MANAGER::get_loan_contract` (0x4cf6f9) finds a loan by the staff state +0x04, the main contract by +0x00 (0x4cf5c9);
  layouts in `2026-11-26-condition-retirement-fields.md`. The main contract's +0x04 is the player's own club, the loan's +0x04 the
  one he plays for (0x87d624).

## Measured

Test careers of the native engine from the clean game files (3.9.68, version 4 saves); the saves are not kept.

**One career, England only** (9,520 people in every save). July 2002 against:

| Later save | Players then | The same person on the number | with the same potential | Number given to somebody else | No player any more |
|---|---|---|---|---|---|
| July 2003 | 7,130 | 6,761 | 6,761 | 331 | 38 |
| July 2004 | 7,130 | 6,519 | 6,519 | 547 | 64 |
| July 2005 | 7,130 | 6,187 | 6,187 | 860 | 83 |
| July 2006 | 7,130 | 5,814 | 5,814 | 1,219 | 97 |

2004 to 2005, 2004 to 2006 and 2005 to 2006: all of 6,756, 6,379 and 6,714 the same.

**Two games of the same data:**

| | People in the save | Same person on the same number | with the same potential | Same person, whatever the number: same potential |
|---|---|---|---|---|
| England only, 2002 | 9,520 and 9,481 | 240 | 160 | 3,505 of 4,876 (72 %) |
| Every league, July 2001 | 110,010 and 109,971 | 108 | 71 | 36,436 of 56,186 (65 %) |

The number of people differs from game to game, and the rows are then moved against each other. Should two games happen to be of
the same length, the potentials still tell them apart.

**One player record named by two rows** (staff +0x61): who retired keeps the number, and the game gives the record to another
person. Found in the review (C338); measured on test careers. A reader that keeps one row for each record loses the others:

| Save | Rows lost | Of them players of a club |
|---|---|---|
| England, July 2002 | 24 | 11, aged 16 to 25 |
| England, July 2003 to July 2007, each | 0 | 0 |
| Another game, July 2002 | 23 | 3 |

So the record's number is kept by row. Every save of the career still counts as one with it. The number of people was 9,520 in
all six seasons, and 9,481 in the other game.

**Contracts:**

| Save | Players with a contract | The staff row's wage (+0x4e) is the contract's | On loan | The staff row's club (+0x39) is the loan's |
|---|---|---|---|---|
| Every league, July 2001 | 71,123 | 11,109 (16 %) | 62 | 62 |
| England, July 2004 | 6,695 | 5,035 (75 %) | 10 | 10 |
| England, July 2006 | 6,536 | 5,607 (86 %) | 7 | 7 |

Where they differ the staff row mostly holds 0. Squad Hub's own form reads the contract (`savedit.js`, `readMore`).

## Time and memory

`2026-12-23-progress-measure/browser.mjs`, Chromium, real saves. The whole comparison is the facts of both saves and then the
players of both, one save open at a time.

| | England, 2004 and 2006 (40 and 48 MB) | Every league (74 MB, twice) |
|---|---|---|
| In a worker, as on the page | 1.0 s, 35 MB at the most, the page still for 13 ms | 2.1 s, 76 MB, 35 ms |
| In the page, the processor 4 times slower | 2.6 s, 66 MB, 126 ms | 7.5 s, 120 MB, 142 ms |

The facts of a save are kept for the next squad (three saves at the most), so another squad reads the players only.
Not measured: an iPhone.
