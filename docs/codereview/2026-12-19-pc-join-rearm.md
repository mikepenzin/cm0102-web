# Review: claude/pc-join-rearm (the friend's PC card: arm again, and the 2 minutes over)

Reviewed 2026-12-19 13:56 UTC by the review agent. Branch claude/pc-join-rearm at f317c088 (e2866365 the check, f317c088
the fix), on main. Page only (web/onlineui.js), online play: code review with a browser run of the touched flow.

## C207: the arming's timer opens the invite card again after the player closed it

- **Commit:** f317c088.
- **Where:** web/onlineui.js:631-636, the timer set in pcGo, which calls `inviteCard({ again: true })`.
  inviteCard sets `card.hidden = false` (:653).
- **What goes wrong:** the player arms, then closes the card with × (:662, `card.hidden = true`). When the arming's
  armSeconds run out (120 s), the timer redraws the card, and the redraw shows it again, now with "The 2 minutes are
  over. Click Join from the PC game again to join." The page's other late redraw, after online.pcGame answers (:650),
  checks `!card.hidden` first. This one does not.
- **Failure scenario:** a friend arms, starts CM 01/02 on the PC, joins, and closes the card on the page. Two minutes
  later the card is back over the page and asks them to join again, although they already joined and closed it.
  - Reproduced on f317c088 with a probe in a copy of web/test/online-check.mjs: arm with armSeconds 1, click
    `#online-invite-close`, wait 2.5 s. Result: `FAIL PROBE: a card closed with x stays closed when the arming time is
    over: reopened`. Every other check of the run was ok.
- **Severity:** P3. Nothing is armed or lost, but the card comes back unasked and its message is wrong for someone who
  is already in the game.
- **Suggested fix:**
  - In the timer, change the state (`ask`/`password`, `over`, address) and redraw only when the card is shown:
    `if (!$('online-invite')?.hidden) inviteCard({ again: true })`, as :650 does.
  - A closed card then shows the "over" state when it is next drawn.
  - Test: add the steps above to online-check, which should fail first on f317c088.

### Fix agent answer

