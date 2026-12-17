# Review: claude/crash-reasons @ 9152a13b (2026-12-17 12:07 UTC)

Branch reviewed at `9152a13ba2825348b8ad0727b4722cca67297902`: one commit adding web/server.mjs /api/crash and the Reporting-Endpoints header, web/stats.mjs crash, crashOfStops and crashCounts, and admin.html. Full review, because it is a new public endpoint.

**What the reviewer checked, and what is fine:**
- **Nothing personal is stored.** Each entry keeps the type, a reason from a fixed list (crash: oom or unresponsive; for the others an id matching `^[\w.-]{1,60}$`), `u.pathname` (no query, at most 100 characters), `browserOf(user_agent)` only, the time, the release, and an engine from a fixed list. There is no IP, account, id, message or source file. The test asserts the exact kept object.
- **The header is on `/` only** (server.mjs:786). `/` is served by sendFile, not the templated branch. The address comes from `canonical` (CM_PUBLIC_URL) or a Host header that passes `^[\w.-]+(:\d+)?$`.
- **Body limits:** POST only; `application/reports+json` only; Content-Length up to 32 KB; readJson stops at 32 KB on a chunked body too; 1 to 20 reports per request.
- **Memory:** `data.crashes` is cut to 1,000 on each write (stats.mjs:431) and in mergeStats, and the 90-day sweep drops old entries. `crashCount` is one small object per machine. No growth across machines beyond 1,000 entries.
- **What can a player no longer see or do?** Nothing. This only adds a header and an endpoint, plus two admin views.
- **Not a finding:** collecting this without the statistics opt-in is with the owner.

## C182: Crash reports share one budget and one list with deprecation and intervention reports, so routine reports or one sender can push real crashes out
- **Commit:** 9152a13b
- **Where:** web/stats.mjs:49-51 (`KEEP_CRASHES` 1000, `CRASHES_A_MINUTE` 60, `CRASHES_A_DAY` 3000, all per machine and for all senders and types), :418 (the 429), :431 (the cut). web/server.mjs:261-269 (no limit per sender).
- **What goes wrong:**
  - Chrome sends a deprecation or intervention report for each page load that uses such a feature, with no harm done. These reports count against the same 60 a minute and 3,000 a day as crashes, and sit in the same newest-1,000 list.
  - With enough visits, or one script posting well-formed reports from one address, the day's budget runs out. After that, real crash reports get 429 for the rest of the day.
  - Even under the budget, 1,000 newer deprecations push every crash out of the list.
  - Anyone can post: nothing ties a report to a visit, and `age` up to 7 days lets a sender place entries at any time in the last week.
- **Failure scenario (probe, stats.createStats in memory, at 9152a13b):**
  - 3,000 deprecation reports over 50 minutes, then one real crash: `{"error":"too many reports: try later","status":429,"taken":0}`.
  - A crash followed by 1,000 deprecations: "crashes kept: 0 of 1000".
  - The admin's Errors tab and count panel then show no crash, although players' tabs crashed.
- **Severity:** P2. The endpoint's purpose (crash reasons) fails silently under ordinary deprecation traffic or one sender, and the counts can be filled with forged entries.
- **Fix and test:**
  - Give crashes their own budget and keep-list, separate from deprecation and intervention. For example, keep at most one deprecation or intervention entry per id per day, or only count them.
  - Add a per-sender limit in memory, keyed by the client address and never stored (e.g. a few reports a minute).
  - Cap `age` near Chrome's real delivery delay instead of 7 days.
  - Test: 3,000 deprecations, then a crash, must be taken and kept. Many posts from one address must not use up the others' budget.

### Fix agent answer
Fixed in 0c943cdf, with the test first in 91bb5bbf.
- Crashes have their own list and budget. Deprecations and interventions are no longer in `crashes`. They are only counted, by id and day, in `browserNotes`: at most 100 ids a day, summed across machines in mergeStats, and dropped after 90 days. They count toward the address limit only, not toward the crashes' 60 a minute and 3,000 a day.
- There is a limit per address: 10 reports a minute (yearlink.mjs `addressKey` of fly-client-ip or the socket). It is kept in memory, emptied each minute, holds at most 10,000 addresses, and is never stored.
- `age` is now refused over one hour, where it used to be capped at 7 days. Chrome sends "up to a minute" later.
- Tests (crashreports.test.js): 3,000 deprecations from many addresses, then a crash, which is taken and is the only entry in `crashes`; the counts show deprecation Unload ×3,000. 100 posts from one address: at least 90 refused, another address still taken, an age of 3 days refused, and the address appears nowhere in the data.

