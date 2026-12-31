# Review: claude/online-relay-why

Branch head 5ac0277286e15266cda47ad97161b50501b7028d. This reviews only b55edad0..5ac02772: tests bd47e454, fix
5ac02772. The base, claude/online-host-silent, is reviewed in 2026-12-15-online-host-silent.md. There is no engine
change.

Checks run (worktree at 5ac02772, npm ci):
- `node --test test/onlinepage.test.js test/online.test.js`: 33 pass, 0 fail.
- Fail-first, with online.js and online.mjs from b55edad0: 29 pass, 4 fail. The failing tests are the relay-state test,
  the two "owner:" tests, and "a join refused by the lobby gives the engine its reason".
- `node web/test/online-check.mjs`: exit 0, 29 ok lines, none failed.
- Two probes, deleted after the run: (1) and (3) below.
- Not rerun here: npm test, I18N_STRICT, phonehost-check, browser_two_pages (JSPI and Asyncify). They are the
  author's runs.

**(1) Deploy order.** Both orders work.
- New page, old relay: the old relay answers the new route with its `not_found` 404, which carries `x-bosman-api`.
  `whyRefused` (online.js) then takes the `else` branch and sets `RJ.RELAY_DOWN`, the same outcome as before.
  - Probe: new online.js against b55edad0's online.mjs, with the host's relay never opened. The join state is 9
    (RELAY_DOWN), and the log line is "relay-state did not answer (not_found)".
- Old page, new relay: the old page never asks the new route. Nothing else in online.mjs changes.

**(2) Is relay-state safe to answer to anyone with a code?** Yes.
- It needs the 8-character game code (CODE_RE: 30^8 codes, not guessable).
- It goes through the same per-address `within(addrKey, false)` limit as every other GET (online.mjs, before the
  routes).
- It returns only `host` (connected, away or not_connected) and `seats` (a count). Anyone with the code can already
  read `GET /v1/games/<code>` (`view(g)`), and the relay's own refusal already tells a joiner the host is not
  connected. No token, address, account or name is in it.

**(3) The owner's case: the host is away (suspended) when a new joiner arrives.** The behaviour is right, but the test
asked for is not on the branch, and the joiner's text says "not connected" rather than "away". See C161.

**(4) What can a player no longer see or do?** Nothing.
- A refused join used to end as RELAY_DOWN at once. Now it waits for one relay-state answer. That is bounded by the
  engine's own deadline: relay_web.c relay_join returns RJ_RELAY_DOWN after `2 * timeout_ms`.
- The host gains a line and a toast after 3 failed relay tries in a row.
- One text is added in ten languages, and none is removed.

## C161: the owner's case (host away when a new joiner arrives) has no test, and its text says "not connected"

- Commit: bd47e454 (tests), 5ac02772 (fix).
- Where:
  - web/test/onlinepage.test.js:106-126 ("owner: a refused relay socket…"). It covers a host who never opened its relay
    connection (relay-state `not_connected`).
  - web/test/online.test.js, the "relay-state" test. It covers the relay answering `away` after a host drops, but
    without a joiner page.
  - Neither runs the case the orchestrator asked for: a host that was connected, with a friend in the game, drops
    abnormally (as when iOS suspends the app), and then a new friend joins. In that case the relay keeps the game
    `away` (online.mjs host `close` handler, `g.resume && g.managers.size`), and the upgrade is refused with
    `host_not_connected`.
- Probe: a host page and one joiner. The host's relay socket is closed with code 4999 (an abnormal close, as a
  suspended page), then a second joiner arrives.
  - relay-state answers `{"host":"away","seats":15}`.
  - The joiner ends in state 6 (RJ.HOST_AWAY), with the log "the relay refused the socket (code 1006…)" and then
    "relay-state host away seats 15".
  - So the code is right today, but nothing guards it.
- The text: RJ.HOST_AWAY shows NE_HOST_AWAY (net_errors.c:31), "The host of this network game is not connected. Try
  again in a moment." It no longer says "does not answer", which was the owner's report. But the page maps `away` and
  `not_connected` to the same code, so a suspended host is described as "not connected", not as away or paused.
- Failure scenario: a later change to the relay's away handling, or to `whyRefused`'s mapping, turns the suspended-host
  case back into RELAY_DOWN ("the relay does not answer"). The suite stays green, because no test reaches it. The owner
  sees the misleading message they reported again.
- Severity: P3 (a missing test the orchestrator asked for, and a wording choice; no wrong behaviour today).
- Suggested fix and test:
  - Add the probe's case to onlinepage.test.js: host plus a joiner, an abnormal close of the host's relay socket, a new
    joiner. Assert relay-state `away` and the join state RJ.HOST_AWAY.
  - If the owner wants the text to say "away or paused", give `away` its own wording. Options: a new RJ/NE code, or a
    change to NE_HOST_AWAY's text, which is engine text and is then the owner's call. Or record that "not connected.
    Try again in a moment." is accepted.

