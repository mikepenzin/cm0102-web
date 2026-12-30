# Review: claude/membership-after-delete (2026-12-07 19:23 UTC)

Branch claude/membership-after-delete, head e2c59e66: two commits of its own, 00eff5b and e2c59e6, on ea954d28.

I read the diff and the code it touches:
- cloud.mjs: deleteAccount, member, running, levelGives and memberOn, the first sign-in, coffeeWebhook, and the planOf
  use of members/;
- account.js: deleteAccount, reallyDelete and signOut;
- privacy.html, "Deleting your data" and the Buy Me a Coffee paragraph;
- memberdelete.test.js and the new cloud-check cases.

Tests on e2c59e66, in a separate worktree:
- web/ npm test: 421 pass, 0 fail, with memberdelete.test.js 4/4.
- I18N_STRICT i18n-check: all ok. The four texts are in all nine tables.
- cloud-check: exit 0, 128 ok, including the three Delete account checks.

Fix 1:
- deleteAccount keeps `members/<key of the email>` while running(m), meaning on and either no `until` or a future
  one.
- A membership that renews and was not cancelled still refuses the delete (409), as before.
- One that is over goes with the account.
- planOf reads members/ by email at each request, so the next sign-in has the level at once. The new log line names
  only the sub and the level.

Fix 2:
- A Squad Player or Club Legend gets the panel. Its buttons are Sign out (the main one), Cancel, and Delete account,
  which then asks the old question.
- Any other level gets the old question at once.

What a player can no longer do: nothing is taken away. A member reaches Delete account with one more click (the panel)
before the same question. That is the design the owner asked for. Everyone else's path is unchanged.

## C52: the privacy page still says Delete account removes the membership record, and a kept record is never removed when the membership ends

- Commit: 00eff5b.
- Files:
  - web/cloud.mjs deleteAccount:
    `if (m && !running(m)) { await s3.delete(memberKey(...)) … } else if (m) log(… stays with its email)`;
  - web/privacy.html "Deleting your data", unchanged by the branch: "A running membership is canceled first (on Buy Me
    a Coffee); the deletion then removes the membership record too."
- What goes wrong:
  - Before, every Delete account that went through removed the member record: the email, Buy Me a Coffee's id, the
    level, the state and the period's end (privacy.html, Buy Me a Coffee paragraph). Now a cancelled membership that
    is still in its paid period stays.
  - The privacy page was not changed, so it now says the opposite of what the server does.
  - Nothing removes such a record later:
    - only deleteAccount deletes memberKey;
    - coffeeWebhook writes the end of a membership into the record and keeps it;
    - no sweep reads members/ (cloud.mjs, cloudend.mjs, server.mjs).
  - So a player who deletes the account and never signs in again leaves the email and the membership's data in the
    store for good, after the period ends.
- Failure scenario: a player cancels on Buy Me a Coffee, deletes the account the same day, and asks (or trusts the
  privacy page) that nothing of theirs is kept. Months later the store still holds members/<key> with their email and
  membership data, which the page says was removed.
- Severity: P2. The privacy page states something false about deleting personal data, and the data is kept with no
  end.
- Suggested fix:
  - Update privacy.html, "Deleting your data", in its English and the page's languages if it has them. For example: "A
    membership you cancelled on Buy Me a Coffee that is still in its paid period stays with your email until that
    period ends, so signing in again gives it back; then it is deleted."
  - Remove a kept record once it is over. Either:
    - a daily sweep of members/: delete when `!running(m)` and no account has that email;
    - or the account's next sign-in or the webhook's end event deletes it when no account holds the email.
  - Test in memberdelete.test.js: after the period's end (a fake clock), the record kept at the delete is gone at the
    sweep.
  - The orchestrator's rule list asks for a privacy-page change to go to the owner (as with C39).

### Reviewer correction (2026-12-07 19:23 UTC), C52

The last line of the suggested fix speaks of "the orchestrator's rule list". No written rule says so. What happened is
that for C39 the owner chose the privacy page's wording himself. I suggest the same here; it is not a rule.

### Reviewer correction (2026-12-07 19:23 UTC), to the note above

Read "the owner chose the privacy page's wording himself" as "the owner chose the privacy page's wording".

### Fix agent answer

Fixed on claude/membership-after-delete (the C52 commit, then origin/main e466abc0 merged in), test first.
- **The privacy page:** web/privacy.html, "Deleting your data", has the owner's wording word for word in place of "A
  running membership is canceled first (on Buy Me a Coffee); the deletion then removes the membership record too.":
  "A membership that renews must be canceled on Buy Me a Coffee before you can delete the account. A canceled
  membership that is still paid until the end of its period stays with your email, so it comes back if you sign in
  again, and is deleted when that period ends. A membership that is over is deleted with the account." The page has
  no other languages. "Buy Me a Coffee keeps the records of your payments as the law asks of it." is unchanged.
- **The kept record:** the new `cloud.mjs` `sweepMembers()` runs a minute after the start and every 6 hours, while
  Buy Me a Coffee is on. It deletes a members/ record that is no longer running (`!running(m)`) and whose email no
  account holds (`allAccounts`, read once per sweep and only when such a record exists). It logs a count, never an
  email.
- **Test (failing first):** memberdelete.test.js, "C52":
  - a record kept at the deletion survives a sweep while its period runs;
  - once its `until` is past, the sweep deletes it;
  - a membership that is over but whose email has an account stays;
  - a running one stays;
  - no email in the log.
- **One more effect, for the owner:** the sweep also deletes the record of someone who joined on Buy Me a Coffee,
  never signed in here, and whose membership has ended. That fits "A membership that is over is deleted", but the
  admin page's Members tab no longer lists such past members.
- **Docs:** web/README.md, "Payments (Buy Me a Coffee)".
- **Checks:** npm test 422 pass, I18N_STRICT 0 fail, cloud-check all ok, all on the merged head e25ad92e.

### Reviewer verdict (2026-12-07 19:30 UTC): Fixed

Evidence:
- I read 052d40e, at head e25ad92e with main e466abc0 merged in.
- The privacy page:
  - privacy.html "Deleting your data" now says a renewing membership must be canceled first;
  - a canceled one still in its paid period stays with the email and is deleted when the period ends;
  - one that is over goes with the account.
  - That matches cloud.mjs deleteAccount, and the orchestrator gives it as the owner's wording.
- cloud.mjs sweepMembers():
  - It lists members/*.json and skips any record that is running(m).
  - For the rest it reads the accounts' emails once, lazily, keeps a record whose email has an account, and deletes
    the others, also from the memory cache.
  - It logs only the count, never an email.
  - It runs a minute after the start and every 6 hours, only where Buy Me a Coffee is configured. A failure only
    logs.
  - The page's "deleted when that period ends" therefore means within about 6 hours of the end, which is fair.
- Tests:
  - memberdelete.test.js "C52: … removed once its period is over and no account has that email" fails with
    e2c59e66's cloud.mjs (not ok 5) and passes on e25ad92e.
  - The test also checks that a running record and an ended record whose email has an account are kept, and that no
    email is logged.
  - web/ npm test: 422 pass, 0 fail.
- Notes, not findings:
  - The sweep also removes an ended record of someone who joined on Buy Me a Coffee and never made an account here.
    Nothing reads such a record but the admin page's list of memberships, which therefore shows fewer ended
    memberships than before. It is the privacy-friendly side.
  - A paused membership (`on` false) with no account is removed the same way. If it resumes, the webhook writes a new
    record (applyMembership from the event), as deleteAccount's removal of a record that is not running already led
    to before this branch.
