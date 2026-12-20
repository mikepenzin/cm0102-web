# CM 01/02 Web multiplayer implementation plan

20 December 2026 · Browser host, original Windows 3.9.68 guest and Bosman desktop guests

**First priority — protect the host when an unassigned guest opens a player.** A guest reached Liverpool’s squad, clicked Alisson and stayed on **Contacting** while the browser host showed a `scout_manager` error at line 762. The same player opened after the guest took Blackburn. The test did not establish which condition triggered the error. Start by reproducing it with the match state held constant.

This document proposes changes. The [main revision reviewed][main] and [test branch][coverage] are the baseline. The deployed website, game engine and relay revisions still need to be checked separately.

| Order | Change | Done when |
| --- | --- | --- |
| P0 · A | Protect player browsing | An unassigned guest can inspect a player or safely return to Manager Status. The host stays responsive. |
| P0 · B | Bound failed joins | A stalled connection gets an accurate outcome and a single deliberate retry. Healthy sessions continue. |
| P1 · C | Explain the multiplayer wait | The host can identify who needs to act and safely manage a disconnected or inactive guest. |
| P1 · D | Prevent regression | Each change ships with its own tests. The release checklist covers both desktop client families. |

## 1. Decide which problem to investigate

| Last visible event | What the evidence supports | First action |
| --- | --- | --- |
| The invite page refuses the request | The page could not confirm a fresh reservation. | Show the specific refusal and recovery step. |
| The relay address appears, but no guest screen loads | The reservation succeeded. The game may still fail to reach the relay or receive a screen. | Check reservation use, client detection, host availability and first screen separately. |
| The guest already saw a squad, then **Contacting** | The initial join worked. The host may be blocked while handling an action. | Check the host for a dialog and record manager assignment and match phase. |
| The host shows **Waiting For Players** at full time | At least one participant may still need to continue. In the live test, the guest was browsing a profile. | Check Manager Status. Ask the remaining active manager to press Continue once when ready. |
| The player appears, but text ends early | This is a rendering regression. | Compare the same player and tab at 800 × 600 with the host display. |

The December 18 screenshots show an established session with clipped text. Two separate connection failures were reproduced on older code. Neither can be attributed to that report without the corresponding connection logs.

## 2. Preserve the safeguards already present

| Existing behavior | Implementation consequence |
| --- | --- |
| [The relay fixes][fixes] wait up to two seconds for a reconnecting host during admission and clear unused reservations when a game closes. | Keep both tests. A reservation for a different live game on the same public IPv4 can still legitimately produce `pc_busy`. |
| [The invite card][invite] keeps **Join from the PC game** available, disables it while busy and uses the server’s reservation lifetime. | Extend the current flow. Preserve one explicit click per attempt and the same-network instructions. |
| [The relay][bridge] logs connection stages and aggregates connections that lack a reservation. | Add missing timing and outcome information to those events. Aggregate counts cannot identify a particular guest. |
| [Network management][session] already supports manager listing, confirmed Kick, holiday and resume. | Surface those actions from the wait screen. One PC connection can represent multiple managers. |

## 3. Deliver in four changes

### P0 · A. Protect profile browsing before manager assignment

**Owner** — Game runtime and multiplayer UI. Start with [manager session records][session], the [profile rating helper][scouting] and the [drop-in test][dropin].

1. Create a disposable save with a returning manager available so a new guest can reach **Manager Status** before taking a club. Use the original Windows guest. Click **Liverpool → Alisson** from the club row. Record the guest’s last screen and whether the host displays line 762.
2. Restore the same starting state for each test. Repeat with the guest unassigned and assigned, both during and outside a match. Keep the player, database, host settings and client build fixed. Repeat with scouting ratings enabled and disabled if the first comparison reproduces the error.
3. Trace the requesting guest’s slot, whether a manager record exists and is initialized, the requested tab, and the operation immediately preceding the error. The optional rating helper already skips a missing manager in one path. Verify the actual failing call before editing it.
4. At the confirmed call site, validate the requester’s context before accessing manager-specific scout data. Preserve public profile, contract and transfer fields. Omit unavailable private ratings. Never use the host’s or another guest’s manager as a fallback.
5. If a particular action requires a manager, respond to that guest with **Choose or resume a manager first** and a route back to Manager Status. Keep the host and other guests interactive. Preserve diagnostics for unexpected errors.
6. Re-evaluate the context after assignment, resume, disconnect or slot reuse. Verify that normal scouting information returns for its owner.

