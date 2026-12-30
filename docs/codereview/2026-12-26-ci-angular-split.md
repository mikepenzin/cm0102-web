# Review: claude/ci-angular-split @ 735c6a93

26 December 2026, 19:43 (UTC), by the second reviewer. Based on 29782e9b; merges with main c964e8fe without a conflict.

**Verdict: READY @ 31508175, no finding (the second look, at the end).** At 735c6a93: ready, no finding. No file that a player gets is touched: the workflow, and two sentences about it.

**Checked here, not taken from the handoff:**
- **No check is lost.** From the logs of the browser jobs of both runs (51991611651 before, 51996716960 on this head): the same 53 checks, each once, all ok; 4387 "ok" lines in both, and check by check the same lines, once ids and numbers are left out. No new line about something missing or skipped.
- **No file goes missing in silence.** I followed what the checks import (165 files, the server included) and looked for every path out of web/: tools/clean_files/manifest.tsv (server.mjs, page-check) and docs/web-port/bosman-base.txt (preview.mjs), both in the list. The tests that read src/, server/, skills/ and tests/ are unit tests, and their job still fetches everything.
- **The time:** the two jobs took 545 and 486 s, against 1035 s for the one.
- No branch rule asks for the old job's name (main has no required checks), and no file names it.

**Not run:** the checks themselves; CI ran them all on this head.

## Small point (no answer needed)

- The longest job is now "review, end, memory, move, tour, news, settings, backgrounds": 1009 s of its 1200. That one sets the run's length and is the next to reach its limit; its 18 checks split easily.

## What can a player no longer see or do after it?

Nothing.

## Second look, @ 31508175 (20:01 UTC)

One commit more: the group "review, end, memory, …" is two jobs. **READY.** The 18 checks are all there, 6 and 12. From the logs of run 51998863988 (green, on this head) against 51991611651: the same 53 checks, each once, all ok; 4387 "ok" lines, the same in each check. 524 and 581 s, against 974 to 1009 s. No conflict with main c964e8fe.

**Small point (no answer needed):** the longest jobs of this run were careers (999 s) and page check (978 s of 1800). Careers did not get slower: its checks took 645 s as before, but the browser's system libraries (apt) took 5 minutes to download, and "christmas, install" lost 3 and a half the same way. So a slow download can still cost a job a quarter of its 20 minutes; after this split each has room for it.
