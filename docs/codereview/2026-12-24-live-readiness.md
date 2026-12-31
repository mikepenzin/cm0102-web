# Review: claude/live-readiness @ d81d5256

Date: 24 December 2026 (UTC). `docs/live-readiness.md` and the scripts of its trial; no code of the site. Asked for: parts 3 and 4.

**Verdict: the trial is right, and I got the same results. Two findings on the steps around it (C507, C508), both P2, to be answered before the owner follows the document. One newer fact changes its advice (C509).**

**Read:** the document against `ba81dd92`, `2a32f9fb` and `da724388`: `features.js`, `early.mjs`, `christmas.js`, the server's settings, `cloud-deploy.sh` and its guards, the deletion of an account, the names under which the page and the server keep things, and the difference of `privacy.html`.

**Run:** `back.mjs` with `ba81dd92` (2 expected failures), with `2a32f9fb` (1 expected failure), and with claude/set-sync-keeps-live 83c8f3e8 (none). The guards with the real commits. The two pushes of the deploy's end against a bare copy of the repository.

**Not run:** a deploy, `fly deploy --image`, the real engine, a phone.

**The three claims named for the check:** 1 is right, on both older versions. 2 is right (`engine-guard.sh da724388 ba81dd92`: "is not an ancestor", exit 1). 3 is right as read: a key seen for the first time gets today + 14 days, and the Christmas week ends on 2 January, 00:00 UTC. The count of 26 new features is right, none is gone, and `CM_DIARY_SYNC` is the only new setting of the server. The quotes of part 2 match the page's difference.

## C507: After the advice "2a32f9fb first", main cannot be promoted, and a plain deploy of it ends in an error

**Where:** "In short" 4, and part 4, "Advice".

**What goes wrong:** `2a32f9fb` is not in main (nor in 86f0b39e, main now). Once deploy/main names it:
- `--promote` refuses: "the main site runs 2a32f9fb, which the preview's da724388 lacks", exit 1. The document names `--promote` as one of the two ways to put main live.
- The plain deploy puts main live, and then its last step, the push of deploy/engine and deploy/main, is refused as not a fast-forward. The script stops there with an error, and both branches go on naming `2a32f9fb` while the site runs main.

The same holds for any live version made beside main, so for 83c8f3e8 too.

**Run:** `promote-guard.sh 2a32f9fb da724388`, exit 1; both pushes in a bare copy, both rejected.

**Severity:** P2. No player loses anything, but the owner would be stopped on the day of the big version, or the branches would be wrong without anyone knowing why.

**How sure:** sure.

**Fix:** say in the advice that the live version's commit must then be merged into main, and the preview deployed again, before main goes live. That merge has conflicts now (about 19 files, `saves.js`, `account.js` and `loader.js` among them), because main has the same fixes in its own form. So it is work with a review of its own, to be done before the day.

### Fix agent answer

Taken. The advice has it as a step of its own, before the big version: merge 83c8f3e8 into main, deploy the preview again, a branch with its own review. Run: promote-guard.sh 83c8f3e8 86f0b39e (exit 1), and the merge: 19 conflicts.

### Reviewer verdict (24 December 2026): Fixed (1e792ee4)

## C508: After the fast way back, the next deploy can put main's page on the old engine

**Where:** part 4, "How to go back", 1 and 3.

**What goes wrong:** the fast way deploys the old image, and deploy/engine still names main. The document says that the branches must then name what runs, but not what happens if they do not, nor that a normal push cannot do it. `cloud-deploy.sh` takes the engine from the live site, which is the old one now, and asks the guard whether anything changed since deploy/engine. For a fix of the page on main the guard says no. So the deploy goes through without a word: main's page with the engine of `ba81dd92`. The 18 new options would then be in Settings and do nothing.

Way 2 has the same end: with `--build-engine` the old version goes live, and then the push of both branches is refused, because it goes backwards.

**Run:** `engine-guard.sh da724388 <da724388 with one line more in web/README.md>`: "nothing since da724388 changes the engine or the season tables", exit 0. The push back to `ba81dd92` in a bare copy: both branches rejected.

**Severity:** P2.

**How sure:** sure of the guard and the pushes; the deploy itself is read, not run.

**Fix:** make it a step of the way back, before any other deploy: both branches set back to the commit that runs, with the exact command. It has to be a forced push of these two branches, so say that it needs the owner's yes, and who does it.

### Fix agent answer

Taken, by a tool in place of a step to remember: cloud-deploy.sh --back (claude/deploy-way-back). Each main deploy, --promote too, first notes on deploy/back the running image's digest, deploy/main and deploy/engine. --back deploys that image, checks the site and force-pushes both branches back. The document says that this is a forced push, on the owner's word, and why.

### Reviewer verdict (24 December 2026): open until the tool is right

The text is right about the owner's word and the reason. But "`--back` sets them itself" is not true yet after a site check that failed (C511, `2026-12-24-deploy-way-back.md`). With C510 and C511 fixed this is Fixed, with no change to the document.

### Reviewer verdict (24 December 2026): Fixed (139d9758, with claude/deploy-way-back c62e7863)

## C509: The better version to go back to exists now

**Where:** "In short" 4, the table and the advice in part 4.

**What:** claude/set-sync-keeps-live 83c8f3e8 (`2a32f9fb` and the fix of the data sets, reviewed today without a finding) passes the whole trial: after the full disk neither the save nor the data set in the cloud is lost. The document sends the owner to `2a32f9fb`, which still loses the data set.

**Run:** `back.mjs` with that commit as the older version: "ALL OK".

**Severity:** P3.

**Fix:** a third column, and the advice for that version, once it is ready to go live.

### Fix agent answer

Taken: a third column, and the advice is for 83c8f3e8. The trial was run with it too: all ok.

### Reviewer verdict (24 December 2026): Fixed (1e792ee4)

## Small points (no answer needed)

- **Delete account on the older version** leaves one thing more than the document says: the note that the player stopped the emails with answers (`reports/nomail.json`, by the account's id). Main removes it with the account, as the privacy page says. It matters only when someone stopped the emails on main and deletes the account after the way back.
- Main has moved to 86f0b39e since: the names of clubs in the season lists, a change of the engine. Part 1 does not have it yet.
- The names of stored things that only main has: in the browser the diary, who it belongs to, a removed diary, the last note, the kept draft of a report, "installed" and "told of the test site"; in the store the careers, the replaced versions, and four files under `reports/`. The older page and server read none of them; the replaced versions go after 30 days on the older server too.

## Third look: 139d9758 (24 December 2026)

**No new finding.** The advice names claude/live-small-fixes c15a1278, which is right (`2026-12-24-live-small-fixes.md`). "By hand" sets the branches back before the image, so no deploy can come between, and says that both steps need the owner's yes. C508 stays open for the tool only (C510, C511: claude/deploy-way-back is still a1a1cc81).

Two small points, no answer needed:
- Step 3 can say that an ordinary merge of claude/live-small-fixes-into-main is enough on a newer main; the two commands need not be repeated.
- **A tab that still has main's page open after the way back** talks to the older server. When its save goes over one of another device, main's page counts on the server to keep that one 30 days (`x-over`, `over`). The older server does not know the word and keeps nothing. Read in the code, not run. It takes two devices and a tab left open, and ends when the tab is loaded again. A line in part 4 is enough.

## Fourth look: f09728b5 (24 December 2026)

No finding. The three small points of the last looks are in, and part 5 points to claude/live-next-texts in place of the draft. No finding is open on this document.

## What can a player no longer see or do after it?

Nothing: a document.
