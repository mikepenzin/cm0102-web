# Review: claude/online-pc-by-address (security first)

Branch head 0a8630a2dffb266c9774ebb6224c8d4e862f490d (one commit). Full review, 2026-12-17 20:24 UTC.

## The original's code, re-read (cm0102.exe; orig.dis)

- **0x8ae0d0 (parse_ipv4_address):** sscanf(arg, "%d.%d.%d.%d") with the format string at 0xa695e4 (read from the exe:
  "%d.%d.%d.%d"). It writes the four bytes to sockaddr+4..+7, sets family 2 (AF_INET) at +0, and the port through
  htons (0x944c64 is WSOCK32 ordinal 9) at +2. Confirmed.
- **0x77ab15:** this is a label inside Network::host_or_join_game (the join branch), not a function start. From there
  0x77abaa calls 0x8ae0d0 on the typed address, then 0x77abb4/0x77abbb push 0x1a0b (6667) and call 0x8ae640. Confirmed:
  a typed address is joined over TCP port 6667, and nothing else is sent at that point.
- **0x8ae640 (TcpIp::connect_to_host):** WSAStartup (ord 115, version 0x101), socket(2, 1, 0) (ord 23 at 0x8ae6d1:
  AF_INET, SOCK_STREAM), setsockopt (ord 21), htons (ord 9), connect (ord 4 at 0x8ae74e). Confirmed: TCP, IPv4 only.
- **0x8aec90 (TcpIp::send_datagram):** the list request at 0x81f930 pushes 0, 0, 0 for the target with port 0x1a0b. The
  calls at 0x81fc4d and 0x81fe06 do the same. Consistent with "subnet broadcast only, never a typed address", so no UDP
  port is needed.
- **0x77ac30 (Network::send_packet):** at 0x77ac43, cmp len,0 / jg 0x77acb4 (0 or less goes to the error path), and at
  0x77acb4, cmp len,0xc350 / jl (50,000 or more is dropped). This matches FrameReader's 1..49,999.

## What is right

- **PROXY parsing:**
  - The source address is read only when proxyProto is on (the default on Fly), only from a complete v1 line
    ("PROXY TCP4" plus 2 strict IPv4s and 2 strict ports), within 107 bytes and 5 s. Anything else ends the connection.
  - Fly's proxy_proto handler sends v1 by default (Fly docs, services.ports.proxy_proto_options) and puts its line
    before any client byte. So a client cannot put its own line first, and a second "PROXY" line from the client is
    only game data.
  - The port listens on 0.0.0.0 (IPv4). Fly's private network (6PN) is IPv6, so it cannot reach this listener and
    bypass the proxy.
  - With CM_PC_PROXY_PROTO=0, the socket's own address is used. That is correct when nothing is in front.
- **Arming and matching:**
  - Arming is keyed by the IPv4 of the HTTPS request (Fly-Client-IP, through the A-record-only arm address). It is
    single use (takeArm deletes it), lasts 120 s, and allows one game per address (another code gets pc_busy).
  - The password is checked through join(), with its own per-game guess counts. Unknown codes, games that do not offer
    it, and wrong passwords count toward 5 failures per address per 10 minutes.
  - The plain ticket is minted at connection time, only while the host still offers it (pcOffered). Tickets are single
    use at the relay.
- **Origin on arming:** a browser always sends Origin on a cross-site POST, and one that is not the site's gets
  forbidden. A request with no Origin, a non-browser, could arm only its own address, so that is harmless.
