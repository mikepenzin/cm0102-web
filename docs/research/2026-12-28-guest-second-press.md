# A guest's second press of the same button ("double clicking at certain points")

28 December 2026. Report: a friend who joined an online game (the host on an iPhone, in the browser) said that all was
fine, but at certain points the mouse needed a second click, and that the host did not seem to have it. Whether the
friend played in the browser or on the standard PC game is not known. This note is about a guest in the browser; for a
guest on the standard PC game see `2026-12-18-pc-joiner-clicks.md`.

## Where a press is lost

All addresses read in the clean 3.9.68 exe. The guest runs only `run_network_client` 0x7fdc00.

- After a click (`Display::send_widget_click` 0x568560) the Display's flag +0x12f551 is 0 (0x56948f) until the host's
  answer (opcode 3 at 0x565ea6, or opcode 9 at 0x567470). In that time each pass runs the pump (0x68d520, call at 0x7fded8)
  and leaves out the input poll (`cmp [ecx+0x12f551], ebp; je` at 0x7fdef1). So a press goes into the button flag
  0xb67a34 and nobody looks at it.
- The loop sends a widget only when it is not the last one (`cmp di, [esp+0x10]` at 0x7fdf2c). Only a poll clears the
  last one (0x7fe1e8), and there is none in the wait.

Three ways to lose a press come from that:

| | Press | Lost when | Fixed here |
|---|---|---|---|
| 1 | the same button again, before the answer | always: the first poll after the answer gives the last widget again | yes |
| 2 | another button, before the answer | the answer comes more than 500 ms after the button went up (`PRESS_HOLD_LONGEST`, press_hold.h) | no |
| 3 | one that ends a text entry and hits a button | the answer to the entry comes that late, and the pointer has moved since by one pixel (the replay in user32.c asks for the exact place) | no |

It is the original's own loop: there a press made and ended in the wait was lost in every case. On a LAN the wait is a
few ms. Through the relay it is the round trip guest, relay, host and back, plus the host's own work, so a player meets it.
The host and a single-player game have no such loop, and lose none of these.

## Measured

The live engine (9e845b71), two pages in Chromium through the relay app, the guest's link slowed. The same input code
is on main. The host's answer came about 50 ms after the link's round trip (a round trip of 150 ms: 180 to 210 ms).

Offer Contract, the + of Weekly Wage pressed six times (the wage on the screen agrees with the count):

| | One press each | Counted |
|---|---|---|
| Host | 200 ms, 300 ms | 6, 6 |
| Guest, link 50 ms | 200 ms | 6 |
| Guest, link 100 ms | 200 ms | 4 |
| Guest, link 150 ms | 200 ms, 300 ms | 3, 6 |
| Guest, link 200 ms | 300 ms, 400 ms | 4, 6 |

Two squad tabs, the second pressed 120 ms after the first: both counted with an answer at 150, 400 and 700 ms, one with 1,000 ms.
Next on Enter Name while a changed name is open, a link of 600 ms: counted with a still pointer, lost with the pointer 1 px on; the second press worked.

No difference between guest and host, with presses about a second apart (link 150 ms): side bar menus and arrows, squad
and its tabs, a player's profile, tactics (tabs, menus, a right click), news and its tabs, the side bar while waiting for the other
human manager; mouse and touch; the first click after the page lost the focus.

## The fix

`client_loop_new_press` in `src/recomp_rt/win/user32.c`, browser build only: the first poll of the client loop that sees
a new press clears the loop's last widget, once for each press. A held press still clicks once (the rule of
`2026-10-27-network-code-reading.md`, section 11). The game takes one press for each answer, so presses faster than the answers are still not all counted.

`tests/online/browser_guest_presses.mjs`, six presses of one row on Select Nationality, a link of 200 ms, three rounds,
JSPI engines built from the same commit of main without and with the fix:

| One press each | Without | With |
|---|---|---|
| 300 ms, 400 ms | 6, 6, 6 | 6, 6, 6 |
| 250 ms | 3, 3, 3 (a second run 3, 4, 3) | 6, 6, 6 (twice) |
| 200 ms (faster than the answers) | 3, 3, 3 | 5, 5, 5 |

An earlier run at 250 ms with the fix gave 5 of 6 while the machine was also building an engine: the answers came later.
On Offer Contract with the fix (link 200 ms), + six times each 250 ms and each 300 ms: 6 and 6, the wage up by 600 each time.

What changes for a guest: a quick double click on one button is now two clicks, as it is at the host. "Continue Game" and
"Waiting For Players" are one button that switches (seen at the host: a press on "Waiting For Players" gives "Continue
Game" back), so a guest who double-clicks it can take the first click back. Not tried on a guest.

Loss 2 and 3 need a press to wait longer than 500 ms for the host. A press kept for seconds would act on a screen that
its player had not seen when pressing, so that is left for a decision.

The PC build does not change (the preprocessed `user32.c` is the same for Linux, Mac and Windows); its joiner has the
same loop, so the same loss. Not tested: the Asyncify engine (Safari, iPhone), real phones, the deployed relay, the right
button (`press_count` counts the left one only, so a quick second right click on one player is still lost).
