# Review: claude/tester-role @ 2a4039f2 (testers left out of the monthly draw)

27 December 2026, by the second reviewer. One commit on main 0a6dff2b. The role itself: 2026-12-26-tester-role.md.

**Verdict: ready to merge, no findings.** CI green on the head (14 of 14).

**Read:** the whole difference; draw.mjs's draw, news, reminder and state; drawui.js's card and Account; cloud.mjs's planOf and
setTester; the draw rules whole; every line on the draw or on tests in the privacy page and the terms.

## Small points (no answer needed)

- A tester who joined before still reads "You're in the monthly draw: drawn on …" in Account, though they are not drawn (the
  author says so too). It is the same today for a player who pays for Club Legend. The entry is real and counts again
  later, and Leave the draw is there, so nothing is lost; a line saying they sit out would be truer, for both.
- The rules now say the day 30 December 2026. If the version goes out on another day, that date changes with it.
- The draw of 1 January is held by whatever the main site runs then. The present live version knows no testers, and its
  rules do not name them: the two agree there also.
- The two sentences are recorded in the branch as approved by the owner on 27 December. This reviewer has not seen that yes.

## Other legal sentences

None found that has to change. The terms do not mention the draw. The privacy sentence is true: the record holds the role,
its first day and "the admin page", no email, and it goes when the account is deleted (run). The rules' sentence on an
account deleted, the 12 months and the prize stay true for a tester.

## What can a player no longer see or do after it?

A tester is no longer invited to the draw, drawn, or sent its news. Players who are not testers: nothing changes.

## Run here

- Unit tests: 106 (tester, draw, seo, admin-mcp). With the switch turned off, the two new tests fail, as they should.
- draw-check 27 ok, tester-check 16 ok.
- Five cases of my own on the real account code and a stand-in store, all right:
  - the role cannot be read on the day of the draw: no draw, no email; an hour later it is drawn without the tester;
  - the role is given by another machine just before, with the account still in this one's memory: not drawn;
  - only testers in the draw: no winner, no email, recorded once;
  - a winner made a tester afterwards keeps the prize and gets the email about its end;
  - the account deleted: the role's record goes with it.
- Not run: the full npm test and the full main site check (the author's and CI's).
