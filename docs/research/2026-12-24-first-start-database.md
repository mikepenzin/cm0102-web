# The Database size of a first start

24 December 2026. A first start of the game has Database: Minimum in Game Settings. So a new player's game leaves out most players of the countries not chosen, and players ask where they are. **In the browser a first start now has Normal, with a line in its Game Settings box on what Maximum gives and costs. On a PC the original's default stays.**

## Why it was Minimum

- `Config::set_defaults` 0x5d7bc0 picks the defaults. It asks `os_get_cpu_speed_class` 0x7a1750 for the speed of the PC.
- That function loads `cpuinf32.dll`. The game does not ship it. Without it the speed counts as 150 MHz (0x7a17c4), and 200 MHz or less is the slowest class, 2 (0x7a17fd).
- The slowest class, or less than 63 MB of memory (0x5d7bdc), gets Minimum (0x5d7be5). Every other PC gets Normal (0x5d7be1).

So Normal is what the original gives a PC that it can measure, and Minimum is what it gives when it can't, on any device of today.

## What the change does

`src/recomp_rt/win/first_database.c` runs the original function and then sets the size that the page asks for (`RECOMP_FIRST_DATABASE`: `minimum`, `normal` or `maximum`; the browser without it: Normal). The other defaults stay as they are.

- **One value for each kind of device**, in one place: `FIRST_SIZE` in `web/firstsize.js`. The kinds are a computer, a phone or tablet, and a weak computer (4 GB of memory or less, as Chrome and Edge tell it, or a browser that has refused the engine its memory). All three are Normal. Safari and Firefox do not tell the memory, so there only a refusal makes a computer weak.
- **Maximum is one click away.** The Game Settings box of a first start has a line under its rows: "Database: Maximum has far more players, but days take about twice as long and saves are larger." It shows only while there is no `game.cfg`. It is in English, as the other texts that this edition adds to the game's boxes.
- **A size that a player has stays.** The defaults are set before `game.cfg` is read, and the file's word goes over them (0x5d7643). The Game Settings box of a first start writes that file, on Ok and on Cancel, so everyone who has played before keeps the size they have, Minimum included. The file stays in the browser: a new browser or device has none, and starts with Normal.
- **Reset** in Game Settings (0x825a12) sets the defaults too, so it now shows the size of a first start, Normal. The player sees the row before Ok.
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

- The start is the same: the data loads in 4 s on the laptop and in 9 to 12 s on the phone, and the first news comes 4 s, or 8 to 9 s, after Finish, with each size.

### Maximum against Normal

A second set of runs on the same day, with JSPI, headless Chromium, 3.9.60 data, classic display and the same clicks. "Five nations" is England, Spain, Italy, Germany and France. Two numbers are two runs.

The first 14 days (from 14 July, on holiday, with the save at the end):

| Nations | Database | The game made in | 14 days | Save | In Cloud Saves | Engine memory |
|---|---|---|---|---|---|---|
| England | Minimum | 10 and 13 s | 12 and 14 s | 18.3 MB | 5.5 MB | 896 MB |
| England | Normal | 17 and 20 s | 18 and 20 s | 23.7 MB | 7.2 MB | 896 MB |
| England | Maximum | 38 and 41 s | 35 and 37 s | 37.4 MB | 11.9 MB | 896 MB |
| Five | Minimum | 33 and 32 s | 34 and 32 s | 33.7 MB | 11.0 MB | 896 MB |
| Five | Normal | 39 s | 37 s | 37.7 MB | 11.9 MB | 896 MB |
| Five | Maximum | 69 s | 64 s | 54.8 MB | 17.6 MB | 1,056 MB |

**The days in the season**, which are most of a career. One run each on holiday, seconds for a game day:

| Nations | Database | 1 September to 5 October | 14 July to 5 October | Save on 12 October |
|---|---|---|---|---|
| England | Minimum | 1.7 | 1.4 | 23.7 MB |
| England | Normal | 2.4 | 2.1 | 30.3 MB |
| England | Maximum | 4.1 | 3.7 | 46.6 MB |
| Five | Minimum | 4.8 | 4.4 | 50.2 MB |
| Five | Normal | 5.6 | 4.9 | 55.1 MB |
| Five | Maximum | 8.3 | 7.6 | 75.1 MB |

So a day of the season takes 1.7 times as long with Maximum as with Normal with England, and 1.5 times with five nations.

With the processor slowed to a quarter, England, one run each:

| Device | Database | The game made in | 14 days | Time to save |
|---|---|---|---|---|
| Laptop | Normal | 74 s | 73 s | 4.0 s |
| Laptop | Maximum | 198 s | 158 s | 4.8 s |
| Phone (Pixel 7, sideways) | Normal | 78 s | 87 s | 4.0 s |
| Phone (Pixel 7, sideways) | Maximum | 237 s | 189 s | 6.0 s |

**What an iPhone allows.** A tab of Safari is said to have about 1.5 GB, less on an iPhone with less memory ([WebKit bug 277848](https://bugs.webkit.org/show_bug.cgi?id=277848)); a log of an iPhone 17 Pro with iOS 26 shows a fatal limit of 2,048 MB ([Apple's forum](https://developer.apple.com/forums/thread/823061)). In Chromium on Linux the tab had up to 1.2 GB with Normal and England, and up to 1.4 GB with Maximum (England or five nations), at its peak in the 90 days. That is a guide only: Safari counts its memory in another way, and no iPhone was tried.

Not measured: a real phone, Safari or Firefox, all nations, and a season after the first October.

## Checks

- `tests/smoke/first_database_run.py`: a first start with the PC's default and with the browser's, a device whose size is Maximum, a size that is chosen, Reset, only the size differs, the line about Maximum in a first start's box only, and a later start that keeps the saved size and shows no line. `RECOMP_FIRST_DATABASE=normal` gives a PC build the browser's default.
- `web/test/firstsize.test.js`: the kinds of device and the values. `web/test/settings-check.mjs`: in the page, a computer, an iPhone, an Android tablet and a computer that refused the memory, and Help's Missing a player?.
- `tests/smoke/network_run.py --join-env RECOMP_FIRST_DATABASE=maximum` (and `normal`): a guest with another size than the host sees the host's screens (joining only, no game days).
- The same-save checks do not set the size: they press Ok in the first start's box and get Minimum. A PC build keeps that, so their references stay as they are. A new game with 14 days of holiday gives the same save as the build before the change (`--same-save --runs normal,again --ref-build`).
- By hand, the built JSPI engine in the page (headless Chromium): a first start has Normal and the line, in classic and widescreen; the next visit of the same browser, with the page made to ask for Maximum, keeps Normal and shows no line.
