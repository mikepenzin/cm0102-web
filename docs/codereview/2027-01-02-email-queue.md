# Review: claude/email-queue @ b76eeeec

2 January 2027, by the second reviewer. Base: main 0510023f.

**Verdict: not ready yet.** C399 first (emails lost after a short fault of Resend), then C700. C701 is small.

**Read:** mailbudget.mjs, mailqueue.mjs, welcomemails.mjs, mailcatchup.mjs whole; the diff of mail.mjs, draw.mjs, christmas.mjs, cloudend.mjs,
server.mjs, admin.html and the README; sharedfile.mjs, s3.mjs `put`, cloud.mjs (the sign-in, the membership webhook), answermail.mjs, the
deletion steps; Resend's docs (rate limit, errors, idempotency keys, list emails, pagination, quotas).

## C399: five minutes without Resend lose the news of up to 70 players, and the day's places go with no email sent

**Where:** `web/mailqueue.mjs` `one` (the drop at `rec.tried && t - tried > KEY_MS`) and `drain` (goes on after a failure);
`web/mail.mjs` `send` (the `catch`, and `maybe` for a 5xx: the place is not given back); `web/mailbudget.mjs` `settle` (`Math.max`).

**What goes wrong:** When Resend cannot be reached or answers 5xx, `send` says "maybe" and keeps the place. `drain` does not stop there: it
goes on to the next entry, and the next, each marked `tried`, until the 70 places of the day are used up. Resend took none. The news then
has to wait for the next day's places. By then `tried` is more than 23 hours old, for the draw's emails leave at about the same hour each
day, so all of them are dropped as "it may have gone a day ago". A lost email is what this branch is there to prevent.

The same places are gone for everybody: no reminder, goodbye or news for the rest of that day. What somebody waits for is asked again each
10 minutes and takes a new place each time, so a longer fault uses up the last 30 as well. From then on an answer to a report is refused
here ("no emails are left for today") though Resend has sent nothing. Its own figures cannot correct that: they only raise the day's count,
and at 100 nothing is asked any more.

**Seen** (the branch's own stand-in, a made-up key; 120 news and the winner's email queued at 00:06, hourly looks at :40, the queue each 5 minutes):

| Resend | news that arrived | dropped | twice |
|---|---|---|---|
| no fault | 120 of 120 | 0 | 0 |
| not reached from 00:40 to 00:45 | 51 of 120 | 69 | 0 |
| answers 500 from 00:40 to 00:45 | 51 of 120 | 69 | 0 |

The winner's email arrived in all three. Five welcomes waiting through 4 hours without Resend: our count 100, Resend took 0, and the answer
to a report after it was not sent. Ten waiting for one hour: our count 70, Resend took 0.

**Severity:** high for this branch: lost for good, and the log line reads as if they had gone. **How sure:** certain for the code, by the run.
How often Resend fails just then, I can't say.

**Fix:** two things, either alone leaves half of it. (1) `drain` stops at the first "maybe" of a round, so one entry is marked and not 70.
(2) A place does not stay taken by a request that got no answer: give it back (a 429 for the quota still stops everything), or let
Resend's figure for the day lower the count as it does for the month. For the one entry that is still unsure after 23 hours, `sentSince` can
tell whether it went, when the key may read; only if it cannot, drop it.

## C700: the catch-up trusts that Resend's list comes newest first, and would queue everything again if it does not

**Where:** `web/mail.mjs` `sentSince` (`out.at(-1).at < since` ends the reading), `web/mailcatchup.mjs` `run`.

**What goes wrong:** The reading ends at the first page whose last email is older than what is looked for. Resend's page on the list does not
say its order; its page on pagination only speaks of going from newer to older items. If the order were another one, the first page would
end it, the list would look whole, and each email sent after that page would count as missing. It runs by itself 11 minutes after the start,
on real players, and the `Idempotency-Key` does not help: the December emails went without one.

**Seen:** 100 old emails and 60 news that did go, the list oldest first: "news 150 of 150 missing", the 60 among them queued again.

**Severity:** medium: up to all the players of the December draw get the news a second time, and it can't be taken back. **How sure:** the
code certain; that the real order differs, unlikely.

**Fix:** in `sentSince`, throw when an email is newer than the one before it. Then the catch-up says "cannot" and queues nothing.

## C701: with the count's file not written, what somebody waits for does not go

**Where:** `web/mailbudget.mjs` `take`; `web/sharedfile.mjs` `change` (the `put` is not in a `try`).

**What goes wrong:** The comment says "The count not read or not written: what somebody waits for goes all the same". That holds for a file not
read and for a write beaten three times. A write the store refuses (a 5xx) throws out of `change`, `take` and `send`, and nothing goes.

**Seen:** the store refusing only `mail/budget.json`: `send` threw "503", Resend was not asked.

**Severity:** low: a queued email is tried again in 10 minutes, and an admin is told that the answer was not sent. **How sure:** certain.

**Fix:** in `take`, a `catch` that counts as not written.

## The author's three questions

- **A second email after a crash:** I found no way to one. Claim, `tried`, the key and the drop after 23 hours hold together; the price of the
  drop is C399. A 409 `invalid_idempotent_request` counted as sent is right for a first request that Resend took. Its docs do not say
  whether a request it refused or failed (5xx) also uses up the key; if it does, a news email (its stop link is new each time) would count as
  sent without having gone. That errs on the side of no second email, so no finding.
- **The match by address and subject:** right for all four kinds: the winner's and the thank-you's subjects have no name in them, the news has
  the winner and the month in each language, the welcome is matched with any name. An account whose email changed since gets it again.
- **News held back too long by the dated kinds:** no. A kind that failed to look stops holding it at 03:00 UTC, a refusal that is not for room is
  not counted, and 14 days at 70 a day is far more than what waits.

## Small points (no answer needed)

- "31 of 120 missing" on the admin page counts players who were never to get the news (paying Club Legends, admins, testers): they are left out
  only when the email is made. So the number can look worse than it was.
- If a deletion on the preview leaves the step `mails` undone, the live site's present code does not know it, and that player's new sign-in
  there fails until the step is done (`finishPending`). This is so for each new step, and needs the store to fail at that moment.
- Time matters: the catch-up runs on the main site only, not on the preview, and takes welcomes and thank-yous of the last 7 days and the
  December news until 15 January. Each day before the live deploy, the oldest welcomes and thank-yous fall out.

## What can a player no longer see or do after it?

Nothing is taken away. Emails may come later than before, as the author says; the news may be dropped after 14 days and a welcome or thank-you
after 7. With C399 open, some news are also lost after a short fault, which before hit only those sent in those minutes.

## Run here

- `npm test` in web on this head: 2430 tests, 2423 passed, 0 failed, 7 skipped. The two CI runs named in the handoff (53228714978, 53228717100)
  were **cancelled**, all 13 jobs, so no CI run covers this head.
- Simulations over the branch's own stand-in for Resend (above). No email went out, and the real Resend was not asked.
- It merges with main b70df532 without a conflict.
- Not run: draw-check.mjs (the author's is green), the real Resend, a real race on the store.
