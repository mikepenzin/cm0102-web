# CM 01/02 in the Browser

**This is a fork: the browser version of the CM 01/02 Bosman Edition, by Mike Penzin. It is not the Bosman Edition itself.**

- **The Bosman Edition is made by Max Evans**: [its site and downloads](https://maxevans60.github.io/cm0102-bosman-edition/), [its repository](https://github.com/maxevans60/cm0102-bosman-edition). For the game on a Mac, Windows or Linux computer, go there.
- This fork is a separate project. Max Evans does not run, support or endorse it, or the site.
- The browser version is played at [cm0102.app](https://cm0102.app/). How it is built: [Play in the browser](#play-in-the-browser) and [web/README.md](web/README.md).
- A problem with the site or with this code: send it from the site, Help, "Send to the developer". Please do not send it to Max Evans.
- Licence: [GNU General Public License v3.0](LICENSE). Copyright © 2026 Max Evans for the Bosman Edition; changes for the browser copyright © 2026 Mike Penzin, since 5 November 2026. See [Legal](#legal).

The game code here is that of Bosman Edition 0.8.1 ([docs/web-port/bosman-base.txt](docs/web-port/bosman-base.txt)), with the browser's changes on top. The text below, except "Play in the browser", describes the Bosman Edition for computers and comes from its own README.

## What the Bosman Edition is

The 2002 game, version 3.9.68, translated function by function from the original Windows program into C and compiled for each platform. There is no emulator. The match engine, transfers and every game decision are the 2002 code.

Each download of the Bosman Edition, from [Max Evans's site](https://maxevans60.github.io/cm0102-bosman-edition/), is ready to play. It includes the game files from the free release Eidos published in 2008, with the last official patch. No CD and no Wine.

## Features of the Bosman Edition

- macOS 11 or later (Apple silicon and Intel), Windows 10 and 11 (64-bit) and 64-bit Linux. The AppImage also runs on the Steam Deck in desktop mode.
- Widescreen at 1280 × 800 in a resizable window with sharp scaling, or the original 800 × 600 layout.
- Any season from 2001/02 to 2026/27, each with its own database, leagues, cups, European and international competitions, substitute rules, foreign player rules and transfer windows.
- In a long game the rules change each July as they did in real life, with a news item that lists the changes. You can switch this off.
- Real club counts, play-offs, play-outs, splits and cups by season in many nations. The changelog lists the formats that are not exact.
- The 2001/02 tile has three versions of the official data: 3.9.60 (the default), 3.9.65 and 3.9.68.
- A Custom database tile for your own database folder.
- Network games with friends, online or on your own network, with no patch, VPN or router setting. Mac, Windows and Linux players play in one game.
- A Rules tab with 37 rule options, for example inflation, real new players and no foreign player limits. Each rule option is off by default, and a game keeps its rules for its whole life.
- Best XI and squad depth on one screen, and an Assistant that picks the best, fittest or under-21 team.
- Clickable player and club names, three styles of attribute colours, rating colours, larger text, condition and morale.
- Quick result on match day, holiday until the next match, faster holiday days and Faster and Fastest commentary speeds.
- Save names with your club or national team and the date, the last three copies of each save kept as backups, and Restore Last Saved Game on the front screen.
- Keyboard shortcuts, and a window that reopens where you left it.

Every option has a row in Bosman Edition Options and a line in `settings.txt` in the save folder. In the base game (2001/02, 3.9.68, Changing rules off and every rule option off) no feature changes a match result. The [site](https://maxevans60.github.io/cm0102-bosman-edition/#questions) lists every setting and its default.

## Install the Bosman Edition on a computer

The downloads are Max Evans's, on [the Bosman Edition's site](https://maxevans60.github.io/cm0102-bosman-edition/). This fork has none of them.

| | |
|---|---|
| Mac | Open the `.dmg` and drag the game to Applications. If macOS says it cannot check the app, open System Settings, then Privacy & Security, and click Open Anyway. |
| Windows | Run `Setup.exe`. If Windows shows "Windows protected your PC", click More info, then Run anyway. |
| Linux and Steam Deck | Download the `.AppImage`, allow it to run as a program in its Properties, and double-click it. On the Steam Deck, use Desktop Mode. |

Saves are in `~/Library/Application Support/cm0102` (Mac), `%APPDATA%\cm0102` (Windows) and `~/.local/share/cm0102` (Linux). Updates do not touch them. The Open folder button on Load Game opens the folder.

## Play in the browser

This fork also builds the same recompiled game as WebAssembly, to play in Chrome with nothing installed. A small Node
app hands the browser the engine and the game files; the browser runs the game, and saves stay in the browser.

```bash
emcmake cmake -S . -B build-web -G Ninja -DCM0102_EXE=$HOME/cm0102-game/cm0102.exe
cmake --build build-web --target cm0102_recomp seasons_rules
CM_GAME_DIR=$HOME/cm0102-game node web/server.mjs        # then open http://127.0.0.1:8080 in Chrome
```

Every step, from the tools to the game files: [web/README.md](web/README.md). On the internet, on Fly.io:
[web/deploy/README.md](web/deploy/README.md).

## Releases

The Bosman Edition's releases and plans are in [its repository](https://github.com/maxevans60/cm0102-bosman-edition/releases). The [changelog](CHANGELOG.md) here is the Bosman Edition's, up to the release this fork is based on. The site's own changes are in its What's new window.

## How it works

The original program is about 9,400 functions of 32-bit x86 code. The recompiler in [`tools/recomp`](tools/recomp) translates each function into C. A small runtime in [`src/recomp_rt`](src/recomp_rt) replaces the Windows calls (windows, drawing, files, sound, input) with SDL2. Fixes and features hook the game at checked addresses, and the build stops if a hooked address no longer matches the original. Tests play the game from a new game to the first news, play matches, and compare saved games byte for byte.

## Build from source

This section is for developers. To play, open [cm0102.app](https://cm0102.app/), or use the downloads of the Bosman Edition, which include everything.

The source code in this repository holds no part of the original game, so a build from source needs your own copy of the 2008 free release (`CM0102.iso`) and the official 3.9.68 patch (`cm0102_3968.exe`).

```bash
python3 -m pip install capstone
python3 tools/clean_files/make_clean_files.py CM0102.iso cm0102_3968.exe ../clean-3968
cmake -S . -B build -DCM0102_EXE=../clean-3968/cm0102.exe -DRECOMP_PYTHON=python3
cmake --build build -j 8 --target cm0102_recomp
```

The first command checks each file against [`tools/clean_files/manifest.tsv`](tools/clean_files/manifest.tsv) and needs `bsdtar` and `unshield`. The build needs CMake 3.20, a C compiler, Python 3 with `capstone`, and SDL2. [`tools/release/make_release.sh`](tools/release/make_release.sh) makes the Mac, Windows and Linux downloads.

## Report a problem

- With the site or the browser version: on [cm0102.app](https://cm0102.app/), Help, "Send to the developer". Not to Max Evans.
- With a download of the Bosman Edition on a computer: [Max Evans's repository](https://github.com/maxevans60/cm0102-bosman-edition/issues/new/choose) is the place. Check first that it happens there, not only in the browser.

## Credits

Max Evans makes the Bosman Edition, on which this fork is built. Sports Interactive made Championship Manager 01/02. Eidos published it and made it free in 2008. The CM 01/02 Update Team at [champman0102.co.uk](https://champman0102.co.uk) makes the yearly databases, and the download of the Bosman Edition includes 21 of them.

## Legal

The Bosman Edition and this fork are two separate, unofficial fan projects. They are not affiliated with or endorsed by Sports Interactive, SEGA, Eidos or Square Enix. Championship Manager is a trademark of Square Enix. The downloads of the Bosman Edition include the game files from the 2008 free release.

The code in this repository is released under the [GNU General Public License v3.0](LICENSE) from 0.6.0, and under CC0 1.0 up to 0.5.0. The licence covers only the code written for these projects, not the original game, its data, its logo or the Update Team databases, which belong to their owners. The function map (`docs/research/function-map/`) and the data map (`docs/research/data-map/`) are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), as in their own repository, [cm0102-function-map](https://github.com/maxevans60/cm0102-function-map).
