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
