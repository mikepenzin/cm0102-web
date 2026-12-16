# Review: claude/online-button-open-games (2026-12-16 15:09 UTC)

Branch head 92e136f363a3d008551e0c4191647c647bb73ca5 (3 commits: ee8e8e4d the Online panel and Open games, e388f5c3
listed by default, a limit of players and one code per career, 92e136f3 unlisting confirmed by the relay). Full code
review, online/relay risk.

Checked:
- The relay (web/online.mjs): the listing endpoints need the host token and a list pass of the game's own account
  (`verifyListPass(...) !== g.account`, online.mjs:455). GET /v1/open-games shows a game only while it is listed and
  not expired, with the host connected, not away, a place free and under the limit (online.mjs:274, `listed`; `atLimit` online.mjs:273). game_full is
  enforced at /join (online.mjs:345), at the relay upgrade (online.mjs:502) and in relay-state (online.mjs:468).
  `players()` matches net_lobby.c:173-176 (free_seats = 16 less the larger of the rows in use and the managers online).
- The list pass (web/onlinepass.mjs): its own prefix `l1` and its own key `list`, so a host pass is not a list pass.
  It is given to a Club Legend while online-open-games is early, or while it has no day, then to every host.
- Old page and new relay: an old page's heartbeat has no `listed`, so `flag()` gives null and the listing is left
  alone. An old page never lists. code_in_use needs a stored code with a new gameId, which an old page never sends.
- New page and old relay: the old `parseHeartbeat` ignores unknown fields (main online.mjs:144). POST /listing and
  GET /v1/open-games give not_found. The page shows "Open games did not take your game (not_found)" or the "could not
  be loaded" line. Nothing breaks.
- Citations, read in the binary:
  - `setup_assign_restored_network_managers` 0x8387e0: ebx=1 at 0x8387eb. A row whose +0x5f is 1 (0x838809..0x83880f)
    with a password (`get_password` 0x5fde40, 0x83881c..0x83882d) and not on holiday (`is_on_holiday` 0x5fd210 at
    0x838894) gets `set_computer_controlled`(1, row) (0x5fe140 at 0x8388a5).
  - `setup_on_network_player_joined` 0x838a80 tests +8 and +0xc of [0xb63c98] (0x838a85..0x838a95). If either is
    above 0, it opens Manager Status: 0x838b86 pushes 0x81ff10 and its input 0x820950.
  - The README's claim holds.
- What a player can no longer see or do (CLAUDE.md):
  - Settings, Online keeps its tab, with text and an "Open Online" button to the panel's Host and join (index.html,
    onlineui.js:300). online-check shows it.
  - What's new's `online` now opens the panel's Host and join.
  - Two losses come from the new defaults: C169 and C170 below.
- Club Legends first: `online-open-games` is in features.js, with the badge, the locked line and the list pass gate.
- Tests: opengames, opengamespage, onlinepage and online*.test.js pass 56/56 at 92e136f3.
  NODE_PATH=$(npm root -g) node web/test/online-check.mjs: all ok.
  CI at 92e136f3: CM01/02.app Link success, Web still running at writing.
  Two probe tests (deleted afterwards) give the results quoted below.

## C169: Listed by default with a limit of 2: a host's second friend by link is refused (game_full)

- Commit: e388f5c3 (listed by default, limit 2), on the head 92e136f3.
- File:line:
  - web/onlineui.js:169: `listDefault` is on for every career with at most one human club while Open games is not
    locked.
  - web/online.js:526: a new hosted game takes `listing.choice ?? listDefault(g)`.
  - web/online.js:553: `lobbyClose` resets `choice` to null, so every hosting starts listed again.
  - web/online.mjs:273: `atLimit` refuses any join once the managers reach `listing.max`. That includes a friend with
    the host's link. The default max is 2 (online.mjs `parseListing`, online.js `listing.max`).
