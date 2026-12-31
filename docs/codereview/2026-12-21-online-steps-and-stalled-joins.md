# Review: claude/online-steps-and-stalled-joins (2026-12-21 06:11 UTC)

Branch claude/online-steps-and-stalled-joins at fe2df62648c1f9b5083beced32ee7c99a90ad102 (e2a49df7 relay, fe2df626
page), from main 290410a0. Relay (web/onlinepc.mjs, web/online.mjs) and page (web/onlineui.js, web/online.js,
web/index.html, 10 language tables). Full review. No findings; two notes.

## The relay: the first screen's deadline (e2a49df7)

- **It can't close or alter a healthy session.**
  - The only new call on the data path is `screen.push(data)`, after `sock.write(data)` in the relay's binary
    message handler. It returns a boolean and has no throwing path: `readInt32LE` on its own 4-byte buffer, `copy`
    and an index read.
  - The new timer only logs, and the line checks `ended || screenMs !== null` first.
  - `end()` clears the timer, and the timer adds no `end()` and no write.
  - The one change to an existing line is the closing log line, which gains `screen …` and `stage …`: fixed words and
    a number, never an address, code or ticket.
- **The parser on hostile or odd frames.**
  - A length of 0 or less, or at or above MAX_PACKET, sets `unreadable`, and reading stops for good. This is the same
    bound as FrameReader on the game's side.
  - State is the 4 length bytes, `left`, `op` and `stage`, and it never holds a body. After `done` or `unreadable`,
    `push` returns at once.
  - Fuzz (a script in the scratchpad, then removed): 20,000 streams of 1 to 6 packets (ops 0, 1, 2, 3, 7, lengths 1
    to 300) were fed in random chunks of 1 to 40 bytes. The result matched a whole-stream reading every time (0
    mismatches). Random junk, 5 pushes of up to 64 bytes each, 20,000 times: 0 throws.
- **The setting.** `firstScreenMsOf` accepts whole seconds only (`^\d{1,9}$`), clamped to 5..120, with 15 by default.
- **Tests:** `node --test test/onlinepc.test.js`: 34 pass, 0 fail.

## The page: Host a game and Join a game in steps (fe2df626)

- **Double-click.**
  - `pcGo` returns while `state === 'busy'`, including during the new game lookup (busy before the await), and while
    `coolUntil > Date.now()`.
  - The button is drawn disabled for both. One click makes one request.
- **Stale answers.**
  - Every await is followed by `n !== pcJoin.attempt || pcJoin.code !== code`: the lookup, the arming, and the
    arming's expiry timer. `pcSwitch` bumps `attempt` and clears both timers.
  - So a late answer for an earlier click, or for another code, changes nothing.
  - The card's own `pcGame` answer only fills `pcJoin.game` while that code is still in `ask` with no error.
- **Retry-After.**
  - `armPc` reads the header and clamps it to 3600, and the card keeps the button off that long.
  - The relay's CORS answer exposes it: online.mjs:257, `Access-Control-Expose-Headers: 'X-Bosman-Api, Retry-After'`.
    Without the header, it falls back to 600, the relay's value.
- **What can a player no longer see or do, compared with the old Host and join tab?** Nothing.
  - I compared every `t('…')` text and every `id="…"` of onlineui.js at 290410a0 and fe2df626.
  - The texts that went are rewordings with a successor in the steps: the not-hosting hint, "Your game is online.
    Invite a friend", the 10-minute pc_too_many line (now from Retry-After), and the two "Host and join" names.
  - The ids that went (`online-invite-pc-go` and the others) are still produced, from the `online-invite-pc` prefix.
  - Joining by code moved to its own tab with the same input, Join button, Enter key and error line.
  - Hosting keeps the code, link, Copy and Share; Open games listing, the PC box and the Link download; reload pause,
    the phone lines, relay down and Kick. They show in the same states as before (live or not).
  - Steps not reached yet are only dimmed; their controls still work.
- **Checks run (worktree at fe2df626):**
  - `NODE_PATH=$(npm root -g) node web/test/online-check.mjs`: all ok (133 ok lines).
  - `npm test`: 1067 pass, 0 fail, 7 skipped.
  - The author's invitecard, phonehost, i18n, tour, screens and pc_e2e runs weren't repeated here.

## Notes (not findings)

- **The cooldown is per code on the page, per address on the relay.**
  - `pcSwitch` resets `coolUntil` when the friend arms another code (Join a game with a different code).
  - The relay still refuses with pc_too_many, and the page then shows the cooldown again, so nothing is bypassed.
    The button just isn't held off.
  - Keeping `coolUntil` outside the per-code state would match the relay.
- **One state for one code.** Arming another code from Join a game resets an armed card for the invite's code to
  "ask" (pcSwitch clears its timer and address). The relay's arming for the first code still stands until it is used
  or expires. That is the design ("one state for one code at a time"); I note it only because the card no longer
  shows the address of an arming that is still live.
- **For the owner (the author's list).** The stepped Host and Join tabs and the invite states have no features.js key
  (CLAUDE.md: every new feature is Club Legends' first). The orchestrator is already asking the owner.

## C221: a first "Join from the PC game" that found no PC game was kept, so a click after the host allowed PC joins did nothing (owner-found)

- **Commit:** fe2df626.
- **Where:** web/onlineui.js, pcGo. The game was looked up again only when `pcJoin.game === undefined` or `(pcJoin.game === null && pcJoin.error)`.
- **What goes wrong:**
  - A first click against a game whose host had not ticked "Friends on the PC game may join" stored the game with `pcAddress: false`.
  - Every later click found a stored game and went straight to `if (!pcJoin.game?.pcAddress) return`. Nothing was asked again until the code changed or the page was reloaded.
- **Failure scenario** (found by the owner on 21 December 2026):
  - The friend clicks Join from the PC game and is told to ask the host to tick the box. The host ticks it.
  - The friend clicks again, and nothing happens.
- **Severity:** P2. Found by the owner, not by this review: my review of fe2df626 above missed it.
- **Fix:** look the game up again on each click while the last answer had no PC address. Recorded with the verdict below.

### Reviewer verdict (2026-12-21 07:03 UTC): Fixed

- Commit read: 797c1a2c.
  - pcGo now looks the game up again on every click while `!pcJoin.game?.pcAddress`.
  - The busy check, the cooldown and the stale-answer guard (`n !== pcJoin.attempt || pcJoin.code !== code`) still run first.
  - A stored answer that has the address is reused, as before.
- Checks:
  - `online-check` at 797c1a2c: all ok, 134 lines, including the new case "the host ticks Friends on the PC game may join after a first try; the next click arms, with no reload".
  - Fail-first: with fe2df626's onlineui.js put back, that case fails (exit 1).
- **What can a player no longer see or do?** Nothing. A retry now costs one more game lookup while the answer is no, and that lookup is still behind the busy check and the cooldown.
- **Note (not new, not a finding):** a stored game that has the address is never looked up again. If the host later sets or changes a password, or turns PC joins off, each click arms with the old details and shows the relay's error until the code changes. The error text tells the friend what to do, so this is left as is.
