# Review: claude/fix-native-season-name-rows (light, test only)

Branch head e8c6c2863e049bd7c8a36530285d618500a92dd1. It adds two no-op stubs to tests/recomp/test_season_name_rows.c
and changes no game code.

### Reviewer verdict (2026-12-15 07:20 UTC): no findings

- **Why the test needs them.** The test `#include`s season_records.c and links no other runtime file (CMakeLists.txt:285).
  Since the squad-size merge, season_records.c calls squad_size_pick_before and squad_size_pick_after (season_records.c
  1411 and 1414 on main). Main's test does not link: gcc says `undefined reference to squad_size_pick_before` and
  `squad_size_pick_after`.
- **Can the stubs hide a real check?** No. Both calls are only inside `RT_WRAP(006db500, team_pick_log)`, the team pick
  of a match. The test never calls that wrap: it calls the name-row functions, build_index, name_id and the
  seasons_db helpers. So the stubs are linked but never run. They follow the file's existing pattern of stubs for
  season_records.c's other neighbours, such as season_national_fill at line 64.
- **Run here.** gcc at e8c6c286 (`-Isrc/recomp_rt -Isrc/recomp_rt/win`): it builds, prints "season name rows: all ok",
  and exits 0.
- **CI.** Native run 49486581292 on e8c6c286 succeeded.
- **What can a player no longer see or do?** Nothing. Only a test file changes.
