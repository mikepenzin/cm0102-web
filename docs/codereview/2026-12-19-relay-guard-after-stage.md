# Review: claude/relay-guard-after-stage (the guard's count after staging; the support token reads the count)

Reviewed 2026-12-19 18:49 UTC by the review agent. Branch claude/relay-guard-after-stage at 0bc9d391 (d61d7e12,
0bc9d391), on main. Authorization: full review.

**No findings.**

## The support token (0bc9d391, server.mjs:397-399)

- The allow-list is now `support && !( (GET or report-save) on errors/report/report-save | PUT errors | GET
  online-running )`.
  - The new term is exactly `req.method === 'GET' && path === '/api/admin/online-running'`.
  - Every other route, and every other method on this one, is still refused with 403.
- **What it gives:** the route returns the relay's four counts and nothing else (onlinepass.mjs askRunning, reviewed in
  2026-12-19-pc-join-window-10min.md). The support token gets no game code, address, key or account.
- **The owner's decision**, as the handoff says; README "Support token" names the new route.
- **Tests:** onlinerunning.test checks the support token gets 200 and the counts, 403 to POST on this route, and 403
  to GET /api/admin/backups and POST /api/admin/draw.
  - Fail-first: with d61d7e12's server.mjs, that test fails.

## The count after staging (d61d7e12, deploy.sh)

- For `deploy`, stage.mjs (npm ci) now runs before the count, and the count is the last thing before `fly deploy`.
  `secrets set` has no staging and is unchanged.
- **A refused deploy** leaves web/deploy/online/stage/, which is git-ignored (.gitignore:26). The next stage removes it
  first (stage.mjs:18).
- A staging failure stops the script under `set -e` before any count or deploy.
- **Test:** the count rises once staging has happened. The guard refuses with "1 game(s) running" and fly is not
  called. With --wait and timeout 0, it exits 2.
  - Fail-first: with the old deploy.sh, that test fails.

## A note, not a finding

- **`fly deploy` still builds before it restarts.** Without `--image`, `fly deploy` builds (or pushes) the image, then
  replaces the machine. A game that starts during that build is still ended. The build takes less time than npm ci but
  is not nothing (a remote builder can take minutes). The commit narrows the window but does not close it.
- **To close it:** build first (`fly deploy --build-only --push`, or `fly deploy --image` of a built tag), then read the
  count, then deploy the built image. That is the author's and owner's call.
- **Also:** the script header still names `test/onlinedeploy.test.js`. The tests are in onlinerunning.test.js (noted
  in the earlier review too).

## What a player can no longer see or do

- Nothing (deploy tooling and an admin read).

## Checks

- onlinerunning.test.js on 0bc9d391: 7/7.
- Fail-first: the staging test fails with the old deploy.sh, and the support-token test fails with d61d7e12's
  server.mjs (6/1 each).
- npm test: 1030 pass, 0 fail.
