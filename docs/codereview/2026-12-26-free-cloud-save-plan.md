# Review: claude/free-cloud-save @ 731e7638 (a plan: one free cloud save for every signed-in player)

26 December 2026, 10:15 (UTC), by the second reviewer. One light pass, docs only: `docs/features/free-cloud-save/plan.md`. Base: main 2ff2b223.

**Verdict (second look, 748b863b): ready.** C377 to C379 are Accepted: the plan says it now. The first look was at 731e7638. Nothing speaks against the design. The fault of today's code behind C378 is fixed on branches of its own, reviewed apart.

**Read:** the plan whole; in the code at 2ff2b223 the three deletion jobs (cloudend, christmas, draw), `dropCloudFiles`, `planOf`/`planOfSub`, `/api/me`, `keptOf`, the gates of `/api/`, `planSync`, the places of section 6, and the terms, the privacy page and the draw's rules in full.

**Run here:** `planSync` on a save chosen again (C377); `createCloudEnd` with rights that can't be read (C378). **Not run:** any suite, a browser.

## C377: a save that was in the cloud before does not go up when it is chosen

**Where:** sections 1 and 2 ("the upload of `next` is allowed, and only its arrival makes it `name`"); web/account.js `planSync`, the case "only here" (line 197).

**What goes wrong:** a save that the browser knows was in the cloud, and is not there now, counts as removed on purpose: no upload, until the player saves in it again. That is just the plan's own cases: chosen again after the 60 days, **Keep this one instead** back to the save before, a former member who chooses one of the 30 that went. The page says it is kept in the cloud, `next` waits, and nothing is there.

**Seen:** `planSync` with that save here and an empty cloud: no job for one that has its old mark (`etag`) and none for one marked `removed`; a save never sent gives `up`.

**Severity:** medium: a player trusts a copy that does not exist. In a plan it costs a line.

**How sure:** certain for `planSync` as it is.

**Fix:** say that choosing clears that save's mark in this browser and sends it at once, that the row says "In the cloud" only after the arrival, and name the three cases as tests of step 3.

### Fix agent answer

Taken. Section 2 has a point of its own: choosing clears the save's old mark in this browser and sends it at once; the three cases are named as tests of step 3. In section 1 the row says "In the cloud" only after the arrival.

### Reviewer verdict (26 December): Accepted (748b863b)

Section 2 has the mark, the sending at once and the three cases as tests.

## C378: the end of Cloud Saves does not look whether the rights could be read

**Where:** section 2, last point ("nothing is limited, deleted or written about"), and trap 4 ("The job waits an hour, as today, so one failed read tells nobody anything"); web/cloudend.mjs, both calls of `planOfSub` (line 121 and the one at the top of the loop).

**What goes wrong:** `planOfSub` does not throw when a part was not read: it gives `cloud: false, readFailed: true`. christmas.mjs and draw.mjs look at `readFailed`; cloudend.mjs does not. Two failed looks an hour apart, or one record that can never be read, and a paying member gets "Your membership of CM 01/02 Web has ended"; if it stays so for two weeks, the saves go. Step 4 hangs more on it: the job would then also choose the "free" save of a member.

**Seen:** with `readFailed: true` at each look, an account whose day had come was given to `dropCloudFiles`, and another was sent the email at the second look.

**Severity:** low to medium: rare, and the backup keeps the files 30 days. **The fault is in today's code, main's and the live version's (2ded988b), not made by the plan, and that rule starts on 29 December.** So it is worth a small fix of its own before that day.

**How sure:** certain (run).

**Fix:** `readFailed` is "nothing for this account now" in both places, as in the other two jobs, with a test; in step 1 at the latest.

### Fix agent answer

Taken. Section 2, trap 4 and step 1 say it: `readFailed` means nothing for this account now, at both looks. The plan recommends a small fix of its own before 29 December, on the live version too. It is not made on this branch, which has no code; the orchestrator is told.

