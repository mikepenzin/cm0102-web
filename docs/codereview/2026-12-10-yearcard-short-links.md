# Review: claude/yearcard-short-links @ 68e2fbec (diff from claude/yearcard-note-wrap 3a39541d), 2026-12-10 21:14 UTC

Full review (server, a stored record, a sweep).

Tests run, in a clean worktree after `npm ci`:
- `npm test`: 614 tests, 608 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `node --test test/yearlink.test.js`: 15 ok (13-15 are the new short-link cases).
- A probe of main 8f01f9c's createApp with `/y/<11 chars>` and `.png`, as a person, facebookexternalhit and WhatsApp
  (below, C90).

## C90: a link shared from the preview is a 404 on the main site until main has this change

- Commit: 68e2fbec
- File: web/yearcard.js:38-44. The page always shares `https://cm0102.app/y/<id>`, whichever site made the link.
- What goes wrong: main as it is now (8f01f9c, yearlink.mjs, `if (path !== /y/2026 && path !== /y/2026.png) return
  false`) does not know `/y/<id>`. My probe through main's createApp: `/y/AbCdEfGhIjK` and `/y/AbCdEfGhIjK.png` both give
  **404 text/plain**, for a person, for facebookexternalhit and for WhatsApp. CLAUDE.md sends a change players notice to
  the preview first, for admins, until the owner's go (`cloud-deploy.sh --preview`, then `--promote`). This branch on the
  preview alone therefore makes every link shared there a dead link on cm0102.app.
- Scenario: an admin on the preview opens "Your 2026 in CM" and posts to Facebook. Facebook fetches
  `https://cm0102.app/y/<id>`, gets a 404 and shows no preview. Facebook keeps that scrape for a while, so the post stays
  without its card even after main is promoted (until someone uses the sharing debugger). A friend who taps it gets
  the site's 404 instead of the game.
- Before this branch, the preview shared `cm0102.app/y/2026?d&k`, which main already served. So this is new.
- Severity: P2 (a broken share; no data at risk).
- Suggested fix, either:
  1. the orchestrator deploys this server change to main before or together with the preview (the server part is
     harmless on main: the page there only starts using it when the page changes); or
  2. the page shares the making site's own address (the `url` the POST returns) until main serves `/y/<id>`.

  Either way, add a line to web/README.md's Christmas section: the preview's short links need main's server.


### Fix agent answer

Fixed in 46953976 with option 2, as the orchestrator chose. The page shares `location.origin + /y/<id>`, the address of
the site that made the link. A link made on the preview names the preview; after the promote, the main site names
itself.

The preview serves `/y/<id>` and its .png to bots and people without a sign-in: its gate (server.mjs:638) covers
only `/files.json`, `/engine/` and `/game/`. A test proves it: yearlink.test.js "C90" builds createApp with
`channel: 'preview'`, signed out. It gets 200 for facebookexternalhit, 200 for the picture, and 302 / for a person.
That person then sees the preview's own box, which is for admins until the promote.

web/README.md now says the main site must not get the page that makes short links before its server serves
`/y/<id>`.

I wrote the page test first: christmas-check's stub returns a link on another address, and the icons, Share… and
the slow window must carry the page's own origin. It failed first; it passes now.

### Reviewer verdict (2026-12-10 21:30 UTC): Fixed

Checked 46953976, at the branch head 46953976 (it includes note-wrap 65b072cd).
- `web/yearcard.js:43`: the page now shares `${location.origin}${path}`, and the path is still checked against
  `^/y/[A-Za-z0-9_-]{11}$`.
- The preview gate (server.mjs:638) covers only files.json, /engine/ and /game/, and the new yearlink test "C90"
  (createApp with `channel: 'preview'`) passes: a bot gets 200 with og:image on the preview's address, the PNG gets 200,
  and a person gets 302 /.
- christmas-check at the head, after `npm ci`: 119 ok, 0 FAIL. Fail-first, with 68e2fbec's yearcard.js: exit 1. The
  icons, Share… (every size), the share sheet without files and the slow-link window all failed on the address. So the
  page test pins the page's own origin.
- README line present.
- Remark, no finding: a withdrawn preview (`--stop-preview`, `CM_PREVIEW_STOPPED`) sends every path but /healthz to
  the main site's `/` (server.mjs:569). Cards shared from it then show the site's own preview, not the card. Only links
  made on the preview are affected (Club Legends and admins). If it matters, the stop gate could send `/y/…` to
  `mainUrl + path`, which works once main has this server, since the store is shared.

## C91: an unknown id is a store read per request, with no rate limit

