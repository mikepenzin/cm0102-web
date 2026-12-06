# Review: claude/cloud-download-pinned (a direct download pinned to its link's version)

Branch `claude/cloud-download-pinned` at 93043a5afa36433c492d9c13ec3216e3e0689b4a, one commit, diffed against
origin/main. Reviewed 2026-12-06 07:53 UTC at the orchestrator's request. The author is session_011yNyNmANsG4VHd4BMB1A9V.

Nothing actionable. What I checked:

- **direct.js `downDirect`.**
  - The store GET carries `If-Match: link.etag`.
  - On a 412, or a 200 whose exposed ETag differs from the link's, it cancels the body and asks for a new link, at most
    PINNED_TRIES (3) times. Then it throws with `again: true`.
  - The ETags compare like for like: `link.etag` is `s3.head`'s raw `r.headers.etag` (s3.mjs:150), and `got` is
    the store's raw ETag header. Both are quoted, so no mismatch loops.
  - A fetch that throws, such as a failed preflight, still turns direct off and falls back to the server, as before.
- **CORS.**
  - `If-Match` is not a safelisted header, so each direct GET now has a preflight. The URL is signed per link, so the
    preflight cache does not help; that costs one round trip, which is acceptable.
  - The bucket rule the server writes allows `<AllowedHeader>*</AllowedHeader>` and exposes ETag (s3.mjs:186).
  - The fake store echoes the requested headers in its preflight (fakes.mjs:39), so cloud-check's browser downloads
    went through a real preflight with If-Match.
  - A store whose rule refused it would fall back to the server way (`turnOff`), not fail.
- **Server getSave.** It is unchanged: one GET, whose ETag and `X-Save-SHA256` are the object's own (cloud.mjs).
- **Data sets.** datasets.js:202 uses the same `downDirect`. Its direct=get also returns `etag` (cloud.mjs:855), so
  data sets are pinned too. A throw after three changes ends in its `down`, which already throws on any failed fetch.
- **Tests on 93043a5:**
  - `npm test`: pass 360, fail 0.
  - `cloud-check.mjs`: all ok.
- **Failing first:** with main's direct.js under the new tests, both pinned-download tests failed (cloud.test.js 37 and
  38: If-Match honoured, and If-Match ignored but the ETag tells). They pass on the branch.
- **Not checked:** Tigris (the live store) itself, because it cannot be reached from here. If it ignores If-Match on a
  presigned GET and exposes ETag, the second check still catches a change. If it does both, the window stays as it was
  (milliseconds).