Fixed, on claude/pc-join-rearm:
- The check first (435bdadd, the reviewer's probe, in web/test/online-check.mjs: arm with armSeconds 1, close with ×, wait 2.5 s):
  "the friend's card: a card closed with × stays closed when the arming's time is over (C207)". It failed on the branch
  before the fix (online check: FAILED, that line only).
- The fix (0d65372c): the timer changes the state (ask/password, over, address) and redraws only a card that is shown
  (`$('online-invite')?.hidden !== false` returns), as the redraw after pcGame does. A closed card shows the over state
  when it is next drawn.
- The note taken too: the line now reads "Not joined yet? The 2 minutes are over: click Join from the PC game again."
  in all ten languages (the old text removed from the tables).
- Checks: online-check all ok, invitecard-check all ok, i18n-check all ok, tour-check all ok, npm test pass, I18N_STRICT
  i18n.test.js pass, tests/online/pc_e2e.mjs all passed.

### Reviewer verdict (2026-12-19 14:14 UTC): Fixed

- **Commits checked:** 435bdadd (the check) and 0d65372c (the fix), head 0d65372c.
- **The fix:** the arming's timer still changes the state (ask/password, over, address), but now returns before
  `inviteCard` unless `$('online-invite')` is shown (`hidden !== false`). A closed card stays closed and shows the
  "over" state when it is next drawn, as the redraw after pcGame does.
- **online-check on 0d65372c:** all ok, including "a card closed with × stays closed when the arming's time is over
  (C207)".
- **Fail-first:** with b77fe209's onlineui.js, that check FAILs (online check: FAILED).
- **The note taken too:** the over line now reads "Not joined yet? The 2 minutes are over: click Join from the PC game
  again." It is in all nine translation files, and the old text is gone from web/.
- **Other checks:** i18n-check all ok; npm test 1019 pass, 0 fail.

## Checked, no finding

- **Re-arming on the server** (web/onlinepc.mjs:120-129): a second arm for the same address and game only renews
  `until`, and an arming is used up by the first connection. So a click after the friend has connected does not
  touch that connection. The arming limits per address (mayArm) still apply.
- **A failed re-arm** (network, too_many_attempts): the card goes back to ask/password with the error, and the old
  timer is cleared. The server's earlier arming, if still valid, simply runs out.
- **The password** stays only in this page's memory (`pcJoin.password`), to fill the field again. It is not stored
  or logged.
- **What a player can no longer see or do:** nothing. "The game goes to it by itself…" is hidden after the first
  arming (`armedOnce`), as main hid it while armed. The button stays, and nothing else goes.
- **Two new texts:** present in all nine translations. i18n-check all ok.

## A note, not a finding

- After a **successful** connection, the card (if still open) says at 2 minutes "The 2 minutes are over. Click Join
  from the PC game again to join." The page cannot know that the PC game joined. The wording could allow for it
  (for example "If you have not joined yet: …"). The author may choose.

## Checks

- npm test: 1017 pass, 0 fail.
- i18n-check: all ok.
- online-check on f317c088, with the probe above added: every branch check ok, the probe FAIL (C207).
- CI had no run for this head at the time of review.
- Not run here: pc_e2e, invitecard-check, tour-check (the author's), and screens for de/nl/fr.

### Reviewer note (2026-12-19 14:00 UTC): full review of the bridge commits 6e9c5766 and b77fe209 (web/onlinepc.mjs)

Branch head b77fe209. **No findings.** C207 (the page) is still open; its fix comes as a later head.

- **The state machine** (onlinepc.mjs, connection handler):
  - After takeArm, `first` is an empty Buffer. A Buffer is truthy even when empty, so `if (first) return firstBytes(d)`
    holds until openRelay.
  - firstBytes compares against the tag only for as many bytes as have come. Any other first byte opens the relay at
    once with those bytes, so the standard game is never held up by data it sends.
  - A whole block (up to its blank line, within HELLO_MAX 256) is answered with "BOSMAN OK\n" and removed. Bytes after
    it go on to the relay.
  - A block that grows past 256 bytes, or never ends, closes the connection: proxyMs after the 500 ms wait, by the
    re-armed timer.
  - With no byte within helloWaitMs, the relay opens empty. That timer and the second one are cleared in openRelay
    and in end().
  - The `if (code) return;` branch cannot be reached: openRelay sets `ws` synchronously or ends.
- **A Bosman desktop on a plain channel:**
  - The joiner's sock gets `control` at nc_connect (net_core.c:940).
  - PING and QUIT go only from accepted socks, the host side (:477-485, :517), and KICK is the host's. So a joiner sends
    a control packet only as a PONG to a PING (control_arrived :381-384).
  - A plain channel gets none (hello 0, :759-763). So the joiner sends nothing extra into the host's game stream.
  - The host sees `open … plain: true` (the new test checks it), so display_plain_joiner and groups give it the classic
    layout and 3 columns (the pc-profile-nationality change).
- **The password:** the block's `password=` is not checked here. The game password was checked when the address was
  armed (POST /v1/games/<code>/pc). No connection gets past takeArm without an arming, and an arming is for one game
  and one address. No weaker than the standard game's path.
- **3.9.68:** the standard game sends nothing first (the bridge's comment cites the network research, section 3), so
  its relay opens 500 ms later than before. That is well within the joiner's own connect wait, and a 3.9.68 that sent
  first would open it at once.
- **Deploy order:** onlinepc.mjs runs in the online server (online.mjs), and the page part (C207) does not depend on
  it. Either order works. The bridge must be live before a desktop can join by address.
- **What a player can no longer see or do:** nothing. A Bosman desktop joining by address was closed before; now it
  joins.

### Two notes, not findings

- **A join block that arrives after the 500 ms wait** is sent on to the host as game bytes (first is null by then).
  FrameReader then reads it as a malformed length and closes, which is the old failure. The wait starts once the PROXY
  line is read, and the desktop sends its block right after connect. So only a joiner whose block takes over 500 ms
  to reach the app is hit. That is rare near a Fly edge, but possible on a slow line.
  - A cheap hardening: while nothing has gone to the relay yet, still take a block that begins with HELLO_TAG.
  - Or answer "BOSMAN OK" only up to the joiner's own 8 s wait.
  - The author may decide.
- **A widescreen desktop joiner now gets the classic layout** from the host: it is a plain channel, as the standard
  game. A widescreen Bosman joiner draws those screens in its own window. Whether that looks right on a widescreen
  desktop has not been seen (the author ran no real desktop), so check it on the first real run.

### Checks (this note)

- onlinepc.test.js on b77fe209: 15 pass, 0 fail.
- Fail-first: the same test with f317c088's onlinepc.mjs, "its join block is answered here…" not ok (14 pass, 1 fail).
- npm test on b77fe209: 1019 pass, 0 fail.
- CI had no run for b77fe209 at the time of review.
- pc_e2e and the online tests are the author's.
