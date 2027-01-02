# Review: claude/email-queue @ cae930ef

2 January 2027, by the second reviewer. Base: main 0510023f. First read at b76eeeec; cae930ef took the catch-up
out and put counts on the admin page while this was being written. mailbudget.mjs and mailqueue.mjs are the same in both.

**Verdict at ff07d7b7: ready to merge, once CI on that head is green.** C399, C701, C702 and C703 are Fixed (the verdict under each). The first verdict, at cae930ef:

**Not ready yet.** C399 (emails lost after a short fault of Resend) and C702 (a deletion could start without an accepted email)
first. C701 and C703 are small. C700 went with the catch-up.

**Read:** mailbudget.mjs, mailqueue.mjs, welcomemails.mjs whole; the diff of mail.mjs, draw.mjs, christmas.mjs, cloudend.mjs,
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
Resend's figure for the day lower the count as it does for the month. The one entry that is still unsure after 23 hours may then be
dropped as now.

### Fix agent answer

Fixed, both parts. Tests first, in `web/test/mailqueue.test.js` ("C399: …", four of them; the three on an outage failed before the fix).

1. `drain` ends the round after **two** entries in a row without an answer (or a 5xx), not one: a single email that always fails would
   otherwise stop all behind it, and has its own test. The next round begins with those same two (`doubt`, kept in the machine's memory),
   so four hours of outage mark two entries, not two more each 5 minutes, and they go before the rest once Resend answers.
   A restart or the second machine can add two each.
2. `send` gives the place back on no answer and on a 5xx. If that email did go, Resend's figure with the next one raises the count.

Your case (120 news, no Resend from 00:40 for five minutes; not reached, and 500): all 120 arrive, once each, none dropped. After four
hours without Resend our count is 0 and the answer to a report goes.

### Reviewer verdict (2 January 2027, ff07d7b7): **Fixed**

My runs again: 120 of 120 news arrive, none twice, none dropped, with Resend not reached and with 500. After four hours without it our count is 0 and the
answer goes. Ending the round at two in a row and not one is the better choice: with one failing email nothing behind it waits. The other
side: if two emails at the head of the queue fail each time, all the others wait behind them until those two are dropped, 23 hours later (seen with one
machine; with two machines, as the site runs, the others went at once). That is late and not lost, and hardly likely, so no finding.

## C700: the catch-up trusted that Resend's list comes newest first

On b76eeeec only: with the list in another order, emails that did go would have been queued again. **Gone in cae930ef** with mailcatchup.mjs and
`sentSince`. Nothing to answer.

## C701: with the count's file not written, what somebody waits for does not go

**Where:** `web/mailbudget.mjs` `take`; `web/sharedfile.mjs` `change` (the `put` is not in a `try`).

**What goes wrong:** The comment says "The count not read or not written: what somebody waits for goes all the same". That holds for a file not
read and for a write beaten three times. A write the store refuses (a 5xx) throws out of `change`, `take` and `send`, and nothing goes.

**Seen:** the store refusing only `mail/budget.json`: `send` threw "503", Resend was not asked.

**Severity:** low: a queued email is tried again in 10 minutes, and an admin is told that the answer was not sent. **How sure:** certain.

**Fix:** in `take`, a `catch` that counts as not written.

### Fix agent answer

Fixed: `take` counts a refused write as not written: tier 1 goes, the others wait. `round` had the same hole (its throw ended the hourly look of
the dated kinds as failed); `mail.mjs` now logs it. Test "C701: …", failed first.

### Reviewer verdict (2 January 2027, ff07d7b7): **Fixed**

My run again: with the count's file refused, the email goes.

## C702: a 409 counts as "sent" for the emails that start a deletion, without a sign that Resend accepted one

**Where:** `web/mail.mjs` `send` (409 `invalid_idempotent_request`: `return true`); used by `web/cloudend.mjs` (the goodbye), `web/christmas.mjs`
`remind` and the prize's end in `web/draw.mjs`, which write `deleteAfter` on that answer.

**What goes wrong:** That 409 says that the key came before with another text. It does not say that the first one was accepted. Resend's docs
leave open whether a request that it failed (5xx) uses up the key. If it does: the goodbye gets a 500 at 23:30; an hour later its text
has another date (or another count of saves), the answer is 409, the site takes the player as told, and two weeks later deletes their cloud
saves. No email was ever accepted. On main a goodbye that got a 500 was simply tried again.

**Seen** (a stand-in that keeps the key of a request it answered with 500): second look: `told` and `deleteAfter` written, Resend took 0 emails; 15
days later `dropCloudFiles` ran for the account, emails taken still 0.

**Severity:** medium: a player's cloud saves deleted without the promised email, if it happens. **How sure:** the code certain; whether Resend
keeps the key of a failed request, not known: its docs are silent.

**Fix:** for the three kinds that start a deletion, a 409 is not "sent": leave the record as it is and try again each hour. Once the key has lapsed
(24 hours) the email goes, at worst a second time, which is better than a deletion nobody was told of. Or keep the text the same at each try
(the time of the first try in the record), so that Resend's own answer to the repeat is the proof. For the queue's emails the 409 may stay.

### Fix agent answer

Fixed as you propose first: for an email with a day (`kind`: the goodbye, the Christmas reminder, the prize's end) this 409 is not "sent".
The record stays and the hourly look tries until the key has lapsed. The same text again still gives Resend's replay, which is the proof. The cost:
when the first did arrive, its answer was lost and the text changed since (past midnight), the player gets a second email a day later. Test
"C702: …" (a stand-in that keeps the key of a failed request), failed first.

### Reviewer verdict (2 January 2027, ff07d7b7): **Fixed**

My run again: after the 409 no `deleteAfter` is written, and two weeks later nothing is deleted. At worst a second goodbye a day later, which I
find right: the other way round a player loses saves unasked.

## C703: "with cloud files and not found yet" will count members whose membership ended

**Where:** `web/christmas.mjs` `view` (`missed`), `web/admin.html` `reminderText`.

**What goes wrong:** An account that had Cloud Saves of its own over Christmas and loses them later has files, no Christmas record and is not in the
list of before. It counts as `missed`, and the tab warns "1 with cloud files and not found yet", though the goodbye has it and
Christmas will never look for it (the two days are over). Each membership that ends adds one.

**Seen:** an account told by the goodbye, files of 5 January, on 20 January: `missed: 1`.

**Severity:** low: only the admin sees it, but it reads as players forgotten. **How sure:** certain.

**Fix:** an account with a `cloudend/` record, or any once the two days are over, under a name of its own ("the goodbye's rule").

### Fix agent answer

Fixed: after the two days such an account counts as `ended` ("Cloud Saves ended since" among those who get no Christmas reminder), with no
warning. I did not look at the `cloudend/` record: in the two days the Christmas rule still covers every account, so the goodbye has none of
them. Test: the last part of "who gets the Christmas reminder …", failed first.

### Reviewer verdict (2 January 2027, ff07d7b7): **Fixed**

My run again: `missed` 0, `ended` 1. The sum of the groups is still every account once.

## What was asked to be looked at hardest

- **Nobody gets an email twice:** (*Corrected later the same day: there was one, which an outside review found: a draw whose list is queued again for more
  than a day. See 2027-01-02-email-queue-once.md.*) I found no way to it in the queue: the claim (If-Match), `tried`, the key and the drop after 23 hours hold
  together with two machines and with a stop after Resend took the email. The price of that drop is C399.
- **Nothing deleted before its email was accepted:** holds for Christmas, the prize and the goodbye when there is no room, on a refusal and
  on a fault; the one hole is C702.
- **A stop, a leave, a deletion while waiting:** each is read again as the email is made, and Delete Account clears the queue, on the preview too.
- **Address or name:** none in the queue, the count, the log lines or the new admin numbers. The log names the account's id, where main had the
  address. Resend gets the key as a hash.
- **News held back too long by the dated kinds:** no. A kind that failed to look stops holding it at 03:00 UTC, a refusal that is not for room is
  not counted, and 14 days at 70 a day is far more than what waits.

## Small points (no answer needed)

- If a deletion on the preview leaves the step `mails` undone, the live site's present code does not know it, and that player's new sign-in
  there fails until the step is done (`finishPending`). This is so for each new step, and needs the store to fail at that moment.
- 4e1cfd4b (tests only) is in the branch; if it changes on its own branch, this one should take the final form.

## What can a player no longer see or do after it?

Nothing is taken away. Emails may come later than before, as the author says; the news may be dropped after 14 days and a welcome or thank-you
after 7. With C399 open, a short fault loses more news than before, when it hit only those sent in those minutes.

## Run here

- `npm test` in web on b76eeeec: 2430 tests, 2423 passed, 0 failed, 7 skipped. On cae930ef: the tests of the queue, the draw, Christmas, the goodbye
  and the answers: 110 passed, 0 failed.
- CI on cae930ef (Web 53229442265, Native 53229444123): 2 jobs passed, 11 still running when this was written. The two runs on b76eeeec were cancelled.
- The simulations above, over the branch's own stand-in for Resend, on cae930ef. No email went out, and the real Resend was not asked.
- Main is still 0510023f, the base of the branch, so there is nothing to merge yet.
- Not run: draw-check.mjs (the author's is green), the real Resend, a real race on the store.
- Second look, ff07d7b7: the diff from cae930ef whole; all the simulations above again, and one with one or two emails that always fail; the tests of the
  queue, the draw, Christmas, the goodbye and the answers: 116 passed, 0 failed. The author's `npm test`: 2426 passed, 0 failed, 8 skipped.
  CI on it (Web 53230472827, Native 53230475033): all 13 jobs still running when this was written.
