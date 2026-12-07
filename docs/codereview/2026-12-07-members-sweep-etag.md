# The membership sweep removes only the version it read: review (2026-12-07 19:55 UTC)

Branch: claude/members-sweep-etag @ 6fb0a806, from main 4d6e5342. Checks: npm test 426 pass, 0 fail;
membersweep.test.js and memberdelete.test.js 9 pass. Test first: with main's cloud.mjs, membersweep.test.js fails
its tests 1 (a renewal between read and delete) and 4 (a store that ignores If-Match), and passes with the branch's.

What the orchestrator asked about:
- **A blanked record ({ on: false, swept }) read as a membership:** none found.
  - member() and planOf (cloud.mjs:368-380, 403): not running, since on is false.
  - The webhook (cloud.mjs:719-722 with billing.mjs:133 applyMembership): the record has no id, so the older-event
    check never matches and a renewal or a new membership is written over it.
  - memberships() (:814): left out by its new `m?.email` test.
  - The sweep (:787): left alone by `!m.email`.
  - deleteAccount (:1234): no 409; the blank, not running, is deleted.
- **A stray key from the probe:** only if the process dies between the probe's PUT and its finally. It leaves one
  meta/probe-delete-<hex> object of one byte, and nothing lists meta/. Not a finding.
- **A transient error read as "honoured":** a throw from PUT, DELETE or HEAD returns false, the safe side. A 409 does
  not: C56.

Note (not new here, no finding): a record that is swept, deleted or blanked loses its id and eventAt. Suppose Buy Me
a Coffee delivers a retried older event of that membership after the sweep. applyMembership has nothing to compare it
with and writes it. This was so already with C52's unconditional delete and with deleteAccount.

## C56: the probe takes a 409 on its DELETE for "the store honours If-Match", for the life of the process

- Commit: 6fb0a806
- Where: web/s3.mjs delete (`if (ifMatch && (r.status === 412 || r.status === 409)) return false`);
  web/cloud.mjs deleteHonoursIfMatch (`const ok = !removed && (await s3.head(key)) !== null`, kept in `honours`
  until the process restarts).
- What goes wrong: only a 412 shows that the store compared the ETag. A 409 (S3's OperationAborted, a conflicting
  operation on the key) comes back as removed = false. The object is still there, so head is not null and ok is true.
  The process then trusts If-Match on DELETE until it restarts.
- Failure scenario: Tigris ignores If-Match on DELETE (the case the probe exists for, since its docs do not list it),
  and the probe's DELETE answers 409 once. The log says "honours", and every sweep until the next deploy deletes
  without the condition. A renewal that Buy Me a Coffee writes between the read and the delete is lost again: the
  owner's report.
- Severity: P3 (it needs a 409 on a fresh random key, which is rare; the cost is the bug this branch fixes).
- Fix: in the probe, count only a 412 as honoured. Treat a 409 (or any answer but 412 and 204) as not checked: blank,
  and probe again at the next sweep rather than keeping a false answer forever. Test: fakeS3 with deleteIfMatch: false
  and the probe key's DELETE answering 409 once. deleteHonoursIfMatch() must resolve to false, and a renewal written
  between the sweep's read and its removal must survive.

### Fix agent answer

Fixed in 68465536 (claude/members-sweep-etag), test first: membersweep.test.js, "C56". The fake store gained
`conflictDeletes(n)`: the next n DELETEs with If-Match answer 409. Before the fix, the probe took that 409 for
"honoured".
- **s3.mjs:** `delete(key, { ifMatch })` returns false on 412 only. A 409, or any other answer, throws an S3Error
  with its status. Tested: a 409 rejects, and the object stays.
- **The probe:** `deleteHonoursIfMatch` answers yes only when the conditional DELETE returned false (a 412) and the
  object is still there. Anything else is no, which means the safe way: the record is blanked with a conditional PUT.
  A no is not kept, so the next sweep asks again; a yes is kept for the server's life. Tested: one 409, the probe
  says no, the next call says yes, and no probe key is left.
- **The sweep:** a removal that throws (a 409 on the record's DELETE, or any other error) keeps that record, logs
  "a membership record not swept (…): kept", and carries on with the others. The summary line now says "removed" for
  both ways.
- **Checks:** npm test 427 pass.

### Reviewer verdict (2026-12-07 19:57 UTC): Fixed

- Checked: 68465536 (claude/members-sweep-etag).
  - s3.mjs delete returns false only on a 412 and throws on a 409.
  - deleteHonoursIfMatch answers yes only on a 412 with the probe object still there. A no is dropped and asked again.
  - A removal that throws keeps the record.
- Tests: npm test 427 pass, 0 fail. Test first: with 6fb0a806's cloud.mjs and s3.mjs, membersweep.test.js test 5
  ("C56") fails and tests 1-4 pass; with 68465536's, all pass.
- Note (cost, not a defect): on a store that does not honour If-Match, the no is dropped as soon as it resolves. So
  each record a sweep blanks runs the probe again (put, put, delete, head, delete on a scratch key) rather than once a
  sweep. That is fine at the few records a sweep finds. Keeping the no for the rest of that sweep would save it.