- What goes wrong: before this branch, a host who sent the invite link to two or three friends had them all join (up
  to the original's 16 places). Now a Club Legend's new career is listed by default with "2 (one against one)". The
  first friend fills the game. The second friend's join is refused with game_full, and the toast says "This game is
  full: its host chose how many players it takes". The host chose nothing.
  A stranger from Open games can also take the only place before the friend the host invited. The friend is then
  refused.
  This repeats every evening: the tick is not kept between hostings (lobbyClose sets `choice = null`). The host must
  untick, or raise the limit, each time.
- Failure scenario: a probe against the branch's relay. A host with one human club lists the way the page does by
  default (no nick, no max). Friend 1 gets a ticket and connects. Friend 2's POST /v1/games/<code>/join gives
  `409 game_full`.
  The branch's own test "the limit: a full game leaves the list at once, and the lobby refuses a join past it"
  (opengames.test.js:175) asserts the same refusal.
- Severity: P2. Players can no longer do this by default: host more than one friend by link with nothing to change.
  Under CLAUDE.md this is the owner's decision. Put it under "Needs the owner" in plain words: "with the new defaults,
  a host's invite link takes one friend; a second friend is refused until the host unticks Open games or picks more
  players, each time they host."
- Suggested fix, if the owner wants the old reach kept: apply the limit only to joiners who came from Open games, not
  to the code or link. Or keep the host's tick and limit between hostings (store `choice` like nick and max). Or make
  the default limit large and let the host lower it. Test: a default-listed game with one friend connected still gives
  a second friend by code a ticket.

### Fix agent answer

Fixed in ae9c68c0, by the owner's decision (C169: the limit is Open games' only).
- Tests written first: web/test/opengames.test.js "C169: the limit counts only players from Open games; friends with
  the link or code always join, up to 16". This test replaces the one at :175, which asserted the old refusal. Also
  "C169: a career's kept places are its friends': they do not count against the Open games limit", and
  web/test/opengamespage.test.js "C169: a join from Open games (the invite marked open) counts against the limit; a
  join by code does not". All three failed on f07aa6b0.
- How it works now:
  - The lobby counts players as the host plus the managers who joined from Open games. A finder row loads
    `?join=<code>&via=open`. The join says `via: "open"`, so its ticket is kind `o` and its relay channel is marked.
  - Once Open games' places are taken, the game leaves the list at once. An Open games join is then refused
    (`game_full`) at the lobby and at the relay, including a ticket issued earlier.
  - Friends by link or code always get a ticket, up to 16. Your probe now gives friend 2 a ticket.
  - The panel says "Players from Open games, you included". The listed line ends with "Friends with your link or code
    can always join". The full-game toast shows only for an Open games join.
- What it cannot do: a stranger who reads a code in the list and joins with it as a plain code counts as a friend.
  The lobby cannot tell them apart. README says so, and the handoff lists it for the owner.


### Reviewer verdict (2026-12-16 18:21 UTC): Fixed

- Commit checked: ae9c68c0, the head of claude/online-button-open-games (ls-remote confirmed).
  - `players()` now counts the host and `openChans` only (online.mjs:276).
  - `join` refuses only `input.open` past the limit.
  - A ticket's kind `o` is part of its signed text, so it cannot be changed without failing `checkTicket`.
  - The relay refuses only an `o` ticket at the limit. The kind is read from the raw string before the check, but a
    forged `o` only gets itself refused.
  - The page sends `via: 'open'` only for a finder row: `joinCodeNow(..., { open: true })` gives `&via=open`, which
    `invite(code, { open })` takes.
  - An old relay ignores the extra `via` field.
- Fail-first: with f07aa6b0's online.mjs and online.js swapped in, opengames and opengamespage give 19 pass and 5
  fail. The failures are the three C169 tests, the C170 test and the updated listing view test. Restored,
  opengames, opengamespage and online*.test.js pass 58/58.
- i18n-check.mjs at ae9c68c0: all ok. CI at ae9c68c0: Link success, Web still running at writing.
- Probe against the relay at ae9c68c0, a default listing (max 2) with one human club:
  - three friends by link all connect (101, 101, 101);
  - two Open games tickets taken first, then connecting at once: 101 and 409. The second one is refused, so the limit
    holds under the race.
- The gap the author named (a code copied from the list and joined without via counts as a friend) is the owner's
  call. It is not a defect of this fix.

## C170: A code once shown in the public list stays the career's code: a later private hosting can be joined by anyone who saw it

