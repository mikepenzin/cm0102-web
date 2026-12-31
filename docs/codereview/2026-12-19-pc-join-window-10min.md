# Review: claude/pc-join-window-10min (the PC join window as a relay setting; the running count; the relay's guard)

Reviewed 2026-12-19 18:12 UTC by the review agent. Branch claude/pc-join-window-10min at 72a6f099 (7af7ef0d, 72a6f099),
on main. Online code and an admin route: full review.

**No findings.**

## Auth of the two routes

- **Relay GET /v1/running** (online.mjs):
  - It compares the Bearer with `runningToken(secret)` = HMAC-SHA256(CM_ONLINE_SECRET, "running|v1"), with sameText.
    That is its own `use`, apart from the passes ("pass", "list", "pc", "account").
  - It answers 403 forbidden otherwise, and 405 to other methods (onlinerunning.test).
  - The body is `{ running, games, hosts, managers }`: four numbers, with no code, name, address or token.
  - The secret never goes on the wire, only the derived key.
- **Site GET /api/admin/online-running** (server.mjs):
  - The route sits after the admin gate (:392-401): the admin token, or a signed-in admin.
  - The support token is refused by the allow-list at :397. The test checks it gets 403.
  - askRunning passes on only the relay's four counts. Its errors name only the relay's status ("the relay answered
    403"), not the URL or the key.
  - Without CM_ONLINE_SECRET and CM_ONLINE_URL the route answers 404. It is reached only when `stats` is on, as every
    /api/admin/ route is.

## "Running"

- **The rule:** a game counts while at least one manager socket is connected (`g.managers` values,
  filter(Boolean)), with its host connected or away. A PC friend's channel is a manager's.
- **A host alone is not counted.** That holds: after a restart, the host's heartbeat gets `unknown_game` and the page
  registers again with its code and token (online.js:323-324), so nobody is cut off. onlinerunning.test walks through
  none, registered, a host alone, a game with a joiner, and the host leaving.

## The clamp and the texts

- armSecondsOf (onlinepc.mjs), run here:
  - "" "x" "10m" "-5" "1e3" give 600.
  - "0" and "119" give 120; 150, 600 and 1800 stay as they are; 99999 gives 1800; " 300 " gives 300.
  - The same value reaches the arming (`until`), /v1/pc and the arming's answer.
- **The card's minutes:** `max(2, floor(secs/60))`, so it never says more time than there is: 150 s reads "2
  minutes". It is always 2 or more, so plural in all ten languages; their "minutes" plural is the same for every
  n ≥ 2. i18n-check all ok.

## The guard (web/deploy/online/deploy.sh)

- `set -euo pipefail`. It refuses when it cannot read the count: curl failing, a non-2xx answer, or a body without
  `"running":N` give an empty n, which exits 1 even with --wait. Only --force goes on, and it says "an unknown
  number".
- --wait gives up with exit 2 at its timeout, with nothing done. Only `deploy` and `secrets set KEY=VALUE…` are taken
  (64 otherwise).
- All of this is covered by onlinerunning.test (stand-ins for the count, fly and stage).

## What a player can no longer see or do

- Nothing. The window is longer (10 minutes, not 2), and every text that said "2 minutes" now follows the relay's
  setting.
- pc_busy's server text now names no number ("try again when that is over"). The page shows its own text, with the
  card's {n}, so a player still sees a time.

## Notes, not findings

- **The deploy.sh header** names `test/onlinedeploy.test.js` for its stand-ins. The tests are in
  `web/test/onlinerunning.test.js`.
- **A friend in a reload hold is not counted.** The count reads connected manager sockets only. A deploy in that
  moment ends the game for that friend (a restarted relay has no resume state), though the count said 0. It is a short
  window; the author may decide whether "running" should include managers on hold.
- **Ten minutes, not two:** an armed address takes the first connection from that IPv4 for five times as long. On a
  shared address (CGNAT, a school) that is a longer chance for someone else's PC game to come in without the game
  password. This is the owner's decision (19 December), and the arming still lets in only one connection, to one game.

## Checks

- npm test on 72a6f099: 1029 pass, 0 fail; onlinerunning.test.js 6/6.
- i18n-check: all ok.
- online-check: all ok.
- armSecondsOf over the inputs above.
- CI at the time of review: Web in progress; the Link build success.
- pc_e2e, invitecard-check, the I18N_STRICT test and i18n-delta are the author's.
