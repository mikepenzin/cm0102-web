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
