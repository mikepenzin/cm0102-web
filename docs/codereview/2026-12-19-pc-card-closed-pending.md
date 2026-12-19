# Review: claude/pc-card-closed-pending (follow-up to C207)

Reviewed 2026-12-19 15:19 UTC by the review agent. Branch claude/pc-card-closed-pending at adaffea0 (826e2ad9 the check,
adaffea0 the fix), on main 0d65372c. Page only (web/onlineui.js), online play: code review with a browser run of the
touched flow.

**No findings.**

- **The fix** (onlineui.js:641): when the arm request answers, pcGo sets the join state (armed, with the timer and
  dropInvite; or ask/password with the error), then returns before `inviteCard` unless `#online-invite` is shown.
  That is the same test as C207's timer.
  - A card closed while it waited stays closed.
  - Its state (the address, or the refusal's error) shows when the card is next drawn.
  - The arming itself, dropInvite and the 2-minute timer run either way, so closing the card changes nothing in what
    is armed.
- **Skipped when the card is closed:** the password refill after a redraw (:642) is skipped with it. There is no
  field to fill then. On a success the password is kept in `pcJoin.password` for the next arming, as before.
- **What a player can no longer see or do:** nothing. A closed card no longer opens by itself, and the state is the
  same as on main.
- **Checks:**
  - online-check on adaffea0: all ok, including both new checks (armed and refused).
  - Fail-first: with main's onlineui.js, both new checks FAIL (online check: FAILED).
  - npm test on adaffea0: 1019 pass, 0 fail.
  - invitecard-check is the author's (all ok in the handoff).
