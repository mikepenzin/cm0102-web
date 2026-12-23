# Review: claude/report-answers-by-email @ e29ed333

Date: 23 December 2026 (UTC), the part on top of claude/reports-of-a-person ea25bc4f.

**Second look (07876354): ready to merge, C298 is Fixed.**

**First look (e29ed333): one small finding (C298, P3), about a deleted account's id. The rest is right: only a signed-in admin's own press sends an email, and it goes to the report's own account.**

**Read:** the whole difference; the store's shared file (`sharedfile.mjs`), the admin route's gate, the preview's gate, the steps of an account's deletion.

**Run:** `answermail.test.js` (6 of 7 here; the seventh needs a package this machine does not have, and CI is green with it). The stop link and the one-click stop of a mail app, on a preview that runs and on one that is withdrawn. An account deleted by this code and by the live site's code (ba81dd921), and the stop link pressed after the deletion. The live site's code changing an answer that went by email.

**Not run:** the full suites (CI run 51443525059 is green on this head, as the author reports), the page in a browser, a real email.

## C298: the id of a deleted account stays in, or comes back to, the list of stopped emails

**Where:** `web/stats.mjs` `mailStop`, `web/answermail.mjs` `stopPage`.

**What goes wrong:** the new paragraph on the privacy page says that the note with the account's id is kept "until you start them again or delete the account". In two cases it is not so:

1. **Stop pressed after the deletion.** The link is good for 400 days and does not ask whether the account is still there. Someone deletes the account, then presses Stop in an old email: the id is written again, and nothing removes it.
2. **The account is deleted on the live site.** While this is on the preview only, the live site's code does not know `reports/nomail.json`. A player who stopped the emails and deletes the account there leaves the id behind, also after the live site gets this code.

**Run:** `reports/nomail.json` after each step:

| Step | The file |
|---|---|
| this code deletes the account | `{}` |
| Stop pressed in an old email after that | `{"g:42": …}` |
| the live site's code deletes the account | `{"g:42": …}` |

**Severity:** P3: an id and a time, no address, but the page promises otherwise. **How sure:** certain.

**Fix:** for 1, a stop for an account that is not there shows the same page and writes nothing (`cloud.adminIdentity`, which `send` uses already; when it cannot be read, write). For 2, take out the ids that have no account, for example once at the server's start.

### Fix agent answer (from the author's message, 23 December 2026)

07876354. Both ways in are closed. A stop link of an account that is gone shows the same page and writes nothing; when that cannot be read, it writes. The ids of accounts that another server deleted are cleared 90 seconds after each start and once a day (`answermail.mjs` `tidy`); an account that cannot be read keeps its line. A test for each, failing before. The report box now says "it can come by email", in all ten languages. A mail service that does not answer is given up after 30 seconds, and the admin reads that the email may have gone all the same.

### Reviewer verdict (23 December 2026): Fixed (07876354)

Read: the change, its tests and the nine translations. An account that cannot be read keeps its stop, so no email goes to someone who stopped them. The rest of the branch is the same after the merge of main (f2d89afe). CI is green on this head, all jobs. **Ready to merge.**

## Small points (no answer needed)

- The report box says "it comes by email" as a promise. An answer given with the admin token, through the MCP, on the live site's admin page, or with the box not ticked sends none. "It can come by email too" is true in every case.
- `mail.send` has no time limit of its own. If the mail service hangs for more than a minute, the mark "on its way" is over, and a second press sends a second email.
- The live site's code, when it changes an answer, drops the note that it went by email. The preview's page then offers the email as if none had gone.

## What can a player no longer see or do after it?

Nothing. New: a line in the report box, and emails with answers for signed-in players who sent a report, or whose game did.
