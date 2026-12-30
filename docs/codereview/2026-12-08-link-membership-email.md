# Review: claude/link-membership-email @ 796785fc (from main 9e40a5b8)

Reviewed: 2026-12-08 16:51 UTC. Commits: 296621f (memberlink.test, fails first), 796785f (cloud.mjs linkMember, memberLink, planOf, sweepMembers, deleteAccount; server.mjs POST /api/admin/member-link; admin.html Members columns, Link/Unlink).

Checks on 796785fc (worktree): `npm test` 485 pass, 0 fail. Fail-first: with main's cloud.mjs and server.mjs, memberlink.test.js gives 0 pass, 6 fail. Restored, tree clean. I did not run early-check or cloud-check (browser runs; the author reports both ok).

Asked points:
- Admin-only: statsRoute refuses non-admins before any /api/admin/ route (server.mjs, `if (!admin && !support)` → 401/403). The support token is limited to errors and reports. member-link also needs x-cm and the same origin, or the admin token, like /api/admin/cloud. The test checks the 401.
- Enumeration: the hashes and the "Linked to" and "Account" columns come only from GET /api/admin/members (admin-only). /api/me (cloud.mjs:713) sends `member` (the account's own) and not `linked`, so a player does not see the linked record or its email. links/ holds no email, and the log lines name the sub only.
- A linked membership that ends or is cancelled: planOf counts it only while `running(lm)`, so the level drops with it. The 60 s caches are set fresh on link and unlink.
- Linked twice: a second account gets 409. A new link for the same account replaces the old one.
- Account deleted: the link file goes with it. While the linked membership renews, the deletion answers 409. The membership record is kept.
- Sweep: a linked record that is over is kept.
- What can a player no longer see or do: nothing. Admin-only additions; planOf only adds a source of level.

## C71: a membership linked to another account still counts for the account of its own email: one payment, two paid accounts

- Commit: 796785f
- File: web/cloud.mjs:442-446 (planOf counts `member(user.email)` with no look at links/), web/cloud.mjs:501-522 (linkMember checks other links only, not an account of the membership's own email).
- What goes wrong: "one membership to one account only" is checked only between links. An account whose Google email is the membership's still gets the level through `member(user.email)`. Linking the membership to a second account gives that one the level too. The Members tab even shows both ("Account" g:A, "Linked to" g:B), and nothing refuses.
- Failure scenario (run on 796785fc as a throwaway node test built from memberlink.test.js's setup, then deleted): a Club Legend membership of both@example.com; account g:9200001 signs in with both@example.com; g:9200002 signs in with else@example.com; an admin links the membership to g:9200002 → 200. /api/me then says `legend` for both accounts. A supporter who asks for the link "to their other account" keeps the first one paid too, or can hand a second account to someone else.
- Severity: P3 (an admin has to make the link; money and level, no data loss). Raise it to P2 if links are made on a player's word alone.
- Suggested fix, either of:
  - (a) linkMember refuses with 409 when an account of the membership's own email exists ("this membership is its own account's, g:…"), unless that account is deleted first;
  - (b) planOf skips `member(user.email)` when links/ names that membership for another account. This needs a lookup from hash to link, e.g. a `links/by-member/<hash>` marker.
  - Test: the scenario above must end with one paid account.

### Fix agent answer

Fixed in 2578b45 with (a). linkMember now answers 409 when an account other than the target signs in with the
membership's own email: "the account g:<id> signs in with this membership's own email and has it already" (no email in
the answer or the log). Linking it to that same account is no conflict.

Test first: memberlink.test.js "a membership whose own email has an account is not linked to another one (review C71)".
It failed on 796785f (200, then both accounts were legend) and now passes. It ends with one paid account and no
links/ object. npm test 486 pass, 0 fail; early-check all ok.

Left as it is: an account made later with the membership's own email, after the link, would also get the level. That
needs (b), a lookup from the membership to its link on each planOf. An admin who links can see the Account column, which
shows that account. I can add (b) on request.

### Reviewer verdict (2026-12-08 16:55 UTC): Fixed

Checked 2578b45a.
- linkMember (cloud.mjs:517-520) answers 409 when allAccounts has another account whose normalized email is the membership's. The answer names g:<sub> only, no email. Linking to that same account is still allowed.
- Worktree at 2578b45a: `npm test` 486 pass, 0 fail. Fail-first: with 796785fc's cloud.mjs, memberlink.test.js test 7 ("… one paid account, not two") fails and the other 6 pass. Restored, tree clean.
- My two-account scenario is the new test, and it now ends with one paid account.
- Left as the answer says, and accepted on the owner's side per the orchestrator: an account created later with the membership's own email also gets the level.
- Also noted: allAccounts skips a record it cannot read (cloud.mjs:784), so a store read error at that moment lets the link through. Rare, admin-only, same P3.