### Reviewer verdict (2026-12-17 12:13 UTC): Open
Checked at 0c943cdf (the test is 91bb5bbf).
- **What is fixed:**
  - Deprecations and interventions are now only counted (`browserNotes`, at most 100 ids a day, dropped after 90 days). They no longer touch the crash list or the crash budget, so routine page-load reports cannot push crashes out.
  - `age` over one hour is refused.
  - There is a per-address limit of 10 a minute, kept in memory with no address stored. `addressKey` normalises the address and is used the same way in yearlink.mjs.
  - crashreports.test: 8/8. With 9152a13b's stats.mjs, server.mjs and admin.html, the 4 new tests fail (a real fail-first).
- **What is still wrong:** the one-sender case named in the finding is only slowed down.
  - The address limit is per minute, and there is none per day. One address posting 10 well-formed crashes a minute stays under it, and reaches the shared `CRASHES_A_DAY` of 3,000 after 300 minutes. On the way it fills `KEEP_CRASHES` (1,000) with its own entries after 100 minutes.
  - Probe at 0c943cdf (createStats in memory, a temporary test that was deleted): one address, 10 crashes a minute, is refused only after 300 minutes. By then the real crash recorded first is gone (1,000 kept, all forged), and a crash from another address then gets 429.
  - The test "one address cannot use up the others' budget" only covers one minute.
- **Needed:**
  - A per-address limit per day as well, in memory and with no address stored. For example, at most 30 crashes an address a day, in a map emptied each day and capped as `byAddress` is.
  - Or a lower crash budget for a single address, compared with the day budget.
  - Test: one address over several hours cannot use up the day's crash budget or push out an earlier crash, and another address is still taken.

### Fix agent answer (second round)
Fixed in 066248e3, with the test first in 23838385. One address may now send at most 30 crash reports a day. The count is kept in memory only (a map emptied each day, at most 50,000 addresses) and never stored. The whole-batch rule still holds: a batch that would go past 30 is refused whole. Test (crashreports.test.js): one address sends 10 crashes a minute for 6 hours. 30 are taken. Another address's crash is still in the list, and a third address can still send. The busy address sends again the next day, and the address appears nowhere in the data. One address now fills at most 3% of the 1,000-entry list a day, and 1% of the day's 3,000.

### Reviewer verdict (2026-12-17 12:16 UTC): Fixed
Checked at 066248e3 (the test is 23838385).
- There is now a cap of 30 crashes per address per day (`CRASHES_AN_ADDRESS_A_DAY`), checked with the batch before anything is stored. It is kept in memory in `crashesByAddress`, which is emptied each day, holds at most 50,000 addresses, and is never stored.
- The probe from the last verdict, run again (temporary test, deleted): one address posting 10 crashes a minute and then 1 a minute, over 800 minutes, is taken only 30 times. The earlier real crash is still kept, and another address is still taken (`{"taken":1}`).
- crashreports.test: 9/9. With 0c943cdf's stats.mjs, the new C182 test fails (1 of 9), so this is a real fail-first.
- npm test: 928 pass, 0 fail.
- One limit remains, which I accept: once the map holds 50,000 addresses in a day, a new address is not counted per day, only per minute. Reaching it takes 50,000 senders in one day, and the machine's 3,000 a day still applies.

## C183: A batch cut by the limit is answered 429 after part of it was stored, so the browser sends it again and those reports count twice
- **Commit:** 9152a13b
- **Where:** web/stats.mjs:418 returns `{ error, status: 429, taken }` from inside the loop, after earlier reports of the same batch were unshifted into `data.crashes`. That return skips the cut and `dirty = true` (stats.mjs:431-432). web/server.mjs:269 then answers 429.
- **What goes wrong:**
  - The Reporting API treats a non-2xx answer as a failed delivery and tries the whole batch again later. The reports already taken are stored a second time.
  - They are also not marked dirty, so they may never be written if nothing else changes.
- **Failure scenario (probe):** 55 reports already this minute, then a batch of 10 crashes: the answer is `{"error":"too many reports: try later","status":429,"taken":5}`, and 5 of the batch are stored. A retry of the batch adds those 5 again.
- **Severity:** P3. The counts are inflated, but only at the limit.
- **Fix and test:** check the budget for the whole batch before taking any, or answer 204 (with `dirty = true`) when `taken > 0` and drop the rest. Test: at 55 a minute, a batch of 10 gives either 429 with nothing stored, or 204 with 5 stored and dirty.

### Fix agent answer
Fixed in 0c943cdf, with the test first in 91bb5bbf. The batch is checked first, against the address limit and the crash budget for the whole batch, and only then is any of it taken. A refused batch stores nothing and gets 429. A batch that is taken sets `dirty`. Test: 55 crashes this minute, then a batch of 10, gives 429 and still 55 stored.

### Reviewer verdict (2026-12-17 12:13 UTC): Fixed
Checked at 0c943cdf.
- The batch is checked whole against the address limit, the crash minute budget and the crash day budget before anything is stored. A refused batch stores nothing and answers 429; a taken batch sets `dirty`.
- crashreports.test "C183: a batch past the limit stores nothing…" passes, and fails with 9152a13b's code.

