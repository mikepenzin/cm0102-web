# Review: claude/friend-field-focus @ c7c8d845, then c6956d65

31 December 2026, by the second reviewer. Base: main 1d6751cd. One commit: 22 lines in `src/recomp_rt/win/user32.c` (browser build only), a real-engine
test, a research note, README, skill.

**Verdict on c6956d65: ready to merge. C398 is Fixed, no new finding.** On the first commit it was: **not ready. C398: a friend in the browser can no longer scroll a list with the wheel, the arrow and page keys or two fingers on a host screen that
their click opened, until they press the button there. One condition more puts it right.** For the rest the change does what it says, and no press is swallowed.

**Read:** the difference, all of `input_poll` and the press code around it, `press_hold.h`, `net_core.c` nc_resets_in, and the original: the input poll 0x55f620, the
field 0x5617c0, the pump 0x68d520, the window procedure 0x68d630, the wheel's and keys' click 0x803390 and 0x5621f0, the client loop 0x7fdee0..0x7fe1ec.

## C398: The wheel, the scroll keys and two-finger scrolling do nothing on a new host screen

- **Where:** src/recomp_rt/win/user32.c, `press_is_spent`.
- **What goes wrong:** the button flag 0xb67a34 is not only the button's. For a notch of the wheel (0x68d955) and for the arrow and page keys the original moves
  the pointer to the scroll arrow, sets that flag itself (0x562203) and holds it for a count of passes in 0xb67a3c (0x56220d). That is no new press: `press_count`
  stays that of the friend's last click. So on each host screen which that click opened, `press_count == gave_press`, the resets differ and the flag is set: the
  new code takes the flag off before the poll, and the list does not move. It stays so on that screen until the friend presses the button there.
- **Who:** every friend in the browser, on every list a click opened (squads, player search, fixtures). On a phone two fingers are the wheel (`web/touch.js`).
  The host, offline play and the PC game are not touched. The network research note counts "the wheel and key clicks that hold 0xb67a34 for a count of
  passes (0xb67a3c)" among what must stay as before (docs/research/2026-10-27-network-code-reading.md, "What stays as before").
- **Seen:** `press_is_spent` and the two lines that use it, cut out of the file and compiled, with the flag, the counter and the pump as in the original:

  | On a screen that a click opened | main | this branch | with the fix below |
  | --- | --- | --- | --- |
  | 5 notches of the wheel | 5 rows | 0 rows | 5 rows |
  | a key of 6 passes | 6 rows | 0 rows | 6 rows |
  | a notch after a click there | 1 row | 1 row | 1 row |

  Not run in the real engine: there is no compiler for it in this session. The friend's screen is drawn by their own game (0x55f300 lays its
  lists out at 0x55f471, which sets the scrollbar 0xad9c58 at 0x403752), so scrolling works for them on main (by reading).
- **Severity:** P2, something a player can no longer do.
- **How sure:** sure of the code; the real engine should show it in a minute.
- **Fix:** a flag held by the counter is not the press: `... && rd32(g_mem, 0xb67a34u) && !rd32(g_mem, 0xb67a3cu)`, the same test that `held` uses below. While
  the wheel or a key holds the flag, the counter is at least 1 at each poll (the pump clears both together, 0x68d52f..0x68d537), so this covers it whole. A check
  in the real engine: a friend opens a screen with a long list by one click, turns the wheel without a click, and the list's first row changes; it fails now.

### Fix agent answer

Taken as you propose: `press_is_spent` leaves the flag alone while 0xb67a3c counts. A release of the real button does not use that
counter (0x68d9f8..0x68da03 clears the flag itself), so short clicks are covered as before. The check first, in the real engine
(`browser_friend_password.mjs`): on the list of clubs, which the friend's click on Next opened, four notches of the wheel and three
presses of the arrow key, no other click. Main: first row 0, 24, 42. c7c8d845: 0, 0, 0. With the fix: 0, 24, 42,
with JSPI and with Asyncify over a link of 200 ms, and the password box takes the typing at once in both.

### Reviewer verdict (31 December 2026, c6956d65): **Fixed**

The condition is the one proposed, and nothing else of the engine changed. The small program above, made again from the new file, gives main's numbers in all three
rows. The author's check scrolls as a friend, on a list that a click opened, and failed before the fix. The PC build: `user32.c` without its `#include` lines through
`gcc -E` is main's to the byte (run here). It merges with main 1d6751cd without a conflict (the result was not run).
CI on this head when I looked: 12 queued, none finished; on c7c8d845 all 13 passed. Not run here: the real engine (the author did, JSPI and Asyncify, in Chromium);
by nobody: two fingers on a phone, Firefox, Safari.

## The questions asked

**Can it swallow a press meant for the new screen?** No, but for C398. All by reading:
- *Fast clickers:* each button down has a new number, so a second press is never the one that "gave a widget". It goes to the new screen as on main. If it already gave
  a widget on the old screen and a new screen comes after that, it gave its click; main gives the rest of it nothing too, while the button is down.
- *A press that ends a text entry and then hits a button (Enter Name, Next):* both polls are on one host screen, so nothing is taken. If a new screen comes between
  them, main drops the second part as well.
- *A single tap on a phone:* it reaches the engine as a move, a down and an up, like a click.
- *The host and offline play:* the flag is touched only at the poll of a joining game's loop (return address 0x7fdf1c). Elsewhere the new lines only note two numbers.

**The double click on Continue Game counted twice: rarer, equal or more often?** Equal. The loop takes the second click when a poll with no widget came between the two
(0x7fe1e8 clears the last widget). On main a held press already gives nothing after a new host screen, at the same poll. The change differs only while the button is up and the
flag is not yet taken off, which ends at the next pump: a poll earlier at most, and only if the second click falls into that moment. The author's figures fit: in the
failed rounds the first press ended by the new code came 200 ms after the second click had gone out. Five good runs before and 4 of 7 after are too few to say more. The
fault is main's, and worth its own look.

## What can a player no longer see or do after it?

C398. Nothing else found.

## Run here

- The small program above. The PC build: each new line stands inside `#ifdef __EMSCRIPTEN__` (read).
- CI on this head when I last looked: 2 passed, 11 running, none failed. It does not scroll as a friend, so it cannot show C398.
- Not run: the real engine (the author ran it in Chromium), Firefox, Safari, a real phone, a friend through the deployed relay.