**Acceptance** — Each case receives a usable screen or a clear guest-only explanation. No host error dialog, indefinite Contacting screen, cross-manager data exposure or duplicate action occurs. A second guest can still navigate. If line 762 cannot be reproduced, retain the test and report the cause as open.

**Interim workaround** — Choose or resume a manager before inspecting players. Use a separate disposable game for the failing sequence.

### P0 · B. Detect a stalled join and provide a safe retry

**Owner** — Relay and web client. Extend [PC bridge][bridge], [online API][api], [browser networking][client] and [invite UI][invite].

#### Measure the correct interval

- Keep reservation expiry, the 500 ms initial client check, the two-second host recovery window and the established session’s idle timeout separate.
- Start a proposed **15-second first-screen deadline** when a valid game connection consumes a reservation. The time the user spends typing the address is outside this interval. Make the threshold configurable and measure it in staging before enforcing it.
- Observe the host-to-guest stream without modifying the bytes. Reassemble split packets with bounded memory. Follow the [smoke client][live] definition of a first screen, a complete reset packet (opcode 0) followed by a complete draw packet (opcode 3). An open socket or Bosman acknowledgement alone is insufficient.
- Cancel the timer on the first complete screen, refusal, cancellation, socket close or error. Protect replacement sessions from callbacks belonging to earlier attempts. In enforcement mode, release only the failed guest’s resources once. Record the last completed stage.
- The relay can observe that it forwarded a screen. Only the client can verify rendering. Use **First screen sent** for the former.
- Treat **Contacting after a click** separately. Track only actions expected to receive a response. Recognize valid acknowledgements and same-screen updates. After a delayed profile request, warn the host and offer the guest a way back to Manager Status where supported. For an unresponsive stock client, give recovery instructions on the invite page to exit, reserve again and resume the same manager. Long match processing and normal multiplayer waiting must never disconnect a healthy session. Never replay an action automatically.

#### Show only progress the page can verify

The stock Windows game has its own UI. Put retry guidance on the browser invite card. Today the reservation response supplies an address and lifetime. The [relay-state endpoint][api] reports host availability and seats. Neither tells the invite page whether this particular PC received a screen.

1. Ship accurate local states first. Show **Requesting a place**, **Ready for one PC attempt**, **Reservation expired** or the actual refusal. Keep the address and the same-network reminder visible while ready.
2. For live progress after reservation, add an optional, short-lived, read-only receipt for this attempt. Keep it in memory, separate from join credentials. Return only coarse states such as **PC reached relay**, **Waiting for host**, **First screen sent** or **Attempt ended**. Scope access to that receipt, expire it promptly and keep it out of URLs and logs.
3. Stop checking when the card closes, the attempt ends or a new attempt supersedes it. Ignore stale replies. When a relay lacks receipt support, keep the existing reservation-only display. Localize new messages through the existing translation helper.
4. On explicit retry, request a fresh reservation once. Block double-clicks while pending. Never auto-dial, probe the game port, reconnect in a loop or reuse a consumed reservation. Preserve password checks and rate limits.

| Result | What the guest should see or do |
| --- | --- |
| `host_not_connected` or `host_away` | Wait for the host to come back, then reserve again. |
| `host_gone`, `unknown_game` or `plain_not_allowed` | Ask the host to reopen the game or enable PC friends. |
| `pc_busy` | Another reservation from this connection may still be active. Wait for it to finish or expire. |
| `pc_ipv6` | Explain the IPv4 requirement and offer the existing Windows Link option. |
| `wrong_password` or `too_many_attempts` | Allow correction or show the applicable cooldown. |
| `pc_too_many` | Respect the server’s retry interval. Keep the action disabled during that period. |
| No PC connection detected before expiry | Use the invite and game on the same PC and public IPv4 connection. Reserve again just before joining. |
| PC connected but no first screen | Show that the host did not return a complete screen in time. Ask the host to check for a dialog, then offer a fresh attempt. |

**Acceptance** — A slow user can type the address for the advertised lifetime. An accepted connection with no screen reaches a bounded outcome. Fragmented valid screens succeed. A late reply cannot change a newer attempt. No automatic retry consumes a second reservation. Existing connected guests remain online.

### P1 · C. Show who the game is waiting for

