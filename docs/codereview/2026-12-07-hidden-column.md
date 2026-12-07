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
