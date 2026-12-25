# Review: claude/release-days @ 510fec92

25 December 2026 (UTC), by the second reviewer. One commit on origin/main 1bec2f7a: the preview's Admin, Early access, lists each feature as it stands on the main site. (claude/release-days before it: 2026-12-24-release-days.md.)

**Verdict (fourth look, 526d1101): ready to merge once CI on this head is green.** C366 and C367 are Fixed. Since e4d71c65 only words: the box and the line now say that Club Legends do not have it first, and live-readiness.md says to ask the owner about passed days before the big version goes live. adminearly-check (157) all ok; no CI had begun on this head at 14:36 UTC.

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
(red before). While the main site has no record the text is another one, about planning days, which the same branch adds (89cfe636). (Copied by the reviewer from the branch.)

### Reviewer verdict (25 December): Fixed (9b93dd52)

## Small points (no answer needed)

- A new feature with a day in the older file (somebody saved it on the preview's page before) stands under Club Legends now with the mark. That is right: the first run of the main site releases it. It is worth a look at that group before the deploy.

## What can a player no longer see or do after it?

Nothing: only the admin page of the preview reads what changed. The main site's admin page keeps its words and its buttons.

## The old code beside the new

Nothing new is written to the store.

## Second look, @ 9b93dd52: days planned on the preview

89cfe636 lets the preview's admin page plan days for the features the main site does not have yet, in `early/release.json` as `{ planned }`; the main site's first run puts them into its record. Reviewed as a release gate.

**Read:** the diff of early.mjs, admin-early.js, server.mjs, the README, the skill and live-readiness.md; the admin gate in front of the route; early.mjs of the live build (e0314aab).

**Run here:** early.test.js (39), features.test.js (7), release.test.js (6) pass; adminearly-check (154), early-check (147), previewplayers-check (31): all ok; the pictures of the plans and the wave, laptop and phone. Own scenes, with the real early.mjs of each build on one stand-in store:

- **The live build beside a plan** (e0314aab): all 28 planned; its days, its early list and its opened list are the same as without a plan, on 25 December, 5 January and 20 February. Its own saves leave the plan as it was.
- **The first run of the new version:** on 5 January the 28 are with Club Legends as planned, the 41 keep the days the live build last had, and so they do after a way back to the live build.
- **Two saves at once:** 400 rounds of four previews saving overlapping waves: 800 saved, 800 refused with 409, none lost and none written by half. 400 rounds more with two main servers starting in the middle: 143 saved, none lost; a refused one is never there.
- **Refused, nothing written:** one of the 41, an unknown key, a day that does not exist, an empty wave, days other than the ones seen. A damaged file: the preview's page answers 503, the main site keeps the 28 hidden.
- **Who can write:** the route is behind the admin gate as before; the support token does not reach it.
- **A build with the record and without the plans** (main 1bec2f7a) over a plan: as the author says, all 41 open to everyone, the 28 hidden. See the first small point.

**Not run:** the real store and its conditional writes, the real preview, a real phone. CI on this head was still running at 14:30 UTC (5 of 12 jobs green, none red).

## C367: a plan whose day for everyone has passed opens to everyone at once, and the page does not say so

**Where:** web/admin-early.js: the tag "comes with the new version", the line "With the new version, for their day is here" (`schedule().with`), and the box's sentence.

**What goes wrong:** nobody knows yet on which day the big version goes to the main site. Plan 2 January for Club Legends and 16 January for everyone, and let the version go live on 20 January: the feature is open to every player from the first minute, and Club Legends never have it first. The page says the same words for that as for a feature that comes to Club Legends alone, and the day for everyone is no longer under "What comes when", since it is past.

**Seen:** the page on 20 January with two plans, one with everyone's day passed and one with it ahead: the same tag and the same line for both. At the store: of 28 planned for 2 January, the 14 with 16 January for everyone are open to all at the first run, the 14 with no day for everyone are with Club Legends.

**Severity:** low. The days are kept exactly as they were saved, and both can be read in the row. But the rule is that every new feature is Club Legends' first, and this is the page the owner is told to look at just before the deploy.

**How sure:** sure of what happens. Whether the days should move with the deploy instead is the owner's question; words are enough for this finding.

**Fix:** split the line in two, such as "With the new version, to Club Legends:" and "With the new version, to everyone at once:", and the tag the same way.

### Fix agent answer

Right, and fixed in the commit that adds this answer, with your two lines: "With the new version, to Club Legends:" and "With the new version, to everyone at once:". The
row's tag says "comes to Club Legends with the new version" or "comes to everyone with the new version", and the box at the top says when the second happens. Held by a unit
test (red before) and by `adminearly-check`, on the page at three sizes. (Copied by the reviewer from the branch.)

### Reviewer verdict (25 December): Fixed (e4d71c65)

The scene of 20 January again: the two plans have their own line and their own tag. Since 9b93dd52 only the words of admin-early.js and tests changed; early.mjs and server.mjs are the same. early.test.js (39) and adminearly-check (157): all ok. CI on this head was still running at 14:33 UTC.

## Small points of the second look (no answer needed)

- This branch must be in main before anybody plans a day on the preview, and before anything built from main goes to the main site: 1bec2f7a over a plan opens the 41 to everyone. A fix built from the live version (e0314aab) is safe.
- A planned feature that the version going live does not have is dropped at the first run and stays unreleased: the safe side.

## What can a player no longer see or do after the second part?

Nothing. A plan shows to no player of either site until the new version is on the main site.