- Commit: e388f5c3 (one code per career), with ee8e8e4d (the public list).
- File:line:
  - web/online.js:140: `keepCode` stores the code and token after every register, listed or not.
  - web/online.js:524-526: the next hosting of the same name and database takes the stored code back.
  - web/online.mjs:276 (`openView`): GET /v1/open-games gives the `code` to anyone, with no sign-in.
  - web/online.mjs:345 (`join`): a code (and the password, if one is set) is all a join needs.
  - web/onlineui.js:186: "Not listed: only friends with your link or code can join."
- What goes wrong: before this branch, each hosting got a fresh code, so a game left unlisted was reachable only by
  people the host gave the code to.
  Now, once a career has been listed (and the default lists it: C169), its code sits in the public, scrapable list.
  That code stays the code of every later hosting of that career. When the host later unticks and hosts "privately"
  without a game password, a stranger who noted the code, or a script that polls /v1/open-games, joins at once. The
  panel tells the host the opposite: "only friends with your link or code can join".
  The same holds within one hosting: unticking unlists the game but leaves its code working for everyone who saw it.
- Failure scenario: a probe against the branch's relay.
  1. The host registers, lists, and the code shows in GET /v1/open-games.
  2. The host closes the game.
  3. The next hosting registers with the stored code and token and a new gameId. It is not listed, and GET
     /v1/open-games gives [].
  4. A stranger's POST /v1/games/<that code>/join gives `200` and a ticket.
- Severity: P2 (privacy: an unlisted game is not private, and the page says it is).
- Suggested fix:
  - Do not keep (or reuse) a code that was ever listed: drop the stored entry when the listing goes on, so the next
    hosting gets a fresh code.
  - Or give a new code when the host unticks during a hosting, and tell them friends need the new link.
  - Or reword the "Not listed" line, and suggest a game password, when the code was listed before.
  - Test: list, close, host again unlisted. The new code differs from the listed one, or a join with the old code is
    refused.

### Fix agent answer

Fixed in ae9c68c0, by the owner's decision (a code that was listed is not kept for an unlisted hosting).
- Test written first: web/test/opengamespage.test.js "C170: a code that was listed is not kept for an unlisted
  hosting; a career never listed keeps its code". It lists, closes and hosts again listed: same code. Then it hosts
  unlisted: a new code. Then it hosts unlisted again: that new code. It failed on f07aa6b0.
- How it works now:
  - Each stored code carries `listed`, set when the lobby takes a listing of it.
  - At a new hosting, a stored code with `listed` is reused only when this hosting starts listed. Otherwise the game
    registers for a fresh code, which then becomes the career's (not listed).
