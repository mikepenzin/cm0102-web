# Review: claude/readiness-after-the-day @ ce74dffb

30 December 2026, by the second reviewer. A light pass: documents only (docs/live-readiness.md, one line of web/deploy/README.md, and a
merge of claude/code-review) on main 20eb69bd.

**Verdict: ready to merge, no findings.** One sentence can now say more than it does (below); with or without it.

**The facts, each looked up:**

- Live is 8f822c3a: deploy/main is there, and https://cm0102.app/source names it. The note of what ran before is of 30 December, 06:31 UTC.
- The version to go back to is 9e845b71: deploy/back's newest note names it, for the site and for the engine, and `way-back.sh read 9e845b71` gives its image.
  The note before it has 27 December, 19:18 UTC, as the page says.
- 9e845b71 has no `/api/admin/tester` in web/server.mjs, so the step for the testers stands.
- No command of the way back names 2cc642fa any more; where it is left, it is history (the trials, and how the privacy text was compared).

**The sentence asked about ("the trials hold for it, by reading"):** true for the older side. From 2cc642fa to 9e845b71 the server got the pages /source and
/licence and the commit's name, the page its texts; nothing that keeps or reads a player's data. But the newer side has moved as well: the trials were with main of
26 December, and until 8f822c3a came some ten changes to how a save goes to the cloud and to the browser's disk (WebKit's parts in a database of
their own, a version moved aside when the store refuses it). The page does not say that, so I ran it:

**Tried on 30 December, with the page's own script** (docs/investigations/live-readiness/back.mjs; Chromium, stand-in engine, store and sign-in): 9e845b71, then
8f822c3a, back on 9e845b71, then 8f822c3a again. **All 34 lines pass**: saves, data sets, tactics, a second device, the full disk with the tab
closed (save and data set), a replaced version, the early access days, the statistics, and changes made in Squad Hub.

Not in that script: a version moved aside. The other reviewer ran that beside the server of 9e845b71 (2026-12-28-cloud-pin-stuck.md): the older server
keeps it for the 30 days and does not list it, as the table says of kept versions. WebKit's parts were not run: by reading, they are in a
database that the older page never opens, and only for the time of an upload.

## Small point (no answer needed)

- "**Not tried with `9e845b71`**" (part 4) and point 5 at the top can now say: tried on 30 December, 8f822c3a and back on 9e845b71, 34 lines.

**The merge of the review files:** only docs/codereview, no file of either side is missing, no conflict mark is left, and every line of the review branch
(a3ff8401) is in the result. Three files have lines of main's own beside them, as the author says.

## What can a player no longer see or do after it?

Nothing: no file that is served changed.

## Not run

The real `--back` and its dry run (they read the real registry; the dry run's result is the orchestrator's word), the real engines, Safari, Firefox, phones.
