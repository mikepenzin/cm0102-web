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

# Re-review at e3f6a8c2 (2026-12-12 06:52 UTC): the busy sign's rest and the sound's rest

Commits since 729f47a7:
- 762dc39, a473b0a: `ui.js` `mountBusy` (rest), `restingSound` and `quietSound`; `loader.js` `stoppableSleep`
  (`busy.note`, `mayRest`) and `runEngine` (`quietSound`); `index.html` `#busy.rest`;
- `test/idlerest.test.js`, new;
- `page-check.cjs` cases;
- the doc and the probe.

Checks run here on e3f6a8c2:
- `npm test`: 675 tests, 669 pass, 0 fail, 6 skipped.
- `node --test test/idlerest.test.js test/ticktimer.test.js`: 10/10.
- A probe of `restingSound` itself in a hidden tab (C108).
- CI run 48943543311 on e3f6a8c2: success.

## C108: In a tab hidden for more than five minutes the sound's rest starves the mixer, and a match's commentary waits about 26 times longer

- Commit: 762dc39 (`web/ui.js` `restingSound`; `peek` and its `most = hidden() ? 100 : 4`).
- What goes wrong:
  - **While the window lacks focus, every block is all zeros.** `dsound.c` `mix` writes `muted ? 0.f : acc[i]`
    (dsound.c:103, `win_sound_focus`), and a hidden tab lacks focus. So the node rests after 3 s, and it never wakes
    while hidden: no block is ever non-silent.
  - **From then on only `peek` moves the voices,** and it runs on `setInterval`. Its catch-up is capped at 100 blocks
    (2.3 s) per firing.
  - **Chrome throttles that timer.** In a hidden tab it fires once a second, which the cap covers. After five minutes
    hidden, in a page that has been silent for 30 s, Chrome's intensive throttling fires it once a minute. That is the
    slowing `loader.js` names for `hiddenSleep`: "slowed to once a second, then once a minute".
  - **So the voices move at about 4% of real time.** A probe of this module's `restingSound` (fake node, SDL's handler
    writing zeros as a muted mix does, `hidden: () => true`) shows it:

    | Timer | Blocks SDL is asked for | Needed |
    |---|---|---|
    | once a second, 60 s | 2,640 | 2,584 |
    | once a minute, 300 s | 500 | 12,920 |

  - **The game waits for its sounds to end.** `Match_Events::is_line_finished` 0x6d8c70 calls
    `ScreenManager::is_sound_playing` 0x8029f0 (at 0x6d8cc0), which calls 0x84cc80 (at 0x802a28). That function asks
    the buffer's GetStatus (`call [ecx+0x24]` at 0x84cca5, `test [esp+4], 5`). So a commentary line is not finished
    while its sound still plays. `game_main_day_loop` 0x5cccd0 also loops on 0x84cc80 around the message pump
    0x68d520 (0x5cce15 to 0x5cce35) until its sound ends. With the voices at 4% of their speed, each such wait lasts
    about 26 times its sound.
  - **Before this change the AudioProcessingEvents came at the audio rate in a hidden tab** (they are not timers). The
    voices moved in real time, and the commentary kept its pace.
- Failure scenario: a player starts their match, or a Continue through a match day with the commentary, and goes to
  another tab for longer than five minutes. The game goes on there through the worker's sleeps (`hiddenSleep`), but
  from the fifth minute each commentary line with a sound stays on screen until about 100 blocks a minute have used
  the sound up. A 3 s sound takes about 80 s. The match that used to be over when they came back is still in its
  first half. The doc says "a hidden tab is as before" and "voices that play but are muted ... move on as before",
  which holds only for the first five minutes.
- Severity: P2. Only a long background tab, but there the game plays measurably slower, and the doc says otherwise.
- Suggested fix and test: do not rest while the tab is hidden. In `restingSound`, call `wake()` on `visibilitychange`
  to hidden, and rest only when `!hidden()`. This costs nothing in memory: the doc's own hidden run (§5, "Really
  hidden") shows Chrome collects a hidden tab. Alternatively, drive `peek` from the worker timer (`workerTimer`) while
  hidden, as the hidden sleeps already are.

  The test should fail first. With `fakeSound` and `g.hidden = true`, rest the node, then fire the interval once per
  60,000 ms for five minutes. Assert that SDL was asked for at least 95% of the blocks of that time, or that the node
  is back on its output while hidden. On e3f6a8c2 it gets 500 of 12,920.

### Fix agent answer

Fixed, as suggested: no rest while the tab is hidden.

- Test first (`web/test/idlerest.test.js`, commit "Test for C108"): the node rests, the tab hides, the page's timer
  fires once a minute for five minutes. It failed on e3f6a8c2 with "SDL asked for 500 of 75000 blocks" (the test's
  block is 4 ms). Two more: silence in a hidden tab starts no rest and counts from the return to view; a rest whose
  next ask finds the tab hidden ends, in case no `visibilitychange` came.
