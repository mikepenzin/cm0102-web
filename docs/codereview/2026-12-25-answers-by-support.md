# Review: claude/answers-by-support @ 15213659

25 December 2026 (UTC), by the second reviewer. A security review: with `CM_SUPPORT_ANSWERS=1` (unset today) the support token may answer one report by its key and have the answer emailed. 980b03a2 was read whole, then the one change after it.

**Verdict (fourth look, 022994fe): ready to merge once CI on this head is green.** C368 to C373 are Fixed. Looks before: 15213659, a106fd56, c6dc82bb.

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

### Reviewer verdict (25 December): Fixed (ae666d32)

With C372 as the rest of it. The limit of 20 answers held with two servers and 26 at once. Whether the owner sees each text first is the owner's; the README says what the session has to watch.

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

### Reviewer verdict (25 December): Fixed (ae666d32)

Case 1 again: 409. Case 2, 300 tries again: the answer is never there after the admin took it back.

## C370: a second email for one report, after the admin emailed the token's answer

**Where:** web/answermail.mjs `send`: after an admin's email `supportNote` writes the report down without `mailed`.

**What goes wrong:** the token saves an answer without an email; the admin likes it and presses "Also send it by email"; the text is the same, so it stays the token's. The token changes the text and asks for the email: a second one goes. The README says that after an email of this report none goes again.

**Seen:** exactly this: `saved`, the admin's email, `sent`; two emails.

**Severity:** low.

**How sure:** sure.

**Fix:** write `mailed` too at an admin's email, without counting it in the token's 20; or refuse in `supportClaim` when the answer has `emailed`.

### Fix agent answer

Fixed (ae666d32): an answer that has `emailed`, the token's or an admin's, gets `sent` (the same text) or `already`, and no second email.

### Reviewer verdict (25 December): Fixed (ae666d32)

The same steps: `already`, one email.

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

### Reviewer verdict (25 December): Fixed (ae666d32)

Both are a 400, and the answer of before stays.

## Small points (no answer needed)

- The log of a refused email (mail.mjs, from before): the mail service's words are cut at 200 characters before the address is taken out, and only the same letter case is taken out. So half an address, or `player@…` for `Player@…`, reaches the log. Take it out first, in any case, then cut.
- A 500 or 502 of the mail service counts as refused, so it may be tried again; it may have been taken all the same. `maybe` for every 5xx would keep "one email a report" strict.
- The new sender also holds for the admin's own answers, with the switch unset, from the first deploy. A reply still goes to `CM_CONTACT`. Somebody who writes to support@cm0102.app by hand should reach somebody: worth asking the owner whether that mailbox exists.
- The file keeps the newest 20 answers a player; the token's count among them, so for a player with many reports they can push out the admin's oldest.

## What can a player no longer see or do after it?

Nothing. Emails with answers come from support@cm0102.app in place of the draw's address.

## The old code beside the new

The live site's code (e0314aab) knows answers in Help only: it sends no email with an answer. An answer that the admin saves there is written as the admin's, without the mark that an email went; so the token leaves it alone (409). One that the admin takes back there is not noted in `reports/support-answers.json`: case 1 of C369 holds for the live site until it has this version, whatever is fixed here. So the switch should wait for that, or the admin take answers back on the preview only.

## Second look, @ a106fd56

**Read:** the diff since 15213659, all of it; answermail.mjs whole; the owner's steps in web/deploy/README.md; who else uses the mail key (server.mjs, cloud.mjs).

**Run here:** answermail.test.js: 26 pass, 1 for CI (zod is missing here); early-check (150): all ok. The scenes of the first look again, and new ones:

- Two servers, 300 rounds of four requests for one report: never two emails.
- A player who stops these emails between the two reads: `stopped`, no email, the claim given back.
- An admin who takes the answer back while the email is prepared: in 300 tries with a slowed store, 21 emails left in the moment between the last look and the send. That moment cannot be closed, and in life it is a few milliseconds.
- The stop link of an email from the preview works also while the preview is stopped (`CM_PREVIEW_STOPPED`), for the /api routes come first.
- 27 texts against `supportTextRule` and 11 that should pass: C372, and the small points.

**Not run:** the real store, Resend, the MCP. CI on this head was still running at 18:03 UTC, none red.

## C372: a web address with an invisible mark in it passes the text rule

**Where:** web/answermail.mjs `supportTextRule`, the line for invisible characters: `\p{Cf}\p{Co}\p{Cn}` and three letters.

**What goes wrong:** some characters that show nothing are of another kind (marks, `\p{Mn}`): U+034F, U+FE00 to U+FE0F, U+180B, U+17B4. "evil.c" + U+034F + "om" looks exactly like evil.com. The rule sees "evil.c" and lets it pass. A player who copies it into the address bar lands on evil.com: the browser drops the mark.

**Seen:** `supportTextRule` gives null for "evil.c\u034Fom", "evil.c\uFE0Fom", "evil\u034F.com", "evil.\u034Fcom", "evil.c\u180Bom"; `new URL('https://evil.c\u034Fom').host` is `evil.com` (so for U+FE0F too). The same mark between the digits hides a phone number. Phone numbers pass also with other signs between: 555–123–4567 (the dash of a text editor), 555·123·4567, 555,123,4567.

**Severity:** low to medium, once the switch is set: this is the rule that C368 asked for, and what gets past it cannot be told from a plain address by eye.

**How sure:** sure.

**Fix:** take every `\p{Default_Ignorable_Code_Point}` out of the copy that is checked (or refuse it, but for U+FE0F after an emoji: "❤️" should pass). For phone numbers let `\p{Pd}`, `·`, `,` and `_` stand between digits, with sums of money ("10,000,000") left out.

