# A guest stays behind the full "Initialising game data" bar

28 December 2026, found while testing `2026-12-28-guest-second-press.md`. Addresses read in the clean 3.9.68 exe.

## What happens

A human manager takes a club (Take Control, Yes) while another one is in the game. The other one's screen goes dark with
a full bar "Initialising game data", and no click of theirs does anything.

Seen in the browser with the engine of main 8f822c3: the friend on Enter Name, the host takes Barnsley. The friend gets the
bar's packets (opcode 7) and nothing after them, and a click on First Name sends nothing. It was still so after 7
minutes. In a new career the host's Finish does not start the game either: it waits for the friend.

## The cause

- "Yes" (`take_control_confirm_handle_input` 0x822c50) makes the new manager's map of what they know of each player
  (`FOG_OF_WAR::add_manager_map` 0x5afd70, call at 0x822e76, only when 0x9cc270 is set).
- The map shows "Initialising game data" (0x5aff39) by `send_network_status_message` 0x802f80 with channel -1: to every
  channel in use (its loop 0x80323c to 0x803308).
- At a guest the packet (opcode 7, 0x567013) draws the box and clears the Display's flag +0x12f551 (0x56704d). While it
  is 0 the guest's loop polls no input (0x7fdef1). Only a new screen or a redraw (opcode 3 or 9) sets it.
- The manager who took the club gets a next screen. Nobody sends the others anything. Manager Status is the exception:
  it builds itself again when the managers change (0x8209ee to 0x820a38), so a guest who waits there is not stuck.

It is the original's own mistake, so a PC host has it too. The same box from a save is followed by a redraw for all
(`redraw_screen` 0x802d00, at 0x7617ec and 0x762877), and our own online save does the same (`net_session.c` web_save).

## Who meets it

- The main site (engine 9e845b71) and main 8f822c3 both: the same test run fails on both engines.
- A new career, the host quicker than the friend: likely in real play, because the host is on Enter Name first and the
  friend comes while the host picks a club. Nothing frees it: the online save (every 5 minutes) waits for the career.
- A running career: a friend who looks at the squad is stuck when a third player takes a club. Seen with four players. On
  News the friend was not stuck, because the new manager's news draws that screen again. By the code the next
  online save frees a stuck friend, so after 5 minutes at most (not waited for in a run).
- Not when the friend waits on Manager Status, and not with attribute masking off (no map, no box).

What the players can do without the fix: the friend reloads the page and opens the invite link again. Tried: when the
friend's page closed, the host's career started at once, and the friend came back to Enter Name. Or the friend takes the club first.

## The fix

`draw_after_new_manager` in `src/recomp_rt/win/net_session.c`, browser hosts only: at the host's next screen loop poll after
a new map, `redraw_screen` for every channel, as after a save. It is on the host's side, so it helps every kind of guest,
the standard PC game too (it gets the original's own opcode 9; not tried with it). The PC build's code does not change
(`gcc -E` of the file is the same as on main).

Check: `tests/online/browser_two_pages.mjs` now lets the host take its club while the joiner is on Enter Name. Without
the fix it fails at "the joiner's Next reached the host".
It passes with the fix on the JSPI and the Asyncify engine (both in Chromium). In a career with four players the friend on
its squad gets the redraw (opcode 9) after the box, and its next click works. Not tested: a real iPhone, the deployed relay.
