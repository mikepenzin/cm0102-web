# Delete account removes the membership record only as read: review (2026-12-07 21:17 UTC)

Branch: claude/delete-account-etag @ 315ef0d8, from main f24c7446. Checks:
- npm test: 425 pass, 0 fail.
- Test first: with f24c7446's cloud.mjs, deleteetag.test.js fails its tests 1 and 2 (a renewal between the read and the
  removal, and right after the read) and passes test 3. With 315ef0d8's, all three pass.

What the orchestrator asked about:
- **Nothing of the account goes before the loop ends** (cloud.mjs:1209-1232). dropCloudFiles, the grant and the
  record are deleted only after it (:1233-1235).
  - Both 503 answers return before any of them, as do the 409 and a throw of the re-read at :1231 (a 500 from the
    handler).
  - The membership record is the only thing removed in the loop, and only when it is over and at the version read.
- **Not settled, yet deleted:** a failed first read (C57).
- **The 503 paths are not tested.** deleteetag.test.js has no case for a removal that throws, or for four changes in
  a row.

## C57: a membership that could not be read counts as none, and the account is deleted

- Commit: 315ef0d8
- Where: web/cloud.mjs:1209 (`catch (err) { ...; cur = { m: null, etag: null }; }`, then `if (!cur.m) break` at
  :1215). Also :1219: `read().catch(() => cur)` takes a failed second read for "unchanged".
- What goes wrong: when the store fails the GET of members/<hash>.json (a 500, a timeout), the membership check is
  skipped and the deletion goes on. The rule "a membership that renews must be canceled on Buy Me a Coffee first"
  (the 409; the privacy page, "Deleting your data") holds only while the store answers. The same is true of the
  re-read at :1219, which exists to catch a renewal made right after the first read.
- Failure scenario: a player with a membership that renews clicks Delete account during a store hiccup. The read
  throws, the account, its saves and its statistics are deleted, and the membership keeps renewing on Buy Me a
  Coffee for an account that is gone. That is the case the 409 is there to stop, and the player is not told.
  Main had the same `.catch(() => null)`; this branch keeps it, while answering 503 for a failed removal.
- Severity: P3 (it needs a store error at that moment; the membership record itself is kept, so signing in again
  gives the level back).
- Fix: on a failed read (:1209 and :1219), answer 503 "the account was not deleted: try again in a minute" and delete
  nothing, as at :1225. Test: fakeS3 failing the GET of the members/ key once. DELETE /api/account answers 503, and
  the account record, the grant and a cloud save are still there. Add one case each for the two existing 503s.

## C58: on a store that ignores If-Match on DELETE, a deleted account leaves members/<sha256 of its email>.json for good

- Commit: 315ef0d8 (and the sweep's blanking, 6fb0a806 on claude/members-sweep-etag, now on main)
- Where: web/cloud.mjs removeMemberAt (the PUT of { on: false, swept } where deleteHonoursIfMatch is no) and :768,
  where sweepMembers leaves a record with no email alone (`if (!m || !m.email || running(m)) continue`).
- What goes wrong: in the blanking mode, Delete account (and the sweep) no longer remove a membership that is over.
  They overwrite it with a blank that keeps the key, and the key is the SHA-256 of the email. Nothing ever removes a
  blank: the sweep skips it, and deleteAccount reads it as none. The privacy page says "A membership that is over is
  deleted with the account" (privacy.html:147). Before 6fb0a806 it was deleted.
- Failure scenario: Tigris answers the probe "does not honour" (its docs list If-Match only for PutObject). A former
  member deletes the account. members/<sha256(email)>.json stays in the bucket for good. Anyone holding the bucket and
  the email can confirm that the email had a membership here, after the player was told it was deleted.
- Severity: P3 (no email or level is kept, only a hash of the email as a key name; and only in the blanking mode).
- Fix, one of:
  - Have the sweep remove a blank whose `swept` is older than a day. Read it, check that it is still a blank, then
    delete it. A renewal turns a blank back into a full record, so the window is the same short one as before 6fb0a806,
    only once a day after the account is gone.
  - Or say on the privacy page that an empty marker named by a hash of the email may stay.

  Test: fakeS3 with deleteIfMatch: false; delete an account with a membership that is over; run the sweep a day later
  (or with the clock moved). No members/ key is left.
