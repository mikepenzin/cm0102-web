# A friend's password box ignored typing until it was clicked

31 December 2026, found while answering a host's report (Finish stays grey at Manager Status). A friend who joined a restored
game clicks their name, the password box opens, and what they type goes nowhere until they click the box. The host's box takes the
typing at once.

## Why

- The host makes the box (0x822ec0) with a field that is active from the start (widget flags 0x18). It reaches the friend active
  too: `Guio::init` 0x5ee150 sets its cursor to 0 (0x5ee477..0x5ee48e; the widget's +0x44, -1 when nobody types).
- The friend's click on the name still counts as held then: the button flag 0xb67a34 stays 1 until the window procedure gets the
  button's release (0x68d9f8..0x68da03). The next input poll's text entry (0x5617c0) sees a press outside the field
  (0x5618d6) and ends the typing: the cursor is -1.
- Traced in the browser, a local relay, the button down for 15 ms: the box came at 71 ms with cursor 0, and -1 at 89 ms. The same
  with 100 and 400 ms. The host makes its screen after its own click is over, so its cursor stays 0.

This is the original's own logic, so two PCs can do the same (by reading; not played there). Once the release is counted before the
box arrives, on a slow connection, the field should stay active (by reading).

## The change

`src/recomp_rt/win/user32.c`, browser build only (`press_is_spent`). Since 0.7.0 a press that gave a widget gives nothing on a host
screen that comes after it, but the poll still ran with the button flag set. Now such a press ends there: the flag goes before the
poll, and the next press sets it again. Only at the poll of a joining game's client loop (0x7fdf17), and only after a new host screen
(opcode 0). The wheel and the scroll keys set the same flag themselves, for a count of passes in 0xb67a3c (0x5621f0), and are left
alone: the first version stopped them on every screen that a click had opened (review C398). It sends the host nothing and changes no value of the game: the friend's page only types where it did not.

The code of the PC build is the same: `user32.c` without its `#include` lines through `gcc -E`, without `__EMSCRIPTEN__`, is equal to
main's to the byte. A friend on the PC game keeps the original's box: click it first. The page's own message says so to a friend in the
browser ("Click the dark box…", web/onlineui.js), and stays right: a click in the box does no harm.

## Checks

`tests/online/browser_friend_password.mjs` (new, by hand): host and friend, the real engine, the button down for 15, 100 and 400 ms,
typing with no click in the box, then Enter and Ok. On the engine before (JSPI, no delay): nothing typed, all three. After: typed at
once, all three, with JSPI and with Asyncify, each with no delay and with a link of 200 ms; the friend has their team back. It also turns
the wheel and presses the arrow key on the list of clubs, which a click opened: the list moves, as before the change. All in
Chromium. `browser_two_pages.mjs`: all ok.

`browser_guest_presses.mjs`: all ok in 4 of 7 runs with JSPI and in the one with Asyncify; the engine before: all ok in 5 of 5. With
C398 fixed: one run, JSPI, all ok. Each
failed run began with one double click on Continue Game counted twice. That fault is not this change:

- It needs the host's answer to its own Continue Game (opcode 9) to reach the friend between the release of the first press and the
  second press. With that packet held and let go 55 to 83 ms after the first press, the engine before counted twice in 4 of 4 rounds
  and this one in 5 of 8.
- A build that logs each press ended by `press_is_spent`: in those five rounds the first came 342 to 387 ms after the first press,
  and the second click had gone out at 125 to 170 ms.

So a guest's double click can still take Continue Game back, as before; to be looked at on its own (the case of review C628).
