# Review: claude/preview-deletion @ 547f572e and claude/draw-deleted-accounts @ d1d6f318

23 December 2026 (UTC). Delete Account whole on the preview, a left cleanup never dropped; the admin's Draw tab marks and removes the
entries of deleted accounts. The second branch stands on the first. Against origin/main.

**Verdict:** both ready to merge. No finding.

**Read:** both diffs; `forgetAccount`, `finishPending`, `deletionSteps`, `forgetLeftovers` whole and where server.mjs calls them; the
sign-in in cloud.mjs (`signInCallback`); draw.mjs `join`, `forget`, `removeEntry`, `adminView`; christmas.mjs.

**Run:** deletionsteps.test.js and draw.test.js (38, pass); draw-check.mjs (all ok); a script with these functions beside those of
deploy/main (the live site's code) on one stand-in store, for the notes `draw`+`christmas`, `christmas`, `careers`, `draw`+`careers`:
a start and a new sign-in on each.

**Not run:** the full `npm test`, cloud-check, a real store. GitHub shows no check run for the head.

## What was asked

- **Locked out for good?** Not while one server that knows the step runs. The refused sign-in is only for an account with a note that names a
  step the server doesn't know, so one deleted on the *newer* server whose step also failed there. Signing in on the newer server, or
  its next start, finishes it. The step names have not changed since `deletionSteps` came (d47a4679), so an old note holds none that is
  unknown now. The cases left are small points 1 and 2.
- **Deleted, then signed up again:** with the account there, no left step runs and the note goes (run), as before. The Draw tab's Remove
  looks the account up in the store at the click and answers 409 when it is there.
- **Both servers at once:** each step deletes what may be gone already. A server that failed a step may write the note again after the
  other finished; the next start clears it.

## The live site's present code beside it

Run. At its start the live code still drops a note it can't finish: with `christmas` left, the note goes and the Christmas record stays
(it holds an id and dates, no email or name); with `careers` left, the note goes and the careers stay. A new sign-in there does the same with
`careers`. It needs a deletion on the preview whose step failed, so today admins only, and it ends once the live site runs this branch. It matters for
claude/diary-deletion, and is looked at there.

## Small points (no answer needed)

1. A server with `CM_STATS=off` doesn't know the step `statistics`, so a note with it refuses that person's sign-in there for as long as statistics are
   off (run). Before, the sign-in went through. No server runs so now, as far as the repository says.
2. A preview withdrawn (`--stop-preview`) with a note of a step only it knew: that account can't sign in on the main site until
   the main site gets that step. The message, "the account could not be kept: try again", does not help there. Look into `forget/` before withdrawing one.
3. Christmas records of accounts deleted on the preview before this branch stay in the store (an id and dates); only the draw's
   entries get a Remove.

## What can a player no longer see or do after it?

Nothing, but for the refused sign-in above.
