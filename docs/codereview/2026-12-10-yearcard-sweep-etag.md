# Review: claude/yearcard-sweep-etag @ aa3e9570 (base main 6696d37b), 2026-12-10 22:29 UTC

Light review (server only, one line of the sweep, its test and a README line).

## Checked, no finding

- `web/yearlink.mjs:299`: the sweep deletes with `{ ifMatch: o.etag }` when the listing gave an ETag, and skips the record
  (not counted, no error) when `s3.delete` resolves false.
- `s3.delete` (s3.mjs:213-218) returns false only for a 412 with If-Match. Any other non-success still throws, which ends
  this run's sweep as before; the next day's run takes it up.
- The listed ETag is the same value the store compares: `list()` takes it with `tag()`, which unescapes `&quot;`
  (s3.mjs:60-61). So a real S3/Tigris listing's `&quot;…&quot;` becomes `"…"`, as in the header. cloud.mjs already
  deletes with listed ETags the same way (cloud.mjs:908-909).
- A record re-PUT by a reopened card gets a new ETag, so the sweep's DELETE gets a 412 and the refreshed link stays. A
  store that ignores If-Match deletes as before; the author says so in the README.
- `memStore` now gives each put a new ETag and honours `ifMatch`. The earlier sweep tests still pass with it.
- What can a player no longer see or do: nothing. A link reopened during the sweep now survives where it was deleted
  before.

Tests run, in a clean worktree after `npm ci`:
- `npm test`: 624 tests, 618 pass, 0 fail.
- Fail-first, with main's yearlink.mjs: yearlink.test.js "the sweep deletes only the version it listed" fails (18 pass,
  1 fail).
