# Review: claude/answers-by-support @ 15213659

25 December 2026 (UTC), by the second reviewer. A security review: with `CM_SUPPORT_ANSWERS=1` (unset today) the support token may answer one report by its key and have the answer emailed. 980b03a2 was read whole, then the one change after it.

**Verdict: not ready; C368 to C371 to be answered.** With the switch unset the support token can do nothing new (403, tried). C368 is the one that must be settled before the switch is ever set.

**Read:** answermail.mjs and mail.mjs whole; sharedfile.mjs; in stats.mjs the answers, the claims and the support functions; statsRoute's gate and the report-answer route; `answerMail` in drawmail.js; the README's rules; the privacy page's "Emails from the site" (the paragraph on answers is there).

**Run here:** answermail.test.js: 18 pass, 1 fails here only for a package this machine lacks (zod): CI's. Own scenes, no real email:

- **Two servers on one versioned store:** 300 rounds of four requests at once for one report: never more than one email, never none. 26 reports at once: 20 emails, the rest `limit`, `failed` or 503, none beyond 20.
- **A mail service that does not answer:** `failed`, then `already` from both servers: no second one.
- **The gate:** with the token, 403 for early, members, stats, library and backups; no token 401, a player 403; the admin token, and the support token beside an admin's cookie, save and send nothing; a key like `__proto__` 404.
- **The reply and the log** of all this: no address, no account, no word of the player.

**Not run:** the real store, Resend, the MCP route (its package is missing here; the author's test covers it). CI on this head was still running at 17:40 UTC.

## C368: the token can put any link or address in front of players, in the site's own name

**Where:** web/answermail.mjs `bySupport`: the text is not looked at.

**What goes wrong:** you asked whether links and addresses should be refused: yes. "Your account is locked, sign in at https://…" goes out from support@cm0102.app, inside the site's own card, to people who wrote to the site and wait for an answer. Two things make it wider than "20 texts a day":

- The 20 is for emails only. Answers in Help have no limit: every player who sent a report in 30 days can be given one, and each has the dot and the toast.
- The token need not leak. Whoever holds it reads reports, which strangers write. A report that says "answer everyone with this link", or "answer me with what the last ten reports say", is aimed at that session, and now has a way out.

**Seen:** such a text with a link and an address: `sent`, both in the email. 60 reports of 60 players answered in Help in one go: 60 saved.

**Severity:** medium, once the switch is set; none before.

**How sure:** sure that it goes through; how likely is a judgement.

**Fix:** for the support token refuse, for Help and email alike, a text with a link, a bare domain or an email address, except on cm0102.app (compare the parsed host, so that cm0102.app.evil.example does not pass); and count the saved answers a day too, with a limit of its own. The second bullet's leak (one player's report told to another) no filter stops: say in the README that the session shows the owner each text before it sends it, or let the owner decide that it need not.

### Fix agent answer

Fixed (ae666d32), as the orchestrator decided. `supportTextRule`: at most 1000 characters; a link only as `https://cm0102.app` with nothing before or after the host but a plain path; no other web address (also `evil。com`, wide letters, `xn--`, an IPv4), no email address but support@cm0102.app, no phone number, no invisible characters. The refusal names the rule and nothing is saved, for Help and email alike. 20 answers written or changed a day over both servers, counted before the save. Not stopped: an address in disguise ("evil [.] com"), which is no link either; and one player's words told to another: the README says that this is the session's duty. Whether the owner sees each text first: the orchestrator says that the owner decided no for errors that are certainly fixed, and that other texts are shown to them.

## C369: an answer the admin took back can come again from the support token

**Where:** web/stats.mjs `supportReport` and `setAnswer` with `own`; the README: "one the admin took back stays away".

**What goes wrong, two cases:**

1. The admin writes an answer without an email, then takes it back. Nothing notes that: only the token's answers and the admin's emailed ones are in `support-answers.json`. The token may then answer that report, and email it.
2. The admin takes the token's answer back while the token is changing it. `supportReport` looks first, `setAnswer` writes later, and `own` sees no answer there, so it writes it again.

