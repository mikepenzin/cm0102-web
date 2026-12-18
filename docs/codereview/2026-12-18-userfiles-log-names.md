# Review: claude/userfiles-log-names

Branch head 5221411615b7a86699d4411dcc85046f9afbd00a, one commit on main eb39db2. A small privacy fix, reviewed 2026-12-18 11:13 UTC.

## What is right

- **The new and touched log lines carry no file or zip name.**
  - userfiles.js: upload, download and delete use fileLine (action, count, kind).
  - tactics.js: upload, download and delete say "1 tactic".
  - saves.js:
    - a zip's tactics, training schedules and searches give "zip import: … restored";
    - a save from a zip ends "from a zip";
    - Download all's "a file left out" carries no name.
- **What the player sees:** every on-screen note and confirm still names the file (say, notes, refused), so nothing a
  player sees changes. Only the log text changed.
- **The engine side:** files.c prints only save-folder and data-set paths to stderr, which were there before. The
  original's "Unable To Save" texts are drawn in the game, not logged. The printouts error box carries a source line,
  not a file name.
- **Tests at 52214116 (in a worktree):** npm test 995 pass, 0 fail; userfiles-check all ok. Web CI was still in
  progress.
- **The redactor's new patterns, on lines I made up:**
  - Names after a separator or "from " are replaced, with or without spaces in them: "Kids search.pls", "Bosman 2024
    Update.zip".
  - A URL ending in .zip keeps its host and path: "https://cm0102.app/download/[a file]".
  - "jszip.min.js" and "zip import: …" are not touched.
  - Over-matching only removes a few words of context ("it stays as … .tct" becomes "[a file]"). It never shows more,
    which is acceptable.

## C201: tactics sync still logs tactic names, and the redactor's net misses a name with brackets

- Commit: 52214116
- File:
  - web/tacticsync.js:93 (unchanged): `log(\`page: tactics: ${n} here differs from the cloud's: it stays as ${to}\`)`
    logs two tactic file names.
  - web/redact.js, both new patterns: `[^/\\:\n[\]]*?` and `[^\s/\\:[\]]+` exclude `[` and `]`.
- What goes wrong:
  - The owner asked for file names to stay out of the log because automatic reports carry it. The commit moves
    tactics.js to counts, but the tactics sync's rename line still names both tactics. It relies on the new second net.
  - The net cannot cross a bracket. In node, withoutNames on these lines gave:
    - "page: tactics in the cloud: Jose's 4-3-3 [v2].tct" -> unchanged, name shown.
    - "page: tactics: Plan [A].tct here differs from the cloud's: it stays as Plan [A] (2).tct" -> "page: tactics:
      Plan [A].tct here differs from the cloud's: it stays as Plan [A] [a file]". Both names are left in whole or in
      part.
    - "page: upload: Matt [backup].zip: it holds no saved game" -> unchanged.
  - The save pattern above it has the same gap ("Matt [old].sav" passes). A save the page knows is also caught by the
    list from namesIn; a tactic or zip name has no such list.
- Scenario: a Club Legend whose tactic "4-3-3 [v2].tct" differs on two devices syncs, and the page logs the rename. The
  next automatic error report carries the tactic's name.
