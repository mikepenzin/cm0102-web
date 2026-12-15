# Review: claude/online-host-silent

Branch head b55edad0c41bafd9dd70d547432661f982be4b2a, from main cb9007a8. This is a full review. It fixes the owner's
live report of 15 December 2026: they hosted a game and saw no invite link and no reason.

### Reviewer verdict (2026-12-15 06:33 UTC): no findings

Checks run (worktree at b55edad0, npm ci):
- `node --test test/onlinepage.test.js test/online.test.js`: 30 pass, 0 fail.
- Fail-first, with online.js and onlineui.js from 21f41e63: onlinepage.test.js fails (it needs `fetchHostPass`, which
  that commit lacks).
- `node web/test/online-check.mjs`: exit 0, 28 ok lines, none failed.
- A probe of online.js, deleted after the run (see (a)).
- Not rerun here: npm test, I18N_STRICT, phonehost-check, browser_two_pages, browser_restore_host (JSPI and Asyncify)
  and same-save. They are the author's runs, and there are no game files or emsdk here.
- CI on b55edad0: the Web run was still in progress when I checked.

**(a) Can the retry hammer the host-pass endpoint or the relay?** No.
- `register` returns while `now() < host.retryAt` (online.js:81). Every outcome without a pass sets
  `retryAt = now() + RETRY_MS` (60 s).
- Only the engine's `lobbyHost` starts a register. net_lobby.c `tick` calls it at most once a second, and only while
  `hosting && online() && data_loaded()` (net_lobby.c:315-322).
- Probe: a fake clock, `lobbyHost` every second for 10 minutes, then `lobbyClose` and 5 more minutes. For each of
  need_member, unavailable and sign_in, the pass was asked 10 times while hosting and 0 times after the close (state 6).
- A refused pass makes no lobby or relay call. `relay_host_set` needs an open entry (`lobby_host_relay`), as before.
- `hostRetry` runs on an account change only. It clears `retryAt`, so the next tick asks once.
- Toasts do not repeat on each retry: the state 1 in between keeps the last outcome (onlineui.js, the 1 s interval).

**(b) Is the engine change browser-only and same-save-safe?** Yes.
- The PC `lobby_host_offline` (lobby.c:535, in the `#ifndef __EMSCRIPTEN__` part) does nothing. The browser one
  (lobby.c:691) calls `Module.cmOnline.hostOffline` only if it exists.
- net_lobby.c only reads `options_bool(OPT_ONLINE_PLAY)` and `hosting`, and adds a log line on stderr. It writes no
  game state, so a game's days are unchanged. The author's same-save run (new game, PASS) agrees; I did not rerun it.
- The extra `lobby_host_offline(0)` at BYE, followed by the next tick's own 0, is harmless: it only sets a flag.

**(c) Does the replaced tab text take anything away?** No.
- The old idle line ("In the game, click Network Play, then Start Network Game…") is replaced by a fuller one with
  the same path, plus Restore Network Game and how to host a career opened on its own.
- The state-5 line now says the game tries again every minute. This is true: tick calls lobbyHost each second, and
  `retryAt` is 60 s.
- State 4 keeps its text. Refusals now name their reason, and `no_pass` keeps `refusedText()`.
- In the 9 language files, only the old idle line is removed.

**(d) The owner's path: Game Options → Network → Start Network Game inside a career.** That path does not exist in the
original game.
- "Start Network Game" (.data 0xa80508) is pushed only once, at 0x81ee7a, in `setup_build_network_play_screen`
  0x81edd0.
- That screen is pushed only once, at 0x81cb99, in the front end's start-screen handler (Setup.cpp), when its button 5
  (Network Play) is clicked. Nothing inside a career pushes it.
- The in-career menu has only "Exit Network Game" (0xa5a418, pushed at 0x76088d).
- The one "Network" place inside a career is this fork's Bosman Edition Options, Network tab (options_screen.c). It has
  Online play, the password, Kick and the invite rows, and no Start.
- So the owner most likely opened a career with Restore Saved Game (single player, nothing hosted), or hosted with
  Online play off. The tab now names both cases, and the offline case is also a toast.
- The tab's way to host a career opened on its own uses real commands of the original: Save Game (37413), Restart Game
  (0x42f, start-screen-helpers.md:415) and Restore Network Game (0xa804d4). browser_restore_host.mjs covers that path.

What can a player no longer see or do? Nothing. Every earlier line has a fuller one, and a pass refusal is no longer
final: it is asked again each minute, and at once after signing in.
