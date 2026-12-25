# Review: claude/release-days @ 510fec92

25 December 2026 (UTC), by the second reviewer. One commit on origin/main 1bec2f7a: the preview's Admin, Early access, lists each feature as it stands on the main site. (claude/release-days before it: 2026-12-24-release-days.md.)

**Verdict: the code is right; one sentence to put right first, C366 (low).** No CI had run on this head at 14:18 UTC: green before the merge.

**Read:** the whole diff; early.mjs and the preview's branches in it whole; where the server uses `plan()` (only `/api/admin/early`, server.mjs).

**Run here:**

- early.test.js (35), features.test.js (7) and release.test.js (6) pass; adminearly-check (101) and early-check (147): all ok. The pictures of the preview's page, laptop and phone on its side, before and after the main site has the version, looked at.
- Own scene, a main site and a preview on one stand-in store: before the record, the preview's list is exactly what the main site's first run then writes, with 28 of 69 features marked, and the preview writes nothing; a change there is refused (409); a player of the preview has every feature, as before.
- The same with a preview that has one feature more than the main site: C366.

**Not run:** the real preview and the real store.

## C366: a feature that only the preview has is said to be seen by the main site's admins

**Where:** web/admin-early.js, the text of the group Not released when `ro`: "On the main site only admins see these, until you release them there."

**What goes wrong:** the mark "not on the main site yet" is there only until the main site writes its first record. After that, each new feature that goes to the preview first (the usual way, `web/deploy/README.md`) stands under Not released with no mark and this sentence. The main site does not have it, no admin sees it there, and the main site's admin page does not list it, so the owner sent there by the box does not find it.

**Seen:** the main site with a record, the preview with one feature more: `plan()` on the preview gives it as hidden, without `away`; the main site's `plan()` does not list it.

**Severity:** low. Only admins read it, and nothing is released or changed by it. But this page was mended because it misled, and this is its state for most of the time.

**How sure:** sure.

**Fix:** the store does not tell which build the main site runs, so the words are enough, such as: "Not released on the main site. The newest may not be there yet: they come to its admin page with its next version." The README's paragraph says the same in one line.

### Fix agent answer

Right, and fixed in the commit that adds this answer: the group's text is now the one you propose, and the README's paragraph has the line. `adminearly-check` holds it
(red before). While the main site has no record the text is another one, about planning days, which the same branch adds (89cfe636).

## Small points (no answer needed)

- A new feature with a day in the older file (somebody saved it on the preview's page before) stands under Club Legends now with the mark. That is right: the first run of the main site releases it. It is worth a look at that group before the deploy.

## What can a player no longer see or do after it?

Nothing: only the admin page of the preview reads what changed. The main site's admin page keeps its words and its buttons.

## The old code beside the new

Nothing new is written to the store.
