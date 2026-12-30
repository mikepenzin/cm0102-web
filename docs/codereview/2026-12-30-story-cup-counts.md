# Review: claude/story-cup-counts @ fa7633d4

30 December 2026, reviewer 2. One commit on main 20eb69bd.

**Verdict: ready. No findings.**

**Read:** the whole diff, `unplaced`, `finalOf`, `trophies`, `seasons` and `leagueYears` in `career.js`, `eventsOf`, `storyOf` and `totalsOf` in `story.js`, the callers in the year ledger and the diary.

## The question of the review: is a season that is now "known" really known?

Yes, in every case of real saves that I could look at. The headline, "first cup", "first continental trophy" and "n trophies in one season" rest on it.

**Run:** saves that the game made (2001 to January 2004: England with Argentina, Norway and Croatia; with Brazil, Scotland and Turkey; with Sweden, Russia, Korea and Poland; and two shorter ones). Each club with a finish was taken as if one manager had it all along. For each row of the competitions' history, the script asked whether the seasons show it.

| Save | Seasons | Not known before | Not known now |
|---|---|---|---|
| Argentina, Norway, Croatia, January 2004 | 520 | 61 | 3 |
| Brazil, Scotland, Turkey, January 2004 | 1292 | 85 | 0 |
| Sweden, Russia, Korea, Poland, January 2004 | 437 | 47 | 2 |

- For every cup and final (leagues left out) whose last match lies in a finished season of the career: where the seasons are all "known", they show it, as often as the history has it. No exception in the five saves.
- The finals of two matches with the second one lost by the winner (2, 5 and 5 rows of a club in the three saves) count as placed, rightly.
- What stays "not known" is careful, not wrong: Arsenal won the League Cup in March 2003 and met the same club again in the next one that November.

**The careers of these clubs, with the story of main and of this branch:** a trophy without a number in 10 of 26, 10 of 61 and 10 of 30 careers before, in none now. Every cup known: 6, 32 and 10 careers before, 25, 61 and 28 now. The counts are the rows of the history.

- Without the flag, `unplaced` gives what it gave, so the year ledger does not change (read).
- `story`, `storypicture`, `storydraw`, `career` and `yearledger` tests: 105 pass. CI: Web 52743183244 green.

**Not run:** the picture and the PDF looked at by eye, a save of more than three seasons, the diary with real saves.

## Small points (no answer needed)

- A league title that `trophies()` leaves out is no longer a reason for "not known". Example: Olimpo, the Argentine Second Division of spring 2002, has its row and its match, and neither main nor this branch shows it. That was so before, and the line speaks of cups only.

## What can a player no longer see or do after it?

Nothing. A line of text can take a row's room in the picture of a very long career; the seasons left out are counted there, as before. More careers get "n cups" in the headline and the events named above.
