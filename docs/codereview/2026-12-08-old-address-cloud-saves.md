# Review: claude/old-address-cloud-saves @ 7dcd9cdb (from main 28064b37)

Reviewed: 2026-12-08 18:29 UTC. Commits: 582fd48 (cloud.mjs origin(req) takes the move's old origin in notice/moveOnly; 403 names `site`; account.js stops the sync and says where Cloud Saves work; ten languages), 7dcd9cd (move.js moveFromEnv and moveDates with CM_MOVE_STOPS_MONTHS / CM_MOVE_ENDS_MONTHS, 'none'). No findings.

Checks on 7dcd9cdb (worktree): `npm test` 503 pass, 0 fail. `I18N_STRICT=1 node test/i18n-check.mjs`: all ok. Fail-first: with main's cloud.mjs, move.js, server.mjs and account.js, oldaddress.test.js and move.test.js give 0 pass, 7 fail. Restored, tree clean. I did not run move-check or cloud-check (browser runs).

- CSRF (cloud.mjs:331-337, :1373-1375):
  - The old origin is taken only when the request's Host is the host of an origin in `move.from` (the server's settings), and only in notice/moveOnly. It is the configured string, never built from Host or X-Forwarded-Proto.
  - A browser sets Host to the address it calls. So the Origin a request can carry and pass is that address's own page only. A foreign page's Origin never equals it.
  - A page on the new address calling the old host, or the reverse, gets 403 (oldaddress.test.js test 2).
  - No Origin: x-cm is still required. That header forces a CORS preflight, and corsOrigins is unchanged.
  - Forging Host from a script reaches nothing a browser's cookies are sent with (cookies are per host).
- Sign-in on the old host: signInStart and the callback both use `${origin(req)}/auth/google/callback` (cloud.mjs:559, 577), on the same host and so the same origin. cm_oauth and the session cookie are set Secure from the https old origin, on that host. Google must keep the old callback in its list for the whole period (README says so). Sign-out goes through the same Origin check; test 4 covers it.
- 'none': movePhase never reaches 'gone' (move.js:61, `ends &&`), so the old host stays a site of its own for good, with Cloud Saves and sign-in. This is safe in the same sense: it is this app's own fly.dev host, and the old origin is in the settings. It is intended per the owner (12 / none). Test 5 covers it.
- Period math (move.js:31-52):
  - A month value must be 1-999 digits and above 0, else the default.
  - ends earlier than stops is clamped to stops.
  - Never on the preview (`channel` returns null).
  - The page's card uses only `stops` (loader.js:268), and `ends: null` passes through moveDates (`move.ends !== undefined`). The server's 301 waits for 'gone' (server.mjs:512-514).
- Preview: no move there, so origin(req) is as before. Its 403 names its own CM_PUBLIC_URL, which equals the page's origin, so the page shows no toast.
- What can a player no longer see or do: nothing. During the move a player on the old address now keeps Cloud Saves and sign-in there. A page refused as another site says where to go, in place of "sign in again", and its saves stay.
