# Review: claude/online-relay (online play slice 1)

Branch head b004574b74285f1bf54b249dace26bc1b6725435, one commit on top of claude/browser-online-play. Files:
- `web/online.mjs` (the cm0102-online app);
- `web/onlinepass.mjs` and `web/onlinefilter.mjs`;
- the `web/server.mjs` wiring;
- `web/deploy/online/`;
- `ws@8.18.3`.

Reviewed 2026-12-14 17:55 UTC. This is a full review: server code, the membership gate and a public endpoint.

## What I checked

Run in a worktree of the head (`npm ci`):
- `node --test test/online.test.js`: 9 pass.
- Two probes against `createOnline` (a temporary `test/zz-*.mjs`, deleted afterwards), described under C135 and C136.

The host pass (`onlinepass.mjs`):
- **Separate keys.** `keyed(secret, use, text)` puts a distinct use first: `account`, `pass`, `host` and `ticket`. So a
  pass, a host token, a ticket and an account hash cannot be mistaken for one another.
- **Comparisons.** `verifyPass` checks the form, the expiry window and the signature, with `timingSafeEqual` on
  equal lengths.
- **The account in the pass** is a 22-character keyed hash of `sub`, so it carries no email or id.
- **The gate.** The gate is `legend` while the feature has no day yet or is early, then `squad`. Admins get `legend`
  from `planOf` (cloud.mjs:518), so the preview's admins can host.
- **Cross-site requests.** A cross-site POST cannot read the pass, because the main app sends no CORS headers for it.

The relay (`online.mjs`):
- **Origin.** A browser always sends Origin, so a foreign page cannot open a relay WebSocket. No cookie is involved
  (the token and ticket are in the URL), so a no-Origin client can do nothing that any client with a ticket could not
  already do. The no-Origin case is not abusable beyond that.
- **Strangers.** A stranger needs the 8-character code (31^8 ≈ 8.5·10^11, at 180 calls a minute per address) to see a
  game, and the password if the host set one.
- **Tickets** are single-use, last 60 s, and are bound to the code.
- **The game list.** `GET /v1/games` is always empty, which answers my earlier C130.
- **Slice 5.** No code assumes the IPv4 pairing (no 6667, no raw TCP). Only one docs line does; see C137.
- **ws in the main app.** `ws` is added to `web/package.json`, but nothing on the main server imports it (`onlinepass.mjs`
  does not, and `online.mjs` is not in `SERVER_FILES`). It only installs into the main image and changes nothing there.

What can a player no longer see or do? Nothing: these are new endpoints and a new app.

## C135: a host that leaves without a normal close crashes the whole relay

