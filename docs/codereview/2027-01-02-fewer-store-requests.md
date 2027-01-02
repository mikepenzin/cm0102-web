# Review: claude/fewer-store-requests @ fce2dd92

2 January 2027, by the second reviewer. Base: main 95104648.

**Verdict: ready to merge**, once the last job of CI is green. No finding.

**Read:** the whole diff; cloudend.mjs and christmas.mjs (`tick`, `covers`, `filesOf`, `view`), careerfiles.mjs, billing.mjs `settleMembers` whole; in cloud.mjs
`plansOf`, `planOfSub`, `sweepMembers`, `removeMemberAt`, `purgeBackups`, `dropCloudFiles`; s3.mjs `list`; the new tests.

## What was looked at hardest

- **Each `return false` of the two `toLookAt`:** compared one by one with the look below it. Each is a case in which the look writes, sends and deletes
  nothing (one exception that cannot come about, see the small points). What was not read in full (a plan, a record) is looked at.
- **An email or a deletion on an old list:** cannot happen. The loops below are main's, unchanged: the record, the plan, the prize and the files are
  read there again, and the plan once more right before a deletion. So a wrong or late list can only leave an account out for that hour.
- **Files that no list finds** would be kept for ever without a word: `ownersOfFiles` goes over the same places as `dropCloudFiles` deletes, now from one
  definition, and that covers all that `filesOf` counts.
- **`purgeBackups`:** backups go only when the account's own record is read and is not there, as on main. A failed list of accounts erases none of them.
- **`sweepMembers`:** one that does not run is read again with its version before it goes, as on main.
- **A record kept from an earlier pass** is used only while the store gives the same ETag, so while its content is the same.

## Run here

- **Main's four jobs and the new ones over the same random histories**, the real `createCloud` and the test's S3 server, the clock moved for
  everything: 300 histories of 170 looks each, 9 accounts, starting on 31 December, 1, 3 January and 1 February, so across the end of the Christmas
  week, 4 January and the two weeks. Memberships, gifts, testers, links, prizes of each kind, every kind of file, removed careers, empty tactics,
  Christmas records, unreadable records, a mailer that is down, accounts deleted, restarts. After each look the whole store and the emails were
  compared: **300 of 300 the same**, 1286 emails and 527 deletions in them.
- That the comparison notices a fault: four put in on purpose (two kinds of file not listed; a record not taken away when Cloud Saves are back;
  every prize held; a member's Christmas record not closed) were each seen, in 11 to 20 of 24 histories.
- `npm test` in web: 2465 tests, 2458 passed, 0 failed, 7 skipped. CI on this head: 11 jobs passed, 1 running when this was written.
- It merges with claude/email-queue-once (cc1bea6e) without a conflict.
- Not run: the real store (Tigris); its bill after this. The author's browser checks were not repeated.

## Small points (no answer needed)

- An account that is in `had.json` **and** has an open Christmas record would now never be told nor deleted, where main's goodbye would take it
  (`covers` asks `had.json` first, `toLookAt` does not). My first runs made such accounts by hand, and 18 of 240 differed by it. The Christmas job writes no
  record for an account in that list, so I see no way to it, and the error would be on the side of keeping files.
- A list that fails now stops that hour for every account, as the author says. If one prefix failed for days, no goodbye would go and nothing would
  be deleted; the log's "the hourly check failed" each hour is the only sign.

## What can a player no longer see or do after it?

Nothing. The same emails go and the same files are deleted, at the same hours.
