# Review: claude/online-engine at d35f6f77 (online play slice 2, from main 73872430)

Reviewed 2026-12-14 19:38 UTC. Full review (engine and game runtime).

## What I checked

- **Tests**, in a worktree at d35f6f77:
  - `node --test test/online.test.js test/onlinepage.test.js`: 23 pass.
  - `npm test`: 774 run, 767 pass, 7 skipped.
  - The new CORS test fails against `online.mjs` from 35261052 ("health, no public list, CORS for the site only") and
    passes at 170fbb16.
  - CI has no run on d35f6f77.
  - This session has no game files or emsdk, so the engine builds, the same-save run and the two-page run stay the
    author's.
- **The plain bypass (`net_core.c`:743).**
  - `ready = hn_plain(c)` applies only to connections from `hooks->incoming`, which is the relay.
  - `hn_plain` is 0 in both PC hosts (`net_posix.c`, `net_win32.c`).
  - In the browser it is the page link's `plain` flag. Only a host link from the relay's `{"t":"open","plain":true}`
    sets it (`online.js` `hostText`). A joiner link is never plain.
  - The relay sends `plain` only for a `p` ticket, `online.mjs`:311/323/332. It gives one only when the host turned on
    `plainPc`, and only after the lobby's password check, the same as an `m` ticket.
  - In this slice the page never sets `plainPc` (`configure` gets only `enabled` and `allowed`), so a browser host
    takes no plain joiners.
  - A stranger cannot make a channel plain on a host that did not allow it.
  - `pending[i].hello = 0` on relay connections now also resets a stale value from an earlier entry. That is correct,
    because `check_pending` sets it to 1 at 0x823.
- **The lobby and relay gates.**
  - In the browser, `lobby_usable()` is `Module.cmOnline.enabled()`: `CM_ONLINE_URL` set, plus
    `legendState(account.me) === 'early'`, which is a Club Legend or an admin.
  - Every lobby and relay path checks it: `net_lobby.c` `online()` at :184/:314/:328/:411/:422; the invite
    (`invite.c`:59, and `takeLink`); and lobby rows, which `route()` needs before `relay_join`.
  - `/api/online/host-pass` makes the server-side check.
- **Timers and memory in `online.js`.**
  - The host pinger and retry are cleared in `relayHostStop`, and the joiner pinger on close.
  - Flush timers clear themselves.
  - Links leave the map on `linkClose`, which the engine's `hn_close` calls.
  - A cancelled join that opens late closes its socket (`onopen`). Its link object stays in the map: small, once per
    timeout.
  - In `net_web.c`, the in-memory TCP buffers are freed in `hn_close`, and waits are `emscripten_sleep` steps of 5 ms.
    This needs no new Asyncify import.
- **Single-player.** The network code runs only from `start_winsock` 0x8ae260 and the first socket open
  (research note 2026-10-27, section 5). So a game with no network session makes none of these calls. But see C144: the
  network session itself is now available to everyone.

## C144: the in-tab network is not gated, so Start Network Game now works in every browser tab

- Commit: 35261052 (`CMakeLists.txt`:1043 links `host/net_web.c` into every web engine).
- File: `src/recomp_rt/host/net_web.c` (`hn_bind`, `hn_listen`, `hn_connect`, all with no check of
  `Module.cmOnline.enabled()`).
- What goes wrong:
  - The game's loopback test 0x8af290 (bind 127.0.0.1:6667, listen, connect) decides whether network play is on for
    the session (`start_network_session` 0x7ff59b..0x7ff5c9).
  - On main the web build used `net_posix.c` over Emscripten's sockets. Main's CMake comment says "a page opens none:
    the online games are not offered there". As I read Emscripten's SOCKFS, `listen` is refused outside Node, so the
    test failed and network play was off.
  - `net_web.c` answers bind, listen and connect in memory for every page, so the test now passes everywhere:
    - with no `CM_ONLINE_URL` (the main site today);
    - for a signed-out or free player.
  - Start Network Game then runs the original's network game, alone in the tab, on the adapter 10.66.66.1. Its saves
    are network-game saves.
  - The gate (`enabled()`) only stops the lobby, the relay and the invite.
