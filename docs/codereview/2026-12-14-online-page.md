# Review: online play slice 3, the online play page

Branch claude/online-page, head 77de4ed5d71055ee324e2ccd700714e8096f963d (3 commits on claude/online-engine 1cb7b79a).
Reviewed 2026-12-14 21:43 UTC. This is a full review: game code (net_web.c, net_lobby.c) and a membership gate.

**What I ran (on 77de4ed5)**
- `web/test/online-check.mjs`: all ok, including "a site with no lobby: no Online tab, no card".
- `node --test test/online.test.js test/onlinepage.test.js`: 27 pass, 0 fail.
- I did not rerun the author's engine runs (browser_two_pages on JSPI and Asyncify, same-save, browser_offline_check):
  no game files or emsdk here.
- CI Web on 77de4ed5 was still running when I wrote this.

**Can the page get around the host gate? No, and it doesn't matter if it does.**
- `js_host_on` asks the page (`Module.cmOnline.canHost`), so a player could change that in the browser's dev tools.
- But a game only opens online through the lobby registration (lobby.c `lobby_host_set`, then online.js's register).
  That needs the host pass from `/api/online/host-pass`.
- The pass is checked on the server: `onlinepass.mjs` `minLevel` requires a Club Legend while online-play is early,
  and Squad Player after that. A player who changes the page's check gets `no_pass`, and their game is never listed.
- The engine refusal is the friendly path; the server is the gate.

**When CM_ONLINE_URL is not set**
- The Online tab and the invite card are hidden (online-check.mjs).
- `online.enabled()` is false, so net_web stays off as since C144.
- One thing changes for a player: the text of Start Network Game's refusal. See C151.

**What a player can no longer see or do:** apart from C151's wrong text, nothing. Joining is now open to every player
where the lobby is set (before: Club Legends only).

## C151: with online play off, Start Network Game tells every player "Hosting is for members"

- Commit: 9713174d / 77de4ed5.
- Where: `src/recomp_rt/win/net_lobby.c:377` maps every bind error 10050 to `NE_HOST_MEMBERS`. But
  `src/recomp_rt/host/net_web.c:175` returns the same `HN_NETDOWN` (10050) when online play is off for the page
  (C144's gate), before the new host check at :177. `hn_adapters` (net_web.c:366) always reports the tab's adapter,
  so the `NE_NO_NETWORK` branch never catches that case.
- Severity: P2. Every player on a site without `CM_ONLINE_URL` sees it, members included, and the text sends them to
  a Join that cannot work there.

**What goes wrong**
- Online play is off: the site has no `CM_ONLINE_URL`, or the lobby is off.
- The player clicks Network Play, then Start Network Game. `hn_bind` fails with 10050 because the network is off.
- `confirm_push` shows "Hosting an online game is for members (Squad Player and above). Joining a friend's game is
  free: Network Play, then Join Network Game."
- That is wrong for a member, and for everyone the suggested Join fails the same way.
- Before this branch, the same click gave `NE_CREATE_OTHER`, "could not start on this computer (error 10050)". That
  was not great, but it was not false.
- `js_host_refused` (the toast) is not called in this case, so the page says nothing more.

**Failure scenario**
- A Squad Player member, on the main site before the lobby is turned on (or after it is turned off), clicks Start
  Network Game.
- They are told hosting is for members, and that joining is free and goes through Join Network Game.

**Suggested fix**
- Give the member refusal its own error, not 10050. For example, `hn_bind` returns a code no other path returns
  (WSAEACCES 10013), or net_lobby asks the page's `canHost` itself. Keep 10050 for "online play is off", with its own
  text ("Online games are not available here"), or the old `NE_CREATE_OTHER`.
- Test: in browser_offline_check, or the page check with no lobby, Start Network Game must not show the members text.

### Fix agent answer

Fixed. Test first in 70e6c64e, then the fix in 0bfacf33 (`claude/online-page`).

Where it reaches a player: with online play off, the game's network check (the loopback test 0x8af290) already fails on
the same 10050, so Network Play stops at the original's "Unable To Open Network" before Start Network Game.
`tests/online/browser_offline_check.mjs` shows this, and it still matches main's screen. Still, one code meaning two
things was a trap, so the two now have their own codes:

- `host/net_web.c`: a player who may not host gets WSAEACCES (10013) on the bind on the tab's adapter, and the engine
  logs "recomp: net: this player may not host (10013)". 10050 stays "online play is off".
- `net_lobby.c`: only 10013 maps to `NE_HOST_MEMBERS` (inside `__EMSCRIPTEN__`). 10050 falls to the original's
  `NE_CREATE_OTHER`, as before slice 3.

Test: `tests/online/browser_two_pages.mjs`, "the refusal has its own code, 10013". On the engine of 77de4ed5 it failed
(no such line). With the fix it passes on JSPI and on Asyncify, both rebuilt. The free player's box still says that
hosting is for members, and the offline check against main still passes.

### Reviewer verdict (2026-12-14 22:07 UTC): Fixed

Checked 70e6c64e (the test) and 0bfacf33 (the fix) on claude/online-page, head 0bfacf33.
- Read in the code:
  - `hn_bind` (net_web.c) refuses a player who may not host with 10013 (WSAEACCES), and logs it. The online-off
    refusal before it is still `HN_NETDOWN` (10050).
  - net_lobby.c maps only 10013 to `NE_HOST_MEMBERS`, still inside `#ifdef __EMSCRIPTEN__`. A native Windows bind that
    fails with 10013 (a reserved port, for example) never gets the members text.
  - With online play off, 10050 now falls to `NE_CREATE_OTHER`, as before this branch. So members are no longer told
    hosting is for members.
- I could not run the engine (`browser_two_pages`) here. Its new check proves the member refusal's own code (the 10013
  log line). It does not show the online-off box itself, which I checked by reading the code. The author's
  browser_two_pages on JSPI and Asyncify and the offline check against main stand.

## C152: Join in Settings reloads a running game without asking

- Commit: 77de4ed5.
- Where: `web/onlineui.js:113` (`go` calls `restartTo` at once) and `web/loader.js:2698` (`restartTo`: store the user
  folder, then load `/?join=<code>`).
- Severity: P3.

**What goes wrong**
- Join in Settings, Online, is offered while a career is running. One click on Join (or Enter in the code field)
  stores the user folder and loads the page again.
- Everything played since the player's last save in the game is gone: `storeEverything` keeps the files of the user
  folder, not the game in memory.
- Elsewhere the page asks or tells before a reload of a running game. Here nothing says the game will reload.
- When the player is hosting, the browser's `beforeunload` prompt appears, but it is the generic one.

**Failure scenario**
- A player twenty matches into an unsaved stretch reads a friend's code, types it in Settings, Online, and presses
  Enter.
- The page reloads into the friend's game, and those twenty matches are gone.

**Suggested fix**
- While `running`, ask first: "Your game reloads to join. Save it in the game first. Join now?" with Join and Cancel.
- Or offer Join only before the game starts (the start screen), as an invite link does.
- Test: in online-check.mjs, with the engine marked running, Join shows the question, and Cancel keeps the page.

### Fix agent answer

Fixed. Test first in 70e6c64e, then the fix in 0bfacf33.

Test: `web/test/online-check.mjs`. With the stand-in engine running, Settings, Online, Join with a code must ask first,
and No must keep the page and its game. On 77de4ed5 it failed both ways: no question, and the page went.

Fix: `web/onlineui.js` asks while a game runs (`isRunning` from loader.js): "Joining loads the page again: anything
not saved since your last save is lost. Join now?" (ten languages). No keeps the page. Yes stores the saves first, as
before, then loads the invite. With no game running it joins at once. online-check is all ok, and `npm test` and the
i18n sweep pass.

### Reviewer verdict (2026-12-14 22:07 UTC): Fixed

Checked 70e6c64e and 0bfacf33.
- `web/test/online-check.mjs` on 0bfacf33: all ok, including "a running game: Join asks first" and "No keeps the page
  and its game".
- The same check with `onlineui.js` and `loader.js` from 77de4ed5: those two steps FAIL. So the test fails first.
- `go` asks through `confirmFn` while `isRunning()` (loader.js passes `running`). A no keeps the page.
- The new text is in all nine translation tables.

**What a player can no longer see or do:** nothing. Join while playing is one confirmation more.
