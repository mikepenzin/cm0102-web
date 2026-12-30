# Review: claude/first-database-normal (a first start has Database: Normal)

- Commit: `7c95be10` (the code is that of `92124d52`; after it a research note and a test script)
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: ready for the preview.** No finding.

## Read

- `Config::set_defaults` 0x5d7bc0: the size is the only thing that the two branches at 0x5d7be1 and 0x5d7be5 choose, and `create_game` takes the same three bits (0x82837e). The wrap changes these three bits after the original.
- Reset (0x825a12) calls the same function, so it now gives Normal to everyone, also to a player who started before. The author says so; the orchestrator has accepted it.
- A size that a player has stays: `game.cfg` goes over the default.
- The line in the box shows only while there is no `game.cfg`, and never on a PC. Its text lies outside the game's heap.

## The line says that days take about twice as long. Do they?

Yes, against Normal. My own measure, processor time for the same 120 days on holiday (15 July on, England, native, the clicks and the new game taken off):

| Database | 120 days | Against Normal | Save after 125 days |
|---|---|---|---|
| Minimum | 181 s | 0.8 | 27 MB |
| Normal | 226 s | 1 | 35 MB |
| Maximum | 452 s | 2.0 | 52 MB |

So a new player's days take about a quarter longer than with Minimum. The author's runs in the browser give 1.7 for Maximum and more than a quarter for Normal (2.1 s a day against 1.4).

## A browser that refused the memory once and works the next time

It counts as weak for good: nothing clears `cm0102-memory-refused`. Today that changes nothing, as all kinds have Normal. If the values differ one day it still touches little: the game's first box writes `game.cfg`, and from then on only Reset asks for the size of the device.

## Small points (no answer needed; they count only if a computer gets another size than a phone)

- An Android tablet whose browser asks for the desktop site sends "X11; Linux x86_64", without "Android": `deviceKind` calls it a computer. Chrome does so by itself on large tablets, as far as I know (not tried on a device). A coarse pointer would tell them apart.
- The tests, Help's sentence and its nine translations name Normal for all devices.

## Run

- `first_database_run.py` all ok; the box seen in classic and widescreen, the line fits and covers nothing; `settings-check` all ok; `npm test` 1795 pass, 0 fail (all three at 92124d52); the measure above; it merges into main, also together with claude/season-sweep.
- Not run by me: the new engine in a browser, online play, a real phone. CI of 7c95be10 was still running.

## What can a player no longer see or do?

Nothing. Minimum is one click away in the same box.
