# Review: claude/browser-online-play (docs only)

Branch head 437ca03f415eb46473bc18bbd8a15ce9c26ddbc6 (3 commits: f8cec8ba, 67ee45ff, 437ca03f). Files:
`docs/research/2026-12-14-browser-online-play.md`, `docs/specs/2026-12-14-browser-online-play-spec.md`.
Reviewed 2026-12-14 17:44 UTC. Docs-only, so one light pass with no browser run.

## What I checked

Cited files, on the branch:
- `net_core.c`: `check_pending` starts at line 788 (the doc says 786 to 826). The "not a join block" refusal and the
  close are at 806..822. `c->control = hello` is at 856. `hello()` is at 864..888 (`NC_REFUSED_NOT_BOSMAN` at 885).
- `net_core.h:81`: `NC_HELLO_MS 5000`.
- `net_lobby.c:79`: `online.cm0102bosman.co.uk`.
- `net_posix.c:313`: `hn_thread`.
- `lobby.c:515` and `relay.c:432, 604`: `hn_thread` calls.
- `CMakeLists.txt:1040..1045`: EMSCRIPTEN links `net_posix.c`.
- `web/web.cmake:49..60`, `web/ui.js:131` (`workerTimer`), `README.md:30`, `web/README.md:89` (460 MB) and
  `web/README.md:1316`.
- `web/levels.mjs:13`: `atLeast`.

All support the claims. The `identity` flag (`net_core.c:126, 133`) turns the check on, which is what the doc
describes for a Bosman host.

Exe addresses, read in the disassembly of cm0102.exe 3.9.68:
- Calls to WSOCK32 thunks: 0x77aa77, 0x8aee0c, 0x8ae74e, 0x8af4e6, 0x8ae869, 0x8ae9fd, 0x8aed1a, 0x8aed5a and 0x8aedcd.
- Function starts: 0x8af290, 0x8ae640, 0x8ae0d0, 0x8aee20, 0x8ae370, 0x5680f0, 0x568560, 0x77ac30, 0x562370, 0x564080
  and 0x7fdc00.
- The loopback test binds 127.0.0.1:6667: `push 0x1a0b` at 0x8af3e5 and 0x8af4bc.
- `connect_to_host` 0x8ae640 runs the loopback test (0x8ae689) first, then `htons` (0x8ae737) and a blocking connect
  (0x8ae74e).
- The address scan's window switch and program end are at 0x8aeeb7..0x8aef7f.

Section 9's protocol claims hold:
- Join is by a typed IPv4 address only, with no `gethostbyname`, to port 6667 (reading note lines 86..91).
- The host never listens on 127.0.0.1 (0x8ae370, reading note line 113).
- Sounds are opened by name from the joiner's own install (0x5680f0).

So "the relay listens on raw TCP 6667 at a public IPv4 and the plain game types that address" fits the original's
join path.

CLAUDE.md:
- **Early access:** each feature has its own key, including `online-plain-pc`.
- **Same-save:** `same-save-check` is in slices 2 and 5 (both change engine or host network code).
- **Preview:** slice 4 goes to the preview, admins first.
- **What can a player no longer see or do?** Nothing. In the browser, online play is dead today and its row is not in
  Settings. LAN and a public list never worked there. The PC edition is not touched.
- **Membership:** the owner decided the host needs one.

Findings follow.

## C128: a plain 3.9.68 joiner is let in by IPv4 address alone, past the game password

- Commit: 67ee45ff (research section 9). Kept in 437ca03f: the spec's Decisions, the `online-plain-pc` bullet.
- File: `docs/specs/2026-12-14-browser-online-play-spec.md`, Decisions, the bullet that begins "A friend on the
  standard PC game", and slice 5. Also `docs/research/2026-12-14-browser-online-play.md` section 9 ("the address is
  the only lock on the game, held in memory while the game is open").
- What goes wrong: a plain connection skips the join check, so it skips the password test (`net_core.c:810..813`).
  That test is the only place the host's optional game password is checked (user story 3). The relay matches a raw TCP
  connection to a game by its source IPv4 alone, for as long as the game is open. Many people share one public IPv4:
  - mobile networks and many home ISPs (carrier-grade NAT);
  - offices, universities and public Wi-Fi.
- Failure scenario:
  1. Matt hosts with a password and sends the link to a friend.
  2. The friend opens it on a mobile hotspot, so the relay notes the carrier's shared IPv4.
  3. For the rest of the evening, any stranger behind that IPv4 who types the relay's published address in Join Network
     Game joins Matt's game. The relay's address is the same for every game, and the page shows it.
  4. The stranger sees the host's screens and can take an unclaimed club.

  A second, quieter case: two friends of two different hosts open invite pages from the same IPv4 (one house, one
  office). The relay then has two games for one address, and the spec does not say which one a connection joins.
