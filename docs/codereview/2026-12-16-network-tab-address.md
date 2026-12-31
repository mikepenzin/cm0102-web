# Review: claude/network-tab-address (2026-12-16 18:55 UTC)

Branch head 19442e2f3107faa04d6931c2ae19d42ddb1828dc (one commit, on main 4f85d11). Full review: the C runtime of
the Options box's Network tab and web/online.js.

No findings.

Checked:
- The native build is unchanged. I preprocessed origin/main's and the branch's src/recomp_rt/win/net_lobby.c and
  net_test.c with gcc -E (no `__EMSCRIPTEN__`, `-Isrc/recomp_rt/win -Isrc/recomp_rt -Iinclude`). The output is
  byte-identical for both files (cmp: no difference; 2690 and 644 lines). Every new line sits inside
  `#ifdef __EMSCRIPTEN__`, and the native `net_invite_link` and `test_thread` paths are the `#else` branches, word for
  word.
- The ifdef boundary:
  - net_lobby.c: `net_lobby_invite` keeps its guard (hosting, online, the lobby entry open) on both sides. Only how the
    link is built differs. `js_invite_link` returns 0 (no invite rows) when there is no link or it does not fit; the
    callers' buffer is 200 bytes (options_screen.c:612, 630, 1106).
  - net_test.c: the browser's `net_test_start` and `net_test_state` replace the threaded ones whole. NT_OFF comes from
    the game's own Online flag, as on the PC.
  - The JS numbers match net_errors.h's `NetTest`: NONE 0, RUNNING 1, OFF 2, NO_ADDRESS 3, WORKS 4, LOBBY_DOWN 5,
    LIST_DOWN 6, FULL_TODAY 7. `net_test_state` returns NT_NONE for anything outside the range.
- online.js:
  - `inviteLink` gives `<site>/?join=<code>` only for a valid code (CODE_RE), the same link onlineui.js gives.
  - `testStart` asks GET /v1/health of CM_ONLINE_URL through `call()`. `call()` never rejects (it catches into
    UNAVAILABLE), so the test cannot stay RUNNING. A second press while one runs is ignored.
  - The relay sends `X-Bosman-Api` on every answer and exposes it to allowed origins (online.mjs:238, 241), so a
    healthy lobby reads as WORKS.
  - `Module.cmOnline` is the online.js object (loader.js:1987), and `createOnline` runs on every page. With no lobby,
    `cfg.base` is empty and the test gives NO_ADDRESS.
- What a player can no longer see or do: nothing found.
  - The browser's Network tab showed the PC lobby's /join/ link, which a browser game is not in. Now it shows the
    site's link, which also carries the PC players' invite card.
  - Test always said the lobby does not answer; now it checks the browser's lobby.
  - The native tab is unchanged (above).
- Tests at 19442e2f: onlinepage.test.js 17/17.
  - Fail-first, weak: with main's whole online.js the file does not load (no `NT` export).
  - Fail-first, real: with only the new `inviteLink`, `testStart` and `testState` bodies replaced by stubs (empty
    link, LOBBY_DOWN), the two new tests fail ("the Network tab's invite link is the site's ?join= link", "the Network
    tab's Test checks the browser's own lobby") and 15 pass.
  - CI at 19442e2f: Native and Web still running at writing.

Notes, not findings:
- The browser's Test checks only the lobby's /v1/health. The PC test also opens a relay socket to see that WebSocket
  upgrades get through. A proxy that blocks WebSockets will show "works" here but stop friends at the relay. That is
  better than before (it always failed), and the relay's own refusal reaches the player when they join.
- Not run here: the engine build with emcc (no emcc in this container) and a look at the tab in a real browser
  engine. Native CI is running. Under CLAUDE.md, the author's engine runs are theirs; the native object is unchanged
  by the proof above.
