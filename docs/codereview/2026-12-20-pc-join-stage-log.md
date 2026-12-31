# Review: claude/pc-join-stage-log (2026-12-20 10:17 UTC)

Branch claude/pc-join-stage-log, head a4e848d669f649b8c2200cfa50169621b031d331 (27443258 test, a4e848d6 code), from
main 0cdc79d. web/onlinepc.mjs, web/online.mjs (relay), web/README.md and their tests. Full review (relay code).
No findings.

## The orchestrator's questions

- **No address, game code, ticket or password in a line.**
  - Arming lines (online.mjs armFail): the error is always a fixed code. It is one of the route's own literals (forbidden,
    pc_ipv6, pc_too_many, plain_not_allowed, unknown_game, host_not_connected, pc_busy) or one that join() returns
    (game_full, plain_not_allowed, version_mismatch, too_many_attempts, wrong_password). The `extra` object (e.g.
    hostVersion) goes to the reply, not the log.
  - Connection line: proxy, first and upgrade are fixed words, plus a duration. The upgrade's error comes from the
    relay's JSON, kept only if it matches `/^[a-z_]{1,32}$/`, else `http_<status>`, so no free text and no error
    message gets through. The per-minute line holds three counts.
  - The new tests assert this on every line (`clean`: no 127.0.0.1, 81.2.69, 203.0.113, game code, host token or
    password).
- **A 6667 scan can't flood the log or grow memory.**
  - Connections with no arming, a bad or late PROXY line, or past the limits only add to one of three integers.
    flushStageCounts writes at most one line a minute and resets them.
  - A per-connection line is written only for an armed connection. An arming is one-time, taken by takeArm, and an
    arming costs an HTTP POST, which is under within()'s WRITE_LIMIT (20 a minute per address) and mayArm.
  - Arming lines are one per POST /pc, under the same per-address write limit.
  - The refused-upgrade body is read up to about 512 bytes.
- **The summary timer:** `stageTimer.unref()`, and close() calls `clearInterval(stageTimer)`.
- **The refused upgrade, checked in ws 8.18.3's websocket.js.**
  - With an 'unexpected-response' listener, ws doesn't abort by itself (line 912). The handler calls end() on the
    body's end or error.
  - end() then calls ws.terminate() while CONNECTING. That reaches abortHandshake (line 1083) with the still-set
    `_req`, which aborts the request and destroys its socket. No leak.
  - A body that never ends is still closed by the connection's idle timer.
- **What can a player no longer see or do?** Nothing. Only log lines were added. A refused upgrade still ends the
  connection, now after reading the code instead of through ws's own error.

## Note for the merge with claude/pc-join-admission

Both change openRelay and end() in onlinepc.mjs. In the merged code, the admission's new exits (the host 'gone' after
the wait, or still 'away' at 2 s) should set `st.upgrade` (e.g. `host_gone`, `host_away`). Otherwise those
connections log "upgrade none", and the stage log can't place exactly the "Unable to connect" case it was added for.

## Tests run (worktree at a4e848d6)

- `node --test test/onlinepc.test.js`: 23 pass, 0 fail.
- Fail-first: with main's onlinepc.mjs and online.mjs put back, tests 21-23 (the three stage-log tests) fail and 20
  pass.
- `npm test`: 1047 pass, 0 fail, 7 skipped.
- pc_e2e not run here; the author ran it.

## Follow-up (2026-12-20 10:34 UTC): the armed card's line, head 4fe6b751c0abd25067d1a669d2a4e6144e50f25a

bbb46364 adds the online-check assertion and 4fe6b751 adds the line, in web/onlineui.js:613 (\`#online-invite-pc-once\`)
and 9 language tables. Page text only, so a light pass. No findings.

- **True to the code.** "Each click lets in one try": the arming is one-time, deleted by \`takeArm\` when the
  connection arrives (onlinepc.mjs start). "Only from this internet connection": \`arm(address, …)\` is keyed by
  \`ipv4Of(clientAddress(req))\`, the browser's public IPv4. A PC game behind a VPN, a phone or another network reaches
  6667 from another address and is closed as "no arming". "Join on this PC" is a little stricter than the code, since
  another PC behind the same router would also get through. That errs on the safe side, so it isn't a finding.
- **Translations.** All 9 say the same thing (one try per click, this connection only, this PC, no VPN, phone or other
  network) and match each table's words: pt uses "celular" and "conexão" as the rest of i18n-pt.js does, es uses
  "móvil", de uses "Handy", fr uses tu ("rejoins"), and each uses the button's name as that table already does.
- **Checks.** \`node test/i18n-check.mjs\` at 4fe6b751: all ok. Online-check is the author's (it passed for them).
- **What can a player no longer see or do?** Nothing. One line is added.

### Reviewer note (2026-12-20 10:35 UTC)

In the follow-up above, each backslash before a backtick is a writing slip and should be ignored. For example, "\`takeArm\`" means `takeArm`. The content is unchanged.
