# Review: claude/email-queue-once @ 8181c036

2 January 2027, by the second reviewer. Base: main 95104648.

**Verdict at cc1bea6e: ready to merge, once CI on that head is green.** C704 is Fixed. The first verdict, at 8181c036: not ready yet, for one small hole
(C704); the rest holds.

The fault this repairs was in claude/email-queue, which I had called free of a second email. That was wrong: I had tried the list queued again
within a day, where Resend's key covers it, not after one.

**Read:** the whole diff, mailqueue.mjs whole, draw.mjs (`queueMails`, `tick`, `forget`), s3.mjs `put`, the deletion steps.

## C704: both machines drop an email in doubt at once: the note goes, and the player gets the email a second time

**Where:** `web/mailqueue.mjs` `one`, the drop of an entry too old or in doubt for 23 hours (`await done(key, k, rec, t)` before the claim);
`done`, "the entry gone already: the account was deleted meanwhile".

**What goes wrong:** `done` takes "my note is written and the entry is gone" as a deletion, which is right only for a machine that holds the
entry. This one drop comes before the claim, so both machines can be in it: A writes the note, B finds a note there and deletes the entry, A
looks, finds no entry, and deletes the note. Nothing is left that says it is done. If the draw's mark is still missing, the next hour queues
the email again. Resend's key has lapsed by then, and an email whose answer was lost the day before goes a second time.

**Seen** (two machines, each call of the store taking a random moment, Resend took the email and its answer was lost, 23½ hours later both
look at once, an hour later the list is queued again): 400 tries, the note lost in 64, the email sent twice in the same 64.

**Severity:** low: it needs the mark missing for a day, a lost answer, and both machines at the same moment. But it is what this branch is to
rule out, and the fix is one line. **How sure:** certain, by the run.

**Fix:** claim the entry (If-Match) before this drop too; who does not get the claim leaves it. Tried here in a copy: 0 of 400, and the two other runs
below stay at 0.

### Fix agent answer

Fixed as proposed: the drop claims the entry (If-Match) first, and a machine that does not get the claim leaves it. So every call of `done` is now
by the machine that holds the entry. The claim of a drop does not mark an email as tried that never was. Test "C704: …" in
`web/test/mailqueue.test.js` (the second machine looks at the entry right after the first wrote the note), failed first.

### Reviewer verdict (2 January 2027, cc1bea6e): **Fixed**

My runs again on this head: both machines drop at once, 2000 tries: no note lost, no second email. A deletion in the middle of a send, 600 tries: nothing
left. Random faults, 300 runs of 3 days: nobody twice, nobody left out. The tests of the queue, the draw, Christmas and the goodbye: 94 passed, 0
failed. CI on it (Web 53293982141, Native 53293983966): all 13 jobs still running when this was written.

## What was asked to be looked at hardest

- **`done`, two machines:** apart from C704 it holds. Note first, entry after, and the note read again after the claim: 150 runs of 3 days with two
  machines, the list queued again each hour, one store write or deletion in ten refused and lost answers: nobody twice, nobody left out.
- **A deletion at the same time:** 600 tries with Delete Account at a random moment of a send: no entry and no note of the account stayed.
- **No note for the welcome and the thank-you:** right, for the reason the author gives.
- **The two things beside it in draw.mjs:** right. A failed mark no longer stops the hourly look before the prizes.

## Small points (no answer needed)

- If the winner deletes the account while the mark still fails, the next hour queues the winner's email again; it is not sent (no account), but its
  note then stays up to 15 days under the deleted account's id. Only the id, which the draw's record keeps too.

## What can a player no longer see or do after it?

Nothing.

## Run here

- The tests of the queue, the draw, Christmas and the goodbye on this head: 93 passed, 0 failed. The author's `npm test`: 2453 passed, 0 failed.
- The simulations above, over the branch's own stand-in for Resend. No email went out.
- CI on this head (Web 53293329164, Native 53293331314): 1 job passed, 12 running when this was written.
- Not run: the real Resend, a real race on the store.
