# Review: d1e04226 (a server without the webhook's secret reads the memberships in its store)

26 December 2026, 10:32 (UTC), by the second reviewer. One commit on main 2ff2b223; it is merged into claude/free-cloud-save, head a68ee279, with the fix of C378 (a31f84c4) and the plan, both reviewed before.

**Verdict: READY, no finding,** and so is the whole branch at a68ee279, once CI is green on it (run 51934945023, queued as this was written). Wanted on the preview before 2 January, when the Christmas level ends.

**Read:** the change, every other use of `coffee` in cloud.mjs and server.mjs, `planOf`, `linkMember`, the deletion of an account, the lines of the page that show a membership, the preview's part of web/deploy/README.md.

**Run here:** on a68ee279 the tests coffee, cloudend, memberdelete, cloud, preview, christmas and draw: 152 pass, none fails. The new tests with main's cloud.mjs: the paying member's and the own copy's fail, as the author says.

**Not run:** the real preview with its real settings, a browser, the whole suites (the author's).

## What was asked

- **An admin links a membership there:** right. It is the main site's own record (`links/`), read there within a minute, with the same two refusals (linked elsewhere, or the email's own account). It was the answer "no such membership" that was wrong.
- **Delete account there:** the removal of an ended membership is as it was. One thing is new and better, by the code: a membership that renews and is linked from another email now stops the deletion there, as on the main site. Before, the account went and the payments went on.
- **The main site:** nothing changes: with the webhook set, `levels` are the same names from the same setting.
- **Selling:** `offer`, the webhook and the sweep still ask for `coffee`.

## Small points (no answer needed)

- It mends more than the date in the title: today a paying Club Legend without the Christmas level is Free on the preview, so a preview for Club Legends would have shut them out.
- `CM_LEVELS` must be the same on both sites. If the preview's names differ, a paying member counts as Supporter there; Admin's Members says "not in CM_LEVELS". Worth one look at that list on the preview after the deploy.
- On the preview a member sees "paid until" in Account without the button "Your membership" (there is no page to send them to). Right as it is.

## What can a player no longer see or do after it?

Nothing. A paying member gets on the preview what they have on the main site.
