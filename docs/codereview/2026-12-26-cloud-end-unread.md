# Review: the fix of C378, live 307ef8f9 and main a31f84c4 (the end of Cloud Saves does nothing for an account it could not read)

26 December 2026, 10:26 (UTC), by the second reviewer.

- **Live:** 307ef8f9991345593bb32d73ef6170ba556242e5, one commit on 2ded988b, the version the site runs.
- **Main:** a31f84c4ec1aaaed00c4869c061d9ac7780f0837, one commit on 2ff2b223. The head of claude/free-cloud-save, b3207fd5, is this and the plan's documents (reviewed at 748b863b); its merge of the live commit brings no file.

**Verdict: both READY, no finding. C378 is Fixed.** The live one should be on the site before 29 December 00:00 UTC, when the rule starts.

**Read:** the whole change in both forms, the rest of `tick`, `planOf`/`planOfSub`/`allAccounts`, `covers` of christmas.mjs, `getBuffer` of s3.mjs.

## Run here

- **Six made-up accounts, the site's own rights code, a store that fails at random, 24 days hour by hour** (from 28 December). Paying by email, by a linked membership, by a gift; a two-week prize; two whose membership is over.

| Reads that fail | Version | Wrongly told | Membership over |
|---|---|---|---|
| none | old and both new | nobody | told once 29 December, deleted 12 January, the same in all three |
| 5% | live today (2ded988b) | the prize winner, 3 times | told again and again, from the first day on; the date moves each time |
| 5% | both new | nobody | told once, deleted two weeks later |
| 40% | live today | the paying member twice, the one with a gift 4 times, the winner twice | told 4 to 6 times |
| 40% | both new | nobody | not told, nothing deleted: it waits |

- **The new tests on the old code:** 7 of the 8 fail, on both bases, as the author says.
- **Suites:** cloudend, christmas, draw, cloud, cloudbackup, memberdelete: 119 pass on live, 122 on main, none fails.
- **Joined:** the live commit merges without a conflict with the two other live fixes, 8f8d56bb and 828f1be3; b3207fd5 with main 2ff2b223.

**Not run:** the real store and real emails; a browser (nothing of the page changes). CI of main's form (run 51934079521, on 6559f693, the same files) was still queued; the live commit has no CI run of its own. The author ran both full unit suites.

## Small points (no answer needed)

- The second fault that the author found (the account's own record not read, so "never told") matters more than C378 itself: it takes one failed read, not two, and it put off the deletion day with each new email.
- An account with a record that can never be read is now never told and never deleted; the log says so each hour. That is the right side to err on.

## What can a player no longer see or do after it?

Nothing. A member is no longer told by mistake.

## The old code beside the new

The records are the same. A note or a date written by the old code is read as before. The preview does not run this job.

## The three live fixes joined: claude/live-pair-1226 @ f8cb11ff (10:29 UTC)

**Verdict, the server side: READY**, once CI is green on f8cb11ff (running as this was written). No finding.

- **What is in it:** 2ded988b with claude/false-stops-live 372eb493, claude/null-dataset-live 58f09b73 and this fix, 307ef8f9; nothing else. Both merges are, file for file, what git makes by itself.
- **The server's files:** `cloudend.mjs` is the one reviewed above, to the letter. `stats.mjs` has the one addition of 372eb493 (`noted`, a yes on a report of a sudden stop, C581): it is set only for that kind of report, keeps no text, and today's live and main code do not read it, so it changes nothing for them.
- **Run here:** all unit tests on the join: 989 pass, 15 do not, and the same 15 do not on today's live code: 12 are test files that need two packages missing here, 3 the drawing of a picture (a package missing here too, as before). stats, lastvisit-report, server and cloudend: 57 pass. All modules of the server load.
- **Not run:** the server with the game, a browser. The page's side of the two other fixes is Reviewer 2's (`2026-12-26-two-live-fixes.md`).
