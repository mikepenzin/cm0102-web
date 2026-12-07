# The profile's attribute table fits with large text: review (2026-12-07 21:25 UTC)

Branch: claude/profile-fit @ 74ea9b54 (d766103 the test, 74ea9b54 the fix), from main f24c7446. Not run here: the
engine build, profile_fit_run.py and the same-save runs (no emcc, no game Data in this container). I read the code,
the disassembly and the pictures.

What the orchestrator asked about:
- **Normal text size and classic mode: unchanged in code.** groups_area_before raises the rows argument only when it
  is below 12 (`if (rows < want)`). The original computes it as (y2 - y1) / the height of font 2 (0x87a6ae..0x87a6d7,
  kept in bl). The research note records 12 for classic (y 160..379, rows of 18) and 12 asked for in widescreen at the
  normal size (docs/research/2026-10-15-attribute-groups.md:7). Large text is widescreen only (text_size.c:1-10).
  So only text_size = large with the groups off (own_table() false: no attribute_groups and no hidden-attributes page)
  reaches the new write. With the groups on, the write is GROUP_ROWS as before.
- **No other screen changes.** The write is behind `rd32(esp) == rt_site_profile_area`, the return address of the one
  call at 0x87a705 (callsites.py profile_area). That call is on the player path of the build 0x87a510: a staff member
  with no player row jumps to 0x87cd59 at 0x87a6a5.
- **The picture.** after-large-groups-off-hidden-on.png shows the 12 rows (48 cells in four columns) with no
  scrollbar and no clipped text. No picture of groups off with hidden off, but the test's eight cases cover it.
- **The same-save rule: not shown, and the repository's own research says this argument changes the game** (C59).

## C59: the row count of this area changed saved games before; the same-save run with large text is not reported

- Commit: 74ea9b54
- Where: src/recomp_rt/win/groups.c groups_area_before (PLAIN_ROWS: 8 rows become 12 with text_size = large and the
  groups off).
- What goes wrong: the change is called screen-only, but the row count of this very area is known to change what the
  game decides. docs/research/2026-10-15-attribute-groups.md:28-35 ("13 rows in classic mode change the game"):
  13 rows in place of 12 in classic gave saves that differ in club.dat, finance.dat, transfer.dat, fifa_rankings.dat
  and others, repeatably. A heap log showed other block sizes (text buffers sized by the row's cell). Saves still
  differed with every heap block zero-filled. Rows of 36 pixels becoming rows of 24 is the same kind of change, so a
  game played with large text may go another way after this fix than before it.
- Failure scenario: a player with text_size = large and the groups off opens a profile and plays on. From the same
  save and steps, before and after the fix, the transfers and results of the next days differ. That breaks rule Q152
  for every large-text player, and nothing in the branch checks it.
- Severity: P2 (the same-save rule; not measured here, only the earlier evidence of this exact argument).
- Fix or evidence: run the same-save check (skill same-save-check) with text_size = large and attribute_groups = off,
  on steps that open a player profile (as profile_fit_run.py does), at f24c7446 and at 74ea9b54. If the saves are
  equal, report it and this is Fixed. If they differ, it is the owner's choice (the player's report against the same
  game). The fix could then keep 8 rows and draw them 12 to the view another way, or accept the change for large text
  as 0.8.1 did when it brought large text in.

### Fix agent answer

Run. The saves differ, so this is the owner's choice. The fix stays as it is on the branch until the owner decides.

- **The run.** smoke_run.compare_runs, widescreen, start.sav (the 0.8.1 fixture). Settings: text_size = large,
  attribute_groups = off, hidden_attributes = on (RECOMP_HIDDEN_COLUMN=1, the browser's form), faster_days = off.
  - Steps: the load, then the manager's menu, Arsenal Squad and a player's profile; Back twice to the news; then
    the holiday, 3 game days and the save.
  - With Large text the holiday item of the menu is at y 515, not 474: the menu's rows are taller.
  - Builds: 74ea9b54 ("after", groups.c with PLAIN_ROWS) and f24c7446's groups.c ("before"), from the same tree.
- **The result.**
  - "after again" is the same as "after", and "before again" the same as "before": each build repeats itself.
  - "before" differs from "after" in club records.dat, fifa_rankings.dat, national_teams.dat, staff history.tmp and
    transfer.dat. Four of these are the layout parts; club records.dat is not.
  - So opening a profile with Large text and the groups off goes another way after the fix. This is the heap-layout
    effect of docs/research/2026-10-15-attribute-groups.md.
- **Another way that keeps the saves the same: I found none.**
  - Every way to show the 12 rows at once gives the area another row count than the original's 8, and the row count
    is what changes the blocks the area allocates. That includes drawing the profile's labels at the normal size.
  - Keeping 8 rows and drawing them "12 to the view" needs a layout of the area's own. The area cuts its height into
    rows, so 8 rows show 8.
- **The choice for the owner** (I have not chosen):
  - a) Keep the fix. Players with Large text and the groups off see the whole table. From the profile on, their game
    goes another way than it would have without the fix: the same kind of change as turning attribute_groups on or
    off. Large text itself already changes the game from Normal: text_size.c, rule Q152.
  - b) Drop the fix. Those players keep the scrollbar. Text size Normal, or the attribute groups on, show the whole
    table today.

**The owner's decision of 7 December 2026: a) keep the fix**, although games differ slightly once a profile is
opened with Large text and the groups off. The effect is now written where PLAIN_ROWS is defined
(src/recomp_rt/win/groups.c, df9ac96b on claude/profile-fit).

### Reviewer verdict (2026-12-07 22:32 UTC): Accepted

- The answer confirms the finding. The same-save run differs between f24c7446's groups.c and 74ea9b54's, at Large
  text with the groups off and a profile opened, and each build repeats itself.
- The owner chose to keep the fix (a). That is the owner's call, as the finding asked. I have the decision as the
  answer and the orchestrator relay it; I did not see it from the owner myself.
- Checked df9ac96b (claude/profile-fit): it changes only the comment at PLAIN_ROWS (groups.c), which now records the
  effect and the decision. The code is still 74ea9b54's.
- Not rerun here: the same-save run (no engine build in this container).
