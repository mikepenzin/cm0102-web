# Review: claude/membership-expired-attempt (head e21f089a, from main 903839b6) — 2026-12-13 07:19 UTC

Commit e21f089a. Full review, as it is payments: `applyMembership` keeps a running membership against a dead attempt of
the same email. The fix does what it says for the case it was made for: an abandoned first attempt, incomplete or
incomplete_expired, no longer replaces a paying member's record. **Two findings, both P3.** Both need an email with two
memberships that run at the same time, which is rare. The probes are a small Node script calling the branch's
`applyMembership` with Buy Me a Coffee-shaped events, now = 10 January 2027.

## C119: Once dropped from the record, a membership's event times are forgotten, so a retried older event brings back a membership that was cancelled

- **Commit:** e21f089a.
- **Where:**
  - `web/billing.mjs:54`: an event is refused as stale only against the record or `others[m.id]`.
  - `web/billing.mjs:64-66`: a membership that stops running is dropped from `others`, with its `eventAt`.
  - On main, the record was that membership's own, so its `eventAt` refused every older event of it. Buy Me a Coffee
    retries a delivery up to four times, up to an hour apart (the comment above `applyMembership`), so an older event
    can arrive after a newer one.
- **What goes wrong:** with two memberships A and B of one email, both running:
  1. B is cancelled at once (a refund, say): B goes, and A stays the record.
  2. A retry of B's older `active` event then arrives. No `eventAt` of B is left, so it is applied: B runs again and,
     being the newest event, becomes the record.
  3. Cloud Saves now follow a membership that was cancelled, until its period end plus three days. When A is then
     cancelled at once too, Cloud Saves stay on with B: a real cancel no longer ends Cloud Saves.
- **Failure scenario (probe):**
  1. A active (1 Jan), then B active (2 Jan): the record is B, others [A].
  2. B canceled at once (5 Jan): the record is A, others [] (B forgotten).
  3. A retry of B active (created 2 Jan): the record is B, `on: true`, until 4 Feb, others [A].
  4. A canceled at once (9 Jan): the record is B, `on: true`, until 4 Feb.
  - On main, step 3 is refused, because the record B carries B's `eventAt` of 5 January.
- **Severity:** P3. It needs two concurrent memberships of one email and an out-of-order retry. When it happens, a
  cancelled membership keeps Cloud Saves on for up to a month.
- **Suggested fix:** keep a small tombstone for each membership that stops running, `{ id, eventAt }` (no email), in
  the record, for example `ended: { id: eventAt }`, capped or kept 30 days. Refuse an event of that id older than it.
- **Suggested test:** the four steps above in `coffee.test.js`. After step 3 the record is still A; after step 4 it is
  off.

## C120: The record is the membership of the newest event, not the best running one, and the readers, the sweep and Delete account never look at `others`

- **Commit:** e21f089a.
- **Where:**
  - `web/billing.mjs:67-70`: another membership takes over only when the event's own membership does not run. A
    running membership with a newer event stays the record, even when an `others` entry runs longer or gives a higher
    level.
  - Everything that reads the record reads only its top level:
    - `running`, `memberLevel` and `memberOn` (`web/cloud.mjs:459-462`);
    - the sweep (`:971`, `if (!m || running(m)) continue;`);
    - Delete account's `renews` (`:1440`).
- **What goes wrong:**
  1. **Time ends the record, but not the others.** B is active (3 Jan, runs to 4 Feb), then A is cancelled at the
     period's end (8 Jan, runs to 15 Jan). A's event is newer, so A is the record and B goes into `others`. After 15
     January no event comes (the cancel already came), and `running(record)` is false: Cloud Saves are off, and the
     level is gone, while B is paid until 4 February. If no account holds the email, the sweep then removes the record
     with B in it.
  2. **Level.** A Squad Player membership A, then a Supporter membership B of the same email (newer): the record is B
     (Supporter). `memberOn` is false and Cloud Saves are off, while A, a Squad Player membership, runs in `others`.
     Main lost A outright, so this is not worse than main, but the branch has A at hand and does not use it.
  3. **Delete account.** The record is A, cancelled at the period's end (`renews` false), while B in `others` is
     `active` and renews. The account is deleted, and B goes on renewing for an account that is gone. That 409 is the
     guard meant to stop this.
- **Failure scenario (probe):**
  - Case 1: on 20 January, the record (A) runs: false. `others.B.until` is 4 February.
  - Case 3 (the level case): the record's level is "Supporter", `others` levels ["Squad Player"].
- **Severity:** P3. Rare: two running memberships of one email. When it happens, a paying member loses Cloud Saves
  (cases 1 and 2), or an account is deleted under a membership that still renews (case 3).
- **Suggested fix:** let the record always be the best running membership, not the newest event's. Choose by level
  first (`paidLevel`), then the latest `until`. Make that choice in `applyMembership`, and also at read time in one
  helper (`runningOf(record, now)`) that `running`, `memberLevel`, `memberOn`, the sweep and `renews` all use, so that
  an `others` entry that still runs counts when the record's own one runs out by time.
- **Suggested test:** the probe's cases 1 and 2 in `coffee.test.js`. Also a Delete account test where the record is
  cancelled at the period's end and `others` renews: the answer should be 409.

## Checked, and holds

- **The case of the fix.** B incomplete, then A active, then B incomplete_expired, in any order: the record stays A,
  `others` stays empty, and cloud.mjs logs "Cloud Saves stay with membership A", with no email and no welcome mail.
  The author's tests cover this, and three of them fail on main's `billing.mjs` (16 pass, 3 fail).
- **A real cancel with one membership** ends Cloud Saves as before. The record turns off with its `eventAt`, and an
  older retry is refused.
- **The growth of `others`.** Only running entries are kept. On every event of the email, entries past their `until`
  are dropped. So `others` holds at most the memberships that run at once, and stale entries go with the next event.
  C119 and C120 are the exceptions.
- **No email in the log.** The new log line and note name membership ids only.
- **What can a player no longer see or do?** Nothing is removed. The admin's note now says "Cloud Saves stay with …"
  where it used to say the dead attempt's state.

## Evidence

- On e21f089a: `npm test`: 718 tests, 712 pass, 0 fail.
- Fail-first: `test/coffee.test.js` with main's `billing.mjs` gives 16 pass, 3 fail.
- CI run 49080125389 on e21f089a: success.
- The probe script (outside the repo, deleted afterwards). Its output is quoted in the scenarios above.

Correction (2026-12-13 07:19 UTC): in C120's failure scenario, "Case 3 (the level case)" means item 2 above ("Level"). Item 3
(Delete account) was read from the code, not probed.
