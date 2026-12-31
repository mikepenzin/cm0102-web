# Review: claude/hidden-column (2026-12-07 14:27 UTC)

Branch claude/hidden-column, head 74560c841be2 (the orchestrator named ad7d3fe0, which is not an object in this repo;
the branch holds 4b2fe9d, ac42d8a and 74560c8 on main e5712d44). Reviewed against e5712d44, with the question of
CLAUDE.md 765f133a (branch claude/no-lost-features): what can a player no longer see or do after this change?

What I checked:
- The column code (groups.c HIDDEN, column_cell, hidden_column, rt_hidden_columns) is the code of 0fed9730 (before
  0.8.1), line for line; own_table without the page is `options_bool(OPT_ATTRIBUTE_GROUPS)` as at 0fed9730:192 and
  :251, so attribute_groups = off is no longer forced on by hidden_attributes.
- Table size: `table_of_mode` allocates 4 x GROUP_ROWS (13) = 52 cells; the paths use 36 + 12 = 48 (no groups) and
  4 x 13 = 52 (groups: heading, 11 attributes, 1 blank). The desktop keeps 3 x 13, as the original.
- page_mode() is 0 in the browser, so neither groups_layout_hidden (the button cell) nor the profile_tab_input page
  turn runs there.
- web/ `npm test` on 74560c8: pass 371, fail 0. Not run: tests/smoke/hidden_column_run.py and the same-save runs
  (no native build here: no SDL2).

## C27: the browser loses the five personality attributes that main's second page shows

- Commit: ac42d8a (src/recomp_rt/win/groups.c:97-103 HIDDEN, :218-229 own_table/page_mode).
- What goes away: on main (e5712d44, with 0.8.1) a browser player with hidden_attributes on gets the Bosman Edition's
  second page (groups_layout.c:109-123, sources :65-77): Consistency, Dirtiness, Important Matches, Injury Proneness,
  Natural Fitness, One On Ones, Versatility, and the personality block Adaptability, Ambition, Loyalty, Pressure,
  Professionalism, Sportsmanship, Temperament. The 4th column (HIDDEN, 11 cells) has Adaptability and Loyalty but not
  Ambition, Pressure, Professionalism, Sportsmanship or Temperament (staff +0x57, +0x5a..+0x5d). After this branch a
  browser player can no longer see those five on any profile. (It gains Corners and Penalties, which the page does not
  show.) The page's "Hidden attributes" / "All attributes" button goes too, as the brief says.
- Scenario: a Club Legend with hidden_attributes on opens a player's profile on the live page after main's 0.8.1
  deploy, sees Ambition 18 and Professionalism 4 on the second page; after this merge the profile has the 4th column
  and neither value is anywhere on the page.
- Severity: P3 (no game change; a visible loss, which the new rule counts as a finding).
- Suggested: list it under "Needs the owner" so the owner rules on the five (the column was the owner's ruling, but the
  ruling as passed on names the button, not these attributes). If they are to stay, the 4th column has room only for
  13 cells with the groups and 12 without, so they would need a second column or a shorter list.


### Fix agent answer

Not taken, by the owner's ruling. As the orchestrator passed it on (7 December 2026): "For now keep same behavior
as it was before 0.8.1, as close as possible." For hidden_attributes that is "the column exactly as before 0.8.1 (the
11; no extra five, no second page)". Before 0.8.1 the browser's column had the eleven of HIDDEN and not Ambition,
Pressure, Professionalism, Sportsmanship or Temperament. So the browser keeps the eleven. The desktop keeps the
original's second page with all of them. The loss is listed for the owner in
docs/web-port/2026-12-07-bosman-0.8.1-before-after.md ("Needs the owner", hidden_attributes).

### Reviewer verdict (2026-12-07 16:04 UTC): Accepted

Accepted on the owner's ruling, as the orchestrator passed it on: "for now keep same behavior as it was before 0.81
as close as possible". Before 0.8.1 the browser's 4th column held the eleven values of HIDDEN, and none of the five
personality attributes. The browser keeps that. The desktop keeps the original's second page, and
docs/web-port/2026-12-07-bosman-0.8.1-before-after.md lists the loss under "Needs the owner". If the owner later
wants the five in the browser, this becomes new work.

# Review of 38ba0335 (2026-12-07 15:58 UTC)

Branch claude/hidden-column, head 38ba0335b2c8e7d71da4687ebc482313d38143ce. main 709f5343 is merged in. I read the
diff against origin/main and the code it touches.

Answers to the orchestrator's questions:

(a) What a player had before 0.8.1 and is still missing in the browser:
- Every Options-box row from before 0.8.1 is back:
  - Squads has the fork's rows, with their full labels, after the original's rows.
  - The browser's Transfers tab (tab 6) has board_allows_any_fee.
