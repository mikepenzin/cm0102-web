# The league phases of the Turkish and the Greek Cup (X27, X28)

The game played both cups as groups in which everybody meets. In real life a club meets only some of the others. From
24 December 2026 a season that a game sets up with changing rules on plays the real form.

| Season | Clubs | Pots | A club meets | Matches | Go through | Before |
|---|---|---|---|---|---|---|
| Turkish Cup 2024/25 | 4 groups of 6 | 3 of 8, two of each in a group | one club of each pot, its own too | 3 | the first two | 5 matches |
| Turkish Cup 2025/26 | 3 groups of 8 | 4 of 6, two of each in a group | one club of each pot, its own too | 4 (2 at home) | the first two and the two best thirds | 7 matches |
| Greek Cup 2025/26 | one table of 20 | 5 of 4 | one club of each other pot | 4 (2 at home) | 1 to 4 to the quarter-finals, 5 to 12 to a play-off | four groups of 5 |
| Greek Cup from 2026/27 | one table of 16 | 4 of 4 | one club of each pot, its own too | 4 (2 at home) | the same | four groups of 4 |

2026/27 is the last season with a source for the Greek Cup; the row stays for the seasons after it. The Turkish Cup has no
group stage from 2026/27.

## Sources (read on 24 December 2026)

- Turkish Cup 2024/25: three pots by league and success, two of each in a group, "her takım A, B ve C torbasından birer ekip
  ile": https://beinsports.com.tr/haber/tff-acikladi-ziraat-turkiye-kupasinin-formati-degisti ; the first two of four
  groups go through: TamSaha 242, https://www.tff.org/Resources/Tamsaha/242/94-95/
- Turkish Cup 2025/26: four pots of six, one opponent of each pot, two matches at home and two away, the first two and the
  two best thirds: TamSaha 250, https://www.tff.org/Resources/Tamsaha/250/128-129/ ; the groups:
  https://www.trthaber.com/haber/spor/ziraat-turkiye-kupasinda-gruplar-belli-oldu-927931.html
- Greek Cup 2025/26: five pots of four, one opponent of each pot but the club's own, two at home, one table, 40 matches,
  places 1 to 4, 5 to 12 and 13 to 20:
  https://www.parapolitika.gr/sports/article/1607337/kupello-ellados-to-neo-sustima-diexagogis-me-ti-league-phase-kai-ta-group-dunamikotitas/ ;
  the play-off is one match:
  https://www.iefimerida.gr/spor/kypello-elladas-sta-protypa-ton-eyropaikon-diorganoseon
- Greek Cup 2026/27: four pots of four, one opponent of each pot, two at home:
  https://www.parapolitika.gr/sports/article/1781173/klirosi-kupellou-ellados-league-phase/

Not found, so an inference or as before:
- Home matches of the Turkish Cup of 2024/25: one or two of three (inference).
- Level on points: goal difference, then goals, as the game's other league phases (inference: clubs that did not meet have
  no match to compare).
- The Greek play-off and quarter-final pairs are fixed by the table in real life, but no page gives them. The game draws
  them, as before.
- The dates are the game's own dates of the two cups, as before. The real Greek league phase is from September to
  December, the game's from the end of December to February.

## How it works

- `one` in the group words of `tools/seasons/cup_formats/<nation>.tsv` (1: each other pot, 2: its own pot too), `league`
  the matches of a club, `pots` the pots of a group. `season_cup_pot_draw` (season_cups.c) makes the matches: a list in which
  every club plays on every match day, then pots, clubs and days changed round by chance, then the home side. The list goes
  to `League::create_fixtures` 0x6835c0 as the league phase of the Challenge Cup does (season_cup_phases.c, `league_list`).
- The form before stays in the row after " | " (`season_cup_row_before`). `form_of` (season_cup_engine.c) picks one:
  changing rules off, the form before; else the new form from the first season that the game sets up with it. The game
  then has a mark (game_marks.h, one bit for each cup) which its saves keep.

## What a career in play sees

- With changing rules on: the season in play goes on and ends with the groups that it began with, also when they are not
  drawn yet. The next season of the cup takes the real form, and the news of the new season says so when the format of that
  season is new.
- With changing rules off: nothing changes. A game that starts in one of these seasons plays the old groups too.
- Going back to a version without this: the Turkish Cup goes on. A Greek Cup of that season stands still after the matches of
  its table (no error, but no winner), and goes on when the game is played with this version again. That edition is then
  played a season late, and the cup stays a season behind.

## Checks

- `season_cups_test` (the draw: every club one opponent of each pot, nobody twice, home and away), `game_marks_test`.
- Who goes through: the log has the last table of each league phase and the clubs that go on (`log_tables`), and
  `cup_phases_run.py` (`through_lines`) works the places out again from the points, goal difference and goals. Right in a
  played game from the 2024 start with changing rules on, for all four forms (England, Greece and Turkey, seasons 2024/25
  to 2026/27).
- Changing rules off: from the 2024 and the 2025 start, 330 days each, the same save as the version before, byte for byte.
- Saves of a career of the 2025 start: from the version before into this one in November 2025 (the Turkish groups drawn, the
  Greek ones not) and in January 2026 (both drawn): the old groups to the end, one table in the Greek Cup of 2026/27. From
  this version into the one before: the last point above.
- `cup_phases_run.py --year 2025` (six cups across a save in November 2025): it found F155, an older fault of every cup with
  a group phase (the Russian Cup stopped after a load). With that fix the save plays on 300 days and every line it checks is
  there.
