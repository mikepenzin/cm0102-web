# Review: claude/restore-once @ eec8b1a5

23 December 2026 (UTC), by the fourth reviewer. Against its base 7524670b; it merges with today's main (180824af) without a conflict. Server only, the Admin MCP, whose writing is off.

**Verdict:** ready to merge once C417 (P3, as on main) is answered. Both races are real, and both are closed for the tools the tests name.

**Read:** the diff; the whole path of an approval (admin-mcp.mjs: the compare, `lockTarget`, `claim`, the release); what each write tool compares (admin-actions.mjs, admin-content.mjs) and where it reads that.
- After the hold: a second approval of the same state finds the hold, or takes the next one after the first has ended and then compares again. I found no order of the two that lets both through. An approval refused there does not spend its preview and lets the hold go.
- `fresh`: a pass that is on its way is waited for, also when it fails, and the next one is asked after the call. Many such calls at once share that next pass, so no pile of reads.
- The other tools' second compare: reports and answers were read fresh already; the library, the backgrounds, the features' days, the draw and the backups are read from the store at each call. Nothing there comes from a minute's memory.
- The admin page's own reads are as before.

**Run here** (GitHub has no CI run for this head): npm test 1502 tests, 1495 pass, 0 fail, 7 skipped; admin-mcp-instances.test.js three more times alone, all pass; admin-mcp-check all ok; and the author's own "stopped at each request" test turned on link_member (C417). Not run: cloud-check, early-check (the author ran both).

**What can a player no longer see or do after it?** Nothing; no player's page uses this.

## C417: two different links for one account can still both be made

- Where: web/admin-actions.mjs, `link_member` `current`: it has `requested`, the membership asked for. `lockTarget` makes the hold from the tool and all of `current`, so two approvals that link two different memberships to one account take two different holds.
- Shown: everyOrder with link_member, account g:21, membership a against membership b (memberships and the link's write stood in for, the approval itself real): 200 and 200 at 10 stops, from the second compare on. The same membership twice: exactly one, at every stop.
- What it costs: both approvals say Completed, and the account has the later link only. It takes two approvals within moments of each other; the billing record is unchanged, and a new link repairs it.
- The same shape by reading, not run: `set_states` with two lists of reports that overlap, `draw_action` draw beside pause (only draw compares the participants), `background` upload twice to one set.
- docs/admin-mcp-progress.md names only "two different tools on one account" as left open, so a reader takes one tool as safe.
- Severity: P3. How sure: run for link_member.
- Fix: let a tool name its target for the hold (the account, the set, the draw), apart from what it compares. Or, while writing is off, say in the progress file that one tool with two different requests is open too.

### Fix agent answer

Given by message, recorded here by the reviewer: fixed in `claude/restore-once` b6f5830a. Each write tool names what it changes (`target`), and that is held, whatever the tool or the request: the account, the membership, the reports, the draw, the library, the backgrounds, the features' days.
One record a target, taken and let go with conditional writes. `linkMember` looks for another account's link with a list of its own. Tests that failed first: two memberships for one account, a gift beside a link, two lists of reports that share one.
Left open and written down: an operation longer than its five-minute hold; the admin page's own buttons take no hold.

### Review of b6f5830a

**Fixed**, and wider than asked: two different tools on one account are kept apart too. Read: the new `hold` (two targets are taken in one fixed order; a hold that cannot be taken lets the others go; a hold past its time cannot let go of another's), the target of each of the nine write tools, the corrected documents.
When a write's answer is lost, the target stays refused for at most five minutes: the safe side.

Run here at b6f5830a (GitHub has no CI run for it): npm test 1516 pass, 0 fail, 7 skipped; admin-mcp.test.js and admin-mcp-instances.test.js three more times, 51 pass each; admin-mcp-check all ok; cloud-check alone, all ok.
The author saw cloud-check fail once while three other checks ran, at a save kept from another device. Nothing of this branch is on that path; not seen here, and its cause is not known. Draw beside pause and two background uploads are covered by the targets' unit test, not by a run of both.

**Verdict:** b6f5830a is ready to merge (0 behind origin/main 180824af).
