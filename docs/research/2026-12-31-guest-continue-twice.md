# A guest's double click on Continue Game counted twice (F219)

31 December 2026. A friend who double-clicks Continue Game while another manager presses theirs could be back at not waiting: the
second click took the first one back, and the others waited for them. Seen before in review C628 (docs/codereview/2026-12-28-guest-double-click.md),
which left it as main's; found again while testing the friend's password box.

## Why

- The side bar's button is one widget with the id 0x3e8, as Continue Game and as Waiting For Players (0x75e55b, 0x75e403).
- After a click goes out the client loop 0x7fdc00 polls no input until its ready flag is set (Display +0x12f551, tested at 0x7fdef1). A
  second press in that time is the same widget as the last one, and the loop drops it (0x7fdf2c).
- When another manager presses Continue Game or takes it back, the host changes the label Player Waiting on the other screens: three
  opcodes 8 and a 9. That 9 sets the ready flag too. If it comes while no button is down, between the two presses, a poll without a
  widget clears the loop's last one (0x7fe1e8), and the second press goes out as a new click.
- By chance it is rare: 2 of 98 rounds on the engine before. With the host's packets held and let go 55 to 83 ms after the first press (up after
  50 ms, the second down after about 90): 4 of 4 rounds.

## The change

`src/recomp_rt/win/user32.c`, browser build only (`continue_again`, `continue_goes_out`). The host answers a click on this button with a new
screen (opcode 0). So once such a click goes out, the button 0x3e8 gives the loop nothing until that screen has come, for 2 s at most; and
a press that went down before the screen came gives it nothing after. No other button changes. The PC build is the same code.

A second click on purpose works as before: once the answer is there and the button says Waiting For Players, a click takes Continue
Game back, with the mouse and with Space. Before the answer is there the friend still sees Continue Game, and a second press did nothing
before either (link 600 ms, 0.4 s after the first: one click, on both engines). If no answer comes, the button works again after 2 s.

Not changed: on a link so quick that the answer comes between the two presses, a double click is on and off, as at the host's own button.
A friend on the PC game has the original's loop, so it can still happen there.

## Checks

`tests/online/browser_guest_presses.mjs`, two new rows and the Space key: the host's answer let go between the two presses, six rounds; on,
then off on purpose, 0.2 to 2.1 s after the answer.
On the engine before, the first of these rows fails (2 clicks in the second round). With the change the whole check is all ok: JSPI and
Asyncify at 200 ms, and JSPI at 600 ms (`--link 600 --every 900`), one run each of this version of the check. Five more runs, three with
JSPI and two with Asyncify, were all ok with the rows on purpose timed from the first press instead. `browser_friend_password.mjs` (JSPI,
and Asyncify at 200 ms) and `browser_two_pages.mjs` (JSPI): all ok. All in Chromium.