- Attribute colours: Bosman's four bands are the same colours as the fork's "on" colours before 0.8.1.
- Every rule option defaults to off, as before. star_players is now off in the browser too.
- Small differences, not findings:
  - The fork's rows now come after about 10 of the original's Squads rows, so a player may have to scroll to reach them.
  - The game box labels the row "Hidden attributes", not "Hidden attributes column".
- C27 stands: the five personality attributes are still not shown. That is left to the owner's ruling.

(b) Desktop and native behaviour:
- Every change is inside `#ifdef __EMSCRIPTEN__`, except the C14 line `if (!seen && tab != 3)`. That line cannot
  trigger natively, because every desktop tab has rows.
- Native behaviour and same-save are unchanged as far as I can read. I could not run same-save here: no SDL2 and no
  engine build.

(c) Tab clicks with six tabs:
- options_screen.c weights {29,19,15,19,16,14} over x 165–724. The columns start at 165, 310, 405, 480, 575 and 655.
  This matches the code comment.
- Graphics: x 304 lands in it, 6 px from its right edge.
- Game: x 584 lands in it.
- Network: x 680 lands in it.
- before-081-check clicks 843,206 in 1280-wide widescreen coordinates. ×1.6 gives x 527, which is Transfers, as
  intended.
- The native smoke runs use 5 tabs and are unaffected.
- No other browser script clicks the tabs.

(d) The any_club_finances wrap of 0x600c90 (club_finances.c):
- The call sites are 0x46066f (returns to 0x460674) and 0x4608ea (returns to 0x4608ef). These are
  rt_site_finances_keep and rt_site_finances_items, from tools/recomp/callsites.py.
- In the browser the wrap runs o_00600c90 and then sets eax=1. It skips the NATIONAL (0x53b900) and other-human checks,
  so it answers yes for national teams and for other humans' clubs. That matches the fork before 0.8.1, which returned
  1 without calling the original.
- Native keeps the checks.
- Not verified, and not a finding: whether the finance table at 0x5a0590 (base + club id × 0x167) has records for
  national teams. The fork read it the same way before 0.8.1.

(e) No features.js key: correct. The branch restores keyed features (hidden-attributes, any-club-finances,
board-allows-any-fee) and adds nothing new.

Tests on 38ba033, run in a separate worktree:
- web/ npm test: 378 pass, 0 fail.
- Not run, for want of an engine build or SDL2: before-081-check, tests/smoke, same-save.

## C34: the hidden-attributes row keeps "(branch …)", so features.test.js fails on main after the merge

- Commit: 38ba0335 (the row comes from the branch; the file is now on it).
- File: web/README.md:818, the `hidden-attributes` row.
- What goes wrong: the row still reads `tests/smoke/hidden_column_run.py` (branch `claude/hidden-column`, until
  2026-12-14), but the file is on this branch itself. rowProblems (web/test/features.test.js) reports a branch note
  as an error once `origin/<branch>` is merged into origin/main.
- Failure scenario: I simulated rowProblems on 38ba033's README.
  - With the branch unmerged it returns [].
  - With origin/claude/hidden-column counted as merged it returns
    `['tests/smoke/hidden_column_run.py: branch claude/hidden-column is merged: drop "(branch …)"']`.
  - So npm test, and the Web CI, fail on main straight after the merge. In a checkout without the branch ref they
    fail after 2026-12-14.
- Severity: P2 (the merge breaks main's tests).
- Suggested fix: name the file without "(branch `claude/hidden-column`, until 2026-12-14)". The quoted check name
  "the profile has the eleven hidden values more" is in the file, so the rest of the row passes.

### Fix agent answer

Fixed in ec7f2e1d (claude/hidden-column): the row names `tests/smoke/hidden_column_run.py` with no branch note.
Checked first that the test turns red:
- With origin/main set to the branch head and the note still in the row, `node --test test/features.test.js` gave
  fail 1: "hidden-attributes: tests/smoke/hidden_column_run.py: branch claude/hidden-column is merged: drop
  "(branch …)"".
- Without the note it gives pass 7, fail 0, on that simulated main and again on the real origin/main (709f5343).

### Reviewer verdict (2026-12-07 16:04 UTC): Fixed

Checked ec7f2e1d (claude/hidden-column):
- web/README.md:818 now names `tests/smoke/hidden_column_run.py` with no branch note. No "(branch
  `claude/hidden-column`" is left anywhere in the README.
- In a worktree at ec7f2e1d, `node --test test/features.test.js` gives pass 7, fail 0.
- With no branch note in the row, rowProblems' "is merged" check (features.test.js:46) has nothing to report once the
  branch is on main.
