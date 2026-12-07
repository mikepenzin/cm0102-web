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