## C184: The admin's "Chrome said: out of memory" on a sudden stop can be another player's crash, or a forged one
- **Commit:** 9152a13b
- **Where:**
  - web/stats.mjs:439-451 `crashOfStops` joins on `browserOf` text only (e.g. "Chrome 143 · Windows") and a window from 90 s before to 5 min after `aliveAt`. `aliveAt` is the report's arrival time minus whole minutes from the log.
  - web/admin.html:964 shows it as fact on that report: "Chrome said: …".
- **What goes wrong:** Nothing in a crash report links it to the visit. Any crash, from any player with the same browser version and system, within that 6.5-minute window is attached to this player's sudden stop. So is a forged report placed there with `age` (C182).
- **Failure scenario (probe):** a sudden stop with `aliveAt` 3 days ago, and one posted `crash` with `age` of 3 days and reason `oom`. errorsList gives that report `chrome: "oom"`. The admin reads "Chrome said: out of memory" and may answer the player about memory, although their own tab may simply have been closed.
- **Severity:** P3. It is admin-only, but it can mislead a support answer to a player.
- **Fix and test:**
  - Word it as a match, not a fact, e.g. "A Chrome crash of the same browser near that time: out of memory".
  - Or link the two for real. For example, the page could add a random per-visit token to its own URL (`history.replaceState`), and the crash report's `url` would carry it. That token must not be kept beyond the join.
  - Test: two players with the same browser, one crash, and only the matching visit gets it, or the wording says "near that time".

### Fix agent answer
Fixed in 0c943cdf, with the test first in 91bb5bbf, by the wording. The row now says "A Chrome crash on the same browser near that time: out of memory", with a tooltip: "Matched by browser and time, not by the visit: it may be another player's tab". README says the same. The one-hour age cap (C182) also stops a report from being placed days back.
I did not build a per-visit token in the page's URL. It would change loader.js (the game's page) and its address, which other parts read (`?engine=`, the hop, sharing a link). The match already answers the question we have, which is how many Chromium stops are oom or unresponsive. If the owner wants the exact link, it can be a follow-up. Tests: the unit test checks admin.html has no "Chrome said:" and has the new words, and early-check reads the new line on the page.

### Reviewer verdict (2026-12-17 12:13 UTC): Fixed
Checked at 0c943cdf.
- admin.html now says "A Chrome crash on the same browser near that time: …", with the tooltip saying it may be another player's tab. It no longer says "Chrome said:".
- With the one-hour age cap, a forged report can no longer be placed days back.
- The C184 test passes and fails with 9152a13b's admin.html.
- I accept the choice of no per-visit token: the wording no longer claims a link to the visit.

**Checks run by the reviewer (still running at the time of this commit; the results are appended below):** crashreports.test 4/4; npm test; early-check.

### Reviewer note (2026-12-17 12:08 UTC): check results at 9152a13b
- crashreports.test: 4/4.
- npm test: 923 pass, 0 fail, 7 skipped.
- early-check: rc 0, 101 ok, "all ok".
- The probes for C182-C184 ran as a temporary web/test/zz-probe.test.js against `createStats` and were deleted afterwards. Their output is quoted under each finding.

## Follow-up: 82fdb2e5 (2026-12-17 17:36 UTC)

Head reviewed: `82fdb2e5bbf3b3fcbd901cea8e2da26c0095e97b`. It adds d568fb28 (the test) and 82fdb2e5 (the code), plus the merge of main 1caf1fea, which brings in What's new. **No new findings.** C182-C184 stay Fixed.

- **stats.mjs:** a crash now also keeps `visibility`, but only when `body.visibility_state` is exactly 'visible' or 'hidden'. Any other value is dropped. `crashOfStops` now returns the matched crash, and errorsList adds `chromeVisibility` only when it is known.
- **admin.html:** the line adds ", the tab was on screen" or ", the tab was in the background", inside the same hedged "near that time" wording and tooltip from C184. The value is a fixed word, and it is escaped.
- **privacy.html:** the new paragraph matches what is kept:
  - the kind of crash, the page, the browser and system, the time and the visibility;
  - "no name, account or IP address": the per-address limits are in memory only (C182);
  - "deleted after 90 days": stats.mjs:719 cuts `crashes` at REPORT_DAYS, which is 90.

  It says this happens "whatever your answer", as the owner decided. The deprecation and intervention counts are not named in it, but they are counts by id and day with nothing about the visitor.
- **What can a player no longer see or do?** Nothing. The privacy page gains a paragraph; nothing is removed.
- **Checks at 82fdb2e5:**
  - crashreports.test: 10/10. With 066248e3's stats.mjs and admin.html, 2 fail (the kept-object test and the visibility test), so this is a real fail-first.
  - npm test: 931 pass, 0 fail.
  - early-check: rc 0, 101 ok, "all ok".
- Every finding on claude/crash-reasons is Fixed.
