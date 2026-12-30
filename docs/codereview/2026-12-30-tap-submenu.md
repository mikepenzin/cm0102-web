# Review: claude/tap-submenu @ 0a1c4b66

30 December 2026, reviewer 2. Base: main 20eb69bd.

**Verdict: ready. No findings.**

**Read:** the whole diff, the touch path of `web/touch.js`, and in cm0102.exe 0x560c30 (the walk over the open menus, the 300 ms rest, the press), 0x5eec20, 0x5eecb0, 0x402d10, 0x402d80. `submenuAt` follows 0x560c30: the same order of the areas, first row, rows in view, flag 2 and edges, and the last item under the pointer counts.

**Run, with the real engine:** the live site's own files (game 0.8.1, both engines), fetched today, and the clean game files, in Chromium.

- The author's `submenu-check.mjs` (JSPI): all ok.
- A script of mine (not in the repository) that taps at random on the game's screens and menus, and after each tap on an item with a submenu reads whether that submenu is open. The places are random within the item; the taps last 8 to 160 ms.

| Run | Taps on items with a submenu | Submenu not open |
|---|---|---|
| Phone held sideways, 844x390 | 147 | 0 |
| Classic mode, 800x600 | 95 | 0 |
| Picture zoomed 1.7 times by a pinch | 123 | 0 |
| Phone held upright, 390x760, 3 pixels to one | 119 | 0 |
| Processor slowed 6 times | 23 | 0 |
| Taps of 8 ms | 51 | 0 |
| Asyncify engine, taps of 8 ms | 11 | 0 |

No tap on another item left its menu as it was, and there were no page errors. This covers two of the points that the author had not tested: classic mode, and a tap while the picture is zoomed.

- `submenu.test.js` and `touch.test.js` pass. CI: Web 52736046484 green.

**Not run:** Safari or Firefox, a real phone, a network game, an engine built from 20eb69bd.

## Small points (no answer needed)

- An item with a submenu and an action of its own would still get its click, which closes the menu. My runs met none.

## What can a player no longer see or do after it?

On a touch screen, a tap on an item with a submenu no longer closes the menu; a tap outside the menu still does. That tap chose nothing before, so nothing is lost. A long press, the right click and a mouse work as before.