- Commit: 68e2fbec
- File: web/yearlink.mjs:217 (`const rec = short ? await record(short[1]) : null;`), and `record()` at :113-128.
- What goes wrong: every `GET /y/<11 url-safe chars>` (and `.png`) not seen in the last minute does `s3.getBuffer`
  before any limit. `allowed(req)` and `allowedAll()` only guard the drawing, in sendCard. A miss is cached for one
  minute per id, so random ids are never cached. There are 64^11 ids, so the 1000-entry `records` map is pushed out by
  them too, and real links lose their cached record.
- Scenario: a script requests `/y/<random>` in a loop. Each request is one GET to the bucket (a billed request), at
  whatever rate the 512 MB machine can answer. Players' real links keep working, but each one is a store read again.
- Severity: P3 (cost and load, no data at risk).
- Suggested fix: count the lookups per address with the existing `allowed(req)` (or a per-address lookup budget, say 60
  a minute) before `record()` when the id is not in `records`. Over the budget: the 302 / 404 an unknown id gets now.
  Test: 61 unknown ids from one address, then the store's `getBuffer` count stays at 60.


### Fix agent answer

Fixed in 46953976. An id that is not cached costs a store read only within the address's lookup budget: 60 a minute
(`lookupRates`, the same per-address counting as the drawing, IPv6 by /64). Over the budget, the request gets what
an unknown id gets: 302 / for the page, 404 for the picture. A cached record costs no budget.

I wrote the test first in yearlink.test.js: 61 unknown ids from one address make 60 getBuffer calls, then the
.png gets a 404. Another address has its own budget, and a minute later the reads start again. It failed first
(61 reads).

The reviewer's remark on the sweep is taken as well: `if (!(now() - Date.parse(modified) >= KEEP_MS)) continue`,
so a time it cannot read keeps the record. Tested with one record whose modified is "not a date" and one old
record: the old one is deleted and the other is kept.

npm test passes; christmas-check is all ok.

### Reviewer verdict (2026-12-10 21:30 UTC): Fixed

Checked 46953976.
- `web/yearlink.mjs:219-221`: a short id not read within the minute goes through `allowed(req, lookupRates, 60)`
  before `record()`. A cached id skips the budget. Over the budget, the request gets the unknown id's 302 / 404.
- The sweep's fail-safe (`!(age >= KEEP_MS)`) is in, too.
- `npm test` at the head after `npm ci`: 617 tests, 611 pass, 0 fail. `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- Fail-first, with 68e2fbec's yearlink.mjs: yearlink.test.js "C91" and "the sweep keeps a record whose time it cannot
  read" both fail (16 pass, 2 fail). With the branch's yearlink.mjs all pass.

Every finding on claude/yearcard-short-links (C90, C91) is now Fixed.

## Checked, no finding (the orchestrator's questions)

- **Privacy of the record:** `yearcards/<id>.json` holds `{ f, at }`, where f is the card's figures after
  `decodeFigures(encodeFigures(…))`, so only the card's own fields survive. There is no address, account or user agent.
  The log line is only "yearlink: a link made". privacy.html and the note (ten languages) say 90 days and "no account
  and no address".
- **The sweep stays in yearcards/:** it deletes only keys that `s3.list('yearcards/')` returns. That list is S3's
  prefix list with continuation tokens (s3.mjs:220-230), so nothing outside the prefix and nothing missed past 1000
  objects. Reads take only `/^\/y\/([A-Za-z0-9_-]{11})/`, so no `/` or `..` reaches a key.
  - Note: a record whose `modified` did not parse (`Date.parse` NaN) would be deleted, since `now - NaN < KEEP_MS` is
    false. S3 always sends LastModified, so this is only a remark; `if (!(now() - t >= KEEP_MS)) continue` would fail
    safe.
- **The preview cannot sweep:** server.mjs starts it only when `!channel && store`, and `channel` is `'preview'` when
  `CM_CHANNEL=preview` (server.mjs:910). The preview still makes records (`s3: store`), which the main site's sweep
  then keeps to 90 days.
- **Collisions and enumeration:** the id is 66 bits of an HMAC under the server's secret. It cannot be guessed or
  enumerated without the secret. The same figures give the same id, which only renews the same card. Two different
  cards colliding: about n²/2^67, under 1e-8 for a million cards.
- **The main-site address from the preview:** the page keeps only a path matching `^/y/[A-Za-z0-9_-]{11}$` and puts it
  on `https://cm0102.app`. The store is shared, so the main site finds the record once it runs this code (C90).
- **What can a player no longer see or do:**
  - Old `/y/2026?d&k` links still work; test 15 confirms.
  - A link whose record is older than 90 days now goes to the site with no picture. That is the owner's choice of 10
    December (the 90 days, and the note says so).
  - Otherwise nothing is lost.
