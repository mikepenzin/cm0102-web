# Review: claude/pc-profile-nationality (classic layout and 3 columns for a plain joiner)

Reviewed 2026-12-18 19:13 UTC by the review agent. Branch claude/pc-profile-nationality at 117d7071 (7 commits on 172c23f1).
Game code and networking, so a full review.

**No findings.**

## The slot-to-connection chain (display.c display_plain_joiner)

Every address was checked against the original's code (orig.dis):
- 0xb77c7a, the slot being built. Its writers: 0x5cd288 (a loop over the 16 slots calling 0x81fea0, then 0x7fc7e0),
  0x68d7bb/0x68d7d6 and 0x68d87e/0x68d88a (save, set 0, restore), 0x7ff75a/0x7ff770/0x7ff79f, 0x7ffa27/0x7ffabd
  (save and restore). Each one that sets a remote slot restores the old value after the build. So a redraw of the
  host's own screen runs with the host's slot.
- Slot records 0xb74c24 + slot*0x300. +0 is the network slot (written at 0x7ff6ef). +0x28 is the Display: 0xb77c94
  for the host and 0xca72f5 for a remote (0x7ff6d3/0x7ff724/0x7ff729). The function needs 0xca72f5, so the host's own
  slot never matches, whatever the connections are.
- Network = [0xb77c90] (ScreenManager 0xb74450 + 0x3840). The connection index is [Network+0x4b8+2n] (0x77adad in
  send_packet 0x77ac30). Network is the TcpIp object itself (ecx=esi at the call of 0x8ae8d0), and 0x8ae8d0 reads
  table=[ecx], handle=[table+4*index] (0x8ae8d1..0x8ae8f6). The branch reads them in the same order.
- Range checks: slot 0..15 and n 1..16. An index < 0 returns "not plain". The index has no upper bound, but the original
  itself indexes the table the same way, and the read is only compared, so nothing is written.

## A joiner who leaves or rejoins

nc_plain(h) looks for an accepted, plain sock with handle h. Once a joiner's sock is closed, the stale handle matches
nothing and the answer is 0: the host's layout, today's behaviour. A rejoin goes through nc_accept again, which sets
`plain` again from hn_plain(s) for the new sock. A Bosman joiner who gets a handle number freed by a PC joiner gets a sock
with plain=0, so it does not inherit the classic layout. With no plain sock at all (a host whose joiners are all
Bosman, or a single-player game), every call returns 0 and nothing changes against main.

## Nothing outside a remote slot's build changes

- joiner_screen() needs `rt_screen_w != CLASSIC_W` and display_plain_joiner(). It is used in three wraps: comp_text
  0x4aeaf0, widget_create 0x55f990 (the from_comp_text height scale) and text_width 0x5e5ad0. All three run inside a
  screen build for the slot in 0xb77c7a. The host's own builds fail the Display test above.
- groups.c: `groups.hidden` is set at the start of the profile build (0x87a54f, tools/recomp/hidden_attributes.py) and
  read by rt_groups_cells within the same build (0x87a81e). `git grep rt_hidden_active` over src and tools finds no
  caller outside that build. So the 3 columns are only for the plain joiner's profile. The option itself
  (OPT_HIDDEN_ATTRIBUTES) is not changed, and nothing is written to a save.
- What a player can no longer see or do: nothing for the host or a Bosman joiner (the 4 Bosman checks of
  network_text_run.py keep today's screens and the 4th column). The PC joiner loses the 4th column, which their client
  cannot show anyway; the owner chose 3 columns (7b035f38, research section 11).

## text_width with large text

The joiner path sets text_size_normal(1), calls the original, then sets it back to 0. While it is on,
rt_text_size returns the unscaled size, so a PC joiner gets the classic width for large text too. If the call unwinds
(rt_unwinding), o_005e5ad0 still returns to the wrap in C, so the flag is reset. The early return skips the
TRUE_WIDTH widescreen rounding, which is right for a classic-sized screen.

## The parked branch claude/pc-joiner-double-click

It is not needed by this branch: neither is an ancestor of the other, and this branch's tests and code make no use
of its pace change. Both edit src/recomp_rt/win/net_core.c, and `git merge-tree` reports a content conflict there.
Whoever resumes the parked branch after this one merges will resolve it (both add to the Sock struct and nc_accept).

## Checks

- options_test built and run on 117d7071 in a worktree: ok.
- CI on 117d7071: Native completed success; Web was still running at the time of review.
- network_text_run.py (11/11), network_display_run.py and the same-save runs need the full game Data. They are the
  author's runs (CLAUDE.md), as stated in 117d7071's message, and were not rerun here.