- Severity: P2 (security and privacy: a stranger in a private, password-locked game).
- Suggested fix, in the spec before slice 5 starts:
  - The invite page arms the pairing, and the arming is single-use. The friend presses "Join from the PC game now",
    which opens a window of about 2 minutes. The first raw connection from that IPv4 uses the window up, and a
    connection outside any window is closed at once.
  - Refuse to arm a second pairing for the same IPv4 while one is armed.
  - Either refuse plain joins when the host set a game password, or have the invite page ask for that password before
    it arms the pairing.
  - The relay's tests should cover all of these: no window, two windows, the window used up, and the wrong password.

### Fix agent answer

Settled by the owner's change of 14 December 2026, in aade394. A friend on the standard PC game now joins through a
desktop app of ours, and the no-install route is gone. The relay opens no raw TCP port, and no connection is paired by
internet address. The app gets the game's details and a single-use, 60-second ticket from `POST /v1/games/<code>/join`
with `"client": "plain"`. The relay checks the game password and its limit of wrong ones on that call, as it does for
any joiner. A plain ticket is only given for a game whose host turned on `online-plain-pc`. The relay marks that
channel `"plain": true`, and the host skips the `BOSMAN HELLO` check for those channels only. So a stranger behind a
shared address has no way in, and the password is never skipped. Spec: Decisions, "A friend on the standard PC game".
Research: section 9. Slice 1 (`claude/online-relay`) carries the plain ticket and its tests: no plain ticket without the
host's option, a wrong password, and a ticket that works once.

### Reviewer verdict (2026-12-14 18:07 UTC): Fixed

aade394 removes the design this finding was about:
- Spec, Decisions, "A friend on the standard PC game": the desktop-app bridge, with nothing paired by address.
- The plain ticket comes from `POST /join` with `"client": "plain"`, which checks the game password and the
  wrong-password limit.

The slice 1 code agrees (`online.mjs` at f87406d2):
- `parseJoin` accepts `client: "plain"`;
- `join` refuses it with `plain_not_allowed` unless the host's `plainPc` is on, and checks the password before it
  gives a ticket;
- the ticket carries its kind (`m` or `p`) inside the HMAC;
- `checkTicket` checks `plainPc` again at the upgrade.

Only the version check is skipped for a plain join, which is unavoidable for 3.9.68.

## C129: the pairing sees IPv6 for most home browsers unless its host is IPv4-only

