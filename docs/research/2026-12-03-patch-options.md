# Patches of the CM0102 Patcher community as options: any club's finances, your manager's attributes

Asked by a player (December 2026): three patches he knew from Nick's CM0102 Patcher, in the game itself, optional.
This note covers two; the third (a 4th column of hidden attributes on the player profile) has its own note.

Source of the patches: Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher), `MiscPatches.zip`:
`SeeAnyTeamsFinancesV2.patch` and `Human Manager Attributes.patch` (Xeno, champman0102.net viewtopic.php?p=26692).
The repository has no licence file; nothing of it is copied here: each patch is a list of byte changes at file
offsets of cm0102.exe 3.9.68, and the runtime does the same in its own code behind an option. A file offset of the
.text section is the address minus 0x400000 (.text at 0x401000, raw 0x1000).

Both are exceptions to the rule that no option shows a hidden value (Mike, 3 December 2026); each settings line says so.

## any_club_finances (src/recomp_rt/win/club_finances.c)

The patch: `E8 1C 06 1A 00` -> `B8 01 00 00 00` at 0x6066f and `E8 A1 03 1A 00` -> `B8 01 00 00 00` at 0x608ea (our
copy of cm0102.exe has those original bytes).

In the game: both are in club_screen_draw_info_tab 0x460590 and both call human_manager_current_controls_club
0x600c90 (cdecl (club, skip_extra_checks, accept_any), 1 or 0):

- 0x46066c..0x46066f: push ebp, esi, edi (the club); call 0x600c90; 0x460677 test eax, eax.
- 0x4608e5..0x4608ea: push 1, 0, edi; call 0x600c90; 0x4608f2 test eax, eax; 0x4608f4 je 0x460bba (past the finance
  views).

The runtime wraps 0x600c90 and, with the option on, answers 1 at these two call sites only (tools/recomp/callsites.py
club_finances_view, club_finances_tab: return addresses 0x460674 and 0x4608ef); every other caller runs the check.

Seen (prematch.sav, Acireale, not the human manager's club): the View menu of General Info has General Info and Stats
off, and General Info, Stats, Finances, Income, Expenditure on; Finances shows Acireale's balance (GBP 25,393) and
transfer funds.

## manager_attributes (src/recomp_rt/win/manager_attributes.c, tools/recomp/manager_attributes.py)

The patch: 0x474a9a 7c -> eb, 0x474aa2 7d -> eb (always jump); 0x474abd, 0x474aca, 0x474ace, 0x474c03 two bytes ->
90 90; 0x47a670 and 0x47de27 six bytes -> 90 x 6 (never jump).

In the game: the human managers' staff records are the last 16 staff ids, [0xae2364] - 16 to [0xae2364]. Each patched
instruction ends a range test of the staff id ([ebx] or [ebp]) against ecx = [0xae2364] and edx = ecx - 16:

- the staff profile builder 0x870650: 0x874a9a jl 0x874ab9 and 0x874aa2 jge 0x874ab9 (around 0x874aa4..0x874ab1),
  0x874abd je / 0x874aca je / 0x874ace jl 0x874adc (around mov esi, 1 at 0x874ad0), 0x874c03 jge 0x874c0d;
- the Profile tab 0x87a510 (staff_screens_draw_profile_tab): 0x87a670 jl 0x87ccf2;
- the transfer tab 0x87dd80 (staff_screens_draw_transfer_tab): 0x87de27 jge 0x885719.

Each becomes rt_manager_attributes() || the jump (eb) or !rt_manager_attributes() && the jump (nops).

Seen (prematch.sav, Find, Non-Player, "Smoke"): off, Test Smoke's profile has the tabs Injuries & Bans, Contract,
Transfer, History; on, a Profile tab first, with his attributes (Adaptability 2, Coaching Goalkeepers 8, ...,
Coaching Style Fitness-based). A computer manager's attributes show in the original already.

## Checks

- tests/options: the defaults off and the lines in settings.txt.
- tests/smoke/patch_options_run.py: the screens above, off and on; and the same screens on and off (the View menu
  opened and closed; the profile's tabs shown and left), two game days, saved: the same bytes.
- Opening a screen can change the game in the original: in prematch.sav, opening Alavés's own Finances view (which the
  original shows) and not opening it give different saves after two days. So a run that opens the new view is not
  compared with one that does not.
- smoke_run.py: finances-on/off and manager-attr-on/off in SAME_SAVE_RUNS and MATCH_RUNS; both in the "off" run.
