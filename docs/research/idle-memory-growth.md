# A tab that sits idle grows: the cause

12 December 2026. Investigation, with a small fix on this branch (`claude/idle-memory-growth`) for review. Nothing here
is on main.

## Summary

- **Reproduced.** The real engine (0.8.1, `files.json` release 776076c3922a), a new game, then no clicks: the renderer
  grows 6.0 to 6.6 MB a minute (`RssAnon`), the same in headless Chromium 147, in a real window of Chrome 158, on the
  start screen, in the game, and with the Asyncify engine.
- **The allocator is Blink's garbage-collected heap** (`blink_gc`, Oilpan), not V8's code, not the canvas, not the GPU,
  not malloc, not PartitionAlloc. The objects are **timers**: `DOMTimer`, `ScheduledAction`, `V8Function`,
  `ScriptStateProtectingContext`. They are dead (a forced collection frees all of them and the process goes back to
  where it started).
- **Why.** A game that waits for the player sleeps 1 ms at each input poll (`user32.c` `idle_rest`, `SDL_Delay(1)` =
  `emscripten_sleep(1)`). Emscripten's sleep is `setTimeout`, so the page makes about **243 timers a second**. Each
  leaves about 350 bytes in Blink's heap. Blink's heap is only collected with a full V8 collection, and an idle game
  causes none: V8's own heap does not grow (its short-lived objects go in the small collections, one every 3.5 s), so
  V8 sees no reason for a full one.
- **It does not grow for ever.** Between minute 39 and 40 Blink's heap reached 234 MB and Chrome collected it. But the
  234 MB stayed with the process: the tab sat at 900 MB instead of 668 MB for the rest of the hour, and the heap filled
  again inside that room. So an idle tab costs about **230 MB more** from the 40th minute on, which is a third more
  than the game needs.
- **A really hidden tab does not show it.** There the sleeps go through the worker (`ui.js` `workerTimer`), and Chrome
  collects often: the process went up and down between 517 and 583 MB over 10 minutes, with no trend.
- **The fix on this branch** (page only, JSPI engine): in view, the sleeps of up to 16 ms wait on one repeating 4 ms
  timer instead of a new timer each. The timer objects are gone (0 MB of `DOMTimer` after 120 minutes). What is left is
  about 2.4 MB a minute from two smaller sources (below), also dead objects.
- **The fix alone delays the cost, it does not remove it.** In a 120-minute run of the fixed page the tab reached the
  same ceiling: Chrome collected at the same heap size (about 236 MB), between minute 109 and 110 instead of 39 and 40,
  and the tab then sat at 907 MB. So a game left idle for under about 110 minutes is lighter (at 40 minutes: 751 MB
  instead of 895), and one left for longer ends where it did before. The ceiling goes only when the two smaller
  sources go too.
- Two smaller sources, **now also changed on this branch** (section 6): the busy sign's animation (about 1.5 MB a
  minute in the game) and the sound's `AudioProcessingEvent`s (about 0.5 MB a minute). The busy sign rests while
  nothing happens, and the sound's node gets no events while nothing sounds. With all three, 120 minutes idle: 666.4 MB
  at minute 2, 684.8 MB at minute 120 (0.16 MB a minute, against 6 before any change and 2.4 with the timer fix
  alone), no collection by Chrome, and 670.5 MB after a forced one. Not exactly flat: what is left is the page's own
  housekeeping (below). At this rate the heap reaches the size at which Chrome collected (236 MB) after about 40 hours.

## 1. How it was measured

The engine and the clean files came from the main site (`files.json`), served by `web/server.mjs` on this machine, as
in `docs/web-port/memory-reserve.md` (branch `claude/memory-reserve`). Two probes, in `tools/research/idle-memory/`:

- `idle_probe.mjs` (Playwright): the runtime's test script plays a new game (England, Arsenal, widescreen) to the first
  news, then N minutes with no input. Each minute: `RssAnon` and PSS of every Chromium process of this run (`/proc`), and
  the page's JS heap. With `TRACE=1`: Chromium's memory-infra dumps (`Tracing.start` with
  `disabled-by-default-memory-infra`, `Tracing.requestMemoryDump`, detailed), and the difference between dumps by
  allocator. `GC=1`: a forced collection at the end (`HeapProfiler.collectGarbage`), then one more sample and dump.
  `PATCH=` puts small experiments into the page before its scripts.
- `hidden_probe.mjs` (the DevTools protocol by hand): Playwright makes every tab believe it is in view (its focus
  emulation), so `document.hidden` stays false whatever is in front. This probe starts Chrome itself, opens a second
  tab in front, and checks `document.hidden` is true.

Browsers: Playwright's headless Chromium 147 (`chromium_headless_shell-1243`) and Chrome for Testing 158.0.8127.88 in a
real window under `xvfb`. Linux, 4 cores, 15 GB.

**Two earlier numbers were wrong tools, not wrong facts.** "The page's JS heap is flat at 10 MB" came from
`performance.memory`, which Chrome rounds and refreshes rarely; with `--enable-precise-memory-info` it reads 106 MB
(the game files' buffers are counted) and is flat too. And it never covered Blink's heap: timers are not JS objects.

## 2. Reproduction

Renderer `RssAnon` in MB. Minute 0 is 20 s after the first news (the page still frees its start-up memory in the first
minute, so the rates are taken from minute 1).

| Run | min 1 | min 5 | min 10 | a minute | after a forced collection |
|---|---|---|---|---|---|
| JSPI, headless, in the game (no tracing) | 667.0 | 690.1 | 723.2 | 6.2 | not asked |
| JSPI, headless, in the game (tracing on) | 666.3 | 687.9 | 721.1 | 6.1 | not asked |
| JSPI, Chrome 158 in a window (xvfb), in the game | 675.3 | 697.8 | 730.7 | 6.2 | 674.4 |
| JSPI, headless, the settings screen of a first start | 350.6 | 375.1 | 407.9 | 6.4 | 349.2 |
| Asyncify (`?engine=asyncify`), headless, in the game | 681.3 | 703.4 | 736.2 | 6.1 | 682.5 |
| The page alone, Start not clicked | 27.4 | 30.6 | 34.0 | 0.7 | 27.5 |

The GPU process (45 MB) and the browser process (600 MB: it holds the game files of the first visit) do not move.

Counted in the page (`PATCH=count`), in the idle game: 14,560 `setTimeout` calls a minute (243 a second), all of 4 ms
or less; no `requestAnimationFrame`, no WebGL draw, no texture upload. So the draw loop and the canvas are not it: an
idle game presents no frame. The log stayed at 7.5 KB.

## 3. Which allocator

memory-infra, the renderer, MB (JSPI, headless, 60 minutes idle, the old sleep):

| Minute | `blink_gc` (heap) | its live objects | `DOMTimer` | `v8` | `malloc` | renderer `RssAnon` |
|---|---|---|---|---|---|---|
| 0 | 17.3 | 7.1 | 1.1 | 15.1 | 82.8 | 668 (min 1) |
| 10 | 67.2 | 55.7 | 23.3 | 13.6 | 89.9 | 725 |
| 20 | 122.6 | 109.8 | 46.5 | 15.5 | 99.2 | 785 |
| 30 | 179.3 | 164.1 | 69.8 | 17.1 | 103.7 | 846 |
| 40 | 233.7 | 4.9 | 1.3 | 18.9 | 88.9 | 895 |
| 50 | 233.7 | 59.2 | 24.6 | 18.7 | 96.0 | 897 |
| 60 | 233.8 | 113.4 | 48.0 | 18.4 | 102.7 | 900 |
| after a forced collection | 12.1 | 3.0 | 0.6 | 11.5 | 81.8 | 667.8 |

`partition_alloc` (283 MB: the wasm memory's written pages and array buffers), `gpu` (17), `webgl` (15.2), `cc` (3) and
`skia` (0.1) did not change in any run. V8's heap is 13 to 19 MB throughout: no code-space growth, so tier-up is not it.

What the 45.7 MB of ten minutes is made of (the Asyncify run, the same in the others):

| Blink object | MB in 10 min |
|---|---|
| `DOMTimer` | 21.9 |
| `ScheduledAction` | 7.3 |
| `V8Function` | 4.2 |
| `ScriptStateProtectingContext` | 3.0 |
| `AudioProcessingEvent` | 2.8 |
| `HeapVectorBacking<ScriptValue>` | 1.8 |
| style and animation objects (`ComputedStyle`, `InterpolableTransformList`, `RotateTransformOperation`, `AnimationFrameTimingInfo`, …) | about 5 |

In `/proc/<pid>/smaps` the whole growth is in one anonymous `rw-p` mapping (Blink's heap cage; the WebGL context object
of the dump has an address inside it).

**The collections** (`--js-flags=--trace-gc`, the renderer's own output): the last full collection ("Mark-Compact") is
104 s after the page started. After that, with the game idle, only "Scavenge" lines, one every 3.5 s, 7.2 → 6.5 MB.
The forced collection at the end is the next Mark-Compact, and it frees the timers. In the 60-minute run Chrome made
one by itself between minute 39 and 40, when Blink's heap was at about 234 MB; the heap's pages stayed with the process.

## 4. The suspects, one at a time

| Suspect | Result |
|---|---|
| The draw loop, the canvas, `getImageData`/`putImageData` | Not it. The canvas is WebGL (SDL2); an idle game draws nothing (0 draws, 0 uploads, 0 animation frames in 10 minutes). `webgl`, `gpu`, `cc`, `skia` are flat. |
| JSPI's suspend and resume at each sleep | Not it as such. The Asyncify engine grows the same 6.1 MB a minute. What both share is the sleep's `setTimeout`. V8's heap is flat in both. |
| wasm tier-up | Not it. `v8` stays 13 to 19 MB; the growth is not in V8. |
| The console and the log | Not it. The log does not grow while idle (7.5 KB), and nothing is printed. |
| The Asyncify engine | The same growth, the same objects. |
| The sleep's timers | **It.** 243 a second; `DOMTimer` and the three objects each timer owns are 80% of the growth. With the sleeps on one repeating timer (`PATCH=interval`, then the fix), `DOMTimer` is 0. |

**Really hidden** (Chrome 158 in a window, a second tab in front, `document.hidden` true, the old sleep): the sleeps go
to the worker, 890 a second (a worker's 1 ms timer is not held to 4 ms). `RssAnon`: 628 in view, then 674, 549, 523,
537, 560, 543, 517, 583, 557 over the hidden minutes: up 30 MB in a minute, then collected, again and again. No
trend. So Chrome collects a hidden tab; the pile-up is a tab in view. (The memory-infra dumps of this run were not
matched to the renderer; the probe is corrected since, the run was not repeated. 890 wake-ups a second in a hidden
idle tab is a battery cost, a separate matter.)

**Headed or headless**: the same (table in 2). **Start screen or in the game**: the same.

## 5. What it means for players

- A game left open in view, with nobody clicking, is about 230 MB heavier after 40 minutes, and stays so. On this
  machine: 900 MB instead of 668 MB in the renderer (minute by minute: 877 at 35, 903 at 39, 895 at 40, 900 at 60).
- Chrome's memory warning and a phone's limit count this memory like any other. For a tab already at 670 MB, 230 MB
  more is a likely push over the line. It fits "sudden stop … while in the game" after the game sat open. It is not
  proven that it is the cause of those reports: no report was read for this, and Android Chrome was not measured (a
  phone's Chrome collects under memory pressure, which may come sooner than the 234 MB).
- iPhone and iPad (WebKit) were not measured. Blink's heap is Chrome's; Safari keeps timers differently.
- While the player plays, clicks and days make V8 collect, and the timers go with it. The growth is a tab left alone.

## 6. The fix on this branch

`web/ui.js` `tickTimer`, used by `web/loader.js` `stoppableSleep` (the page's wrapper of the JSPI engine's sleep, which
already sends hidden sleeps to the worker): in view, a sleep of up to 16 ms waits on one repeating 4 ms timer and ends
at the first tick after its time. A longer sleep keeps the engine's own `setTimeout`. The timer stops after a second
without a sleep. `?ticksleep=0` in the address gives the old sleep, to compare. Page files only; no engine build.

Why 4 ms: a browser runs a chain of 0 or 1 ms timers every 4 ms (the HTML rule for nested timers), which is the 243 a
second measured. The tick is the same rate (250 a second). One difference: a 0 ms sleep in the middle of work (every
12 ms, `rt_web_yield`) waited 4 ms and now waits for the next tick, 2 ms on average. A day's work gets slightly more of
the time. No game code changed, and the game is the same (below).

### The same game (Q152)

**Played.** `tools/research/idle-memory/samegame_probe.mjs` plays the same-save check's run in the browser with the
real engine: `-seed 1`, `RECOMP_FIXED_CLOCK=1`, a new game (England, Arsenal), Go on Holiday, and the runtime's test
save (`RECOMP_SAVE_AFTER_DAYS`, `testrun.c`). `compare_saves.py` compares the saves file by file as the game reads
them (`smoke_run.save_files`). The runs play with `?vault=0`, so the save stays in memory where the probe reads it.

| Days | Run | Sleep | Timers made by sleeps | Ticks | Seconds | Against `old` |
|---|---|---|---|---|---|---|
| 14 | old | `?ticksleep=0` | 7,969 | 0 | 91 | |
| 14 | again | `?ticksleep=0` | 7,966 | 0 | 91 | 111 files, the same |
| 14 | tick | the fix | 0 | 8,988 | 91 | 111 files, the same |
| 60 | old | `?ticksleep=0` | 9,311 | 0 | 126 | |
| 60 | tick | the fix | 0 | 10,197 | 121 | 112 files, the same |

**Read.** What the game can know of time, from `cm0102.exe` (disassembled for this; it agrees with
`docs/research/2026-10-14-import-inventory.md`, 4.2):

- The import table has no `GetTickCount`, `timeGetTime`, `QueryPerformanceCounter`, `SetTimer` and no `Sleep`. The
  clocks are `GetSystemTimeAsFileTime` (slot 0x967144), `GetLocalTime` (0x967148) and `GetSystemTime` (0x96714c).
- `clock()`, 0x947299: `GetSystemTimeAsFileTime` (call at 0x9472a3) minus the start time at 0xde2ff0, divided by
  10,000 (0x9472cd): milliseconds since the start. Its start is set at 0x9472dc. It has two callers: the pump at
  0x68d5a2 and the wrapper 0x90c510.
- `time()`, 0x946ebb: `GetLocalTime` (0x946ec8) and `GetSystemTime` (0x946ed2). 19 call sites.
- The two seeds from time: 0x696d4b calls `time()` and gives it to 0x9469fa at 0x696d51 (the seed of `rand()`,
  `kernel32.c`); 0x81b95e calls 0x90c510 (`clock()`) and stores it at 0xdd7120 (the random seed when there is no
  `-seed`, import inventory line 101).

So the game reads the host's clock and nothing else: it does not count sleeps or wake-ups, and the fix changes
neither clock (`kernel32.c` `clock_us`, `system_time`). A seed taken from the clock differs from one start of the
game to the next with or without the fix; with `-seed` and the test clock the game is the same (the table above).
What reads the millisecond clock while playing only waits: the holiday hold (0x762245 to 0x762259, `holiday.c`: "counts
time, not passes of the screen loop, and changes no game state") and the text and hover timers. That sleeping itself
changes no decision is already a same-save run on the desktop (`smoke_run.py` `sleep-off`, `RECOMP_IDLE_SLEEP=0`). The
runtime's own sleep code is unchanged (`user32.c` `idle_rest`, `host/web.c` `rt_web_yield`): the fix is in the page's
wrapper, after the game has asked to sleep.

Not run: the native same-save set (no native build on this machine, and no game code changed), a loaded save, a
match, and a game with the vault on.

### Memory with the fix

Measured with the real engine (JSPI, headless, in the game, the fixed page):

| Minute | renderer `RssAnon` | `blink_gc` | `DOMTimer` | `setTimeout` calls since the start of idle |
|---|---|---|---|---|
| 1 | 664.7 | 16.6 (min 0) | 0 | 0 |
| 10 | 680.2 | 24.9 | 0 | 0 |
| 20 | 703.5 | 45.9 | 0 | 0 |
| 30 | 727.1 | 67.2 | 0 | 0 |
| after a forced collection | 665.1 | 10.9 | 0 | |

So 6.2 MB a minute became 2.2.

The same page for 120 minutes (another run; its first minute is higher because the start had not settled):

| Minute | renderer `RssAnon` | `blink_gc` | of it live objects | `AudioProcessingEvent` | `DOMTimer` |
|---|---|---|---|---|---|
| 10 | 680.3 | | | | |
| 20 | 704.0 | 45.9 | 30.7 | 5.6 | 0 |
| 40 | 751.1 | 89.0 | 61.4 | 11.5 | 0 |
| 60 | 798.5 | 131.2 | 92.0 | 17.4 | 0 |
| 80 | 845.8 | 173.5 | 122.7 | 23.4 | 0 |
| 100 | 893.3 | 215.9 | 153.3 | 29.3 | 0 |
| 109 | 914.5 | | | | |
| 110 | 907.5 | | | | |
| 120 | 907.5 | 236.0 | 17.5 | 3.1 | 0 |
| after a forced collection | | 10.9 | 2.1 | 0.1 | 0 |

A steady 2.4 MB a minute (680.3 → 914.5 in 99 minutes), with no slowing, until Chrome collected by itself between
minute 109 and 110, at the same heap size as on the old page (about 236 MB; there 234 MB between minute 39 and 40).
After it the objects were gone (153 → 17.5 MB) but the heap's room stayed with the process: `RssAnon` stayed at 907 MB
for the last ten minutes, as the old page stayed at 900. (The probe did not read `RssAnon` after this run's forced
collection; in the 30-minute run it went back to 665.1.)

So the fix makes the idle tab reach the ceiling 2.7 times later (110 minutes, not 40), and does not lower the ceiling.
A game left idle for longer than that costs the same 230 to 240 MB as before. Lowering it needs the two sources below.

**What is left** (30 minutes, 41 MB of objects): `AudioProcessingEvent` 8.6 and its `ScriptValue` vectors 5.4 (the
sound: SDL2's `ScriptProcessorNode` asks for samples all the time, sound or not); style and animation objects about 20
(the busy sign, `ui.js` `mountBusy`: an animation set back to its start four times a second, and a spinner that turns
while nobody sees it). With the busy sign's animation off in the probe (`PATCH=nobusy`), 10 minutes: `RssAnon` 666.6 →
671.7 (0.5 a minute), `blink_gc` 13.8 → 14.6, of which `AudioProcessingEvent` 2.4.

### The busy sign and the sound (added after the 120-minute run above)

**The busy sign** (`ui.js` `mountBusy`). It is an animation that would fade in after 1.5 s, set back to its start four
times a second by a timer; each setting back is a new style and frame for Chrome, and with it the spinner's turn is
worked out again. Its look and its timing are unchanged. What is new: once nothing has happened for 10 seconds it
rests (the animation paused at its start, the spinner paused, no timer), and it goes again at the first thing that
happens:

- the player's input (pointer, key, wheel, touch, the window's focus; listeners at the window, before the game sees
  the input), and
- the engine at work: more than 8 ms between the end of one of its sleeps and the next (`loader.js` `stoppableSleep`).
  A game that waits sleeps again within a fraction of a millisecond; one at work sleeps every 12 ms (`host/web.c`
  `rt_web_yield`) or 100 ms (`rt_web_breathe`).

It rests only with a JSPI engine (the page sees its sleeps); with the Asyncify engine and before the engine starts it
goes all the time, as before. `?busyrest=0` gives the old behaviour.

A first version took a 0 ms sleep for work. The wait for input also sleeps 0 ms every 12 ms (`rt_web_yield` at each
poll), so the sign never rested in the real game (1 MB a minute stayed) though the page check, whose stand-in engine
sleeps 5 ms, passed. The real-engine probe now prints at each sample whether the sign rests and which animations run.

**The sound** (`ui.js` `restingSound`, `quietSound`). SDL asks for samples through a `ScriptProcessorNode`: an event
for each block of 1024 frames, 43 a second, sound or not. After 3 seconds of blocks that are all zero the page takes
the node off its output (Chrome then sends it no events) and asks SDL's handler for the blocks itself, at the same
rate, into two buffers of its own that it uses again. The game's mixer (`dsound.c` `mix`) is asked as before: voices
that play but are muted (the window without focus) move on as before, and with no voice playing nothing is taken. The
first block that is not all zero is kept; the node goes back on its output and its next event gets the kept block;
every later event asks SDL as before. So a sound has every sample, in order, through SDL's own node. A context that
is suspended is not asked (no event came then either). JSPI engine only; `?soundrest=0` gives the old behaviour.

**A sound after a rest under load** (review R8; `tools/research/idle-memory/wake_probe.mjs`). The page check's sound
case failed in CI with 40,832 of 40,960 samples heard, one 128-sample step short. No block is lost at the wake. With
the page's thread held 20 ms in every 60 and four busy processes beside it, in 40 pages each way: the recorder node
heard a wrong count in 8 pages with the rest and in 10 without it, and the node's own events carried all 40,960
samples in order in all 80. So the loss is Chrome's `ScriptProcessorNode` when the page's thread is late (a step
dropped or repeated, at the sound's source or at the check's recorder), as it was before this change, and a player
with a held thread hears it with or without the rest. The page check now reads what the node's events carry; the
recorder only shows that the node is back on its output.

**No rest in a hidden tab** (review C108). A hidden tab lacks focus, so the mixer writes zeros while its voices
play (`dsound.c` `mix`, `muted`), and the game waits for a sound to end: `Match_Events::is_line_finished` 0x6d8c70
calls `ScreenManager::is_sound_playing` 0x8029f0 (at 0x6d8cc0), which asks the buffer's status through 0x84cc80. The
page's asking runs on a timer, and Chrome runs a hidden page's timers once a second and, after five minutes, once a
minute; the node's events are not timers. The first version rested there too and asked for 500 of the 12,920 blocks
of five such minutes, so a commentary line with a sound would have lasted about 26 times as long. Now the node goes
back on its output when the tab is hidden (`visibilitychange`, and at the page's next ask), and silence in a hidden
tab starts no rest. A hidden tab is collected by Chrome (section 4, "Really hidden"), so this costs no memory.

What differs for a player: a sound that follows 3 seconds or more of silence starts later by the wait for the node's
next event, one to two blocks (23 to 46 ms at 44.1 kHz) plus up to 12 ms of the page's asking. A sound that follows
another within 3 seconds is exactly as before.

**120 minutes with all three** (real engine, a new game left on its first screen, the window in view and in focus;
the same probe as the run above). The busy sign rested at every one of the 120 samples (no animation running), no
page error.

| Minute | Timer fix alone, MB | All three, MB | `blink_gc` objects, all three, MB |
|---|---|---|---|
| 2 | 665.4 | 666.4 | |
| 20 | 704.0 | 667.9 | 3.3 |
| 40 | 751.1 | 671.1 | 5.1 |
| 60 | 798.5 | 674.1 | 6.9 |
| 80 | 845.8 | 677.7 | 8.8 |
| 100 | 893.3 | 681.0 | 10.8 |
| 120 | 907.5 (after Chrome's collection) | 684.8 | 12.6 |
| after a forced collection | | 670.5 | 1.7 |

`DOMTimer`, `ScheduledAction` and `AudioProcessingEvent` are 0 in every dump. The rise is 18.4 MB in 118 minutes,
0.16 MB a minute: `blink_gc` objects 0.09 (dead: a forced collection frees them), `malloc` 0.07 (81.1 → 89.1, 85.5
after the collection), V8 0.03. At minute 120 the largest classes are `Event` 1.8 MB, `IDBTransaction` 1.6,
`IDBRequest` 0.9, `IDBAny` 0.5, the `LockManagerSnapshot` of `navigator.locks.query()` 0.3: the page's own regular
work on the browser's storage while a game runs (`loader.js`: `sync` every 15 s, and the question "is the turn still
this tab's" before each write, `stillMine`), not the engine. It was there before any change, under the larger sources.
It is not changed here: it is the saves' path.

**Checks run on this branch** (on the code with all three changes): `npm test` in `web/` (675 tests, 0 failed, 6
skipped; `test/ticktimer.test.js` and `test/idlerest.test.js` are new); `page-check.cjs` (183 ok, no FAIL; main: 176)
and `whatsnew-check.mjs` (all ok). The same game, old page (`?ticksleep=0&busyrest=0&soundrest=0`) against new: 14
days, 111 files the same; 60 days, 112 files the same. Not run: the other browser checks, `i18n-check` (no text a
player reads is changed), WebKit, Android, a sound of the real game. The page check's JSPI case is changed: it asked that the stand-in engine's own
sleep runs; it now asks that in view the engine's own sleep is *not* called and exactly one 4 ms timer ticks, and that
`?ticksleep=0` gives the old behaviour. Run against the page with the old sleep, the first of these fails (`{"sleeps":5,"made":0,"ticks":0}`).

What a player can no longer see or do after it: nothing. The game runs as before. In a hidden tab the sound does not rest
(C108 above), so the game's sounds and its waits for them are as before; the busy sign may rest there, where no one
sees it, and goes at the first input as in view.

## 7. Proposed next steps (not built)

1. **Review and ship the fix** of section 6. It changes how every Chrome player's game waits, so it is a candidate for
   the preview first (the orchestrator's and the owner's decision).
2. (Built, section 6: the busy sign.)
3. (Built, section 6: the sound.) A further step would be an engine build whose SDL feeds an `AudioWorklet`, which
   would also end the 43 events a second while a sound plays; while a sound plays the player is there, and Chrome
   collects.
4. **The Asyncify engine** (iPhone, iPad, Safari) keeps Emscripten's sleep. It is not wrapped by the page. If WebKit
   shows the same on a real device (Safari's Web Inspector, Timelines, Memory), the same tick can be given to it
   through `Module` before the engine starts. Not measured here: no WebKit on this machine.
5. **The engine's idle sleep**: 243 wake-ups a second for a game that waits is also processor and battery. A longer
   sleep after some seconds without input (16 ms) would cut both. Engine code: its own branch, same-save checks.
6. **The hidden tab's worker sleep** runs 890 times a second. Holding it to 4 ms would cost nothing in speed for an
   idle game; for a holiday in a hidden tab it would slow the days, so it needs a measurement first.
7. **The page's storage housekeeping** while idle (0.09 MB a minute of dead `IDBRequest`, `IDBTransaction`, `Event`
   and lock snapshots, section 6): what is left of the idle growth. `sync` every 15 s could skip its reads while the
   engine has written nothing since the last one. Saves and sync: its own branch and review.
8. A check on a real Android phone (chrome://inspect, a memory-infra trace or `chrome://tracing`) of the unfixed and
   the fixed page: is the idle growth there, and when does Chrome collect.

## Needs the owner

- Nothing a player sees or does is removed.
- The sound: a sound after 3 seconds or more of silence starts 23 to 58 ms later than before (it is whole and in
  order). Not tested with a sound of the real game: the probe's run reaches no match.
- The busy sign: it looks and times as before. One case in which it would not show: the game starts seconds of
  work by itself, with no input in the 10 seconds before and no work of more than 8 ms in that time. I know of no
  such case (work follows a click or a key, or goes on from earlier work).
- The fix changes the engine's waiting for every Chrome player. Straight to main as a small fix, or the preview first?