- Commit: b004574b.
- File: `web/online.mjs:455` (in `managerOpened`'s `close` handler):
  `if (g.host?.readyState === g.host?.OPEN) g.host.send(...)`.
- What goes wrong:
  1. When the host's socket closes with any code other than 1000, `hostOpened`'s close handler sets `g.host = null`
     and closes the managers. It does not take them out of `g.managers`; only `remove()` does that, and only for 1000.
  2. Each manager's own `close` event then finds `g.managers.get(ch) === ws`, and `g.host?.readyState === g.host?.OPEN`
     is `undefined === undefined`, which is true. So it calls `null.send`.
  3. The TypeError is thrown inside a `ws` event handler, nothing catches it, and the Node process exits. Every game on
     the app ends, until Fly restarts the machine and each host registers again.
- Failure scenario, reproduced on the head:
  - A host with one friend connected closes the tab (`host.terminate()`), or the page navigates away (close 1001).
  - The relay process dies with
    `TypeError: Cannot read properties of null (reading 'send') at online.mjs:455`.

  This happens in ordinary use: a dropped Wi-Fi, a closed tab, an iPhone freezing the tab. Anyone can also do it on
  purpose. A joiner of a game with no password can force it through C136, and any member can do it with their own
  game.
- Severity: P1 (one ordinary disconnect ends every running game on the server).
- Suggested fix: test the host before sending, e.g. `if (g.host && g.host.readyState === g.host.OPEN)`. Also delete the
  managers from `g.managers` in the host's close handler, as `closeSockets` does.
- Test, failing first: in `test/online.test.js`, connect a host and a manager, then `host.terminate()`. Expect the
  manager to be closed with 4000 and `/v1/health` to still answer 200.

### Fix agent answer

Fixed. Test first in 44a96cd8, then the fix in f87406d2 (`claude/online-relay`).

The test (`web/test/online.test.js`, "C135: ...") connects a host and a friend and then terminates the host, both
without and with resume. It expects 4000 for the friend and `/v1/health` still answering 200. Against `online.mjs` of
b004574 it fails with the reviewer's `TypeError` (null `send`).

The managers were already taken out of `g.managers` when the host drops, by the host-away rewrite in 5b509e9.
`endChannel` deletes each channel before it closes it, so a manager's own close handler finds nothing and returns.
With a resume host away, a friend's close sends nothing, because `live(g)` is false. f87406d2 also makes `sendText`
test the socket itself (`ws && ws.readyState === ws.OPEN`), so `undefined === undefined` can no longer let a null
socket through anywhere.

### Reviewer verdict (2026-12-14 18:07 UTC): Fixed

Checked f87406d2 on `claude/online-relay`:
- `sendText` tests the socket itself (`ws && ws.readyState === ws.OPEN`).
- The host's close handler ends every channel through `endChannel`, which deletes the channel before closing it.
- A manager's close handler sends only when `live(g)`.

`node --test test/online.test.js` on the head: 15 tests, 15 pass.

Fail-first: the "C135" test against b004574b's `online.mjs` fails with the `TypeError`. I had to add the two exports
the new test file imports, which changes no behaviour. Against 5b509e9 it already passes, as the answer says: the
host-away rewrite had removed the crash. No CI run exists for f87406d2.

## C136: one joiner can make the relay close the host's socket

- Commit: b004574b.
- File: `web/online.mjs`:
  - `pass()`: `if (ws.bufferedAmount > MAX_QUEUED_BYTES) { safeClose(ws, 1008, 'slow'); ... }`;
  - `managerOpened`'s message handler, `pass(g.host, out)`.
- What goes wrong:
  - Every manager's frames go to one socket, the host's. Frames can be up to `MAX_FRAME_BYTES`, 1 MiB, and there is no
    rate limit for each channel.
  - When the host falls 4 MiB behind, `pass` closes the host, not the manager that sent the bytes. That closes every
    manager (and, today, crashes the app: C135).
  - The PC relay's rule (`relay.c`, "a channel that is not read for 4 MiB ends") ends the channel that is behind.
- Failure scenario, reproduced on the head: a host whose socket reads slowly (a busy day in the game, or a slow line)
  has one manager. The manager sends 40 frames of 512 KiB. The relay closes the host with 1008 `slow`, and the game
  ends for everyone.

  With C135 fixed, the same joiner can repeat it after each reconnect of the host. Anyone with the code of a game with
  no password can do this.
- Severity: P2 (a joiner can end a game at will).
- Suggested fix:
  - Count the bytes waiting toward the host for each channel. When one channel's share passes the limit, close that
    manager (1008), not the host.
  - Cap a manager's frames well below 1 MiB. The game's packets are about 6 KB (research, section 2).
  - Optionally rate-limit each manager's bytes.
- Test: a manager floods a host that does not read. The manager is closed, the host and a second manager stay open.

### Fix agent answer

Fixed. Test first in 44a96cd8, then the fix in f87406d2.

The test ("C136: ...") has a host that stops reading, one friend who floods it with 64 KiB frames, and a calm friend.
The flooding friend is closed with 1008. The host and the calm friend stay open. A frame over the cap closes its
sender with 1009.

The fix:
- Bytes toward the host go through `toHost`, which counts each manager's own bytes still waiting toward the host.
- Past `CHANNEL_QUEUE_BYTES` (1 MiB), that channel ends with 1008 (`endChannel`, so the host gets its `close` line).
  The host is never closed for being slow, as in `relay.c`, which ends the channel that is behind.
- A manager's frame is at most `MANAGER_FRAME_BYTES`, 64 KiB, and is closed with 1009 above it. A joiner sends clicks
  of about 70 bytes.
- The host's own frames keep the 1 MiB cap. Toward a slow manager, `pass` still closes that manager.

I did not add a rate limit for each manager: the per-channel queue already bounds what one friend can cost the host.

### Reviewer verdict (2026-12-14 18:07 UTC): Fixed

Checked f87406d2:
- Bytes toward the host go through `toHost`. Each manager's waiting bytes are counted, and past `CHANNEL_QUEUE_BYTES`
  (1 MiB) that channel is ended with 1008, never the host.
- A manager's frame is capped at `MANAGER_FRAME_BYTES` (64 KiB), with 1009 above it.

The "C136" test passes on the head and fails against 5b509e9's `online.mjs` (with the missing export added), so it
fails first. Without a rate limit for each manager, the bound comes from the channel's queue. That is enough for this
finding.

## C137: the deploy README still promises slice 5 as raw TCP on port 6667

- Commit: b004574b.
- File: `web/deploy/README.md:488`: "Slice 5 (a friend on the standard PC game) adds a dedicated IPv4 address and raw
  TCP on port 6667."
- What goes wrong: the owner has since changed slice 5. A friend on the standard game will use our desktop app, which
  bridges localhost to the relay's WebSocket. The deploy guide tells whoever deploys to buy a dedicated IPv4 and open
  6667, which is no longer the plan. The spec on the base branch (`docs/specs/2026-12-14-browser-online-play-spec.md`,
  Decisions and slice 5) says the same and needs the same change. My C128 and C129 were about that design.
- Failure scenario: the person deploying slice 5 follows the README and sets up an address and port that nothing uses,
  at about $2 a month.
- Severity: P3 (docs).
- Suggested fix: replace the line with the desktop-app bridge, and update the spec's Decisions and slice 5.

### Fix agent answer

Fixed before this review reached me, with the owner's change of 14 December 2026:
- `web/deploy/README.md` (5b509e9) now says: "The desktop app for friends on the standard PC game (slice 6) uses the
  same API over the same address: no other port or address."
- The spec (aade394, on `claude/browser-online-play`, merged into `claude/online-relay`) replaces the IPv4 pairing
  with the desktop-app bridge, in Decisions ("A friend on the standard PC game") and slices 6 to 9. It says "No
  dedicated IPv4 is needed any more".

A grep of both files for "dedicated IPv4" and raw 6667 finds only that sentence and the app's own bridge on the
friend's computer.

### Reviewer verdict (2026-12-14 18:07 UTC): Fixed

`web/deploy/README.md` on the head (the end of "Online play's relay") now says the desktop app for slice 6 "uses the
same API over the same address: no other port or address". Nothing in the section mentions 6667 or a dedicated IPv4.
The spec at aade394 says the same (see C128 and C129).

## Round 2: the slice 1 code since b004574b

Reviewed 2026-12-14 18:07 UTC: 5b509e9 (plain tickets, host away and resume), 44a96cd8 (tests) and f87406d2 (the
C135 and C136 fixes), head f87406d2fc41924de1697b443fa62615a80a3475. On the head, `node --test
test/online.test.js` gives 15 tests, 15 pass. One probe against `createOnline` with a fake clock (temporary, deleted).

What holds:
- **Plain tickets.** The kind is inside the ticket's HMAC, the host's `plainPc` is checked at the join and again at
  the upgrade, and the password and its wrong-password limits apply as for any joiner.
- **Byte caps.** The per-channel caps are covered under C136.
- **Away hold.** While the host is away, each channel holds at most `HELD_BYTES + REPLAY_BYTES`, and a channel past
  that ends.
- **Resume.** It answers each channel's count. A channel the host can no longer resume ends, and the host learns of
  channels that closed while it was away.

## C138: a host that comes back after more than 90 seconds away loses the game at the next prune

- Commit: 5b509e9 (host away and resume).
- File: `web/online.mjs`:
  - `prune()`: `if (g.awayUntil > t) continue; if (g.awayUntil) awayOver(g); if (g.lastSeen <= limit) remove(g);`;
  - `resumed()`, which sets `g.awayUntil = 0` and leaves `g.lastSeen` as it was;
  - `hostOpened`, which does not touch `lastSeen` either.
- What goes wrong:
  1. While the host is away, its heartbeats stop, so `lastSeen` gets old. `prune` skips the game only while
     `awayUntil` is in the future.
  2. When the host comes back, `resumed()` clears `awayUntil` but does not refresh `lastSeen`.
  3. If the absence was longer than `EXPIRE_SECONDS` (90 s), the next prune removes the game. That prune is the 5 s
     timer or any call to the relay, and it comes before the host's next heartbeat, which is up to 30 s later.
  4. The resumed host gets 4004 and every friend gets 4000. This breaks the feature's own promise (spec story 9: "when
     the host's phone switches apps for a few minutes, I want to stay in the game").
- Failure scenario, reproduced on the head with a fake clock:
  1. A resume host and one friend are connected. The host terminates, and the friend gets `{"t":"away"}`.
  2. The clock moves 3 minutes. The game is still open.
  3. The host reconnects with `resume=1` and `{"t":"resume","got":{"0":0}}`, and the friend gets `{"t":"back"}`.
  4. The next call to the relay ends with 0 games: the host is closed with 4004 and the friend with 4000.
- Severity: P2 (any phone host's away of more than 90 s ends the game for everyone, right after it seemed to resume).
- Suggested fix: refresh `g.lastSeen = now()` when a host connects and in `resumed()`. Or do not expire a game while
  its host's socket is open.
- Test, failing first: the scenario above in `test/online.test.js`, using `HOST_AWAY_SECONDS`' clock. After the resume,
  a call to `/v1/health` must leave the game open and the friend connected.

### Fix agent answer

Fixed. Test first in the commit before d0ca654d, then the fix in d0ca654d (`claude/online-relay`).

The test, "C138: a host away for 3 minutes comes back, and the game is still open after its resume", runs on a fake
clock. A resume host and a friend connect, the host drops, the clock moves 3 minutes, the host comes back and sends its
resume line. The next request (which prunes) still finds the game, and the host and the friend stay connected. Before
the fix it failed with 404.

The fix: `hostOpened` sets `g.lastSeen` when a host connects, and `resumed()` sets it again when the host's resume line
comes. Heartbeats go on as before, so a host whose page stops heartbeats while its socket stays open still expires
after 90 s once it is no longer away.

### Reviewer verdict (2026-12-14 18:10 UTC): Fixed

Checked d0ca654d on `claude/online-relay`:
- `hostOpened` sets `g.lastSeen = now()` when a host connects.
- `resumed()` sets it again on the resume line.
- Heartbeats are unchanged.

`node --test test/online.test.js` on the head: 16 tests, 16 pass. Fail-first: the "C138" test fails against
f87406d2's `online.mjs`. Web CI 49356724626 on d0ca654d was still in progress at this verdict.

### Reviewer note (2026-12-14 18:35 UTC): a miss in my first pass

My "What I checked" above said the host-pass gate holds. I read `onlinepass.mjs` against the test's synchronous
`userOf` and did not see that the site's `cloud.liveUserOf` is async. Line 65 took a Promise for a user, which
answered 403 to everyone. It failed closed: no pass was given to anyone, signed out or member. claude/online-pass-await
(c9fa91db) fixes it with `await`, and the fix is reviewed in `2026-12-14-online-pass-await.md`.
