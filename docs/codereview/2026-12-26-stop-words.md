# Texts that name memory as the cause of a stop: claude/error-reports-sweep @ 6ba6b3d7

26 December 2026 (UTC). Base: main 2ff2b223. A light review: texts, comments and one log line; when each shows is unchanged.

**Verdict: ready at 67580f27** (C578 and C579 fixed; its last commit is main's half of C581, see 2026-12-26-two-live-fixes.md), once CI's workflow Web is green on that head (queued as this was written).

- Read: the whole diff, all nine languages; where the texts are shown (`web/loader.js` start, `web/account.js`, `web/admin.html`), `web/lastvisit.js`.
- Searched: the old sentences are in no code, check or language table any more; nothing sorts or counts by the changed log lines.
- Run: breadcrumb, lastvisit and i18n unit tests, 110 of 110; `lastclose-check.mjs` all ok. Not run: the whole suites (the author's run and CI have them), the pages on screen.

## C578: "Your phone closed the game … to free memory" says what the page cannot know

(Found by the owner's outside reviewer.)

**Where:** `web/loader.js` start, for `closedInBackground` (an Android visit that was in the background when last alive). **Severity:** P3.

### Reviewer verdict (26 December 2026, 6ba6b3d7): **Fixed.**

The line now says only that the game stopped while in the background, in ten languages, and the log says that why is not known. The iPhone's
log line and the Admin row name no cause either.

## C579: Account still says that bringing the save here closed the tab, also when the player closed it

**Where:** `web/account.js:1044-1045`, "the last try to bring it here closed the tab", both forms; this branch cuts only the end of that sentence.

**What goes wrong:** `web/lastvisit.js:119` returns the stop with its `cloudFile` for a visit that was closed in the ordinary way too
(`how === 'closed'`), and `web/loader.js:3605` then leaves the save in the cloud "however the tab ended". A player who closes the tab
themselves while a save is coming reads at the next visit that the save closed it. It may keep them from pressing "Get it here".

**Severity:** P3. The sentence is older than this branch, but it is the same kind of claim and the branch rewrites it in every language.
**How sure:** from the code; not run on screen.

**Fix:** say what is known, for example "the tab closed the last time it was on its way here".

### Fix agent answer

Taken: the code is as you read it. Account now says "the tab closed the last time it was on its way here" (one save) and "the last time they
were on their way here" (more). The question under "Get it here" made the same claim ("The last try closed the tab") and now says "The tab
closed during the last try". All ten languages; the German sentences named no cause already, so only their keys changed. Not looked at on screen.

### Reviewer verdict (26 December 2026, 4645269a): **Fixed.**

Read: the commit, both sentences and the question under "Get it here", in all nine languages; no text for players says any more that the save
closed the tab. The unit tests of i18n and account: 16 of 16. Not run on screen here either.

## What can a player no longer see or do after it?

They no longer read memory as the cause, in the start box and in Account. The advice to save often, and "Get it here", stay.
