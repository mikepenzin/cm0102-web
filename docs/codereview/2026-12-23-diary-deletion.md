# Review: claude/diary-deletion @ f8b2e36b

23 December 2026 (UTC). The Career diary's S0: its careers in the cloud are deleted, backed up, restored, counted, named in the
emails and downloaded; C236 (a second end of Cloud Saves) and C237 (a career that goes up while the account is deleted). Against origin/main.

**Verdict:** ready to merge. No finding. **One condition for later: the live site must run this before the preview keeps its first career** (below).

**Read:** the whole diff but the language tables, where I read Spanish and German and counted all nine; `deleteAccount`, `dropCloudFiles`, `restoreBackup`; `tick` in cloudend.mjs.

**Run:** careerfiles, cloudend, serverfiles, christmas, draw and memberdelete tests (80, pass); cloud-check.mjs whole (149 ok, exit 0); a script that stops
the store at every single request, once: 264 runs over the first look, the email, the deletion, Cloud Saves again and the second end.

**Not run:** the full `npm test`, a real store. GitHub shows no check run for the head.

## What was asked

- **Too much or too early:** in none of the 264 runs. No file went before 14 days after the email, every file (a removed career too) was in the
  backup before it was deleted, and after a stop in the middle the next hour finished it. Cloud Saves on again: nothing goes.
- **A second end (C236):** told again, and two weeks again, in all 264.
- **An email twice or not at all:** twice only when the store fails between the accepted email and the note of it (2 of the 264). Main does the same today. Never not at all.
- **A prize:** its own two weeks stay; once `deleted` is set, the rule for every account takes over. Before, that account was left out for good.
- **C237:** the step `careers` runs after the account's record is gone, and again before a new sign-in makes the account. Whether a write can still come
  after that is up to the routes that write careers: I look at that with claude/diary-sync.
- **Both servers on one store:** only the main site runs the hourly rules. Two deletions at once delete what may be gone already.

## The live site's present code beside it

The live code knows nothing of `careers/`. While the preview keeps careers and the live site doesn't have this branch:
- Delete Account **on the live site** leaves the careers in the store: names, clubs and notes of someone who asked for deletion.
- Its start drops a left note `careers` (docs/codereview/2026-12-23-preview-deletion.md), so a cleanup that failed on the preview can be lost.
- When Cloud Saves end, the email doesn't name the careers and they aren't deleted.

So "everything on the preview only" and `CM_DIARY_SYNC=on` don't go together. Leave the switch off on the preview until this branch is live, or put this one live alone (without careers in the store it changes nothing but C236).

## Small points (no answer needed)

1. An account without Cloud Saves costs one more list request an hour, and `/api/me` reads each of its careers once a minute at most.
2. The merge with claude/preview-deletion: `careers` needs no store fallback in `deletionSteps`, as the preview has `cloud`.

## What can a player no longer see or do after it?

Nothing. Without careers, every email and Account's answer are word for word as before (its tests compare them).
