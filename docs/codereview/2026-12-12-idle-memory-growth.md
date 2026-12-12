# Review: claude/idle-memory-growth (idle tab memory: the engine's short sleeps on one repeating timer)

Reviewed: f363b4ad (code: f5ffff5b `web/ui.js` tickTimer, `web/loader.js` stoppableSleep, `web/test/page-check.cjs`,
`web/test/ticktimer.test.js`) and 729f47a7 (docs and probes only since f363b4ad: the same-game section, `samegame_probe.mjs`,
`compare_saves.py`). Base: main c5d5fd41. Reviewed 2026-12-12 02:49 UTC.

Findings: none.

## What was checked

**(1) Timing and the same game (Q152).** The game's clock imports are checked against `cm0102.exe` itself (not the function map):
- `strings` on the exe: no `GetTickCount`, `timeGetTime`, `QueryPerformanceCounter` or `Sleep`. The only clock imports are
  `GetSystemTimeAsFileTime`, `GetLocalTime` and `GetSystemTime`.
- `clock()` 0x947299 calls `[0x967144]` (GetSystemTimeAsFileTime) at 0x9472a3, subtracts `[0xde2ff0]` at 0x9472b7, and
  divides by 0x2710 at 0x9472cd.
- `time()` 0x946ebb calls `[0x967148]` and `[0x96714c]`. It has 19 call sites, matching the doc.
- 0x696d4b calls 0x946ebb, and 0x696d51 calls 0x9469fa with the result.
- 0x81b95e is `e8 ad0b0f00` (a call to 0x90c510, which is `jmp 0x947299`), followed by `a3 20 71 dd 00`
  (a store to 0xdd7120).

So every clock the game reads is wall time. In the runtime (`kernel32.c` `clock_us`, `system_time`) that is the host
clock, or the test clock under `RECOMP_FIXED_CLOCK`. Neither depends on how long a sleep takes. The runtime sleeps
only 0 ms (`host/web.c` `rt_web_yield`, `rt_web_breathe`) and 1 ms (`user32.c`: `GetMessageA`, `idle_rest`, the
button and scrollbar repeat waits), all at or under `SHORT_SLEEP_MS`. Those sleeps are unchanged; only the page's
wrapper around them changed. The native same-save checks do not run the page at all. The author's browser same-game
table (14 and 60 days, old and new sleep, the same files) agrees. I did not rerun that probe.

**(2) Input latency.** I measured `tickTimer` with real timers in node (200 back-to-back sleeps each):

| Sleep | Min | Median | Max | Woke early |
|---|---|---|---|---|
| 0 ms | 3.09 | 4.11 | 8.00 | 0 |
| 1 ms | 3.08 | 4.11 | 5.06 | 0 |
| 5 ms | 5.08 | 8.20 | 12.00 | 0 |
| 16 ms | 16.28 | 16.34 | 19.74 | 0 |

The engine's sleeps of 0 and 1 ms wake within one 4 ms tick. The old chain of nested 0 and 1 ms `setTimeout`s was held to
4 ms by the nesting rule: the doc counted 243 a second, about 4.1 ms each. So a key or click waits no longer than
before. The match is paced by the present at 16 ms by `SDL_GetTicks64` (`user32.c:592`), not by the sleep length.

**(3) Hidden tabs, stop and restart, Asyncify.**
- **Hidden tabs:** `document.hidden && hiddenSleep(ms)` is tested first, so the hidden path is unchanged. With no
  worker it falls back to the throttled tick timer, the same throttling the old `setTimeout` had.
- **Stop:** `letEngineGo` rejects through `engine.wake`. The leftover waiter later resolves a promise that has
  already settled, which does nothing. The interval rests after 250 empty ticks (1 s).
- **Restart and reload:** these leave the page, so the module state goes with it. page-check's reload check passes
  with the tick timer running.
- **Asyncify:** `stoppableSleep` returns false without `WebAssembly.Suspending`, so the Asyncify engine (iPhone, iPad,
  Safari) is unchanged and keeps the growth. The doc's next step 4 says so.

**(4) What a player can no longer see or do:** nothing. No screen, option or behaviour is removed. `?ticksleep=0` keeps
the old sleep for comparison. It is a fix, not a feature, so no `features.js` line is needed. It goes to the admin
preview, per the orchestrator.

## Checks run (on f363b4ad; 729f47a7 changes no code)

- `npm test`: 668 tests, 662 pass, 0 fail, 6 skipped. `node --test test/ticktimer.test.js`: 3/3.
- `page-check.cjs`: 177 ok, exit 0, including "sleeps on the page's one repeating timer … {"sleeps":0,"made":1,"ticks":253}"
  and "?ticksleep=0: the engine's own sleep runs, as before".
- `whatsnew-check.mjs`: all ok.
- Fail-first: page-check with main's `loader.js` and `ui.js`: the new check FAILs with {"sleeps":6,"made":0,"ticks":0}, and the other 176 pass (exit 1). The check catches the old sleep.

## Remarks (not findings)

- R1: a sleep of 5 to 16 ms wakes at the first tick after its end, up to about 4 ms late (5 ms: median 8.2 above). No
  runtime caller sleeps that long today. If one ever does, `SHORT_SLEEP_MS = 4` (only sleeps of up to one tick go to the tick timer) would keep the longer ones on time.
- R2: not run by the author or by me: the native same-save set (no game code changed), a match, a loaded save, and the
  browser same-game run with the vault on.
