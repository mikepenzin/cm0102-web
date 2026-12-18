# CombineApps: appearances as one number (a player's request)

18 December 2026. The owner said yes to a player's request for the PC "CombineApps" patch (his friend's PC game shows a
player's appearances as one number). Result of the research: **the option is already in the game**, nothing to build.

## What the PC patch does

CombineApps and CombineAppsLeagueOnly (hodgy, Nick's CM0102Patcher): one byte at 0x886e0c, the `push 1` of show_subs
at 0x886e0b before the call of `PlayerStats::format_record_field` 0x7c2750 at 0x886e22 in the career rows of Player
History (`staff_screens_draw_history_tab` 0x885820). With show_subs 0 the cell shows record[0], all appearances
("20"), not `"%d (%d)"` of record[0] - record[1] and record[1] ("10 (10)"). The LeagueOnly patch also passes the
block's League record. The patches change that one cell and no other screen. Full reading, with addresses:
docs/research/2026-12-07-history-appearances.md.

## The fields

The 0x20-byte stats record (docs/research/2026-12-03-season-review-in-save.md): +0 all appearances, substitute ones
included; +1 the substitute appearances. Starts = +0 minus +1. The game's "10 (10)" is starts (subs); one number is +0.

## In the Bosman Edition today

Option `history_appearances` (enum `split` | `total` | `league`, default `split`, the original): came with the
Bosman 0.8.1 update (docs/web-port/bosman-base.txt). `src/recomp_rt/win/history_apps.c` changes the arguments of the
call at 0x886e22 only (tools/recomp/callsites.py `history_apps`), for field 1 only; it writes nothing to the game.

- `total` is CombineApps; `league` is CombineAppsLeagueOnly, with the difference that only the appearances cell
  changes (the patch put league figures in every column of the row).
- The browser: Settings, Squads, "History appearances" (web/settings.js GROUPS, key `history-appearances`), in
  web/features.js with its What's new line; texts in ten languages.
- Checks already there: tests/smoke/patch_options_run.py `history`, `history-league`, `history-days`,
  `history-total-days` (the screen with each value; the same save after game days with split and total).

## Other screens that show appearances

Every other caller of 0x7c2750 keeps the split: the Profile tab 0x870700 (its call returns to 0x875959, named in
clean_sheets.c), and the History tab's lower part (season totals, `PlayerStats::format_totals_field` 0x7c3060). The PC
patch does not change them either, so the friend's PC game shows the split there too. Changing them would go past
the patch: an owner's decision, not part of this request. Their code was not read for this note (the game's
executable is not in this session), so before any such change the calls at those addresses need reading and citing.

## Needs the owner

1. Nothing to build for the request as asked: tell the player the option is Settings, Squads, History appearances,
   `Total`. While it is in early access it is open to Club Legends only (its day is on the admin page, Early access).
2. Only if the owner wants more than the PC patch: the same choice on the Profile tab and the History totals. Not
   built; a new spec and the code reading above first.
