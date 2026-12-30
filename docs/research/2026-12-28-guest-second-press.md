# A guest's second press of the same button ("double clicking at certain points")

28 December 2026. Report: a friend who joined an online game (the host on an iPhone, in the browser, on the main site)
said that all was fine, but at certain points the mouse needed a second click, and that the host did not seem to have
it. The friend played on the standard PC game 3.9.68 (learned after the first part below was written). So:

- "A guest on the standard PC game", next, is about this report.
- The rest is about a guest in the browser: a real loss found on the way, with its own fix. It does nothing for this friend.

## A guest on the standard PC game

Run with the real program: cm0102.exe 3.9.68 (SHA-256 0c78e7da..., unchanged) under Wine 6.0.3, joined by its own Join
Network Game through the relay app and its PC address (`onlinepc.mjs`) to a browser host with the main site's page and
engine (9e845b71). A small TCP proxy between the game and the relay noted each packet and added the delay. "Link" is the
round trip guest, relay, host and back; the host's answer came 12 to 20 ms after it, in one piece. Clicks of 60 to 90 ms.

| | What the player does | What happens | Whose |
|---|---|---|---|
| A | types in a text box, then clicks Next once | the click only closes the box (the packet names the box, type word with bit 0x08); Next is lost when the press ends before the host's answer. Link 150 ms: Next worked 0 of 3 times (the beta, main 8f822c3: 0 of 3), link 45 ms: 3 of 3 | the original's, over any slow link |
| B | clicks again before the answer to the last click | the press is lost, any button. Six squad tabs: link 150 ms, one each 250 ms: 6 of 6; link 300 ms: each 250 ms 3 of 6, each 350 ms 6 of 6. A contract's +: link 150 ms, each 200 ms 5 of 6; link 300 ms, each 300 ms 3 of 6 | the original's, over any slow link |
| C | clicks twice within 200 ms where each click brings a new screen | all clicks reached the host, and our own filter (`createPlainClicks`, 18 December) held back every second one. Find's page arrow 8 times, 180 ms apart, link 45 and 90 ms: 4 pages | ours. Fixed here for page arrows |

No loss: single clicks more than a second apart on the squad and news tabs, news rows, menus, Back, about 60 and 72 in a
row with 0.4 to 0.9 s between; the first click after another window had the focus (the game leaves full screen for a
network game, 0x8aeeb7).

