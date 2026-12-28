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