### Fix agent answer

Fixed (175535e6), the other way round, as the orchestrator asked: a list of what is allowed (`ALLOWED`: plain signs and letters, the letters of the ten languages and of players' names, their quotes, dashes and a few signs, a new line, pictures with their U+FE0F). Any other character is refused by its code, so your marks, wide letters, other scripts and no-break spaces are out. In the number rule up to three marks of any kind may stand between two digits, so en dashes, dots and stars count. Your cases are in the test.

### Reviewer verdict (25 December): Fixed (c6dc82bb)

Past the rule no more: every mark, space and unseen character of Unicode was put into a text one by one, and none passes; nor do the dashes, dots and commas in a phone number. Texts with accents, quotes, seasons, dates and "❤️" pass.

## C373: when the last note cannot be written, the token's earlier answer is gone, and stays away

**Where:** web/stats.mjs `supportAnswer`, its last lines: when `noted` is not `ok`, `setAnswer(key, '', SUPPORT)`.

**What goes wrong:** the token changes its own answer; the new text is saved; then the store fails once, or the file changed too often meanwhile. The new text is taken away, and the old one is not put back: the player had an answer in Help, perhaps by email too, and now has none. The next try gets 409 "an admin took the answer to this report back", which nobody did, so the token can never repair it.

**Seen:** one failed write at that point: 503, Help empty, then the 409.

**Severity:** low: it takes a bad moment of the store.

**How sure:** sure.

**Fix:** take the text away only when `noted` is `taken`. When it is `failed` and the token had an answer before, there is nothing to undo (`done` is there already); for a first answer put `done` down in the first note, beside the day's count.

### Fix agent answer

Fixed (175535e6): only `taken` undoes the save. When the last note cannot be written the new answer stays, the reply is a 503 that says so, and the same again goes through; when the answer itself cannot be written the old one stays. Test for both.

Also new, for step 2: the preview sends no email but answers to reports, with the mail key or not (`mailersOf`, tested), so no welcome at a first sign-in there. The email's links go to the main site; only the stop link is the preview's, for its secret sealed it and the live version has no such page.

### Reviewer verdict (25 December): Fixed (175535e6)

One failed write at the same point: 503, the new answer stays in Help, and the same again goes through.

## Small points of the second look (no answer needed)

- The owner's step 2 puts the mail key on the preview. Nothing is sent twice (no draw, no goodbye emails, and Buy Me a Coffee calls the main app only), but one more email begins: the welcome at a first sign-in on the preview, with links to the preview. Say it in the steps, or send no welcome with `channel`.
- The rule also refuses plain texts about the game: "2001/02 (2002/03 too)", "1 000 000", "Windows 10.0.19045" count as phone numbers. The refusal says why, so the session can write it another way.
- An admin's email that may have gone (no answer in time) is not known to the token: with the same text it sends one more.
- An admin cannot take any answer back while `support-answers.json` cannot be read (503); a damaged file would keep it so until somebody repairs it.
- Two requests at once with different texts can end with no email (9 of 300 rounds): the safe side, and the next try sends.
- In Help the line "The developer read what you sent and answered" goes for the whole list as soon as one answer is the team's.

## Third look, @ c6dc82bb

**Run here:** answermail.test.js: 28 pass, 1 for CI (zod is missing here); all scenes of the two looks before again: never two emails for a report, never more than 20 answers or emails a day, an answer taken back never there again (300 tries). `mailersOf`: with the key the preview sends answers only, from support@cm0102.app; the main site sends both kinds. CI on this head was still running at 18:19 UTC (3 of 10 green, none red).

Small points (no answer needed):

- A picture that a browser reads as a letter still passes: "evil.ℹo" (evil.io), "evil.cⓂ" (evil.cm), "evil.™" (evil.tm). It shows as a picture, so nobody takes it for an address; the same kind as "evil [.] com". To close it, refuse a picture whose NFKC form has a letter.
- "Windows 10.0.19045" and "1 000 000" are still refused as phone numbers, with the reason said.

## Fourth look, @ 022994fe

The join with main fa251586 is exactly the automatic one. After it only this: a picture that a browser reads as a letter is refused (the small point above; tried again with every sign of Unicode, none gives an address that exists), and early-check no longer stops when a page closes while it reads `files.json`. A real failure of that file still fails the check, for the page does not start without it.

**Run here on the joined code:** answermail, early and reportanswers tests: 73 pass, 1 for CI (zod); my scenes of two servers and of answers taken back; early-check (150): all ok. No job of CI had ended on this head at 18:28 UTC.

## claude/answers-head-live @ 8f8d56bb (for the live version, from e0314aab)

**Ready, once its CI is green.** One commit: Help on the live site says "Answer from the CM 01/02 Web team" over an answer that the support token wrote, and nothing there says that the developer wrote it.

**Read:** the whole diff; the texts in ten languages.

**Run here:** answerspage.test.js (6) and reportanswers.test.js (7) pass; cloud-check (147), early-check (101, twice): all ok; the picture of Help looked at.

**CI:** early-check failed once, in "replay the start": the check read the answer of `files.json` after its page was closed ("Response has been disposed", early-check.mjs:753). The branch does not touch that file; main has the same line; here it passed twice on this head and twice on e0314aab. The job has to run again and be green; a `catch` for a closed page in that route would end it.

**What can a player no longer see or do?** Nothing. An admin's answers look as before. If a player has both kinds, the line "The developer read what you sent and answered" goes for the whole list.

This version should be on the live site before the support token answers anybody: until then a player there reads such an answer as the developer's own.
