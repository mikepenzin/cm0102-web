# Review: claude/manager-rename @ 8eb1f592 (from main 7dcd9cdb)

Reviewed: 2026-12-08 19:11 UTC. Commits: f504b2f (savedit.js humanManagers, managerName, writeManagerName; editor.js Name section on the manager card; nine languages; tests), 8eb1f59 (README).

Checks on 8eb1f592 (worktree): `npm test` 506 pass, 0 fail. `I18N_STRICT=1 node test/i18n-check.mjs`: all ok. Fail-first: with main's savedit.js, savedit.test.js gives 19 pass, 3 fail. Restored, tree clean. I did not run scout-check, editor-check or the same-save runs (no engine or Data here; the author reports them PASS).

The original, read at the cited addresses (scratchpad/orig/cm0102.exe):
- load_database 0x52a9d3..0x52aa4e: for i, staff[count - i] +0 = count - i, +4 = first_names count (0xae2398) - i, +8 = second_names count (0xae239c) - i, +0xc = common_names count (0xae23a0) - i. So the 16 places have name rows of their own, at the same distance from each table's end. That is the `own` check in managerRows.
- Enter Name: `push 0x1a` at 0x8210b7 and 0x8211b2, 26 bytes = 25 letters + NUL. MANAGER_NAME_MAX 25 matches.
- build_save_game_summary 0x5920c0..0x5921ac:
  - Place i (ebx) reads staff row count - 1 - i (0xae2364, stride 0x6e).
  - It only fills the place when +0x5f == 1.
  - It writes the name with 0x53dba0(staff, buf + 0x7e4 + i*0x78, 0xc8, 1).
  - The club goes at +0x3c ('<%s - Club Name(' 0x9c80f4 / club name).
  - 0x53dba0 with flag 1 writes the common name when there is one, else "%s %s" (0x98f0b8) of first and second.
  So the place holds "first second" for a manager with no common name. That is what writeManagerName compares (`held === old`) and writes.
- The longest text is 25 + 1 + 25 = 51 bytes, inside the place's 0x3c (60) bytes before the club, with a NUL after it. It only writes when the place holds his old name, so another manager's place is never written. The place index (count - 1 - row) is the same mapping as the game's.

Asked points:
- A name shared with another person: the rows are the place's own (load_database), so no one else points at them. A save or data set where his rows are not the count - i ones is refused (`own`), with nothing written.
- Guests and players without access cannot reach it. The Name section is inside the manager card, which opens only from the Managers box, and the box shows only the lock when `featureAccess('manager-attributes')` is locked (editor.js:594-595).
- Text: neither name may be blank; at most 25 letters; only 0x20-0x7e and 0xa0-0xff. Rows are read and written as Latin-1 (savedit.js:570, 680).
- What can a player no longer see or do: nothing. The card gains a section; the attributes and the rest are as before.

## C72: renaming the manager is a new feature that rides on the gate of an older one (CLAUDE.md: every new feature is Club Legends' first)

- Commit: f504b2f
- File: web/editor.js:643-648 (the Name section, shown whenever the manager card opens), web/features.js:22-24 (`manager-attributes`, whose line says "Change any manager's or coach's attributes").
- What goes wrong: CLAUDE.md says every new feature is Club Legends' first, with its own line in web/features.js (skill early-access). The rename has no key of its own. It opens with whatever state `manager-attributes` has. If that feature's day has passed, every player gets the rename at once, with no Club Legends period, no Early access badge and no What's New line. The features.js line also does not mention names, so What's New never tells anyone it is there.
- Failure scenario: `manager-attributes` is open to everyone (its period over). After this deploy, every player sees the new Name fields on the manager card the same day, and Club Legends never had it first.
- Severity: P3 (a CLAUDE.md rule; no data at risk).
- Suggested fix: a key of its own in features.js (e.g. `manager-name`, where 'squad-hub', a line "Change your manager's name, on the Staff tab"). Show nameHtml only when `featureAccess('manager-name')` is not locked, with its badge. Add an early-check case for the lock (skill early-access, step 6). If the owner prefers to keep it under the old gate, the author records that under "Needs the owner" and the owner says so.

### Reviewer verdict (2026-12-08 19:11 UTC): Accepted

Accepted on the owner's decision, as the orchestrator relayed it on 8 December: "it will be as part of current release of managers editor". The rename ships under the existing `manager-attributes` gate, with no key of its own and no separate Club Legends period. CLAUDE.md lets the owner decide this. There is no fix agent answer under C72; this verdict rests on the orchestrator's message only. I did not see the owner's words myself. The code was otherwise clear in this review, so the branch has no open finding.
