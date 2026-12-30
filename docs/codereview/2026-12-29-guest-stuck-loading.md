# A guest no longer stays behind the full "Initialising game data" bar

Branch `claude/guest-stuck-loading`, against `origin/main` (merge base 8f822c3a).

## Head `3db77918`

READY. No findings.

What can a player no longer see or do? Nothing I found. Nobody loses a typed name, a chosen value or an open menu to the redraw. The letters typed in the 0.4 s that the bar is up are lost (two of twenty in my run). That is not from this branch: the host loses the same two on main, and on main the guest loses everything after them.

### My runs

JSPI engines built here from 3db77918 and from main 8f822c3a, pages through the local relay, Chromium, the first guest's link slowed to 200 ms.

- `browser_two_pages.mjs`: main fails at "the joiner's Next reached the host", the branch passes everything.
- Typing: a guest types twenty letters on Enter Name while the host takes its club. The box stays open, typing goes on, the click on Second Name works.
- Two guests on Enter Name at that moment: the second one had "Bea" in an open box and typed on after it ("BeaXy").
- The host has pressed Finish and waits, a guest takes a club, another guest is on Enter Name: that guest gets the redraw (opcode 9) too, and its next clicks and Next work. I looked at this because the redraw waits for the host's own poll, which the original leaves out while +0x7ee is set (0x7fcc04). Finish does not stop it.
- A career that runs, a fourth manager joins and takes a club: a guest on Offer Contract with the wage raised keeps 12,000 and the next + gives 12,250; another guest's open Action menu stays open and still closes with a click; the host's text in Find stays.
- The host types on Enter Name while a guest takes a club, both engines: the same text on both. On main the host's screen stays dark after the bar, here it is drawn again.

### Read

- Opcode 9 at the guest (0x567439): it sets the ready flag except while a screen has only partly come (+0x12f53b, the count from opcode 0, 0x564286). The screen's own opcode 3 follows then.
- The comparison of the sixteen pointers cannot miss a new map: `add_manager_map` writes over the slot without freeing (0x5afdc3), and only the end of the game frees them (0x82ffd4), so a new map always has another address.
- Loading a career as host fills all slots at once: one redraw more, nothing else.
- PC build: `gcc -E -P` of `net_session.c` gives the same text as main for Linux, Mac and Windows (SDL.h stubbed).

### Beside `claude/guest-double-click`

The redraw is one more opcode 9 that a guest did not ask for. That is the kind of packet C628 is about, so the answer to C628 should hold with this branch merged too.

Not checked: Asyncify (the author ran it), Safari, a phone, the deployed relay, a guest on the standard PC game (by the code it gets the original's own packet), a match day. No CI has run on this head.
