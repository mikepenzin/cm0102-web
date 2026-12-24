# The Database size of a first start

24 December 2026. A first start of the game has Database: Minimum in Game Settings. So a new player's game leaves out most players of the countries not chosen, and players ask where they are. **In the browser a first start now has Normal. On a PC the original's default stays.**

## Why it was Minimum

- `Config::set_defaults` 0x5d7bc0 picks the defaults. It asks `os_get_cpu_speed_class` 0x7a1750 for the speed of the PC.
- That function loads `cpuinf32.dll`. The game does not ship it. Without it the speed counts as 150 MHz (0x7a17c4), and 200 MHz or less is the slowest class, 2 (0x7a17fd).
- The slowest class, or less than 63 MB of memory (0x5d7bdc), gets Minimum (0x5d7be5). Every other PC gets Normal (0x5d7be1).

So Normal is what the original gives a PC that it can measure, and Minimum is what it gives when it can't, on any device of today.

## What the change does

`src/recomp_rt/win/first_database.c` runs the original function and then sets the size to Normal. The other defaults stay as they are.

- **A size that a player has stays.** The defaults are set before `game.cfg` is read, and the file's word goes over them (0x5d7643). The Game Settings box of a first start writes that file, on Ok and on Cancel, so everyone who has played before keeps the size they have, Minimum included. The file stays in the browser: a new browser or device has none, and starts with Normal.
- **Reset** in Game Settings (0x825a12) sets the defaults too, so it now shows Normal. The player sees the row before Ok.
- **Only new games.** The size is read in `create_game` 0x828110 (0x828376) and in `create_game_from_setup_file` 0x827110. A save keeps its own size (0xdd7114, written at 0x82e800); no load reads the setting.
- **Online.** A guest never runs `create_game`: the host's data is sent. So the size changes nothing in a guest's game, and there is no gate for guests. A host who starts for the first time gets Normal, as anyone.

## What it costs

A new game with England, classic display.

Players and saves, native, 3.9.68 data:

| Database | Players | Save |
|---|---|---|
| Minimum | 7,200 | 17 MB |
| Normal | 13,500 | 22 MB |
| Maximum | 31,900 | 35 MB |

The browser engine (JSPI, and Asyncify for browsers without it) in headless Chromium, 3.9.60 data. The phone is Chromium's emulated Pixel 7, sideways, with the processor slowed to a quarter; two runs each:

| Device | Database | The game made in | Engine memory | Save | In Cloud Saves | Time to save |
|---|---|---|---|---|---|---|
| Laptop | Minimum | 11 s | 896 MB | 17.0 MB | 5.0 MB | 1.1 s |
| Laptop | Normal | 17 s | 896 MB | 22.1 MB | 6.6 MB | 1.1 s |
| Laptop | Maximum | 34 s | 896 MB | 35.0 MB | 10.9 MB | 1.4 s |
| Laptop, Asyncify | Minimum | 18 s | 896 MB | 17.1 MB | 5.0 MB | 1.8 s |
| Laptop, Asyncify | Normal | 27 s | 896 MB | 22.1 MB | 6.5 MB | 1.9 s |
| Phone | Minimum | 54 and 56 s | 896 MB | 17.0 MB | 5.0 MB | 3.5 and 3.9 s |
| Phone | Normal | 77 and 70 s | 896 MB | 22.1 MB | 6.6 MB | 3.5 and 3.6 s |

- The memory that the engine asks for is the same. In it the game uses 2 to 3 MB more with Normal (104 MB against 106 or 107).
- The start is the same: the data loads in 4 s on the laptop and in 9 to 12 s on the phone, and the first news comes 4 s, or 8 to 9 s, after Finish, with each size.

Not measured: a real phone, Safari or Firefox, a game with many leagues, and the days on holiday.

## Checks

- `tests/smoke/first_database_run.py`: a first start with the PC's default and with the browser's, a size that is chosen, Reset, only the size differs, and a later start that keeps the saved size. `RECOMP_FIRST_DATABASE=normal` gives a PC build the browser's default.
- The same-save checks do not set the size: they press Ok in the first start's box and get Minimum. A PC build keeps that, so their references stay as they are. A new game with 14 days of holiday gives the same save as the build before the change (`--same-save --runs normal,again --ref-build`).
