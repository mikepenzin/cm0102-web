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
