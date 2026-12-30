# Review (UNFINISHED, on hold): claude/no-early-seasons-live @ 58cf8f22 and claude/no-early-seasons @ f46b5ac8

27 December 2026, by the second reviewer. Stopped the same day: on hold by the owner's decision (the orchestrator), and
the branches may never be merged. What was found is kept here in case they are taken up again.

**Verdict: none given.** If it is taken up again, C390 comes first.

**Read:** the code difference of both branches, all ten changed lines in each of the nine languages, terms and pricing. Not
read closely: the changed tests, web/README.md.

## C390: subscribers are to be told by email before this change, and nothing says so

**Where:** web/terms.html line 92, with the change of the Club Legend level in terms.html, pricing.html and the page.

**What goes wrong:** the terms promise to "tell subscribers by email before a change that affects what they pay for". Early
access to new seasons is part of what a Club Legend pays for, monthly or for a year ahead. The branch takes it away and
sets a new date on the terms, but neither it nor its handoff has the email. Deployed as it is, it breaks that promise.

**Seen:** read. The Buy Me a Coffee page is outside the repository; docs/superpowers/specs/2026-11-23-early-access-design.md
says its Club Legend level promises "Early access to new seasons and features". If it still does, it would then be wrong too.

**Severity:** high (payment). **How sure:** certain of the terms' words; the Buy Me a Coffee page was not looked at.

**Fix:** the owner's: an email to subscribers first, the level's text on Buy Me a Coffee changed, then the deploy.

## Small points (no answer needed)

- Live branch only: the admin assistant's tools (admin-content.mjs, admin-tools.mjs) still offer a day for a database. The
  server answers 200 and keeps no day (run), so the tool would say it is done. The endpoint answers 404 on the live
  site, so nobody meets it there; the main branch removes it.
- Both versions on one store (run): a day set by the old server locks the database there and not on the new one; the new
  one's next write of the list drops the day for both. No database on the live site had a day on 27 December (26 listed),
  so no player would have seen a database open or close that day.

## What can a player no longer see or do after it?

A Club Legend gets no new database before the others, and an admin cannot hold one back. Both are the change itself.

## Run here

- Live branch: unit tests 121 (admin-mcp, library, early, draw, levels, seo, stage); early-check, i18n-check, draw-check,
  cloud-check: all ok.
- Main branch: unit tests 179; early-check, adminearly-check, i18n-check, admin-mcp-check: all ok.
- Not run: mainsite-check (the author's is not confirmed either), the page in each language. CI was not finished.