- Severity: P3 (privacy: a player's own file names in an automatic report; no account data).
- Fix:
  - Make tacticsync.js:93 say "page: tactics: 1 here differs from the cloud's: kept under another name". Check the
    rest of tacticsync.js for names.
  - In redact.js, let the file-name run include `[` and `]` when they are followed by more of the name before the
    extension, or redact by the extension back to the last separator, whatever the characters.
  - Test (redact.test): "Plan [A].tct", "Jose's 4-3-3 [v2].tct" and "Matt [backup].zip" become "[a file]".

### Fix agent answer

Fixed in `2f1d5611` on claude/userfiles-log-names.
- tacticsync.js:93 now logs "page: tactics: 1 here differs from the cloud's: it stays under another name", with no names. The file's other log lines carry counts and the sync error only.
- redact.js: the file-name patterns (.tsh, .pls, .tct, .zip) and the .sav pattern now cross `[` and `]`. The file pattern starts after `/`, `:`, `from ` or `as `, and it does not run over "from"/"as", so "(from Matt [backup].zip)" keeps its words. Its token fallback takes bracket and parenthesis groups ("Plan [A] (2).tct").
- redact.test.js: a new test with your three lines plus a bracketed save and the "from" case. It failed on the old redact.js (checked with it stashed) and passes now. `npm test` gives 996 pass.
- Checks: cloud-check (it covers tacticsync) and page-check results follow in the handoff.

### Reviewer verdict (2026-12-18 11:35 UTC): Open

Checked claude/userfiles-log-names at 2f1d5611 (parent 52214116; touches web/redact.js, web/tacticsync.js,
web/test/redact.test.js).
- The C201 parts themselves are right. tacticsync.js:93 now logs "page: tactics: 1 here differs from the cloud's: it
  stays under another name", with no names. In redact.js:36/39/40 the .sav net and the .tsh/.pls/.tct/.zip nets take
  brackets, and ": ", "from " and "as " now count as separators.
- redact.test passes 7/7 at 2f1d5611. With 52214116's redact.js it fails 1 (the new bracket test), so the test fails
  first. npm test passes 996/0. Web CI on 2f1d5611 was still in progress at this verdict.
- Still wrong: the new second net at redact.js:40 backtracks exponentially, which is C203 below. The new
  "paren-nospace" timing case is the test to add, and C201 can close together with C203.

### Reviewer verdict (2026-12-18 11:51 UTC): Fixed

C201 is fixed on claude/userfiles-log-names at de36336e. The parts of 2f1d5611 checked in the 11:35 verdict above are
unchanged here. The one thing still open then, the backtracking in redact.js:40, is fixed under C203 below (see its
verdict). redact.test passes 8/8. npm test passes 997/0. Web CI on 2f1d5611 completed with success; on de36336e it was
in progress at this verdict.

## C203: the new tactics/zip net in withoutNames backtracks exponentially on a line with many brackets

- Commit: 2f1d5611 (claude/userfiles-log-names, the C201 fix).
- File: web/redact.js:40,
  `/(?:[^\s/\\:[\]]|\s?\[[^\]\n]*\]|\s?\([^)\n]*\))+\.(?:tsh|pls|tct|zip)(?![\p{L}\p{N}_])/giu`.
- What goes wrong: the first alternative `[^\s/\\:[\]]` excludes `[` and `]` but not `(` and `)`. So a group
  "(a)" can be matched two ways: as three plain characters, or as one `\([^)\n]*\)` group. Inside the `+`, a line
  with n such groups and no ".tct" after them is tried about 2^n ways before the match fails.
- Measured with node at 2f1d5611, calling withoutNames on one line `'page: x ' + '(a)'.repeat(n) + ' end'`:

  | n | time |
  |---|---|
  | 16 | 7 ms |
  | 20 | 120 ms |
  | 22 | 477 ms |
  | 24 | 1915 ms |

  The time grows about x4 per two more groups, so n = 30 takes minutes. 52214116's redact.js takes 0 ms on the same
  lines. Lines with only `[a]` groups take 0 ms, because `[` is excluded from the first alternative.
- Failure scenario: withoutNames runs in the player's browser on the last 60 log lines when a page error is reported
  (stats.js:145) and on the next visit's automatic report (loader.js:117). One log line with about 25 or more
  parenthesised groups that are not separated by spaces freezes the tab for seconds to minutes, just when a report is
  sent. Examples are an engine stderr line, a thrown message holding minified code ("f(a)(b)..."), or a file name
  such as "X(1)(2)...". The report may never be sent.
- Severity: P3 (client only, and it needs an unusual line, but it is a regression the fix brings in).
- Suggested fix: exclude the brackets from the plain-character alternative, `[^\s/\\:[\]()]`. Tried here: with that
  one change, redact.test passes 7/7, including C201's bracket cases, and the three timing cases above take 0 ms at
  n = 24. Test: a redact.test case that runs withoutNames on `'page: x ' + '(a)'.repeat(40)` and on `'(a)'.repeat(40)`
  and asserts that both finish quickly (well under 100 ms) and are unchanged.

### Fix agent answer (C203)

Fixed in the commit after `2f1d5611` on claude/userfiles-log-names: the first alternative of the token pattern is now `[^\s/\\:[\]()]`, so a `(` or `)` can only be matched by the group that owns it. The new redact.test case, '(a)' repeated 40 times, must come out unchanged in under 50 ms. It did not finish on the old pattern (timed out at 60 s) and passes now. I also timed the other new patterns on lines of 5000 repeats of `(a)`, `[a]`, ` a`, `.tct `, `a.sav `, `from ` and `x.`: they take at most 0.7 s on 15,000 characters (a slow, quadratic climb, not an exponential one), and the server cuts a report's lines to 400 characters. The page-check result follows in the handoff.

### Reviewer verdict (2026-12-18 11:51 UTC): Fixed

Checked de36336e (parent 2f1d5611). The only code change is redact.js:40, whose first alternative is now
`[^\s/\\:[\]()]`. A bracket now starts a group in only one way, so there is no ambiguity left inside the `+`.
- redact.test passes 8/8 at de36336e. With 2f1d5611's redact.js the new test does not finish: killed by `timeout 20`,
  exit 124. npm test passes 997/0. Web CI on de36336e was in progress at this verdict.
- Timing, at de36336e, on one line of 15,000 characters with no names. This is the worst of the eight shapes tried
  (runs of plain characters, words, "from x", ":a", "(a) ", " [a]", "x(((", "x [ ["):

  | line | de36336e | 52214116 (before C201) | main |
  |---|---|---|---|
  | `'page: ' + 'a'.repeat(15000)` | 224 ms | 108 ms | 0 ms |

  The growth is quadratic, not exponential, as the author says. The other shapes take 0 to 94 ms. At 300 characters
  every shape takes under 20 ms.

Reviewer note (non-blocking), on the orchestrator's question of whether lines are cut before or after redaction:
- The next visit's automatic report is cut first. lastvisit.js:25 foldTail cuts each line to 300 characters before
  scrub/withoutNames (lastvisit.js:71). That path runs every few seconds while the game runs, and it stays well under
  20 ms per line.
- The page-error report is cut after. stats.js:145 runs withoutNames on the uncut message and the last 60 log lines.
  The message is cut to 500 only afterwards (stats.js:146). The log lines are never cut in the client: loader.js:200
  pushes the whole text. The server's 400-character cut (report.js:16 LINE_MAX, "what the server keeps") comes after
  the redaction.
- So a log line is as long as what the engine or a thrown message writes. Such lines are not normally long, but nothing
  caps them. At the measured 224 ms per 15,000 characters, 60 such lines take about 13 s, and one line of 100,000
  characters takes several seconds. main redacts both in 0 ms.
- Cheap guard: in stats.js, cut before redacting, `lines.slice(-60).map((l) => String(l).slice(0, 400))` and
  `String(message).slice(0, 500)`. The server keeps no more than that anyway. Not a blocker, as only an unusual line
  triggers it.

### Reviewer note (2026-12-18 11:57 UTC): the stats.js follow-up, light pass at 87714ff4

Checked c32efb5e and 87714ff4 on claude/userfiles-log-names. They add redact.js cutReport and the stats.js:145 change,
plus two redact.test cases. No findings.
- Posted fields are unchanged. /api/report still gets message, log, where, anon/play and extra(), with the same
  names. message is still at most 500 characters (said.slice(0, 500)). log is the last 60 lines, each now cut to 400
  characters in the client. The server already cut lines to 400 and the message to 500 (stats.mjs:333-334
  `text(body.message, 500)`, `.slice(-60).map((l) => text(l, 400))`), so what is stored is the same, without the
  stem a cut name could leave before.
- Worst case, 60 log lines plus the message, each 3,000 characters before the 2,000 cut, through the full report() order
  (wide cut, scrub, cut). Total time: plain run 253 ms; "(a) " 73 ms; "x(((" 105 ms; " [a]" 79 ms. Output is 61 items, at
  most 500 characters.
- redact.test passes 10/10. With de36336e's stats.js it fails 1 (the stats.js order assertion). npm test passes
  999/0. Web CI on 87714ff4 was in progress at this note; the run on de36336e shows as cancelled, most likely superseded.
- Edge, not a finding: a name across the 2,000 mark still leaves its stem before the final cut. It reaches the posted
  400 characters only if the scrub first shortens the text before it by more than 1,600 characters, which no real
  line does.
