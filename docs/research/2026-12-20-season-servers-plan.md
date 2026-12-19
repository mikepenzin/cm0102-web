# Plan: season servers (always-on online games, one per season database)

Status: plan and estimate, written 19 to 20 December 2026. **Nothing is built.** No code, deploy, Fly app or machine
changed. Terms: `GLOSSARY.md` ("Network play": network game, host, human manager, game list, lobby, relay; "Season
database"). Earlier notes this builds on: `2026-10-19-easy-network-play-plan.md` (its idea 4, "Always-on leagues"),
`2026-10-27-network-code-reading.md` (the reading note), `2026-12-14-browser-online-play.md`.

**The owner's idea.** "Season servers": an always-on online game for each season database (2001/02 ... 2026/27), hosted
by us, not by a player's browser, listed in Open games. Anyone can join, take a club, play, leave and come back later.

**How each claim is marked.**
- **read**: I read the code at that address in the original 3.9.68 `cm0102.exe` (the clean file, SHA-256 `0c78e7da…ff86`,
  fetched from the site's own `/game/cm0102.exe`), disassembled with capstone, or our source file named.
- **read (note)**: from an earlier reading note of this repo; the address was not read again here.
- **measured**: run in this session's container (Linux, 4 vCPU, 15 GB), on a native build of `origin/main` 468e052
  (`cmake --build … --target cm0102_recomp`, the dummy SDL drivers of the smoke tests). Section 4 says what ran.
- **estimated**: my judgement, with the basis given.

Function names below are the function map's hints; the addresses are what I read.

## 0. Answer in short

- **Can it run with no human at the host? Yes, with runtime work.** The original's network game already runs every
  day, match and season change on the host while every human manager is Away (the release test `season_net_run.py`
  does it, reading note section 16; 28 days of it ran here, section 4). What is missing is a driver for the host's own screens (making or
  restoring the game, the host's dialogs), a pace rule (section 2), saves on a schedule and a restart path (section 3).
- **The one rule that shapes everything: a day waits for every connected human manager.** The screen loop returns only
  when each channel that holds a human manager has finished its turn (read, section 2). One idle player who stays
  connected stops the season for everyone. A season server needs a rule for idle players; today there is none.
- **Limits:** 15 human managers per game (channels 1 to 15; channel 0 is the host's), read. Memory about 290 MB per game
  with England loaded and about 300 MB with every nation after a month, measured; a game day costs about 1 CPU-second
  with England and about 8 with every nation (section 4).
- **Cost (Fly, read 19 Dec 2026):** pilot of 1 season about **$7 to $15 a month** on a shared CPU; 3 seasons **$21 to
  $43**; all 26 **$185 to $365** always on. If every nation is loaded and the shared CPU proves too slow (8 CPU-seconds
  a game day, measured), performance machines: $35 / $104 / $897. A season's machine that stops while nobody plays
  cuts these to about a quarter (section 5).
- **Effort:** about **15 to 24 sessions** (3 to 5 weeks of calendar time with reviews), in 8 slices (section 7). The pace
  rule and the headless host are the risky ones (game code, same-save).

## 1. A host with no human manager

### 1a. What the original does on the host (read)

- **The day loop and the human turn.** The human turn `game_run_human_turn` 0x5cde40 walks the 16 human manager rows
  (0x5cdecc..0x5cdf32, `cmp edi, 0x10`). For each one that is not on holiday (`HUMAN_MANAGER::is_on_holiday` 0x5fd210
  at 0x5cdf0b), it pushes the news screen (0x788010 at 0x5cdf20) or the squad screen (0x4542f0) on that manager's
  channel, then runs the screen loop `ScreenManager::monitor` 0x7fc7e0 (0x5ce051). When no manager needs a turn it
  returns 0 (0x5cdfaf..0x5cdfb8) and the day goes on with no screen at all.
- **So an all-Away game runs by itself.** With every human manager Away (holiday), no screen is pushed and the days run
  with no click. The host's own manager on holiday is held at least **2,000 ms per day**: the left bar's input reads the
  holiday stamp (0x5fdc30 at 0x762245), adds 0x7d0 and compares the game's millisecond clock (0x90c510 at 0x762252,
  `jl` at 0x762259). That is the only pace the original has.
- **A joiner's channel.** A joiner who connects gets a screen channel (`scrman_add_player_record` 0x7ff630, read (note));
  `setup_on_network_player_joined` 0x838a80 has two branches, read:
  - When any manager is computer controlled (+8 of 0xb63c98) or on holiday (+0xc) (0x838a85..0x838a95), it jumps to
    0x838b86 and pushes Manager Status (build 0x81ff10, input 0x820950) at 0x838b9b; then five calls of 0x7ff270
    (0x838baf..0x838bef) and it returns (0x838bf4).
  - When both counts are 0: with 0xdd7118 set it opens the club squad screen 0x453d60 (0x838b79) and goes on to
    `setup_add_human_manager` 0x820d40 (0x838b81). Otherwise, on a channel with a remote player
    (`[0xb74c24 + ch*0x300]` != 0, 0x838ab5) whose record count at 0xb77c5a + 2 × channel (the call's argument) is 1 (0x838ac8; the count array of reading note section 13), it pushes
    Manager Status too: at 0x838af5 when 0xdd7128 is set (then as the first branch, 0x838b02), else at 0x838b07 (then
    0x7ff270 five times and 0x820d40, 0x838b1b..0x838b60). Any other case goes to 0x820d40 (0x838b65, 0x838b6a).
  So a joiner of a game with an Away club gets Manager Status, where it takes the club back or adds a manager.
- **Host quit, drop.** A dropped joiner's made manager goes on holiday: `setup_on_network_player_left` 0x838c00 calls
  `set_on_holiday(1, 0)` (0x838c3e..0x838c41) unless already on holiday, and frees a row still being made (state 0 or
  5, 0x838c17..0x838c48), read.

### 1b. Who does what on a server

| Job | Today | On a season server |
|---|---|---|
| Start the new game | A person on the host clicks Start Network Game, names it, picks leagues and database, adds a manager, Finish (`tests/smoke/network_run.py`, `season_net_run.py` do it with `RECOMP_SCRIPT` timed clicks) | Once per season: a scripted walk, then save. Better a runtime walk like the invite walk (`invite.c`, which drives the original's screens through the command word 0xdd6bde, reading note section 16) than timed clicks, which break on a slow machine. |
| The host's own manager | The person playing | **Unknown U1**: can the network game start with no manager on the host's channel, or with an unemployed one? If not, the host keeps one manager ("Season Server") on holiday, which takes a club. That club is then not playable. Slice 1 answers it. |
| Continue (each day) | Every human manager clicks Continue Game | Joiners only. The host's channel has no turn while its manager is on holiday (0x5cdf0b). An idle joiner is the problem (section 2). |
| Save | The host's own Save; the PC runtime saves at a window close (`net_session.c`, at the poll 0x7fcc14 in 0x7fc7e0) | A save on a schedule at the human turn's poll (section 3). |
| Dialogs on the host's channel | The person answers | Unknown in general. In the 30-day run (section 4) the host's holiday ran with no box. A box on channel 0 (a season-end screen, a board message to the host's manager) would stop the day until answered. The runtime must answer it (a known list, else log and pick the default button) or the slice must show none appear over a full season. **Unknown U2.** |
| Native build as host | `tests/smoke/*network*` run it with `SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy`, measured here: PASS with 3 joiners | The same binary in a container. No display needed. |

### 1c. Talking to our relay (read)

- Our relay (`web/online.mjs`, app `cm0102-online`) already accepts a PC-style host: a host link that sends no
  `resume` line is handled "as the PC host" (`hostOpened`, the non-resume branch). The native relay client
  (`src/recomp_rt/win/relay.c`, `role=host&token=…` at line 326) is that host.
- **Gap 1, the host pass.** Registering needs `hostPass` from `cm0102.app` (`POST /v1/games` rejects a game without one,
  `no_pass`); the native lobby client (`lobby.c`) sends none (it was written for Max's Cloudflare lobby). A server needs
  a service pass: a pass signed for a service account, given to the server as a secret.
- **Gap 2, the per-account limit.** `MAX_GAMES_PER_ACCOUNT = 2` (`online.mjs`). The service account needs its own limit
  (26) or one account per season.
- **Gap 3, the version.** A browser joiner must run the host's exact play version (`join`: `version_mismatch`). The
  browser's version is `playVersionOf` in `web/server.mjs`: the game's release and a hash of the **wasm engines'** build
  times. A native host computes no such thing (`net_lobby.c` `version()` returns `CM0102_VERSION` outside the browser).
  The server must be told the site's play version (an environment value from `files.json`'s `play` at deploy) and must
  be built from the same commit. Every engine deploy then changes the version, and a running season turns away new
  joiners until it restarts on the new build (save, stop, start, restore): the season servers' deploy must follow each
  engine deploy (section 3). The native and wasm builds of one commit must also send the same screen packets; they run
  the same translated code, so I expect yes, but it is **unknown U3** until a browser joins a native host.

## 2. Pace: how a day advances with several human managers

### 2a. What the code does (read)

- **Each connected human manager's turn must finish.** In `ScreenManager::monitor` 0x7fc7e0, after each input the loop
  sets a "still waiting" flag for each of the 16 channels that holds manager records (`+0x380a`, the record count) and
  whose per-channel done flag `+0x7f2` is clear (0x7fd525..0x7fd555); while one channel is not done the loop goes on.
  A channel's screen result -6 sets `+0x7f2` and `+0x7ee` (0x7fd21f..0x7fd251). So the day moves only once **every
  channel with a human manager has ended its turn**. (Which input gives -6 in every case I did not trace; that it is the
  Continue Game path is inferred from the release tests, where each connected joiner had to click Continue Game for
  each day, reading note section 16.)
- **A match between two human clubs** waits for both: Continue Game's handler 0x725ca0 looks for another channel whose
  manager plays the same fixture (0x7ffd80 lists a channel's records, 0x7ffdd0 checks a manager, 0x725d1c..0x725d6b);
  with the other one not ready it returns -6 (0x725dd2..0x725de1); when ready, 0x803d80 pops and the screen shows
  "Waiting for other players..." (string 0xa16d94 at 0x725d7b) and the match starts (0x718aa0 at 0x725dbd).
- **Who does not block.** A manager on holiday gets no turn (0x5cdf0b), and a dropped manager's channel is removed
  (`scrman_remove_player_records` 0x7ff7b0 then 0x7ff990, read (note)), so neither holds the day.
- **Join in progress** (0x838a80, read): a joiner of a running game gets Manager Status. It takes a free human manager
  (a click on its row, then the password box) or Add Manager.
- **Leaving.** A joiner who picks Go on Holiday is asked "Exit the network game as you go on holiday ?" (string 0xa5aa44,
  asked at 0x7623da only on a channel with a remote player, `[0xb74c24 + slot*0x300]` at 0x7623da, read), so holiday
  means leaving the server. A drop puts the club on holiday (0x838c00 above).
- **Passwords** (read): the password box input 0x8230b0 compares the typed text with the manager's password and also
  accepts the fixed text `sportsinteractive` (0xa8099c, compared at 0x8232cf..0x8232f9) for **any** manager. On a public
  server anyone who knows it can take any club. This is the original's code; changing it is the owner's decision
  (section 6).

### 2b. Rules for idle players (proposals)

| Rule | What it does | Cost in code (estimated) |
|---|---|---|
| **R1 Pause when nobody is connected** | With no human manager connected, the day loop does not run (the host waits at the start of the human turn, or holds like the holiday hold). Without it an empty server runs a season in about 11 minutes plus processing (2 s holiday hold a day, section 1a) while everyone sleeps. | Small to medium: a runtime hold in server mode only, at the human turn (0x5cde40) or the left bar's holiday hold (0x762245). Game code: same-save runs (the hold is off in single-player, so the sets should pass unchanged). 1 session. |
| **R2 Idle timeout → Away** | A connected manager with no click for N minutes (say 10) while the others wait is kicked: the runtime's `nc_kick` closes the channel, the original's leave path puts the club on holiday (0x838c00). The player comes back with the manager password. | Small: the runtime already has Kick (`nc_kick`, reading note section 13) and per-channel byte counts. Needs a clock per channel and "who is everyone waiting for" (the `+0x7f2` flags above). 1 session. Recommended first. |
| **R3 Continue timer** | When all but one have clicked Continue, the last one gets a visible countdown (say 2 minutes), then the runtime clicks Continue for them. | Medium to high: an injected click on a remote channel (the command word 0xdd6bde exists for no-widget input, reading note section 16), but a Continue with a box open, on a match day or in the transfer window may do something the player did not choose. Needs its own screen text in 10 languages and checks. 2 to 3 sessions. Later, if R2 feels harsh. |
| **R4 Holiday for long absence** | A club Away for more than D days of real time (say 7) is freed: the manager is removed or set to computer control so a new player can take the club. | Unknown: freeing a human manager row in a running game is not something the original does from the network code. Needs a reading of the manager removal path (Manager Status, 0x820950) before an estimate. **Unknown U4.** |
| **R5 Day pace floor** | A minimum real time per game day while players are on (for a match day, a transfer deadline). | The holiday hold already gives 2 s; anything else is new. Not recommended for the pilot. |

Recommendation for the pilot: R1 + R2 (about 2 sessions together), the manager password required for every manager
on a server, and the owner's choice on `sportsinteractive`.

## 3. Persistence

### 3a. Saves on a schedule

- The original's save call is `save_game_data` 0x82e430; the Auto Save path calls it with flags 0x16 (0x7617d5, path
  from `_makepath` 0x945b13 at 0x7617c9), read. The PC runtime already saves a hosting game through the same call at a
  safe poll (0x7fcc14 in 0x7fc7e0) when the window closes (`net_session.c`; reading note section 13), and the browser
  saves "(online)" saves every 5 minutes at that poll (`docs/specs/2026-12-16-online-reload-pause.md`, Part 2).
- **The catch** (from that spec, read): the save is taken only inside the human turn's poll. An all-Away server has no
  human turn, so no poll: with R1 (pause when nobody is on) the pause point is exactly where the save can go. Rule:
  save every N real minutes (say 10) while anyone plays, and always when the last player leaves (R1's pause).
- Keep the last few saves (rotating `season-2003-a.sav`, `-b`, `-c`) on a Fly volume; snapshot daily (Fly does daily
  volume snapshots by default, 5 days, section 5).

### 3b. Restart (machine, deploy, crash)

- The server process restores its last save through the original's Restore Network Game walk (start screen, Network
  Play, Restore Network Game, the game's name, Select File, Ok), which `season_net_run.py` already drives. On restore,
  `setup_assign_restored_network_managers` 0x8387e0 makes each manager with a password who is not on holiday computer
  controlled until its owner rejoins, read (note); with R2 every manager is on holiday anyway, so players simply rejoin
  with their password.
- **A relay deploy** (`cm0102-online` restart) drops the server's relay link and every joiner; the game process lives
  elsewhere and keeps running. `relay.c` reconnects after 2, 4, 8 … 30 s (reading note section 15) and re-registers with
  its code and token; joiners are Away and rejoin. Nothing is lost but a click in flight.

### 3c. Where the game processes live

| Option | For | Against |
|---|---|---|
| Inside the relay app `cm0102-online` | One app | The relay is Node on a 256 MB machine; a game needs about 300 MB+ and a CPU core while a day runs. Every relay deploy would end every season. **No.** |
| **One Fly app `cm0102-seasons`, one machine per season (recommended)** | A season's crash, memory or CPU spike touches only it; each machine can stop when its season is empty (section 5); deploys can go season by season | 26 machines to deploy; needs a small supervisor in the container (restore, save, health) |
| One app, several seasons per bigger machine | Fewer machines | One crash or a deploy ends several seasons; no per-season stop; not cheaper on Fly's prices (section 5) |

The server talks to the relay over the public address (`online.cm0102.app`) like any host, so the relay needs no
change beyond the host pass and the account limit (section 1c).

### 3d. The deploy guards

- **The relay guard** (`web/deploy/online/deploy.sh`) refuses while `GET /v1/running` counts any game with a human
  manager connected (`running()` in `online.mjs`). With season servers someone is nearly always on, so the guard would
  block every relay deploy, and `--wait` would wait for hours. A season game survives a relay restart (3b), so: the
  relay reports season games apart (`running`, `seasons`), and the guard counts only the others, printing how many
  season players will be sent to Away. Small change: `online.mjs` (mark a game registered with the service pass) and
  `deploy.sh`. Its check is `test/onlinedeploy.test.js`.
- **A new guard for `cm0102-seasons`**: a deploy of a season machine ends that season's process. The script asks the
  server to save first (a local admin call), waits for the save, deploys that one machine, and the new process
  restores. It runs per season, so `--wait` for "no player on this season" is realistic overnight. Version rule
  (section 1c, gap 3): after each engine deploy of the site, the season servers redeploy with the same commit.

## 4. Limits

### 4a. Managers per game (read)

- The screen manager has 16 channels; channel 0 is the host's. `disconnect_network` 0x7fc690 sends the quit packet and
  removes channels **1 to 15** (loop from `+0x380c` with count 0xf, 0x7fc76b..0x7fc7ae). The human turn and the restore
  walk 16 manager rows (0x5cdf2f, 0x8387e0). So a season server takes **15 human managers at once**, one fewer if the
  host must keep a manager of its own (U1). The relay's own cap is 16 (`MAX_MANAGERS`).
- A popular season (more than 15 who want to play) needs a second game of the same season. That is a product choice
  (section 6), not a code limit we can lift: the 16 channels are in the original's screen manager.

### 4b. Memory and CPU (measured)

All runs on the native build named at the top, in this container only, game files from the site, dummy drivers, with a
sampler reading `/proc/<pid>/status` (VmHWM, VmRSS) and `/proc/<pid>/stat` CPU time every 2 s.

| Run | Process | Peak memory (VmHWM) | Memory at the end (VmRSS) | CPU |
|---|---|---|---|---|
| `tests/smoke/network_run.py --joiners 3` (LAN; host makes the game, loads the database, three join; 112 s) | host | 279 MB | 191 MB | 23.4 s (database load and setup) |
| same | each joiner | 67 to 68 MB | 67 to 68 MB | about 9.7 s |
| `tests/online/season_net_run.py --days 30 --legs 1 --via lan` (England; local lobby; host + 3 joiners, a drop and rejoin, then 28 game days, 14 Jul to 4 Aug 2001, host on holiday, managers Away; 8 min) | host | 287 MB | 198 to 202 MB | **26.5 s for 28 game days** (57.0 s at day 194, 83.5 s at day 222, 148 s of wall time): about **0.95 CPU-seconds a game day**; idle at Manager Status about 5 % of a core |
| same | each joiner | 69 to 70 MB | | |
| same with `--nations all` (every nation's leagues; 14 min; the setup's "Creating Shortlists" alone took 44.8 s) | host | 302 MB at day 222, still rising slowly | 268 MB at day 194 | database load and setup about 110 CPU-s; **about 8.2 CPU-seconds a game day** (152 s of CPU at day 194, about 382 s at day 222, in about 225 s of wall time): one core flat out, so a day took about 8 s |

The first all-nations attempt stopped at game creation with "Another program on this computer uses port 6667": the
known clash of two games starting network play at the same moment on one computer (the loopback test 0x8af290,
reading note section 11, item 5), not a server matter. The second attempt passed. The runs' folders are not kept.

What this means (estimated):

- **Memory:** plan **512 MB to 1 GB per season game**. England alone is 290 MB at peak, every nation 302 MB after a
  month and rising slowly; a later season (2020s databases have more players), a long career (history grows) and a match with commentary
  add more. The browser reserves 896 MB for the engine (`memcheck.js`), a safe upper bound.
- **CPU:** a game day of July is about 1 CPU-second on this machine with England loaded, about 8 with every nation.
  A server of a full season database with all nations is CPU-bound while a day runs: with players waiting on each
  other, 8 s or more between Continue and the next day on one full core. Busy days (a full match day across
  Europe, the season change) are heavier and were not in these 28 days (not measured). On a shared Fly CPU (a share of a core, with bursts) a day may take several seconds; nobody waits on that between
  Continues except the players, who wait anyway. A shared CPU on Fly is a share of a core with bursts (its details were
  not on the pricing pages read), so 8 CPU-seconds may become far more on a busy day. **Unknown U5:** Fly's shared-CPU
  throttling over a season; slice 1 measures it on a real Fly machine, and a performance-1x ($33 a month) may be needed
  for all nations, or the season servers load fewer nations.
- Joiners in the browser cost the server nothing: their screens are drawn in their own tab. Traffic is the relay's:
  about 4.4 MB an hour from host to an active joiner, measured on PC (`2026-12-14-browser-online-play.md`, section 2).

## 5. Cost (Fly.io, read 19 December 2026)

Prices from `https://docs.fly.io/about/pricing` and `https://fly.io/pricing.md` (no date printed on either page; read
again before the build). Base region Ashburn/Secaucus; the relay is in Amsterdam, multiplier 1.038.

| Item | Price |
|---|---|
| shared-cpu-1x, 256 MB / 512 MB / 1 GB (docs page) | $2.19 / $3.69 / $6.70 a month |
| shared-cpu-2x, 2 GB (docs page) | $13.39 a month |
| performance-1x, 2 GB / performance-2x, 4 GB | $33.00 / $66.00 a month |
| Extra RAM | $6.00 per GB a month |
| Stopped machine | $0.15 per GB of root filesystem a month |
| Volume | $0.15 per GB a month; snapshots $0.08 per GB a month, first 10 GB free; daily snapshots kept 5 days by default |
| Outbound data | $0.02 per GB (North America, Europe); inbound free |

(The two pages disagree on the shared-cpu presets: `pricing.md` lists shared-cpu-2x 512 MB at $4.39, shared-cpu-4x 1 GB
at $8.78, shared-cpu-8x 2 GB at $17.55. Check the live machine sizes before the order.)

Per season server (estimated, Amsterdam):

- Machine: shared-cpu-1x 1 GB **$6.95** (1.038 × $6.70), or shared-cpu-2x 2 GB **$13.90** if U5 or the all-nations
  memory needs it.
- Volume 1 GB for saves: $0.15. Snapshots: within the free 10 GB for the pilot; about 26 × 5 × 0.1 GB = 13 GB for all
  26, about $0.25.
- Data out: the server sends the screens to the relay (about 4.4 MB an hour for each active player), and the relay sends
  them again. 10 players × 3 hours a day × 30 days ≈ 4 GB a month, $0.08 out of each app. Negligible.
- Game files and season databases in the image: about 0.5 GB plus one season zip; no extra cost (registry pulls free).

| Scale | Always on, shared CPU (1x 1 GB to 2x 2 GB) | Always on, performance-1x 2 GB ($34.27 in Amsterdam), if U5 needs it | Stopped while nobody plays (say 25 % of hours on) |
|---|---|---|---|
| **Pilot, 1 season** | **$7 to $15 a month** | $35 | about $2 to $9 |
| **3 seasons** | **$21 to $43** | $104 | about $6 to $26 |
| **All 26** | **$185 to $365** | $897 | about $46 to $227 |

Each row includes the volume and data of the list above. The performance column is the worst case: every nation loaded
(8 CPU-seconds a game day, section 4b) and Fly's shared CPU too slow for it.

"Stopped while nobody plays" means R1 taken one step further: when the last player leaves, the server saves and the
machine stops (Fly bills only the root filesystem); the Open games row stays (served by the relay from a list of
seasons) and a join starts the machine, which restores the save. The cost is a slower first join (machine start plus the
game's database load and restore: about 20 to 60 s, estimated from the 112 s setup run, which included typed setup
steps). Fly can also suspend a machine with its memory (faster), **unknown U6** whether it suits a game process. The
existing relay (shared-cpu-1x 256 MB, `web/deploy/online/fly.toml`) probably needs 512 MB once 26 seasons add their
players' sockets: +$1.50.

## 6. Product questions for the owner

1. **Who may join.** Hosting is members-only today: `online-play` in `web/features.js`, the host pass in
   `web/onlinepass.mjs` (`atLeast(level, need)`; Squad Player, or Club Legends while early). Joining any game is free.
   Choices: (a) free for everyone, like joining a friend's game; (b) members only (a join pass like the list pass);
   (c) free to watch and join, members keep a club Away longer (R4). We pay for the servers, so (a) costs us most.
2. **How many places a season.** 15 a game (section 4a). When full: a second game of the same season ("2003/04 #2"), or
   a waiting list.
3. **Moderation.** Kick (exists for hosts; a server needs it from the admin page, through the server); ban an account;
   abandoned clubs (R4: after how many days Away is a club free again?); names through the word filter (exists,
   `onlinefilter.mjs`); **the master password `sportsinteractive` (0x8232cf)**: keep the original's behaviour, or have
   the server's runtime refuse it on season servers (a change to what the original allows, so the owner decides).
4. **Pace.** R1 + R2 for the pilot? The idle timeout (10 minutes?) and whether a Continue timer (R3) comes later.
5. **The UI.** Inside the existing Online window (CLAUDE.md, "one area, one window"): a "Season servers" group at the
   top of the Open games tab (each season: date in the game, players on, places free, Join), and the player's own
   season clubs in My games with Join again. No new bar button, no new Settings tab.
6. **Early access.** A new feature key, for example `online-season-servers`, Club Legends first (skill `early-access`:
   its line, the gate, the period, the check that shows it). Pilot on the preview for admins first, as the CLAUDE.md
   beta rule says for a change players notice.
7. **Which season first.** 2001/02 (the game's own data, no download) is the simplest pilot.
8. **Seasons that end.** When a season server reaches 30 June, does it play on into the next season (a long career), or
   start fresh in its season each year?

## 7. Slices, risks, checks and estimates

Session = one author session of a slice, with its review round. Estimates assume the reviews find the usual number of
findings.

| # | Slice | Risk | Checks | Estimate |
|---|---|---|---|---|
| 0 | Owner's answers to section 6; a short spec | low | review of the spec | 0.5 session |
| 1 | **Headless host prototype**: the native Linux build in a container on Fly (one machine, preview only), started by a supervisor; makes a 2001/02 network game by a runtime walk; answers U1 (no host manager), U2 (boxes on the host over 60+ days), U5 (Fly CPU), the all-nations memory; a host pass for a service account (`lobby.c` sends `hostPass`), its account limit in `online.mjs`, the play version from the deploy (gap 3); one browser joins it (U3) | **high** (game code runtime, the engine version) | `network_run.py`, `season_net_run.py` (LAN and through a local relay), `browser_two_pages.mjs` with a native host, `npm test` (online), same-save sets (`same-save-check`: the walk and the pass must not touch single-player) | 3 to 5 sessions |
| 2 | **Pace rules R1 and R2** in server mode | **high** (game code, the day loop) | same-save sets (off in single-player), a new `tests/online/` run: 3 joiners, one idle, the day moves after the timeout and the idle club is Away; an empty server holds its date | 2 to 3 sessions |
| 3 | **Saves and restart**: saves every N minutes and at R1's pause, rotation on a volume, restore at start, the supervisor's health check | medium (saves) | a run that kills the server mid-day and checks the restore and the rejoin with a password; `same-save-check` | 2 to 3 sessions |
| 4 | **The Fly app `cm0102-seasons`** (Dockerfile with the game files and the season zips, one machine per season, its own deploy script and guard), and the relay guard change (section 3d) | medium | `test/onlinedeploy.test.js` extended; a dry run of the guard against a stand-in | 2 to 3 sessions |
| 5 | **The page**: the Season servers group in Open games, My games, the feature key and its gate, texts in 10 languages | low to medium | `npm test` (opengames, onlinepage), `online-check.mjs`, `invitecard-check.mjs`, the early-access check that shows it; skill `web-languages` | 2 to 3 sessions |
| 6 | **Moderation**: admin kick and ban from `/admin`, R4 after the owner's choice, the master password choice | medium (R4 is game state) | `npm test`, a run for R4 once U4 is read | 1 to 3 sessions |
| 7 | **Pilot**: one season on the preview for admins, then Club Legends, at least a week; measure CPU, memory, players, saves | low | daily look at the server's log and the relay's counts | 1 session plus a week |
| 8 | **More seasons**: 3, then all 26, a version follow after each engine deploy | low to medium | the deploy script per season | 1 to 2 sessions |

**Total: about 15 to 24 sessions**, 3 to 5 weeks of calendar time with the reviews and the pilot week. Routine slices
(4, 5) can run on Sonnet; 1, 2, 3 and 6 are engine, saves and sync work for the strongest model (CLAUDE.md, "Keeping
sessions and reviews cheap").

### Unknowns that would change the estimate

- **U1** a network game with no host manager. If the original needs one, the host keeps a manager on holiday at a club
  (that club is lost to players) or the runtime walk makes one at a small club. +0 to 2 sessions.
- **U2** boxes on the host's channel during a season. If some appear, each needs an answer in the runtime; a full-season
  run finds them. +1 to 3 sessions.
- **U3** a browser joiner on a native host (the same packets from the two builds). If they differ, the server runs the
  wasm engine under Node instead (no SDL; a much bigger change). +5 or more sessions.
- **U4** freeing an abandoned club (R4). Unread; could be simple (an existing Manager Status action) or need new game
  state handling.
- **U5** Fly's shared CPU on a season change. If too slow, performance machines ($33 a month each) or several seasons per
  machine; the cost table's top row moves up.
- **U6** stop or suspend a machine while empty (the cheap column of section 5).
- **The version rule** (section 1c): if every engine deploy forces a season restart, that is a step of every deploy for
  the orchestrator, or the site keeps serving the old engine to season joiners (`web/README.md` "Version matching": "the
  page can load the host's release for a joiner while the server still has it"), which is its own slice.

## Sources

- Code read for this note: `cm0102.exe` 3.9.68 at the addresses above; `web/online.mjs`, `web/onlinepass.mjs`,
  `web/server.mjs` (`playVersionOf`), `web/features.js`, `web/deploy/online/deploy.sh`, `web/deploy/online/fly.toml`,
  `src/recomp_rt/win/net_lobby.c`, `src/recomp_rt/win/relay.c`, `tests/smoke/network_run.py`,
  `tests/online/season_net_run.py`.
- Fly.io: `https://docs.fly.io/about/pricing`, `https://fly.io/pricing.md`, read 19 December 2026.
