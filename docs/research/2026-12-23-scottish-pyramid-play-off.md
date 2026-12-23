# The Scottish pyramid play-off (23 December 2026)

League Two's 10th plays the winner of two Scottish clubs with no division (decisions Q284 and Q337), from 2014/15, in a new
game with changing rules on. Code: `season_sco_pyramid.c`, `season_sco_pyramid_plan.c`, `game_marks.c`.

## Real life

Form, from the SPFL rules (10 June 2026, https://spfl.co.uk/admin/filemanager/images/shares/pdfs/June%202026%20Rules%20and%20Regs.pdf,
rule C34 and annex 6):

- the Highland League champion meets the Lowland League champion, home and away; a draw decides who is at home first;
- the winner meets the club in 42nd place over two legs, and that club is at home in the second;
- aggregate score, then 30 minutes of extra time and penalties; no away goals.

Dates, from the "Scottish League Two" season pages of the English Wikipedia (read 23 December 2026):

| Season | First tie | Final |
|---|---|---|
| 2014/15 | 25 April, 2 May | 9, 16 May |
| 2015/16 | 23, 30 April | 7, 14 May |
| 2016/17 | 29 April, 6 May | 13, 20 May |
| 2017/18 | 28 April, 1 May | 5, 12 May |
| 2018/19 | 27 April, 4 May | 11, 18 May |
| 2019/20 | cancelled | cancelled |
| 2020/21 | 4, 8 May | 18, 23 May |
| 2021/22 | 23, 30 April | 7, 14 May |
| 2022/23 | 29 April, 6 May | 13, 20 May |
| 2023/24 | not played: Buckie Thistle had no licence | 11, 18 May |
| 2024/25 | 26 April, 3 May | 10, 17 May |
| 2025/26 | not played: Linlithgow Rose had no licence | 9, 16 May |

No later change of the form was found. The two seasons without a first tie play both ties in the game (Q272: places, not
outcomes). 2019/20 has none (rules row sco-149).

## In the game

- **The clubs.** One of the Highland League's area and one other, drawn among the 16 strongest of each side: a point for each
  100 of reputation and 3 for each player of the squad. The databases give nearly all of them a reputation of 500 or 1000.
  With nobody on one side, both come from the other.
- **The days.** The last leg is on the second Saturday after the league ends, as in real life. The first tie is after the
  league too, not on the last Saturdays of April, because the 10th is known only then. So the legs are 4 days apart, not 7.
- **The change of clubs.** The two clubs change places at the season change. League Two keeps 10. The club that goes out has
  no division, and can come back through a later play-off.
- **A person's club** can lose it. The original's own function moves the club, so the person loses the job, as with a club
  that leaves the English Conference, and goes on without a club.
- **Which games.** A new game with changing rules on that holds League Two gets a mark (`bosman_marks.dat` in its saves). A game made before has no
  mark, and its 10th stays as before.

## The original, read for this

| Address | What it does |
|---|---|
| 0x7f4f20, 0x7f4fb0 | ScoThird: `set_up_rules` writes 0 to the play-off places +0xbf, +0xc0 and +0xc1; `start_new_season` frees the stages 0 to +0x30 first |
| 0x6847c0 | `League::update_for_date` updates every stage up to +0x30 each day (0x6848e5) and ends when all are complete (0x6849aa) |
| 0x688e4b, 0x6891c0 | a load makes room for +0x2c stages; the save holds them |
| 0x491e4c, 0x491e52, 0x6827d0 | the table screen writes the chosen view (overall, home, away) to +0xad and sorts the league's own rows in place. Only the next match day of a league that is not complete sorts them back (0x68492e, 0x68493c), so in the play-off a row's place in the table says nothing about the club |
| 0x684cd0 | `League::update_positions_and_status` gives the 10th's row status 2 (+0x37) from the league's own order, and the status moves with the row. The code finds the 10th by it, and later by the play-off's own list |
| 0x522e00 | `Cup_Stage::Cup_Stage`: the 8th argument is the stage's place |
| 0x51f751 | bit 4 of a round's +0xf: no away goals |
| 0x576c50 | the English result handler gives a winner status 0, a promotion. A result of this stage never reaches it |
| 0x689c80 | the promotion chain of a pair of divisions; the change of clubs comes after the pair League One and League Two |
| 0x6831a0, 0x6830b0 | `League::relegate_club_to_division` and `move_club_to_division`. The first tests for a person's club (0x600a50) and ends the job (`remove_club_manager` 0x69b790) when the new division is not played |
| 0x90cfc0 | the game's random number, 16 bits |

## Played (the native program, Scotland, the player on holiday)

| Data and start | Seasons | Clubs of League Two | The 10th went out | Box |
|---|---|---|---|---|
| October 2014, 2014/15 | 7, none in 2019/20 | 10 each year | 1 of 6 play-offs | none |
| October 2021, 2021/22 | 7 | 10 each year | 3 of 7 | none |
| October 2026, 2026/27 | 4 | 10 each year | 3 of 4 | none |

The 2014 run was played before the squads counted in the draw of the clubs.

- **A person's club.** A test switch put it in 10th place (`RECOMP_TEST_SCO_PYRAMID=human`); it lost the final on the pitch.
  At the season change: news "East Stirlingshire manager Test Smoke sacked", the history line "Sacked as manager of East
  Stirlingshire", then "Unemployed". The job list is open and a vacant club offers Apply for Job. The club has no fixtures in
  the next season. The game went on for two more seasons. In another run from the same save the manager
  applied to two clubs, Forfar offered the job three days later, the manager took it and was still there in February 2018. The news of the season change says who took the place.
- **A save during the play-off** (made between the draw and the final) loads, and the final is played on its day. A save
  between the final and the season change loads, and the clubs change places.
- **Same save.** Rules off, a new game over a whole season: all 123 parts equal to main's. A game made by main with changing
  rules on, saved in spring 2015 and played past the season change: all 126 parts equal, and its 10th stays.
- **The Away Record open in the play-off** (May 2015, Queen's Park 10th, Arbroath last in that view), then on past the season
  change, the 10th made to lose: Queen's Park goes out. The first build sent Arbroath out (review finding C285).
- **A save opened by an engine without this play-off.** The second stage is made at the draw; until then League Two is as main
  makes it (one stage). A save of April 2015 went on in main's program: play-off with League One, season change, 2015/16. The
  mark is lost there, so the 10th stays from then on. A save from the three weeks of the play-off goes on there too (C286).