**Owner** — Game runtime and host UI. Reuse [the Network tab][options] and [session management][session]. The live full-time wait cleared when the guest pressed **Continue Game** once. That behavior is correct. The missing information was who still needed to act.

1. Use the game’s actual turn or match readiness decision to identify pending managers. Keep that decision separate from online presence, socket traffic and ping. A manager can be connected and reading a profile, or have a mandatory decision such as a transfer bid.
2. Show the pending manager and club, the wait duration and a verified reason when available. Prefer **Waiting for 45 seconds** over an invented last-activity time. Show **Last input** only if real guest input is measured. If readiness cannot be determined, retain **Waiting For Players** and offer **Manager Status**.
3. List all pending managers. Refresh when a player continues, completes a required decision, disconnects, resumes or goes on holiday. Clear the message as soon as the game advances. Keep any existing countdown behavior.
4. Offer **Keep waiting** and a host-only link to **Bosman Edition Options → Network → Human managers online**. Reuse the confirmed **Kick** flow. Warn that every manager on that PC leaves and their clubs go on holiday. Recheck the connection identity at confirmation so a replacement guest cannot be removed by a stale click.
5. Never auto-kick or submit a decision on someone’s behalf. Preserve the option to reconnect and resume the same manager.

**Suggested host message**

> Waiting for Test Guest (Blackburn) to continue. Waiting for 45 seconds.
>
> Keep waiting · View managers · Open Network options

**Acceptance** — With two guests, the host sees only managers whose actions are required. Cancelling Kick changes nothing. Confirming affects only the selected connection. A player who reconnects can resume their existing manager. A prolonged wait alone never changes a save, submits a bid response or removes a player.

### P1 · D. Automate the regressions and measure failures

**Owner** — Test infrastructure and release engineering. Use the [coverage branch][coverage] as the starting point. Keep the web tests independent of real game files and credentials.

| Test | Where to extend | Required result |
| --- | --- | --- |
| Unassigned, assigned and resumed guest opening the same profile | [Drop-in smoke test][dropin] and [profile rendering test][texttest] | No host modal. Guest can continue. Private ratings remain scoped to the correct manager. |
| Join while a match runs, then exit and rejoin | [Match-day test][matchday] and [drop-in test][dropin] | A busy club returns a clear refusal. Another available club can be selected. Rejoining resumes the same manager without a duplicate. |
| Temporary host loss and closed-game reservation | `web/test/onlinepc.test.js` | A returning host within the grace period receives the guest once. A closed game releases its reservation. A different live game keeps its reservation. |
| First-screen timeout and cleanup | `web/test/pcjoin.test.js`, `web/test/onlinepc.test.js` | Exercise no bytes, partial packets, draw without reset, split and combined frames, quit, late frames and timer cancellation. Only a complete first screen passes. |
| Invite progress and retry | `web/test/online-check.mjs`, `web/test/onlinepage.test.js` | Double-click, close, expiry, cooldown and stale responses cannot cause an extra reservation or reopen a dismissed card. |
| Player click after joining | `web/test/plainclicks.test.js` and a real guest | A held click is handled once. A later deliberate click works. An acknowledgement without a screen change is valid when expected. |
| Full-time wait, pending bid and host removal | [Match-day test][matchday] and [drop-in test with --kick][dropin] | Show the correct pending manager. Check Continue, a real pending decision, Kick cancellation, shared PC and slot reuse. |
| Standard and Bosman handshakes | `tests/online/pc_e2e.mjs` and `web/test/pcjoin.test.js` | A silent standard guest joins. A split Bosman greeting receives one OK. Keep the late-greeting limitation visible. |
| Long names at 800 × 600 | [Network text comparison][texttest] and [live guide][guide] | Compare title, bio, preferred foot and clickable nationality against the reference. Include a widescreen host and the hidden-attributes setting. |

**Bosman timing follow-up.** The relay currently treats a connection with no first byte after 500 ms as a standard client. A Bosman greeting that starts after that point can fail. The test on the coverage branch passes when that failure occurs. Measure the delay on a real Bosman client before changing the threshold. If support is added, replace the expected failure with a successful handshake and verify standard-client latency and single delivery of the first screen.