C's fix: a click is let through when it is the very same click again (all its bytes) on a button with one icon and no words.
A page arrow is one: its text is one character (`+ * - . /` in the game's icon font, so the same in every language) and its
action id is not negative. The loop never sends a held press again for the number it sent last (0x7fdf2c), so the same
number is a press of its own. With the fix, the real game: 8 pages of 8 at links of 45 and 90 ms, and an arrow held 0.9 s is
one page.

Every button with words stays held back, as today. The click names Continue Game and Waiting For Players surely: both have
the action id 0x3e8 (keys.c; both seen in the bytes). But a rule "all but these two" would also let a double click on Next pass
a screen that the player has not seen, and a double click on Continue Game goes on to the next news item. The side bar's
arrows are icons with the ids -2 and -3: held back too, as a double click on Back would go back two screens. Two
different buttons within 200 ms still lose the second one.

A cannot be mended on the host's side: the wait is the way itself. B must not get an early answer: the host's opcode 6 case
(0x565f84) does not ask which screen a click was made on. It copies the sent widget over its own of that number (0x566d14
on) and acts on it, so a click on an old screen could do something else.

### An early answer for A (not built)

- What: the place nearest the friend answers a text box's click at once with the host's own answer, `01 00 00 00 09`. The
  friend's game then looks at the mouse again while the button is still down, and sends Next. Tried in the test's proxy: Next
  worked 3 of 3 times at a link of 150 ms, with the answer after 0, 40 and 70 ms.
- Which clicks: only opcode 6 with the type word 0x0008 or 0x0018 and the second word 0x0008 (the boxes of Enter Name). There the
  host answers with opcode 9 alone and the screen stays. Find's search box has 0x0138, and the host sends a new list: not that one.
- Where: `web/onlinepc.mjs` (a friend who types the address) and CM01/02.app Link, `desktop/link-core/src/bridge.rs` (a
  friend with Link). Each reads the friend's packets by their 4-byte length, and writes only between two packets of the host.
- The host's own answer comes later as well. It sets the ready flag once more, perhaps while the click on Next waits for
  its answer. So it must be taken out, one for each early answer, and only when it is the 5 bytes alone.
- Risk: a mistake in the framing cuts the friend's game off. An answer taken out by mistake leaves the friend waiting for good.
  The host acts on the box, then on Next, in that order as now.
- To deploy: the relay (`web/deploy/online/deploy.sh --wait deploy`: it restarts the relay, which ends running games), and a
  release of Link, which each friend must install. The relay in Amsterdam helps only a friend who is near it: with the
  address way the answer still takes the friend's own round trip to the relay. In Link it takes none.

### "Contacting Server..." for good, seen twice in the test, not explained

Two clicks on News' tabs got no answer at all; the friend's game stayed on "Contacting Server..." until it was stopped, and
the host went on working. The second time each place was read while it was stuck (the engine's memory, the page's
objects, the sockets):

| Place | What it had |
|---|---|
| The relay | 17,914 bytes in from the friend's game, and all written to the host page's socket |
| The host page's code (`received`, online.js) | 17,848: 66 fewer, the lost click to the byte (4 + 62) |
| The host's game | the click before it still in its receive buffer (`Network` +0x55a); waiting for the next one, nothing held back |

So the game, our runtime and our filter did not lose it: it never came out of the host's browser to our page. In the test,
Playwright (`routeWebSocket`, for the delay) stands just there, and it drops a failed delivery with no message (`.catch(() =>
{})`), so the test itself is the first suspect. Not proven: about 2,200 more clicks, some with other work on the
machine and some just after days and online saves, were all answered, with that message logged and never seen.

What it shows for the product: a frame lost there leaves the friend waiting for good, as nothing on either side notices.
A new connection of the host page asks the relay for the bytes after the ones it got, so a reload of that
connection should bring the click back (read in the code, not tried). To look for in a player's report: the friend on
"Contacting Server...", the host playing on. It is not the guest stuck on "Initialising game data"
(`claude/guest-stuck-loading`): there the host's game does not send the screen.

What this does not prove: a real Windows, its mouse and its window (Wine stands in), Link, the deployed relay, a host on
an iPhone, and which of A, B or C this friend met.

To run it again: Ubuntu 22.04 with wine32, Xvfb 1024x768x16, a null ALSA device, and `wine explorer /desktop=cm,1024x768
cm0102.exe`. The game needs its own network namespace (it opens port 6667 itself), and it minimises itself at Network
Play: double-click its icon.

## A guest in the browser: where a press is lost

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
| 1 | the same button again, before the answer | always: the first poll after the answer gives the last widget again | yes, for a +, a - or a page arrow |
| 2 | another button, before the answer | the answer comes more than 500 ms after the button went up (`PRESS_HOLD_LONGEST`, press_hold.h) | no |
| 3 | one that ends a text entry and hits a button | the answer to the entry comes that late, and the pointer has moved since by one pixel (the replay in user32.c asks for the exact place) | no |

It is the original's own loop: there a press made and ended in the wait was lost in every case. On a LAN the wait is a
few ms. Through the relay it is the round trip guest, relay, host and back, plus the host's own work, so a player meets it.
The host and a single-player game have no such loop, and lose none of these.

## Measured (browser guest)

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

## The fix (browser guest)

The input poll (`input_poll`) in `src/recomp_rt/win/user32.c`, browser build only: a new press of a button whose text is
+, - or * clears the client loop's last widget. In the icon font + is also the arrow to the next page and * the one to the
previous page (review C629; seen on Find and on a player's profile). Buttons with * are made at 0x4df7b1, 0x4dfc8a and
0x4e3305; the other uses of that text (0x989ad8) that were read are a rating label (0x80d1dc) and texts to compare or to
put in a list. A held press still clicks once (the rule of `2026-10-27-network-code-reading.md`, section 11). The game takes
one press for each answer, so presses faster than the answers are still not all counted.

Why only these: Continue Game and Waiting For Players are one widget number on two screens, and a second click takes
Continue Game back. Two wider rules were tried and dropped:

- Any button: a guest's double click on Continue Game took it back 5 times of 5 (link 200 ms).
- Any button while no new host screen (opcode 0) came: when the host presses its own Continue Game at that moment, it sends
  the guest 8 8 8 9 (the label Player Waiting) unasked. That 9 looks like the answer to the guest's click, and the
  double click took Continue Game back, 12 times of 12 (review C628).

An unasked 9 that comes between the two presses lets both clicks through on main too: a poll with the button up clears the
last widget (0x7fe1e8). Not changed.

`tests/online/browser_guest_presses.mjs`, link 200 ms, on engines built from main, from the second rule and from this one:

| | main | no new screen | this one (JSPI; Asyncify) |
|---|---|---|---|
| + six times, each 250 ms, three rounds | 3, 3, 3 | 6, 6, 6 | 6, 6, 6; 6, 6, 6 |
| - six times | 3 | 6 | 6; 6 |
| Find's arrow to the next page six times, each 250 ms | 3 | not run | 6; 6 |
| Find's arrow to the previous page, the same | 4 | not run | 6; 6 |
| + held for 1.2 s | 1 | 1 | 1; 1 |
| Double click on Continue Game | 1 | 1 | 1; 1 |
| The same while the host presses its own, six times | 1 each | 2 (then the day went on) | 1 each; 1 each |

### No mouse press in the middle of an answer

The rule alone had a fault of its own (ddd48ffe and before): a guest who pressed the wage's - quickly landed now and then on
"Withdraw Contract Offer". Logged in the host's input (0x4e01e0): the click named the - (widget 34) with the action 2,
Cancel, in place of 5.

- The host answers a press with small packets (opcode 8), then an opcode 9, here two. For the - they give the action 2
  (`08 22 00 09 02`) and a moment later 5 again.
- The loop takes one packet each pass and polls after each when the ready flag is set. The second 9 of an answer sets the
  flag again after the next click went out. A third quick press was then read between the 8s of the next answer.
- On main the second press is dropped, so it does not come to that: none in 82 rounds at this pace.

So while the last packet is an 8 and a mouse button's press waits (0xb67a34), the poll does not run, for any widget, and the
press waits for the next one (`in_the_middle_of_an_answer`). All 4,054 answers logged with an 8 ended in a 9; a limit of
500 ms is for one that does not.

Only for a mouse press: the first version left out every poll there, and a guest lost letters while typing (review C630). The
poll takes a typed letter from 0xb67a24, and the 9 draws the screen again and clears it (0x567494, 0x55f332). The check types
24 letters while the host presses Continue Game on and off, with each 9 held back 120 ms: 8 updates, 8 letters lost with the
first version, none on main and none now.

The check cuts the host's answers just there and gives the rest 120 ms later, 18 presses of - each 130 ms: ddd48ffe's engine
goes to Withdraw Contract Offer, main and the fix do not (JSPI; the fix on Asyncify too). A long run at the pace that showed
the fault about once in 30 rounds: 563 rounds (375 JSPI, 188 Asyncify), 3,351 clicks of -, all with the action 5.

A row can also lose a press when the host saves the game by itself: no click is taken meanwhile (0x56704d), on main too.
The check presses such a row again. With several games at once on the test
machine a row gave 5 of 6: measured, each answer then took 300 ms and more, longer than the 250 ms between presses. Alone,
14 rows of 14 on Asyncify gave 6.

Loss 2 and 3 need a press to wait longer than 500 ms for the host. A press kept for seconds would act on a screen that
its player had not seen when pressing, so that is left for a decision.

The PC build does not change (the preprocessed `user32.c` is the same for Linux, Mac and Windows); its joiner has the
same loop, so the same loss. Not tested: Safari itself (the Asyncify engine ran in Chromium), real phones, the deployed relay, the right
button (`press_count` counts the left one only, so a quick second right click on one player is still lost).