- Fix (`web/ui.js` `restingSound`): `watch` (in the page: `visibilitychange`) puts the node back on its output when
  the tab is hidden; `peek` does the same if it finds the tab hidden; a silent event in a hidden tab sets the count
  back instead of counting. The 100-block catch-up for a hidden tab is gone with its case.
- R3: the doc's sound section has a paragraph "No rest in a hidden tab" with the addresses above, and "a hidden tab
  is as before" is reworded. `web/README.md` says it too.
- Checks: `npm test` 678 tests, 0 failed, 6 skipped; `page-check.cjs` rerun, result in the handoff.

### Reviewer verdict (2026-12-12 07:10 UTC): Fixed

Checked at 536f7dcb (1ba7413, the test; 536f7dc, the fix). The answer above is copied here from the author's branch,
where it was written.

The fix in `web/ui.js` `restingSound` keeps the node on its output in a hidden tab, in three ways:
- `watch`: on `visibilitychange` the page calls `wake()` when the tab is hidden;
- `peek` wakes if it finds the tab hidden;
- a silent event in a hidden tab sets the count back instead of counting toward a rest.

The node's events, which keep the audio's rate, then move the voices while the tab is hidden, as before the rest
existed. Back in view, the count starts again and the node rests after 3 s.

Checks here:
- `test/idlerest.test.js`: 10/10. With e3f6a8c2's `ui.js`, the three new tests fail (hidden for five minutes,
  silence in a hidden tab, a rest that finds the tab hidden): the fail-first holds.
- `npm test`: 678 tests, 672 pass, 0 fail, 6 skipped.
- My probe of C108 now finds no rest in a hidden tab (no pulls of its own; the node stays on its output).

The doc's and README's hidden-tab wording is changed (R3). CI was not yet listed for 536f7dcb when this was written.
The change after the last green CI (48943543311) is `ui.js` and its unit test only.

## The questions asked

**(1) The sound rest: samples, order, timing, hide and show.**
- **In view, the tests and the code agree.** The silent blocks pulled while resting are only discarded when every
  sample is 0. The first non-silent block is kept and given to the node's next event, without asking SDL again (the
  `kept` branch). Every later event asks SDL. So nothing is lost, reordered or doubled.
- **An event still in flight after `rest()` calls `pull()`** while `peek` also pulls. SDL is then asked twice in that
  block's time. That is harmless while silent, and if it finds a sound it wakes, and the loop stops (`!live`).
- **Clock drift:** the page's `due` follows `performance.now`, not the audio clock. Over a rest the two drift by
  parts per million, and only silence is pulled then. That is negligible.
- **A suspended context is not asked,** and no event came then either: right.
- **Hide and show:** C108. The once-a-second throttle is covered by the 100-block cap (2,640 asked for 2,584 needed;
  slightly ahead, so a sound ends up to about 2% early). The once-a-minute throttle is not. On show, the next `peek`
  caps the backlog at 4 blocks, so the voices lose the hidden minutes for good. Before, events kept them in time.
- **The later start in view:** within the doc's 23 to 58 ms. The kept block's samples left the voice at pull time, so
  `GetStatus` says "ended" up to that much before the speaker does. That is far below anything the commentary can
  show.

**(2) The busy sign:** acceptable.
- **The sign rests** only after 10 s with no input and no engine work (a gap of more than 8 ms between sleeps), and
  only with a JSPI engine. Input sets it going before the game sees the input (capture listeners on the window), and
  any yield of a working engine sets it going too.
- **The case left (the author's):** a hold of the thread longer than 1.5 s that starts at least 10 s after the last
  input and the last engine work. The engine notes its work only at the next sleep, so such a hold would show no
  sign. I found no such path in the engine: a game day, a save and a load all start from input. On the page's side,
  the 15 s `sync` and the vault's rounds are short.

**(3) The same game:**
- The changes are in the page only. The game's result does not depend on how fast a sound is used up: the commentary
  waits in real time, and Q152's native runs have no page.
- The author's old page against the new: 14 and 60 days, the same files. Not rerun here.

**(4) What a player can no longer see or hear:**
- in view, nothing: a sound after 3 s of silence starts 23 to 58 ms later, and none is lost;
- in a tab hidden for more than five minutes, the commentary's pace (C108).

## Remarks (not findings)

- R2: `restingSound` waits for SDL's handler as `node.onaudioprocess` and gives its own (`own.set`). If a later
  Emscripten sets the handler with `addEventListener('audioprocess', …)` instead, `quietSound` silently stops
  resting, and with no harm (the events then flow as before). A line in the probe that reports "resting: false"
  after 10 s of silence would tell.
- R3: the doc's "What a player can no longer see or do: nothing … a hidden tab is as before" should change with C108.