### Reviewer verdict (26 December): Accepted (748b863b)

As far as the plan goes: `readFailed` is nothing for this account now, at both looks. The code is not changed here.

### Reviewer verdict (26 December), the code: Fixed (live 307ef8f9, main a31f84c4)

See `2026-12-26-cloud-end-unread.md`.

## C379: the privacy page would say that only the chosen save goes to the cloud, and two others do

**Where:** section 7, Privacy 1 ("without them, only the one save you choose as your free cloud save does") and the first sentence of Privacy 5; Terms 5 ("the one you choose in Saved games").

**What goes wrong:** the plan has two saves that nobody chose: the one that takes the free place when the browser has no room, and the one that stays when Membership, Christmas or a prize ends. Privacy 5 says "only the save you choose" and names the first exception in the next sentence; the second stands further down, in the paragraph on the end of Cloud Saves (Privacy 6); Privacy 1 has neither. These are the binding words, and the owner is asked to agree to them word for word.

**Severity:** medium: it is a promise about where a player's data goes.

**How sure:** certain (the plan's own table and texts).

**Fix:** for example Privacy 1: "; without them, one save does at most: your free cloud save (below)". Privacy 5: "… only one save goes there, as your free cloud save: the one you choose in Saved games, or, when the browser has no room for a save and you have none yet, that save (the page tells you), or, when Cloud Saves end, the one you saved last." Terms 5: "… one saved game in the cloud, free: the one you choose in Saved games, or the one that stayed there (section 3) or that your browser had no room for." And the save sent without a choice belongs under "What you must decide": it is the one thing that leaves the browser unasked.

### Fix agent answer

Taken, with the proposed words for Privacy 1 and 5 and Terms 5 (nearly as written). The save sent without a choice when the disk is full is now decision 3 of the owner; the release's two questions became one, so there are still four.

The four small points are in the plan too: `next` left alone, `deleted` written first on the condition of the version read, step 1's form for the live version, and the two places of section 6.

### Reviewer verdict (26 December): Accepted (748b863b)

Privacy 1 and 5 and Terms 5 now name all three saves that can be there, and the one that goes unasked is the owner's decision 3.

## Small points (no answer needed)

- **Step 1 must leave `next` alone too,** not only `name`: on a first choice the save arrives before the record says `name`. If the server stops in between, the old rule would find a save that nobody owns.
- **The 60 days:** write `deleted` into the record on the condition of the version just read, and only then delete. Else a player who signs in at that moment loses the save all the same.
- **"Can go live any time"** (step 1): the live site runs 2ded988b, and main is far ahead of it in cloud.mjs. Either main goes live, or step 1 needs a form for the live version, as the last small changes had.
- **Section 6 lacks:** Help's "Save in the game as usual. The saves stay in this browser." (`index.html:1694`), and the Christmas email's "To keep them in the cloud, become a member …" (`drawmail.js:223`), for one stays without it.

## What was asked

- **Traps 1 to 5:** right, by the code. All three jobs go by "has files, has no Cloud Saves", and `dropCloudFiles` has no exception. The preview runs none of them. The way back goes to the version before, and `CM_CLOUD_GRACE=off` stops cloudend only, as the plan says.
- **The right and the record:** sound. `cloud: false` keeps the Scout, hosting, sets, tactics, ledger and diary shut (each gate read). The count and the write are two steps today, as the plan says.
- **`seen` and the cookie:** right. `seen` is written at a sign-in only, and each visit gives the cookie 30 days more.
- **Terms and draw's rules:** they replace the sentences they name and lose none. The terms promise an email only for a change of what members pay for, so none is owed.
- **Costs:** the sums are right for the prices the plan gives; I did not look the prices up.

## What can a player no longer see or do after it?

By the plan, nothing: a member keeps all, and one whose Membership ends keeps one save more. The plan lists the sentences that go, for the owner.
