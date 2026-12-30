# Adding leagues: the engine's runs and the chain in a bare page (stage 3, steps 1 and 2)

23 December 2026. The design: `2026-12-23-add-leagues-stage2.md`. Nothing here is linked from the site.

## Step 1: what the engine can do now

`src/recomp_rt/win/leagues_run.c`, all off without its environment variables, which the page never sets for a player's game:

| Variable | What it does |
|---|---|
| `RECOMP_DONOR_LEAGUES=84,70` | a new game with these nations and no manager, saved at once |
| `RECOMP_SAVE_AFTER_DAYS=0` with `RECOMP_SAVE_RAISED=1000` | the loaded career saved as it is and once more with the national teams' numbers raised |
| `RECOMP_SAVE_MAP=1` | beside a save a text file: which call wrote which bytes of which part |

Test: `tests/smoke/leagues_run_run.py`. A normal game is not changed: 14 days from `start.sav` and 14 days of a new game give the same saves, byte
for byte, with this engine and with main's (`smoke_run.py --same-save --ref-build`).

## Step 2: memory and time in a bare page

`web/leaguesrun.js` runs the engine in a Worker, one run after the other; an ended Worker gives its memory back. Measured on 23 December
in a cloud container (4 cores, 15 GB), headless, own test careers, the engine before the map was added (it adds a text file of about 0.2 MB).

| Browser | Donor | Career, both saves | Most memory of the whole browser |
|---|---|---|---|
| Chromium, 1 nation / 14 | 18 s / 64 s | 12 s | about 1.2 GB |
| Firefox | 23 s | 14 s | 2.2 GB |
| WebKitGTK (not Safari) | 65 to 100 s | 22 to 34 s | 4 to 6 GB; one run ended at 9.6 GB |

WebKitGTK says little about an iPhone, but it is a warning: **the measurement on a real iPhone stays the gate for phones.**

## The second game against the real page

`web/test/donor-check.mjs`: a new game of 2005 with every league, clicked on the real page, and the second game made by `leaguesrun.js` for 14 nations:
the same divisions with the same clubs, for all 14 (23 December). Natively the same for 17 nations in 2002 to 2008
(`check_divisions.py`). England, the 18th, differs only in the pool of small clubs below its lowest league.

## Firefox, the whole way in the real page

Mozilla's own builds for Linux, 24 and 25 December 2026, an England career of July 2002, other work running on the machine. The time is from the button to
the finished save, the memory all of Firefox's processes together. Every save passed the checks and was there after a reload.

| Firefox | leagues added | time | memory |
|---|---|---|---|
| 162 | 2 | 81 to 167 s | 2.0 to 2.2 GB |
| 162 | 15 | 246 s | 2.4 GB |
| 115 | 2 | 143 s | 2.2 GB |
| 115 | all that are open | 272 s | 2.6 GB |

The save with all of them, made in Firefox 115, was opened in the game there. So `fits` takes Firefox from 115; an older one was not tried, and one before
114 has no module worker (`leaguesmaker.js`; https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/114). Not tried: Windows, a Mac, a computer with little memory.