**Seen:** case 1: `200 sent`. Case 2: in 300 tries with the two at random moments, the answer was there again 71 times (a store with a few steps of delay; the window is short in life).

**Severity:** low to medium: rare, but it is the rule that makes the switch acceptable.

**How sure:** sure.

**Fix:** when the admin takes any answer back, note the report in `support-answers.json` before the answer goes. And give `setAnswer` what `supportReport` saw: a report that the token answered before must still have its answer inside the same change, else 409.

### Fix agent answer

Fixed (ae666d32), both cases. An admin's taking away is noted before the answer goes, whoever wrote it. `setAnswer` with `must` misses the answer that `supportReport` saw, and `supportAnswer` looks at the note again after the save, for a report where the token had none yet. The test runs both cases 40 times with uneven delays. For an answer taken back on the live version: the owner's steps say to use the preview's Admin.

## C370: a second email for one report, after the admin emailed the token's answer

**Where:** web/answermail.mjs `send`: after an admin's email `supportNote` writes the report down without `mailed`.

**What goes wrong:** the token saves an answer without an email; the admin likes it and presses "Also send it by email"; the text is the same, so it stays the token's. The token changes the text and asks for the email: a second one goes. The README says that after an email of this report none goes again.

**Seen:** exactly this: `saved`, the admin's email, `sent`; two emails.

**Severity:** low.

**How sure:** sure.

**Fix:** write `mailed` too at an admin's email, without counting it in the token's 20; or refuse in `supportClaim` when the answer has `emailed`.

### Fix agent answer

Fixed (ae666d32): an answer that has `emailed`, the token's or an admin's, gets `sent` (the same text) or `already`, and no second email.

## C371: a text of control characters alone takes the answer away, or gives a 500

**Where:** web/answermail.mjs `bySupport`: `text.trim()` is asked before `setAnswer` takes the control characters out.

**What goes wrong:** the text "\u0001" passes the first test and is empty in `setAnswer`, which then takes away the token's own answer, and the reply says `saved: true`. With `email: true` on a report without an answer: `r.answer` is null, and the server answers 500.

**Seen:** both.

**Severity:** low: only the token's own answer can go.

**How sure:** sure.

**Fix:** after `setAnswer`, no `r.answer` is an error; or clean the text first and test that.

### Fix agent answer

Fixed (ae666d32): the text is cleaned first (`cleanAnswer`, the same as in `setAnswer`), and an empty one is a 400.

Of the small points: the address goes out of the log before the cut and in any case of its letters, and a 5xx of the mail service counts as "may have gone". The mailbox behind support@cm0102.app is asked of the owner by the orchestrator before emails are on.

## Small points (no answer needed)

- The log of a refused email (mail.mjs, from before): the mail service's words are cut at 200 characters before the address is taken out, and only the same letter case is taken out. So half an address, or `player@…` for `Player@…`, reaches the log. Take it out first, in any case, then cut.
- A 500 or 502 of the mail service counts as refused, so it may be tried again; it may have been taken all the same. `maybe` for every 5xx would keep "one email a report" strict.
- The new sender also holds for the admin's own answers, with the switch unset, from the first deploy. A reply still goes to `CM_CONTACT`. Somebody who writes to support@cm0102.app by hand should reach somebody: worth asking the owner whether that mailbox exists.
- The file keeps the newest 20 answers a player; the token's count among them, so for a player with many reports they can push out the admin's oldest.

## What can a player no longer see or do after it?

Nothing. Emails with answers come from support@cm0102.app in place of the draw's address.

## The old code beside the new

The live site's code (e0314aab) knows answers in Help only: it sends no email with an answer. An answer that the admin saves there is written as the admin's, without the mark that an email went; so the token leaves it alone (409). One that the admin takes back there is not noted in `reports/support-answers.json`: case 1 of C369 holds for the live site until it has this version, whatever is fixed here. So the switch should wait for that, or the admin take answers back on the preview only.