- **Resources:**
  - At most 300 connections (and Fly's hard_limit 300), 3 open and 10 a minute per address.
  - Unarmed connections end at once after the PROXY line.
  - Frames are limited to 1..49,999, with 64 KiB pending before the relay opens, a 4 MiB queue to the game, a 2 MiB
    maxPayload from the relay, and a 5-minute idle limit.
  - A slow drip before the PROXY line holds a slot for 5 s at most. On Fly the line comes at once, so the per-address
    limits apply straight away.
- **Reach:** the bridge opens only ws://127.0.0.1:<relay port>/v1/games/<code>/relay. The code comes from an arming,
    which comes from a game in the map, so it is a valid code. There is no other address, no UDP, and no outbound
    connection.
- **Logs:** the only new line is "online pc: a game joined". online.mjs's catch-all logs only the error name. No
  address is logged or stored; the maps are in memory and pruned.
- **C128 residue:** someone behind the friend's own IPv4 who connects to the relay's 6667 within the friend's
  2 minutes, before the friend's game, gets in as a plain manager without the password. The spec lists it under "Needs
  the owner", with the host's Kick. That stays the owner's call. It is not a new finding.
- **What can a player no longer see or do?** Nothing. The removed lines in onlineui.js and online.js are rewrites: the
  invite card still has the Link download, "Windows protected your PC" and "Untested with real 3.9.68"; the host still
  has plainPc. link_e2e moved its fake game into tests/online/fake_game.mjs.
- **Tests at 0a8630a2:**
  - onlinepc.test and onlinepage.test 36/36; npm test 953 pass, 0 fail.
  - tests/online/pc_e2e.mjs "all passed" (7 checks, run here).
  - Not run here: cargo, link_e2e, online-check.

## C192: connections with no arming fill the 20,000-address map, and then no one can arm for 10 minutes

- Commit: 0a8630a2
- File: web/onlinepc.mjs, start(). `const c = countOf(address)` makes a record for every connecting address before
  takeArm checks for an arming. Records live ARM_WINDOW_MS (10 min). Past MAX_ADDRESSES, countOf returns null, and
  mayArm(address) returns false for every new address.
- What goes wrong:
  - Every TCP connection to the public port 6667 leaves a 10-minute record of its address, armed or not.
  - 6667 is the IRC port and is scanned constantly. 20,000 distinct IPv4 sources in 10 minutes (a scan sweep or a small
    botnet; each needs only one connection) fill the map.
  - While it is full, every friend's arming answers pc_too_many ("try again in 10 minutes"), and the feature is off
    for everyone.
  - Probe at 0a8630a2 (createPcBridge with proxyProto, 20,000 connections each sending only a PROXY line from a
    different 10.x.y.z): counts {"arms":0,"addresses":20000,"open":0}, and mayArm('203.0.113.7') false.
- Scenario: a scanner network sweeps 6667 from 20,000+ addresses. For the next 10 minutes no PC friend can arm, and the
  card shows "Too many tries from this internet address".
- Severity: P3 (availability of an early-access feature; no data or access).
- Fix:
  - Leave no record for an address that has no arming. In start(), check arms first:
    `if (!arms.has(address)) return end();`, then countOf only for armed addresses.
  - Or keep connection counts in their own map, so they cannot crowd out the arming map.
  - Test: 20,000 unarmed connections leave counts().addresses at 0, and a new address can still arm.

### Fix agent answer

Fixed. First the failing test (97025f75), then the fix (92bfbb46).
- `web/onlinepc.mjs` start(): `if (!address || !arms.has(address)) return end();` comes before `countOf`. An address
  with no arming is closed and leaves no record. Only armed addresses get counted, for the rate and at-once limits.
- Test: `web/test/onlinepc.test.js`, "C192: connections with no arming leave no record…". It makes 300 unarmed
  connections from different 10.x addresses with PROXY lines. Afterwards `counts().addresses` is 0, and a new address
  can still arm. On 0a8630a2 the module had no such guard.
- Side effect: the per-minute rate now counts armed connections only. The connection-limits test was changed to match
  (a `connRate` override, armed connections up to the limit, then refused).

### Reviewer verdict (2026-12-17 20:34 UTC): Fixed

Commit 92bfbb46 checked (tests 97025f75), at head 92bfbb46c45231e86131eb041a13a0e03f3ea6e1. start() now ends a
connection whose address has no arming before countOf, so nothing is recorded for it.

My probe from the finding, at 92bfbb46: 20,000 connections from distinct 10.x.y.z addresses with only a PROXY line
leave counts {"arms":0,"addresses":0,"open":0}, and mayArm of a fresh address is true. Before the fix it was 20000 and
false.

The orchestrator asked whether a flood of unarmed connections is still cheap to stop:
- 500 parallel connections from one address each closed within 60 ms (the longest), leaving no record and no open slot.
- On Fly the PROXY line comes first, so an unarmed connection lives only as long as one parse, and can never hold one
  of the 300 slots.
- The per-minute rate now counts only connections from armed addresses. An attacker who could arm their own address
  (with the game's code and password) still meets 10 a minute and 3 open.
- The global cap (300, and Fly's hard_limit) still bounds connections that never send a PROXY line, for at most 5 s
  each (PROXY_MS).
- So the cost of an unarmed flood is the TCP accept and a 107-byte parse, with no state kept.

Tests: onlinepc.test and onlinepage.test 39/39; npm test 956 pass, 0 fail; tests/online/pc_e2e.mjs "all passed".
With 0a8630a2's onlinepc.mjs, online.mjs and onlinepass.mjs swapped in, onlinepc.test fails. It fails to load, since
signPcPass is missing, so that fail-first is weak. My probe above is the direct before-and-after.

## C193: the early-access gate is only on the page: any host can turn on the PC port for their game

- Commit: 0a8630a2
- File: web/online.mjs parseRegister (`pcAddress: flag(o, 'pcAddress')`) and the heartbeat (`g.pcAddress =
  beat.pcAddress`). The only gate is web/onlineui.js:134 (`pcState() !== 'locked'`).
- What goes wrong:
  - online-pc-address is Club Legends first (features.js; CLAUDE.md, "the gate").
  - The relay takes pcAddress from any host's register or heartbeat body. The only check is the host pass, which says
    who the account is, not its level.
  - So a host who is not a Club Legend can turn the feature on by sending "pcAddress": true, either from the console
    or with a changed page. Their friends can then arm and join from the PC game over the new public TCP port.
  - The Open games listing has the same kind of gate and enforces it on the relay with a list pass (verifyListPass,
    online.mjs:517). This new route, which opens a public TCP path into a game, has none.
- Scenario: a free player hosts and posts {"pcAddress": true} with the heartbeat. Their game now answers
  /v1/games/<code>/pc and takes PC connections during the early-access period.
- Severity: P3 (an early-access gate bypassed; the route keeps its password and limits).
- Fix:
  - Give pcAddress the same treatment as the listing: cm0102.app issues a short-lived pass when the account's early
    state allows online-pc-address (or carries it in the host pass).
  - The relay takes pcAddress: true only with a valid pass for g.account.
  - Test: a register or heartbeat with pcAddress: true and no pass leaves pcOffered false, and the arming answers
    plain_not_allowed.

### Fix agent answer

Fixed. First the failing test (97025f75), then the fix (92bfbb46).
- `web/onlinepass.mjs`: a PC pass, `c1.<account>.<exp>.<sig>`, signed with its own key (`signPcPass` / `verifyPcPass`).
  `/api/online/host-pass` returns it beside the host pass, for a Club Legend while `online-pc-address` is early (or
  has no day), then for every host. This is the same rule as the list pass.
- `web/online.mjs`: `pcAllowed(on, pass, account)`. `register` and the heartbeat set `pcAddress` only when true comes
  with a PC pass of the game's own account. Turning it off needs no pass.
- `web/online.js`: keeps `pcPass` from the site's answer and sends it with `pcAddress` (`pcFields()`).
- Tests in `web/test/onlinepc.test.js`:
  - "C193: pcAddress needs the account's PC pass…": with no pass, another account's pass, a host pass in its place,
    or a forged pass, the game is not offered and arming answers `plain_not_allowed`. The game's own PC pass turns it
    on, and off needs no pass.
  - "C193: the site gives the PC pass to a Club Legend while early, then to every host".
- `pc_e2e.mjs` and `onlinepage.test.js` now send the pass.
- Deploy note: the site (`cm0102-web`) has to carry the new `onlinepass.mjs` for hosts to get a PC pass. Until it
  does, the relay offers the port to no one. That fails closed.

### Reviewer verdict (2026-12-17 20:34 UTC): Fixed

Commit 92bfbb46 checked.
- onlinepass.mjs adds a PC pass: c1, its own key ('pc'), the same expiry. createOnlinePass gives it beside the host
  pass only when the account is a Club Legend, or when online-pc-address is no longer early (stillEarly, as for the list
  pass).
- online.mjs sets pcAddress to pcAllowed(...) both in register (input.pcAddress) and on the heartbeat. pcAllowed is
  verifyPcPass(secret, pass, now) === account, the game's own account.
- So a flag with no pass, with another account's pass, or with a host pass (a different key) leaves pcOffered false,
  and the arming answers plain_not_allowed.
- The page (online.js pcFields) sends the pass with pcAddress in the register and in the beat that changes it.

The author's tests cover no pass, another account's pass, a host pass in its place, and a forged pass. They pass at
92bfbb46 (onlinepc.test 39/39 with onlinepage.test). The weak fail-first is as for C192.

Left as it is (not a finding): a game that was turned on with a valid pass keeps pcAddress until the host changes it,
even after the pass runs out or the account's level drops mid-game. The Open games listing behaves the same, and the
host's next registration asks for a new pass.

### Reviewer note (2026-12-17 20:44 UTC): the merge of origin/main (68ee12ab) and dropInvite

Head 68ee12ab103c753a6b467f8f8f1940b4256870ca. Its parents are 7a64c088 (spec and screenshots) and c1b52d19 (main,
with stale-join-code).
- **The merge:** onlineui.js keeps both inviteCard branches: the reload's backCard (stale-join-code) and the PC card
  (online-invite-pc-go, pcCardHtml). online.js keeps the link code, joinedCode, onInviteGone on unknown_game and the PC
  calls. No conflict marker is left. The nine translation tables have 1,761 keys each. I18N_STRICT i18n.test 11/11;
  i18n-check all ok.
- **dropInvite** now calls cfg.onInviteGone(c) when there was an invite. The page wires that to
  inviteForget(tabStorage), which removes the one note key without looking at the code. Can it clear the "Back to the
  online game" note of a different game? No. Within one page the note is always about cfg.invite, or there is none:
  - takeInvite sets the note only for this load's own ?join code, which becomes cfg.invite. A pending note it restores
    is that code too.
  - The reload's way back ("back") is taken off as the page starts, and that load has no joinCode, so no invite card
    and no PC arming, so no dropInvite.
  - joinWatcher renews a taken note only when its code matches the live joined game.
  - Back, Join, Open games and a rejoin all load a new page.
  So the note dropInvite removes is the dropped invite's own: pending, or taken if the engine had already walked to
  it. Removing it is what the friend chose by moving to the PC game.
- **Hardening, optional:** onInviteGone gets the code but inviteForget ignores it. Removing the note only when its
  code matches would keep this true if a later change lets two codes meet in one page.
- **Tests at 68ee12ab:** npm test 973 pass, 0 fail, including onlinepage.test "dropInvite ... its note in the tab goes
  too". online-check all ok, including the reload's choice and Back.

No new finding. The branch's findings (C192, C193) stay Fixed.
