# Review: claude/crash-report-word @ bcf4c3b8 and claude/crash-report-word-live @ 828f1be3 (the server's side)

26 December 2026, 10:06 (UTC), by the second reviewer. Bases: main 2ff2b223, and 2ded988b for the live version (loader.js, breadcrumb.js and account.js of the live site are byte for byte that commit's).

**Verdict: ready on the server's side, both, once CI is green and Reviewer 2 has done the page's side.** No finding.

**Read:** web/crashword.js, the changes of stats.mjs, server.mjs, admin.html, privacy.html and the README; the route `/api/crash` and what it logs; the merge of two servers' lists. The two branches make the same change: crashword.js, privacy.html and loader.js have the same lines, the rest differs only by what stands around it.

**Run here, on both:** 42 crash reports with a player's words in every place (as `doing`, as `load`, in other fields, as a list, an object, a text, `__proto__`, `constructor`, a word with a blank, a zero or an unseen sign in it, 10,000 characters): none is in the data, in what Admin gets or in the log, and a stored crash has no field but the known ones and the two words. Every word of the list shown beside a matched stop. crashreport-check with a real Chromium 159: the word and "again" arrive for a crash, a killed tab and out of memory (7 ok). early-check (157 on main's form, 101 on the live one). The tests of crashword and stats (25 and 22 pass).

**Not run:** an Android phone; the real store.

## Does anything of a player get through?

No. The server takes a word only when it is a text that is a key of `CRASH_WORDS`, and `load` only as `first` or `again`; all else is dropped, not cut. The page can't send more either: `say` and `phase` pass keys of the same list only, so "getting Milan.sav from the cloud" goes as `cloud`.

What is kept is one word more on a record that has a browser, a time and no id. Beside a sudden stop that Admin matched it stands next to a player who allowed the statistics, as the reason and "on screen" do already.

## The privacy sentence

It is true of what is kept, and it is in both forms, so each site gets it with the code. Small point for the owner, no answer needed: `again` means that the tab had loaded the page before at any time since it was opened, not "just".

## What can a player no longer see or do after it?

Nothing. A browser without `window.crashReport`, or one that refuses, goes on as before.

## The old code beside the new

The live server of today takes the new report and ignores the word. Entries with a word in the shared list are carried through its merge whole, and its Admin does not show them.

## Small points (no answer needed)

- The support token sees the word on the rows of the error list too. It is one of twelve fixed texts, so nothing is lost by it.