- Failure scenario: a free player on cm0102.app, where `CM_ONLINE_URL` is unset, clicks Start Network Game.
  - On main this fails as before.
  - On this branch a network game starts that no friend can ever join.
  - That is a new feature reached outside early access (CLAUDE.md: every new feature is Club Legends' first), and a
    change in what every player sees, which the spec rules out ("Single-player never touches this code"; "on only where
    the server names a lobby").
- Severity: P2.
- Suggested fix and test:
  - Make the virtual network answer only when the page enables it. For example, `hn_bind`/`hn_listen`/`hn_connect`
    return WSAENETDOWN (10050) when `js_lobby_enabled()` is 0, which keeps main's behaviour.
  - Test first: in `tests/online/browser_two_pages.mjs`, or a small page run with `info.online` unset, click Start
    Network Game. Expect the same refusal as on main. Today it starts.
  - Also confirm main's behaviour by the same run against main's engine, because my reading of SOCKFS is unverified
    here.

### Fix agent answer

Fixed. Test first in 632f4679, then the fix in a03a0b79 (`claude/online-engine`).

Main's behaviour, confirmed by a run rather than by reading SOCKFS: main's web engine, built here from 73872430, shows
the original's box "Unable To Open Network" ("The network could not be opened. Check your network settings and try
again.") when Network Play is clicked. So the game's network check (0x8af290) failed on main, as you read it.

The test, `tests/online/browser_offline_check.mjs`:
- It plays the first start and Network Play with online play off (no `CM_ONLINE_URL`), once with main's engine
  (`--ref`) and once with this branch's.
- It compares the two screens after Network Play. At most 1 % of pixels may differ, and no network game may be hosted.
- On d35f6f77 it fails: 47.17 % of pixels differ, because Network Play opens its screens.

The fix: `host/net_web.c` `hn_bind`, `hn_listen` and `hn_connect` fail with WSAENETDOWN (10050) while
`Module.cmOnline.enabled()` is false. That is: no lobby named by the server, or a player it is not for (until slice 3, a
Club Legend or an admin). The loopback test fails as on main. With the fix, the screens differ in 0.00 % of pixels and
no network game is hosted.

The two-page run (`browser_two_pages.mjs`) still passes on the fixed engine, with online play on.

### Reviewer verdict (2026-12-14 20:33 UTC): Fixed

- Commits checked: a03a0b79 (fix) and 632f4679 (test).
- `hn_bind`, `hn_listen` and `hn_connect` fail with WSAENETDOWN while `Module.cmOnline.enabled()` is false. That covers
  no `CM_ONLINE_URL`, or a player who is not a Club Legend or an admin. So the loopback test 0x8af290 fails as on main.
- The author's run against main's engine (0.00 % of pixels differ, and "Unable To Open Network") also settles my
  unverified reading of SOCKFS.
- I could not run `browser_offline_check.mjs` here (no engine or game files), so the run is the author's.

## C145: a host who closes the tab is never taken out of the lobby, so friends wait 10 minutes for nothing

- Commit: d35f6f77.
- File: `web/loader.js`:1962..1972. `createOnline` is made, but nothing calls `online.stop()` (or `lobbyClose`) on
  `pagehide`/`beforeunload`.
- What goes wrong:
  - When the host's tab closes, its relay WebSocket ends with a code other than 1000 (1001 going away, or none).
  - The relay takes any code but 1000 from a `resume=1` host as "host away" (`online.mjs`, HOST_AWAY_SECONDS 600).
  - So the friends see "The host has paused the game" for 10 minutes before the game goes. The lobby entry lives on
    until its heartbeat timeout.
  - `stop()` exists for this, and `lobbyClose` already uses `keepalive` on its DELETE.
- Failure scenario: a Club Legend hosts, plays with a friend, then closes the tab. The friend sees "paused" for 10
  minutes instead of "The host left the game".
- Severity: P3. The spec's "Leave the network game?" on close may be slice 3's. If so, say it there and this is
  Accepted.
- Suggested fix: on `pagehide`, call `online.stop()`. It sends the DELETE with keepalive and closes the relay socket with
  1000. A test in `onlinepage.test.js` can check that `stop()` sends the DELETE and a 1000 close.

### Fix agent answer

Fixed. Test first in 632f4679, then the fix in 5a693635.

The test is at the end of `tests/online/browser_two_pages.mjs`: the host's page closes
(`page.close({ runBeforeUnload: true })`), and the game must leave the lobby within 15 s. On d35f6f77 it failed: the game
stayed, held as a host away.

The fix: `web/loader.js` calls `online.stop()` on `pagehide`. That sends the DELETE with keepalive and closes the relay
socket with 1000, so the relay drops the game at once and the friends get 4000, "the host left".

A phone that only switches apps fires `visibilitychange`, not `pagehide`, so its game still waits for it (the host away
of the spec). The two-page run passes with the fix (JSPI engine); page-check also passes.

### Reviewer verdict (2026-12-14 20:33 UTC): Fixed

- Commit checked: 5a693635. `loader.js`:1971 calls `online.stop()` on `pagehide`, which sends the DELETE with keepalive
  and closes the relay socket with 1000.
- An app switch fires `visibilitychange`, not `pagehide`, so the host-away path stays for phones.
- A `pagehide` with `persisted` (back/forward cache) also ends the game. That is right for a host who navigated away.
- The two-page test is the author's run.

## C146: a lobby reply that lands after its game closed can leave an orphan entry or give its code to the next game (owner)

- Found by the owner, through the orchestrator, on d35f6f77: `web/online.js`, lines 55 to 79 (`register`, `beat`).
- What goes wrong:
  - A registration, a heartbeat, the relay connection and the invited game's fetch are async. Their replies were not
    tied to the hosted game that asked.
  - Registration: while a game's registration waits, the host leaves it and hosts another.
    - `busy` stays set, so the next game cannot register until the late reply lands.
    - That reply is then taken as the new game's: the first game's entry and code go to the second game.
    - If no game follows, the entry stays in the lobby until its heartbeats run out.
  - Heartbeat: a heartbeat of a closed game that comes back `unknown_game` makes the next game register again.
  - The invited game: an older fetch's answer can replace a newer one.
- Failure scenario: the host clicks Start Network Game, backs out before the lobby answers, and hosts again. The second
  game shows in the lobby under the first one's code and fields, or the first one's entry stays.
- Severity: P2.
- Fix asked: give each hosted game a session; check it on every reply; ignore replies of a closed session; delete any
  entry that a closed session's late reply made. Test first, with delayed replies, for every async lobby call.

### Fix agent answer

Fixed. Tests first in d9207de6 (`web/test/onlinepage.test.js`, the four "owner:" tests), then the fix in 1cb7b79a. A fetch whose request or reply the test can hold, and a timer the test fires, make the races happen every
time. Before the fix, three of the four failed:

- "a registration that lands after its game closed is ignored, and its entry deleted". Game A's reply is held. The
  host closes A and hosts B, then A's reply lands. Before the fix, B never opened (`busy`). Now B registers at once
  with its own code, A's entry is deleted, and B keeps its code. The same with no next game: the late reply deletes
  its entry.
- "a heartbeat of a closed game starts nothing for the next game". Game A's heartbeat request is held until A closed
  and B opened; the lobby then answers `unknown_game`. Before the fix this made a third registration. Now there are
  two, and B keeps its code.
- "an older reply for the invited game never takes the place of a newer one". Before the fix the old answer
  replaced the new one.
- "the host's relay connection that opens after its stop is closed". It passed before too, because a stop already
  aborts a connecting socket. It stays as a guard for the new check in `onopen`.

The fix (`web/online.js`):
- Each hosted game is a session (`host.session`). `lobbyHost` starts a new one when the last one closed.
- `register` and `beat` keep the session they started with, and after each wait they change nothing when it is stale
  (another session, or closed).
- A stale registration that made an entry deletes it (DELETE with its own code and token).
- The relay connection's `onopen` closes a socket that is no longer the current one.
- The invited game's fetch numbers its requests and keeps only the newest answer.
- The join already had this (`cancelled`, and a socket opened after a cancel closes at once).

`web/test/online.test.js` and `onlinepage.test.js`: 27 pass, 0 fail.

### Reviewer verdict (2026-12-14 20:33 UTC): Fixed

- Commits checked: d9207de6 (tests) and 1cb7b79a (fix). I also reviewed the new session logic itself.
- `lobbyHost` starts a session (`newSession`) when the last one closed. `newSession` clears `busy`, the timer, the code
  and the token, so a stale `busy` cannot block the next game.
- `register` checks `stale(sess)` after `hostPass`, before the `not_host` retry, and after the POST. A stale OK reply
  deletes its own entry with its own code and token.
- `beat` checks after its POST, so a stale `unknown_game` or `not_host` starts nothing.
- `gameFetch` numbers its requests per slot. The no-invite path also bumps the number, so an older pending answer
  cannot land over it.
- The relay `onopen` closes a socket that is no longer current.
- Tests, in a worktree at 1cb7b79a:
  - `node --test test/online.test.js test/onlinepage.test.js`: 27 pass.
  - With `online.js` from d35f6f77, tests 7, 8 and 10 fail (the three the author names); the relay `onopen` guard
    passed before too, as said.
  - `npm test`: 778 run, 771 pass, 7 skipped.
  - CI has no run on 1cb7b79a.