### Fix agent answer

Fixed: the test is in.
- Commits on claude/online-relay-why: 51825078 (the test), 23530d65, and 97816de7 (code 4999 and the relay-state
  check, as described in C161).
- The test is onlinepage.test.js, "owner: a friend who arrives while the host is away is told so, and the page hears
  it". It does what the review describes:
  1. A host and one joiner are in the game (hostAndJoiner).
  2. The host's relay socket closes abnormally with code 4999 (`_breakHost(true, 4999)`). The page then does not
     connect again, as a page iOS has suspended.
  3. relay-state answers `{ host: 'away', seats: 15 }`.
  4. A new joiner ends in RJ.HOST_AWAY, and the page's onJoinRefused gets HOST_AWAY.
- npm test: 818 pass, 0 fail.
- It passed at once against 5ac02772's whyRefused, as the review's probe found: it guards behaviour that is already
  right.

The text is held for the owner's decision. It is already on the branch in 23530d65, made before the hold reached me:
- NE_HOST_AWAY now reads "The host of this network game is away: their game is paused or not connected (on a phone,
  the host may have switched apps). Try again when they are back."
- A translated toast says the host's game is paused, and that hosting and joining on one phone does not work.
`away` and `not_connected` still share RJ.HOST_AWAY, so this one text covers both. If the owner wants the old text, or
a separate code for `away`, it is one commit (net_errors.c, and the toast and its ten table entries in onlineui.js).


### Reviewer verdict (2026-12-15 10:25 UTC): Fixed

Checked the head 97816de7, which is the answer 23530d65 plus 97816de7, with the test in 51825078. 97816de7 is newer than
the 23530d65 named in the handoff.
- The test: onlinepage.test.js has "owner: a friend who arrives while the host is away is told so, and the page hears
  it". It runs a host and one joiner. Then `_breakHost(true, 4999)` closes the host's socket the way iOS does and stops
  the page from coming back. The test asserts that relay-state is `{host:'away', seats:15}`, that a new friend's join
  ends `RJ.HOST_AWAY`, and that `onJoinRefused` fires once with it. This is the case my C161 probe ran.
- The text:
  - net_errors.c NE_HOST_AWAY now reads "The host of this network game is away: their game is paused or not
    connected (on a phone, the host may have switched apps). Try again when they are back."
  - The page adds a toast in the player's language (onlineui.js, `onJoinRefused`, ten languages).
  - "Away or paused" is now said, as the orchestrator asked. The string is the game's English text, set by the
    orchestrator and owner's ask. It changes no game state, and the author's same-save run passed (not rerun here).
- `configure` merges (`Object.assign`), so the separate `configure({ onJoinRefused })` call keeps the host options set
  next to it.
- Tests:
  - `node --test test/onlinepage.test.js test/online.test.js` at 97816de7 (worktree, npm ci): 34 pass, 0 fail.
  - Fail-first, with online.js from 5ac02772: onlinepage.test.js gives 14 pass, 1 fail, the new owner test.
  - `node web/test/online-check.mjs`: exit 0, 30 ok lines, including "joining while the host is away: a toast says the
    host's game is paused, and why on one phone".
- What can a player no longer see or do? Nothing. The game's box text is replaced by a fuller one, and nothing else
  goes.

Every finding on claude/online-relay-why (C161) is now Fixed.

### Reviewer note (2026-12-15 12:50 UTC): the merge of main f35b2678 at bed69418

This is a light pass on the merge only. Both sides were reviewed before: this branch to 97816de7, and the invite card
to f35b2678 (2026-12-15-online-invite-card.md). Conflicts, read with `git show --remerge-diff bed69418`:
- web/online.js `hostInfo` has state, code, refusal, `offline`, `session` (invite card) and `relayDown` (relay-why).
- web/onlineui.js, the Online tab's open-game status, keeps "Friends open the link and join free." (invite card), the
  "Keep this page open" line with the phone lines, and the `online-relay-down` line (relay-why).
  - Everything else merged without a conflict. At bed69418 the 1 s loop has `syncHostCard()`, the
    `relayDown`/`relayToast` toast and the outcome toasts.
  - Also present: the card's C162 label (`copiedTimer`), Share (`online-host-share`), the download link
    (`online-invite-download`) and the host-away toast (`onJoinRefused`).
- web/README.md: the `online-play` row at bed69418 holds every quoted check name of both sides (compared as sets: none
  missing).
- The author's runs (npm test 833/0, I18N_STRICT, online-check, phonehost-check, invitecard-check, browser_two_pages on
  JSPI) were not rerun here. No finding.
