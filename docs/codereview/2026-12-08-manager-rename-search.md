# Review: claude/manager-rename-search @ 878cef28 (from main 8eb1f592)

Reviewed: 2026-12-08 19:57 UTC. Commit: 878cef2 (savedit.js writeManagerName updates the entry nonPlayers keeps for the save; savedit.test and scout-check cases). No findings.

Checks on 878cef28 (worktree): `npm test` 507 pass, 0 fail. Fail-first: with 8eb1f592's savedit.js, savedit.test.js gives 22 pass, 1 fail. Restored, tree clean. I did not run scout-check or editor-check (the author reports both ok).

- The updated entry uses the same formula as nonPlayers (savedit.js:324-339): name = common || "first second", key = fold(`${both} ${common}`). `both` there is trimmed, and the new names are trimmed and non-empty, so the two match. It changes the entry in place and only when the list was already read; otherwise nonPlayers reads the new names later from the tables.
- Other places that keep the name, checked:
  - editor.js:479 `model.people` maps the same objects nonPlayers returns (the human manager has no player row, +0x61 < 0, so his entry is the nonPlayers one), so it follows the change in place.
  - editor.js:611 (Managers search) reads `nonPlayers(m)` each time it draws.
  - `lists.managers` (scoutManager) is updated by the editor's own handler (f504b2f).
  - Scout's `index` (scoutIndex) holds players only.
  - career.js:115 and shortlist.js:63 read game.firstNames, secondNames and commonNames, which writeManagerName changes in place (`t.list[t.row] = text`).
- What can a player no longer see or do: nothing; the search now finds the new name and not the old one.
