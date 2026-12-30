# Review: claude/bosman-joiner-mode (2026-12-19 22:40 UTC)

Branch claude/bosman-joiner-mode, head 468e05280bfe25e525f2f288f1f7ce93b7bcec46, one commit on main 0bc9d39. Full review
(game runtime: net_core.c join block, display.c layout). **No findings.**

## What was checked

- **Block sizes.** The longest new block is 153 bytes: a version of 31, a password of 71, "display=classic". That fits
  the joiner's `block[192]`. The host's `pending[i].buf[256]` (read up to 255) holds it, and so does the bridge's
  HELLO_MAX 256 (onlinepc.mjs). Every format is checked by
  `snprintf`, so the block can't overflow. The old-format block (RECOMP_TEST_OLD_HELLO) is at most 137 bytes.
- **Compatibility.** `block_value` (net_core.c:811) matches only `key=` at the start of a line, so a host from before
  this commit ignores the display line: it reads version= and password= only. A joiner from before this commit sends no
  display line. Then `display[0]=0` and classic=0, which is today's layout. The relay test checks this at
  test_relay.c:338.
- **The flag's life.** `pending[i].classic` is reset on both entry paths: direct accept and relay incoming
  (net_core.c:764, :778). It is set only after "BOSMAN OK" and copied once in `nc_accept`. Each Sock is cleared with
  `memset` in `new_sock`, and handles only ever increase (`next_handle++`), so a joiner who leaves and rejoins can't
  inherit an old flag. Loopback and plain connections skip `check_pending`, so their classic flag stays 0; plain ones
  are still covered by `plain`.
- **Where the mode comes from.** `rt_screen_w` is set only in `win_read_settings` (display.c:41/44), and that is also
  where `nc_set_classic` is called. main.c:137 calls it before any network game, so the mode sent always matches the
  screen.
- **The Hidden attributes column stays.** groups.c:120 still uses `display_plain_joiner`. A Bosman joiner in Classic
  mode gets the classic layout and keeps the fourth column, as it does on a classic host. Only the standard PC game's
  joiner loses it, which was the owner's decision of 18 December.
- **The host's own screen.** `joiner_handle` returns 0 for the host's own screen, so neither predicate changes it.
- **Untrusted input.** The display value is copied into `display[16]` with a bound, and it only picks a layout.
- **What can a player no longer see or do?** Nothing is removed. A Classic-mode Bosman joiner of a widescreen host now
  gets the classic layout in place of the host's widescreen one, which is what the change is for. A Widescreen joiner
  and an old joiner are unchanged.

## Tests run (worktree at 468e0528, Release build)

- `net_core_test`: the two new display checks pass. The one failure is "item 4: the rest waits in the queue",
  test_net_core.c:96, which the author reports failing on main too.
- `relay_test`: all passed, including test_relay.c:338 (no display line) and :406 (display=classic).
- `net_scale_test`: ok.
- **Fail-first.** In net_core.c the hello was changed to always send "wide" and the host's classic flag was forced to
  0. Then test_net_core.c:324 and test_relay.c:406 fail. With the code restored, both pass.
- `web/`: `npm test` gave 1038 tests, 1031 pass, 0 fail. The new onlinepc test checks the longest block against
  HELLO_MAX.
- CI on 468e0528: Native completed, success. Web was still in progress when this was written.
- Not rerun: the author's network_text_run, network_display_run, network_drag_run and same-save runs (CLAUDE.md: they
  stay the author's).

## Notes (not findings)

- This is about the path through the bridge, and it was already true before this commit (6e9c5766, reviewed
  2026-12-19). A PC Bosman joiner who joins a browser host through the bridge (onlinepc.mjs) arrives as a plain
  channel. So even in Widescreen mode it gets the classic layout and the three-column profile, with no Hidden
  attributes column. The new onlinepc.mjs comment says so. It is for the owner to know about, and is unchanged here.
- The display mode is read once, at start-up. A player who changes Display in settings.txt sends the new mode after
  restarting, as the screen itself does.