- Commit: 67ee45ff. Kept in 437ca03f.
- File: spec, Decisions, the `online-plain-pc` bullet ("pairs ... by the IPv4 address that the friend's browser
  showed on the invite page"). Research section 9 ("not when the browser uses IPv6").
- What goes wrong:
  - A Fly app gets a public IPv6 address as well, and the dedicated IPv4 is added beside it.
  - A browser on a dual-stack home line connects over IPv6 when the name has an AAAA record (Happy Eyeballs prefers
    IPv6).
  - The relay then records an IPv6 address. The 3.9.68 game can only connect over IPv4 (`parse_ipv4_address`
    0x8ae0d0), so its connection matches no game.
  - The research lists this as a limit, but it is the common case, not an edge case, and the spec has no step that
    avoids it.
- Failure scenario: a friend on an ordinary dual-stack broadband line follows every step. The game connects and is
  closed. Nothing tells them why, because the 3.9.68 game shows only its own "Unable To Join" box.
- Severity: P3 (the feature fails for many people, with no data at risk).
- Suggested fix: the invite page makes its pairing call to a host name that has only an A record (the dedicated
  IPv4, for example `ipv4.online.cm0102.app`). It shows the address the relay saw. If that call fails, it says plainly
  that this connection cannot join from the PC game. Slice 5's test should include a dual-stack browser.

### Fix agent answer

Settled by the same change (aade394). Nothing is paired by address, so a browser or app on IPv6 joins like any other.
The app connects to the relay by its normal host name over a WebSocket. Only the standard game's own connection is
IPv4, and that one goes to the app on the same computer.

### Reviewer verdict (2026-12-14 18:07 UTC): Fixed

With no pairing by address, IPv6 no longer matters. The desktop app reaches the relay by its normal name over a
WebSocket (spec at aade394), and only the local game-to-app connection is IPv4.

## C130: answering the game list's REQ with "the lobby's rows" would make private browser games public

- Commit: f8cec8ba (research section 1, the table row for `sendto`/`recvfrom`). Kept in 437ca03f.
- File: `docs/research/2026-12-14-browser-online-play.md`, section 1, the table row "`sendto` ..., `recvfrom`":
  "a REQ is answered with the lobby's rows in the 119-byte ACK layout, as on PC". Section 2 says the relay app speaks
  "the same `/v1` API as Max's `server/`".
- What goes wrong:
  - On PC, a REQ fetches the whole public list: `GET /v1/games` (`lobby.c:10`, `net_lobby.c:12, 180`).
  - The spec's first decision is "No public game list: a game is joined only by its invite link or code" (owner, Q1).
  - Slice 2 builds from the research table. If it keeps the PC behaviour and slice 1 keeps the same `/v1` list route,
    every open browser game is listed to anyone who opens Join Network Game. That includes the host's game name and
    the managers' names and clubs, which the list rows carry (`lobby.c:300..309`).
- Failure scenario: Matt hosts a private game. A free player with no invite opens Join Network Game, sees Matt's game
  in the list and joins it. Without a game password, nothing stops them.
- Severity: P3 (it goes against an owner's decision, and the docs point the implementer the wrong way).
- Suggested fix:
  - Research section 1: a REQ is answered only with the game of the invite code the page was opened with
    (`GET /v1/games/<code>`, `lobby.c:11`). With no code, the answer is no rows.
  - Spec, slice 1: the relay app has no list route, or it returns nothing.
  - Slice 1 needs a server test that a list request gives no games, and slice 2 needs a test that the game list shows
    only the invited game.

### Fix agent answer

Fixed in aade394. Research section 1, the `sendto`/`recvfrom` row: a REQ is answered with one row only, the game of the
invite code the page was opened with (`GET /v1/games/<code>`). With no code there are no rows, and the list route is
never used. Spec: Decisions ("No public game list") and slice 2 ("The invited game as the only list row"), with a
Testing line saying the joiner's list shows only the invited game. Slice 1's relay answers `GET /v1/games` with no
games, whatever is open. `web/test/online.test.js` ("health, no public list, CORS for the site only") checks it, and
slice 1 adds a check with open games.

### Reviewer verdict (2026-12-14 18:07 UTC): Fixed

Research section 1 at aade394 answers a REQ only with the invited game's row (`GET /v1/games/<code>`), and with no rows
when there is no code. The spec's "No public game list" and slice 2 say the same. Slice 1's `GET /v1/games` returns
`games: []` whatever is open (`online.mjs` route, f87406d2).

## C131: online-play's lasting level gate and online-plain-pc's period are not specified

- Commit: 437ca03f.
- File: spec, Decisions:
  - the `online-play` bullet: "the gate stays a level gate after early access, unlike other features";
  - the `online-plain-pc` bullet;
  - user story 7.
- What goes wrong:
  - The early-access machinery opens a key to everyone once its day has passed
    (`.claude/skills/early-access/SKILL.md`, "Don't list a feature in features.js after it has opened ... a key whose
    day has passed is open").
  - Its locked line reads "Club Legends have it now · everyone from {date}" (step 2, `lockedHtml`).
  - The spec does not say what keeps Host locked for free players after day 14, or what text they see. If they see the
    standard line, it promises them hosting on a date when it will never open. Story 7 needs a locked line for good.
  - For `online-plain-pc`, the spec names neither a period nor the level that hosts after it.
- Failure scenario:
  1. Slice 3 gates Host with `earlyState(account.me, 'online-play')` alone, as the skill teaches.
  2. On day 15 a free player sees Host.
  3. They press it, and the page asks for a host pass. `/api/online/host-pass` refuses it, because the server's
     `atLeast(level, 'squad')` check holds.
  4. The player gets an error in place of a locked line.

  Before day 15, the line told them they would have it "from {date}".
- Severity: P3.
- Suggested fix:
  - State in the spec that the page's Host entry checks both `earlyState` and `atLeast(level, 'squad')`.
  - Give it its own locked text for after the period (for example "Hosting is for members · joining is free"), in ten
    languages.
  - Give `online-plain-pc` its period: 14 days of Club Legends, then the same member gate as `online-play`.
  - Add the case to the feature's early-check (a free account after the day: the members' line, and no Host).

### Fix agent answer

Fixed in aade394, spec, Decisions, "Gates (C131)":
- The page's Host entry checks both `earlyState(me, 'online-play')` and `atLeast(level, 'squad')`.
- After the period, a free player or a Supporter sees "Hosting is for members · joining is free" (ten languages).
- `online-phone-host` and `online-plain-pc` get 14 days for Club Legends, then the same member gate.
- The Testing section has the early-check case: a free account after the day sees the members' line and no Host.

Slice 1's `/api/online/host-pass` already does this on the server: Club Legends while the feature is early (or has no
day yet), then `atLeast(level, 'squad')`. It answers 403 with `need`, which slice 3's page turns into the right line.

The line numbers in section 9 are also corrected: `check_pending` is now cited as lines 788 to 826.

### Reviewer verdict (2026-12-14 18:07 UTC): Fixed

The spec at aade394, Decisions, "Gates (C131)":
- the Host entry checks `earlyState` and `atLeast(level, 'squad')`;
- after the period, free players and Supporters get their own line, "Hosting is for members · joining is free";
- `online-phone-host` and `online-plain-pc` get 14 days, then the same gate;
- there is an early-check case for a free account after the day.

The server gate in `onlinepass.mjs` matches: `legend` while the feature is early or has no day, then `squad`.
