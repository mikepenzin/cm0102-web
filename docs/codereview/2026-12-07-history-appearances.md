# Option history_appearances: review (2026-12-07 21:19 UTC)

Branch: claude/history-appearances @ 75a6f47f, from main e466abc0. No findings.

The checks:
- npm test: 417 pass, 0 fail.
- I18N_STRICT=1 i18n-check: all ok.
- options_test (tests/options/test_options.c, built with gcc as CMakeLists.txt:131 does): ok.
- settings-check: all ok. The engine locks history_appearances for a player who is not a Club Legend, and unlocks it
  for one.
- early-check: all ok.
- Not run here: the same-save runs and the wasm build (no emcc, no game Data in this container).

What the orchestrator asked about:
- **With split, the bytes and the screen are the original's.** rt_history_apps_args (history_apps.c) reads the return
  address and the field, then returns at `mode == HISTORY_APPS_SPLIT` before any write. The stats_record wrap
  (clean_sheets.c) then runs as on main. The original's arguments, read at 0x886dc7..0x886e27, match the note:
  - the path 0x886dec pushes show_zero 0, show_apps 0, show_subs 1; the path 0x886e05 pushes 1, 0, 1;
  - both pass the record as `lea [ebp+4]` and call 0x7c2750 at 0x886e22.
  - show_subs is the fifth argument, [ebp+0x18] in the callee. 0x7c27fa tests it before the "%d (%d)" of
    0x7c27f3..0x7c2815, and the wrap writes esp+4+4*4, that argument.
  - A row whose word +0xe is negative and whose column [esp+0x24] is 2 or more gets an empty text with no call
    (0x886dd7..0x886de5), so the wrap never sees it.
- **Only this caller is changed.** The test is `rd32(esp) != rt_site_history_apps`, the return address 0x886e27
  (callsites.py: the call plus 5). Only the call at 0x886e22 returns there. Every other caller of 0x7c2750 returns
  elsewhere, and so does the lower part of the History tab. Field 1 only: the clean-sheets column at the same site
  (clean_sheets.c IN_HISTORY 0x886e27) still gets the Senior Club record in league mode, because only field 1's
  record is moved.
- **league mode.** The rows are 0x2b bytes, six to a block of 0x102 (0x886e92), and the record is at row + 6 (ebp + 4
  = base + 0xdd = 5 x 0x2b + 6). So the League row's record is record - 4 x 0x2b = record - 0xac, as
  SENIOR_TO_LEAGUE has it.
- **The CLAUDE.md rules.** The option has its own features.js key (history-appearances, where: patches), is on its
  settings.js row (GROUPS, the fifth field), is in KEPT_OPTIONS, and has its texts in all nine tables. Nothing a player
  has is taken away: split, the default, is the original's.

## Reviewer note (2026-12-07 21:20 UTC): the new head 5c919d09

5c919d09 merges main f24c7446 into 75a6f47f. Against main f24c7446, the branch changes exactly the lines that
75a6f47f changed against e466abc0 in src/, features.js, settings.js and gameoptions.js. The other files are the same
28, with the conflicts only in the i18n tables. Checks on 5c919d09:
- npm test: 422 pass, 0 fail.
- I18N_STRICT=1 i18n-check: all ok.
- settings-check: all ok.

Still no findings.
