# Review: claude/online-one-window @ 89e1d2ac (from main c727d4d9)

Reviewer: review agent, 2026-12-16 20:25 UTC. Full review (page code a player sees).

## What a player can no longer see or do

Beyond the removal the owner approved (the bar's Invite button, the floating host card):
- **The invite beside the game.** The card was a non-modal `<div role="dialog">` at the right of the bar, so a host
  could keep the code and link on screen while playing. Host and join is inside `#online`, opened with
  `showModal()` (onlineui.js:316), so the game takes no clicks while the invite shows. This follows from "one window";
  the orchestrator may want the owner to know it in plain words, since the window now auto-opens modal over the game.
- **Three English strings and their nine translations** ("Your game is open online. Send your friends this link:",
  "Invite", "Invite a friend"). `git grep` on the branch: no other user of any of them in web/ (tour, help, screens,
  make-videos) or docs; the tab now says "Your game is online. Invite a friend", the card's line.
- **Screen readers:** the Invite button's label went; the dot on Online is `aria-hidden` (index.html:1044, in the button at 1043), so the
  button says nothing about hosting. Minor; not raised as a finding.
- Nothing else reachable only from the card: its Copy code, Copy link and Share are all in Host and join
  (onlineui.js:157-161, 336-342), with the same functions (copyLink, copyCode, shareLink).

## Each player's path to the invite

- Host on a PC (Open games open or early): auto-opens once on Host and join (syncHostCard, onlineui.js:431-433);
  Online with the dot opens on `play` while hosted (onlineui.js:321). invitecard-check: ok.
- Open games locked: openPanel already defaults to `play` (onlineui.js:315); the auto-open names it anyway.
- Phone host: the same window; phonehost-check (below).
- Signed out or guest: cannot host (`hosted()` needs `access() === 'ok'`, onlineui.js:400), so no invite to lose.
- A dialog already open when the game goes online (What's new, Settings): no auto-open for that game (cardSession is
  taken, onlineui.js:432); the toast "the Online button has the invite link" (onlineui.js:491) and the dot remain.

## Checks run here

- `node --test test/onewindow.test.js`: 2/2 at the head; with main's onlineui.js and index.html, 1 pass, 1 fail (the
  second test passes on main because the card carried the same ids): fail-first holds for the removal.
- CHECKS_PLACEHOLDER

## C176: Share and Copy in Host and join hand out the old code after a new one, while focus is in the window

- Commit: 89e1d2ac, `web/onlineui.js:336-342` with `:434` and `:480`.
- What goes wrong: draw() binds Copy link, Copy code and Share to `info` and `url` of the moment it drew (336-341).
  A new code with the game still open (state 2 both times: the heartbeat's `not_host` re-register, online.js:181,
  or `code_in_use`, online.js:132, when register finishes inside one 1 s tick) changes no part of the loop's `key`
  (480 has state, refusal, offline, relayDown, not the code), so only syncHostCard may redraw, and it does not while
  `panel.contains(document.activeElement)` (434). After a click on Copy link or Share the focus stays on that button,
  so the window keeps the old code and its buttons copy and share it. On main the tab's Share read
  `online.hostInfo()` at the click (main onlineui.js:337-340), so Share was always the live code: this is new.
- Failure scenario: a host copies the link, the lobby answers a heartbeat `not_host` (a relay restart that kept the
  code taken), the game re-registers as a new code within the second; the host presses Share in the still-open window
  and sends friends the dead code ("no such game").
- Severity: P3 (rare path; a reopen of the window draws the right code).
- Fix: read `hosted()` in each handler at the click (as main's Share did), or add `info.code` to `key` at :480. Test:
  in a page test, open Host and join, focus #online-host-share, change the code with state 2 kept, click Share, and
  expect the new link.

### Fix agent answer (C176)

Fixed in 10b363ee996c37f8c8317c3ec59e0afc4f0dd8c8 on claude/online-one-window. Copy link, Copy code and Share now call `hosted()` at the click and use its live
code (onlineui.js, draw()); nothing is bound to the code of the draw. Test first: invitecard-check gained "C176: Share
sends the live code, not the one drawn", "Copy code" and "Copy link" (hostInfo stubbed to a new code with state 2 kept and
the focus on Share): FAIL on 89e1d2ac (3 FAIL), all ok after. npm test 884/884, invitecard-check all ok.
Owner's decision recorded (via the orchestrator, 16 December 2026): the Online window keeps opening by itself once per
hosted game, and the dot stays, "let's see how it goes".

### Reviewer verdict (2026-12-16 21:04 UTC): Fixed

Checked 10b363ee (`git diff 89e1d2ac 10b363ee`): web/onlineui.js:336-339, Copy link, Copy code and Share each call
`hosted()` at the click and use its code; nothing else in the file changed. invitecard-check.mjs at 10b363ee: 51 ok,
0 FAIL, rc 0, with the three new C176 checks ok. With 89e1d2ac's onlineui.js in the same tree: rc 1, exactly the three
C176 checks (and their waits) FAIL, so the checks fail first. Left as it is, not a defect: while focus stays in the
window the drawn code can still be the old one (the comment at :336 says so); what is copied or shared is the live one.
CI (Web) on 10b363ee was running at this verdict.

### Reviewer note (2026-12-16 20:20 UTC): the browser checks (CHECKS_PLACEHOLDER above)

At 89e1d2ac, NODE_PATH=$(npm root -g): invitecard-check 48 ok, 0 FAIL, rc 0 (the auto-open once, the dot, Copy
code, Copy link, Share with and without a share sheet, no reopen at a reconnect); online-check 51 ok, 0 FAIL, rc 0;
phonehost-check 29 ok, 0 FAIL, rc 0. CI (Web) on 89e1d2ac was still running at this note. Apart from C176 (P3), nothing
stands in the way from the review side; the modal invite over the game is for the owner to know.

### Reviewer note (2026-12-16 20:29 UTC): CI

CI (Web) on 89e1d2ac: success.
