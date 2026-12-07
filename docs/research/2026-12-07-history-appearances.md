# Player History's appearances as one number, or league only: history_appearances

Asked by the owner (December 2026, docs/features/patcher/combined-appearances/README.md): the patches CombineApps and
CombineAppsLeagueOnly (hodgy, Nick's CM0102Patcher, `hodgy Patches/`) as an option. The repository has no licence
file; nothing of it is copied: each patch is a list of byte changes at file offsets of cm0102.exe 3.9.68 (offset +
0x400000 is the address), read here only to find the place. The runtime makes its own change behind the option.

## The original

### The field: PlayerStats::format_record_field 0x7c2750

thiscall (ecx = the stats object; args: record, field, text, size, show_subs, show_apps, show_zero), `ret 0x1c`.

- Field 1, appearances (the case at 0x7c27f3): when record[1] (the substitute appearances) is not 0 and the fifth
  argument ([ebp+0x18], show_subs) is not 0, it writes `sprintf(text, "%d (%d)", record[0] - record[1], record[1])`
  (the format string at 0x99cc58), starts and substitute appearances. Otherwise it writes record[0], the total
  (0x7c27f3..0x7c2815).
- record[0] is all appearances, record[1] the substitute ones: the total is record[0] alone.

### The History tab: staff_screens_draw_history_tab 0x885820

The function runs past the map's size (0xd10); the code below is still its own (it jumps back to 0x8863e4).

- The career rows: the loop 0x886929..0x886e92 starts with ebp = [esp+0x54] + 0xd9 and steps 0x102 bytes per
  season block (0x886e92). A block holds 6 rows of 0x2b bytes, one per category. The category names come from
  0x7c14b0 through its jump table 0x7c1644: 1 Non Competitive, 2 League, 3 Cup, 4 Continental, 5 International,
  6 Senior Club.
- ebp + 4 is the record of the row drawn in the career list, the Senior Club row (category 6). The League row of the
  same block is 4 rows before it: record - 4 x 0x2b = record - 0xac.
- The row's columns: an inner loop walks a list of field numbers (esi = 0xa84a9c for a goalkeeper, else 0xa84a84,
  0x886da6..0x886db0; 0xff ends it, 0x886dbf) and formats each with the one call of 0x7c2750 in the loop: the pushes
  0x886dec..0x886e1b, the call at 0x886e22 (return address 0x886e27), the field `[esi]` (0x886dec, 0x886e05).
  Appearances are field 1. Two paths: when the row's word at record + 0xe ([ebp+0x12], 0x886dce) is negative, the
  first two columns go through 0x886dec (show_zero 0) and the rest are left empty; otherwise 0x886e05. Both push
  show_subs = 1 (0x886df2 and 0x886e0b).

## The patches

- CombineApps: 0x886e0c `01 -> 00`, the immediate of the push at 0x886e0b: show_subs = 0 on the path 0x886e05, so
  the column shows record[0], one number (the path 0x886dec keeps its 1).
- CombineAppsLeagueOnly: the same byte, and a jump at 0x886e17 to code the patcher adds at 0x966c2c
  (`lea edx, [ebp-0xa8]; push ecx; push edx; jmp 0x886e1c`): the record pushed is the League row's
  (ebp + 4 - 0xac = ebp - 0xa8). The pushes serve every column of the row (the inner loop above), so the patch shows
  league figures in every column (goals and the rest).

## The Bosman Edition: history_apps.c

The runtime already wraps 0x7c2750 (clean_sheets.c, `stats_record`). `rt_history_apps_args` runs first in that wrap:
at the call site 0x886e22 only (tools/recomp/callsites.py `history_apps`, the return address on the stack), on
both paths, and for field 1 only, it changes the arguments before the original runs:

- `split` (the default): nothing; the original.
- `total`: show_subs = 0, as CombineApps.
- `league`: show_subs = 0 and the record is the League row's (record - 0xac), the appearances only. Unlike the patch,
  the other columns stay Senior Club figures: the option is about appearances.

Every other caller of 0x7c2750 (the profile, 0x875959, and the rest) runs unchanged; so does the lower part of the
History tab, which keeps the split. The change writes nothing to the game: two games with the option at different
values play the same (tests/smoke/patch_options_run.py `history-days`).
