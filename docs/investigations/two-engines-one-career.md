# One career on main's engine and on the live one, in turn (24 December 2026)

The trial that `docs/live-readiness.md` (branch `claude/live-readiness`), part 4, names under "What could not be tried": real careers that go from
main to today's live engine and back. Engines: **main** 776a0773, **live** ba81dd92, both built for Linux from the same game files.
Main has since taken in a change of two news texts (`news_text.c`, `season_round_names_game.c`); it was not part of these
games. The browser's own engines were tried after that, with **main** 8f6a8e6f: see "In the browser".

## In short

- **Nothing broke.** 15 chains of games, 44 legs of 10 to 380 days: no error box, no stop, every save opens in the next engine.
- **Changing rules off, none of the new rules: the two engines play the same game.** After 230, 430 and 630 days the saves of main → live → main, of
  live → main → live and of live alone are the same, byte for byte.
- **The nine new rules survive the live engine.** Live plays without them, keeps them in the save, and main applies all of them again.
- **The browser's own engines do the same.** With both kinds (JSPI and Asyncify), main → live → main in one browser profile: each page finds the save of
  the one before, byte for byte, and plays on.
- **What a player would notice after going back to live** is in "What changes on the way back"; none of it harms the career.

## The games

Each game: a human manager of Arsenal on holiday, saved at the end of each leg, loaded by the next engine. "New rules": 30 players for European cups,
bigger national squads, loans end at any time, 9 substitutes with 5 used, no foreign limits (EU), Basque clubs sign anyone, manager potential
to 200, marking limit 100, restricted tactics.

| Game | Start | Changing rules | New rules | Legs, days | Date of the last save |
|---|---|---|---|---|---|
| A | 2024/25 | on | on | main 230, live 200, main 200 | 3 April 2026 |
| A2 | 2024/25 | on | on | main 380, live 200, main 200 | 31 August 2026 |
| B | 2001/02 | on | on | main 230, live 200, main 200 | 3 April 2003 |
| C | 2001/02 | off | off | main 230, live 200, main 200 | 3 April 2003 |
| C2 | 2001/02 | off | on | main 230, live 200, main 200 | 3 April 2003 |
| D | 2001/02 | off | - | **live** 230, main 200, live 200 | 3 April 2003 |
| D2 | 2024/25 | on | - | **live** 230, main 200, live 200 | 3 April 2026 |
| H | 2024/25 | on | on | main 95, live 190, main 150 | 21 September 2025 |
| H1 | 2001/02 | on | on | main 95, live 190, main 150 | 21 September 2002 |
| F | 2024/25 | on | on | main 60, live 30, main 30, the real match engine | 10 November 2024 |
| G | 2001/02, every nation | on | on | main 230, live 200, main 200 | 3 April 2003 |
| 4 controls | A, A2 and G on main only, C on live only | as those | as those | the same days (G: its second leg and 10 days more) | the same |

England, France and Germany run, but for G. All but F use the quick results of the research tools. D and D2 are the old saves of the live
engine on main. All but F cross the winter window, the season's end (one or two of them) and the summer window.

## What was checked

| Check | Result |
|---|---|
| Error boxes, a day that takes 15 minutes, faults in the log | none (one box in G was the trial's own: see below) |
| Each competition's season against the game's date | none behind that is not behind on one engine alone |
| Changing rules off: C, D and live alone, all three saves | the same, byte for byte |
| The page's own readers on every save (`squadread.js`, `savedit.js`) | all open; no squad over 50 |
| Players' European registration (staff +0x6d) | only values the game knows |
| Parts of the save | none lost but `bosman_marks.dat` in G |
| The nine rules after the live leg | all nine are back in main's log. Seven are reached again; restricted tactics and the managers' potential are not reached on a holiday, on main alone either |

## What changes on the way back

- **30 players for European cups.** Live registers 25. A club that main gave 30 keeps them until the registration of the later rounds; there live's
  computer leaves some out (Arsenal 30 → 27, others 26 to 29), and no club is stuck. In the next season on live it is 25; on main again 30.
- **The same registration by hand on live** (seen on screen, "By hand" below): a player with 29 registered can hand the list in as it is and keeps all 29.
  Only the news is wrong for such a club: it offers "two additional players and two replacement players", and the screen lets none be added.
- **The Scottish pyramid play-off** (G): live drops `bosman_marks.dat`, so that career goes on without it, on main too. Known already (live-readiness, part 4).

## In the browser

`browser.mjs`: Chromium with one profile and one address, each version's own page, server code and engine (main 8f6a8e6f built with `web/deploy/cloud-engine.sh`, live's
engine files as the live site serves them). A new 2001/02 game with changing rules, 30 players for European cups, bigger national squads and 9 substitutes with 5 used. The save stays in
the page's own storage; the sign-in is played by the test (a Club Legend).

| Leg | Days | JSPI | Asyncify |
|---|---|---|---|
| main, new game | 60 | saved, 12 September 2001 | the same save, byte for byte |
| live | 30 | finds main's save as it was, plays on, saves on 12 October | the same save, byte for byte |
| main | 30 | finds live's save as it was, plays on, saves on 11 November | the same save, byte for byte |

No error box and no fault in the log in any of the six legs.

## By hand: the registration on live with more than 25

Linux build of live, Arsenal of a main career of 2024/25 with 29 registered, the manager back from holiday on 1 February 2025. The registration
came on the evening of 4 February.

| Step | What the screen shows |
|---|---|
| The news | "Arsenal may register two additional players and two replacement players to be eligible for the later stages of the UEFA Champions League." |
| Respond | "Arsenal European Squad", 29 Players Selected |
| A player who is not in the list | the click does nothing: the most is 25 |
| Players of the list | the first two clicks take one out each (28, 27) |
| Auto | 27 Players Selected, two out |
| Submit | "Submit the current European squad?", Yes: "The registration list for this season has been finalised." |

Handed in as it was, the save holds 29 registered; after Auto, 27. Both saves were played on for 60 days, on live and on main, to 6 April: no box, and the lists stay 29 and 27.
Main at the same place says "one additional player and two replacement players" and lets the 30th be added.

In the code: the most players of the stage is 25 (0x85b0ba), Submit asks only for at least 20 (0x47be79 to 0x47bea1), and the news falls to its usual sentence
(0x85b502 to 0x85b560).

## Not tried

- The browser's engines for more than 120 days, in Safari, Firefox or on a phone; Cloud Saves between the two versions.
- A player who plays by hand, but for the registration above and two matches with Quick Result: transfers, tactics, matches watched on screen.
- An online game with the two engines.
- Every nation with 2024/25 data, and careers of more than three seasons.
- Older live versions than ba81dd92.

## One box that was the trial's own

G's first live leg ended in "Disk I/O Error" (`FILE_LLIST::add_node`, 0x58e96e). A clean-up command of the trial had just deleted the running game's temporary files
(`*.tmp`). The leg was run again from the same save and went through.

## Again

`TRIAL_WORK=<folder> python3 docs/investigations/two-engines/trial.py <game>` plays a chain, with the tools of `tools/research/merge_leagues/` (`make_game.py`, `run.py`);
the head of the script says what the folder holds. `node docs/investigations/two-engines/readall.mjs <saves>` reads the saves.
`browser.mjs <jspi|asyncify> <game folder> <out> <main checkout> <main builds> <live checkout> <live builds>` plays the chain in the browser.