**Diagnostics.** Extend the existing `online pc:` events with elapsed time to the first complete screen, terminal stage and a bounded result code. Track aggregate counts for reservations accepted, connections consumed, host unavailable, first screen forwarded and first screen timed out. Calculate the timeout rate against consumed reservations. Keep unused reservations separate. Exclude addresses, invitation codes, names, passwords, tickets, receipts, raw packets and screenshots from logs. Keep evidence from attended sessions private.

## 4. Run and release

### Automated checks

Run from the repository root on `codex/pc-join-coverage` or a revision containing its tests. The last targeted run passed 103 Node tests and nine simulated relay scenarios. Those counts are a baseline for the existing suite. New behavior needs the additional assertions above.

```bash
npm ci --prefix web
node --test web/test/pcjoin.test.js web/test/onlinepc.test.js \
  web/test/onlinepage.test.js web/test/online.test.js web/test/plainclicks.test.js
node tests/online/pc_e2e.mjs
```

Keep the Web workflow’s unit and PC end-to-end checks on relevant pull requests and pushes to main. Include the smoke client in both path filters. Run the invite browser checks for UI changes and the native smoke tests for engine changes. The [Windows runner][windows] verified settings and menu startup offline. It did not exercise multiplayer.

### Attended release check

- [ ] Record the exact website, engine and relay revisions in staging. Use a disposable, password-free host and an authorized game installation.
- [ ] Run a real original 3.9.68 client and a real Bosman desktop client separately. Check the address route. Record the Link route separately if tested.
- [ ] Run the manager and match-state comparisons in change A. Have another guest navigate while the first guest opens a profile.
- [ ] Verify **Profile**, **Contract** and **Transfer** for Giorgi Mamardashvili, Dominik Szoboszlai and Trent Alexander-Arnold, or equivalent long names in the selected database. All nine combinations passed on the Windows guest under Wine on December 20. Recheck the last character of the club, nationality, caps, goals and **Right Only** when applicable.
- [ ] Finish a match with one guest still browsing. Confirm the host identifies the pending manager and that one Continue advances all participants. Test a clean exit and resume.
- [ ] Disconnect test guests. Verify released sockets and manager slots. Record pass, fail or untested for each client and scenario.

### Rollout and rollback

1. Ship the confirmed profile fix with its regression test. Keep the unassigned-manager case open until reproduced and verified.
2. Deploy relay timing in observation mode first. Compare standard and Bosman first-screen times, including slow hosts and normal match processing. Enforce the proposed deadline only after checking for false timeouts.
3. Add the compatible invite UI and host wait details independently. Verify old invite pages still work against the updated relay and new pages handle a relay without attempt receipts.
4. After rollout, repeat a disposable join and resume. If healthy guests are disconnected, return the deadline to observation mode. If the UI names the wrong manager, revert to the generic wait message and existing Network controls. Preserve the previously verified relay fixes.

**Release decision** — Block a release that introduces a host error dialog, cross-manager data exposure, lost or duplicated input, removal of the wrong guest, or an unexplained increase in first-screen failures. Record untested clients explicitly.

[main]: https://github.com/mikepenzin/cm0102-web/tree/a9449b2346fa1fff8cdd369734a55e82037b9520
[coverage]: https://github.com/mikepenzin/cm0102-web/tree/codex/pc-join-coverage
[fixes]: https://github.com/mikepenzin/cm0102-web/commit/f941350963b0aad621acdb7f047f064166a0303b
[windows]: https://github.com/mikepenzin/cm0102-web/actions/runs/50674112598
[invite]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/web/onlineui.js#L590-L651
[bridge]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/web/onlinepc.mjs
[session]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/src/recomp_rt/win/net_session.c#L276-L349
[scouting]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/src/recomp_rt/win/scout_rating.c#L34-L47
[dropin]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/tests/smoke/dropin_run.py
[api]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/web/online.mjs#L529-L570
[client]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/web/online.js#L751-L772
[options]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/src/recomp_rt/win/options_screen.c#L668-L759
[texttest]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/tests/smoke/network_text_run.py
[matchday]: https://github.com/mikepenzin/cm0102-web/blob/a9449b2346fa1fff8cdd369734a55e82037b9520/tests/online/match_day_run.py#L50-L55
[live]: https://github.com/mikepenzin/cm0102-web/blob/e5df5bd0e2fc809acc8773986f99497434957af4/tests/online/pc_live.mjs
[guide]: https://github.com/mikepenzin/cm0102-web/blob/e5df5bd0e2fc809acc8773986f99497434957af4/tests/online/pc_join.md