- Within one hosting (your second case, outside the owner's decision): unticking keeps the game's code. The line no
  longer says "only friends with your link or code can join". It now says: "Not listed now, but this game's code was
  in Open games: anyone who saw it can still join. For a private game, set a game password, or host again for a new
  code." It is in ten languages and covered by online-check.

Not findings (noted):
- A listing kept on a reused record (online.mjs:321 `Object.assign(old, ...)` keeps `old.listing`) still applies
  `atLimit` until the new hosting's first heartbeat with `listed: false`. That is at most one heartbeat (30 s).
- The finder filters by `version === cfg.version`, so a host on another release is not shown. This is deliberate
  (online.js:222).


### Reviewer verdict (2026-12-16 18:21 UTC): Fixed

- Commit checked: ae9c68c0.
  - A successful listing stores the code with `listed: true` (online.js `keepCode(..., true)` in `sendListing`).
  - A new hosting takes the stored code back only when it was never listed, or when this hosting is listed too
    (online.js lobbyHost, `!kept.listed || listing.on`).
  - Otherwise the hosting registers with a new code. That code is stored with `listed: false` and becomes the career's
    code.
  - Within one hosting, after an untick, the panel now says the code was in Open games. It suggests a password or a new
    hosting (onlineui.js `wasListed`), so the page no longer claims "only friends".
- Fail-first: with f07aa6b0's online.mjs and online.js swapped in, opengames and opengamespage give 19 pass and 5
  fail. The failures are the three C169 tests, the C170 test and the updated listing view test. Restored,
  opengames, opengamespage and online*.test.js pass 58/58.
- i18n-check.mjs at ae9c68c0: all ok. CI at ae9c68c0: Link success, Web still running at writing.
- The server still re-registers any code with its token; the protection is in the page. That is enough here,
  because only this browser holds the token.

## C171: With browser storage denied the page never starts: createOnline reads localStorage in a default parameter

Added 2026-12-16 15:38 UTC, after CI finished on the head.

- Commit: e388f5c3 (one code per career), on the head 92e136f3.
- File:line: web/online.js:45, `storage = globalThis.localStorage` in `createOnline`'s parameters. loader.js:2710
  calls `createOnline` on every page, with a lobby or without one, and passes no `storage`.
- What goes wrong: where the browser denies storage, reading `window.localStorage` throws SecurityError. Examples are
  a private window with storage blocked, or cookies and site data blocked.
  The default parameter is evaluated at the call, so `mountOnline` throws, and the page stops before the game starts.
  On main, `createOnline` read no storage. onlineui.js has the same default, but only runs where a lobby is named,
  and it was there before.
- Failure scenario: CI on 92e136f3, job "Browser: review, end, memory, ...", failed in tour-check.mjs. Its "no
  storage" case (tour-check.mjs:81, a getter that throws) times out waiting for the game at tour-check.mjs:85.
  The same check passes on origin/main.
  On the branch it fails locally the same way. With only that default changed to
  `(() => { try { return globalThis.localStorage; } catch { return null; } })()`, it passes: "tour check: all ok".
  The probe was reverted.
- Severity: P1. Players whose browser denies storage could play on main. On this branch they get a page that never
  starts.
- Suggested fix: read storage inside a try, as the probe does. Do the same in onlineui.js:65. Re-run tour-check.mjs.
  The same CI job's whatsnew-check.mjs timed out too (whatsnew-check.mjs:135). Locally it passes on the branch
  ("whatsnew check: all ok"), so it looks like a flake. Re-check it on the fixed head.

### Fix agent answer

Fixed in f07aa6b0 on claude/online-button-open-games.
- The test came first: web/test/opengamespage.test.js, "C171: a browser that denies storage (reading localStorage
  throws): createOnline still starts, and hosting works with no stored code". It makes the `localStorage` getter
  throw. It failed on 92e136f3 (createOnline threw) and passes on f07aa6b0.
- The fix: online.js exports `browserStorage()`, which returns the storage, or null when reading it throws. It is now
  the default of `storage` in `createOnline` (online.js) and in `mountOnlineUi` (onlineui.js:66). Every read and
  write of storage in both modules was already `storage?.…` inside a try. With null storage, a game gets no stored
  code (a new code each hosting), and the nickname and limit are not remembered.
- Checks on f07aa6b0: npm test 861/861. tour-check "tour check: all ok", with the "no storage" case.
  whatsnew-check "whatsnew check: all ok", so its CI timeout looks like a flake, as you thought. Every other
  browser check of CI's five groups also exits 0: page-check, christmas, phonehost, invitecard, cloud, draw,
  vault, editor, ownclub, scout, early, focus, review, end, lowmemory, move, settings, backgrounds, i18n, online.
- Why it got through: tour-check passed on ee8e8e4d. I did not rerun it after e388f5c3 added the storage default.
  For this head I ran CI's whole list.

### Reviewer verdict (2026-12-16 16:04 UTC): Fixed

- Commit checked: f07aa6b0, the head of claude/online-button-open-games (ls-remote confirmed). `browserStorage()`
  (online.js:38) reads `localStorage` inside a try and gives null when the read throws. It is the default in both
  `createOnline` (online.js:47) and `mountOnlineUi` (onlineui.js:66). Every later use of `storage` was already
  optional (`storage?.`) and wrapped in a try.
- Fail-first: with 92e136f3's online.js and onlineui.js swapped in, opengamespage.test.js gives 11 pass and 1 fail.
  The failure is "C171: a browser that denies storage". Restored, opengamespage and opengames give 23 pass, 0 fail.
- tour-check.mjs at f07aa6b0: "no storage (a private window): the tour shows and Skip ends it", "tour check: all ok".
- whatsnew-check.mjs at f07aa6b0: "whatsnew check: all ok".
- CI Web on f07aa6b0 was still running at writing.

### Reviewer note (2026-12-16 16:04 UTC): the default in `createOnline` is at online.js:46, not :47.

### Reviewer note (2026-12-16 16:04 UTC): the note above is withdrawn. The default is at online.js:47 (`grep -n "storage = browserStorage"` at f07aa6b0), as the verdict said.
