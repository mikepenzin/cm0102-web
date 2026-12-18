# Research: one click acts twice on a PC joiner (CM01/02.app Link, 18 December 2026)

Status: research and fix, 18 December 2026. Terms: `GLOSSARY.md` (Host, Human manager, CM01/02.app Link). Addresses are
of the clean 3.9.68 `cm0102.exe`, read with capstone. The layout half of the same player report (cut texts) is
`2026-12-18-pc-profile-nationality.md` on its own branch; its section 10 reads the report against the client loop.

## 1. The report

A friend on the standard PC game 3.9.68 joined a browser host through CM01/02.app Link and "was double clicking an
awful lot"; the host relayed it as "one click was doing double, like it was too fast".

## 2. The cause: the standard game's client loop on a fast host

`run_network_client` 0x7fdc00, the joiner's loop:

- It polls the mouse (`Display::poll_input` 0x55f620, call at 0x7fdf17) only while the Display's ready flag +0x12f551
  is set (test at 0x7fdef1, je 0x7fe1f1). `Display::send_widget_click` 0x568560 clears it after a click (0x56948f);
  the host's screen draw (opcode 3, 0x565ea6) or its answer (opcode 9, 0x567470) sets it again.
- It sends the widget under the pointer when it differs from the last one it sent (0x7fdf2c). The last one is kept
  at 0x7fe1e8 and not cleared by a new screen.

So while the button is still down when the host's next screen is drawn, the button under the pointer on that screen
(another index) is sent too: one press acts on the next screen as well, and on the one after, until the button is
up. The original's WinSock held each packet's body for the peer's delayed acknowledgement (up to 200 ms), so the next
screen came after a normal press had ended (`src/recomp_rt/win/user32.c`, the comment at the client loop's poll;
reading note `2026-10-27-network-code-reading.md`, section 11). This runtime sends whole packets at once with
TCP_NODELAY (`net_core.c`, head comment), so a host answers in milliseconds plus the line's time. A Bosman Edition
joiner's runtime has its own rule (one press, one host screen; `user32.c` at 0x7fdf1c); the standard game does not.

It is not in the relay or the page (web/): the relay passes bytes and sends nothing twice. It is the standard game's
loop meeting a host that answers faster than a press lasts.

## 3. The check (failing first)

`RECOMP_TEST_PLAIN_CLICKS=1` (tests only, `user32.c`) gives a native joining game the standard game's presses: the
client loop's poll without the runtime's two rules, and a script press that ends after its 100 ms as a person's does
(the script's release otherwise waits until the game has polled the press, and a game waiting in its connect does
not poll). `tests/smoke/network_run.py --plain-clicks` runs the joiner so and the host with
`RECOMP_TEST_PLAIN_CHANNELS=1` (each joiner's connection taken as a plain one, as the relay's plain channels are).

Before the fix (two runs): 145 and 73 click packets where 4 are expected; Next on Enter Name went on to Select Team
(check 5), and the press of the join bounced between the host's Enter Name and its "Names Are Blank" box (packets
0x15 Next and 0x0a Ok, 1.5 ms apart) until it ended.

## 4. The fix: the original's pace, for plain connections only

`src/recomp_rt/win/net_core.c`, plain pace: after a click packet (opcode 6) from a plain connection (`hn_plain`: the
standard game through Link and the relay), the host's next new screen to it (a packet whose body starts with opcode 0,
`Display::reset`) and everything after it wait in the connection's send queue until 250 ms after the click came. The
answer to a click that makes no new screen (opcode 9) goes at once, so the second widget of a press that ends a text
entry (Next after typing a name) still goes. The join is a press too, so a new plain connection's first screen waits
250 ms after the accept. A press longer than the pace acts again, as on the original. Bosman joiners are not paced.

Cost: a plain joiner sees each new screen up to 250 ms later than now, less the line's own time.

After the fix: `network_run.py --plain-clicks` PASS twice (4 click packets, Select Nationality after Next, no "Names
Are Blank").

## 5. Checks run

- `network_run.py --online-off --plain-clicks`: FAIL before the fix (145 and 73 click packets), PASS after (twice).
- `network_display_run.py` (Bosman joiners, four mode pairs): PASS. `network_run.py --online-off --joiners 3`: PASS.
- Same-save, `start.sav`, widescreen and classic, against the build of this branch without the fix: PASS.

Not run here: the browser engine (plain connections exist only in the browser host, `host/net_web.c` `hn_plain`; no
emsdk in this container) and a run through the relay and CM01/02.app Link with the real 3.9.68 (a person's test).
