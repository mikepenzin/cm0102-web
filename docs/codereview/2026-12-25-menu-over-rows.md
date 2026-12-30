# Review: claude/menu-over-rows @ fa251586 (Saved games: the open ⋯ menu lies over the next rows on a touch screen)

- 25 December 2026 (UTC). One commit on main 304faba0, written by the orchestrator: a class in `web/saves.js` `wireMenus`, one rule in `web/index.html`, a check.
- **Verdict: no finding. Ready once Web and Vault are green on this head** (both were still queued when this was written).
- Read: the whole difference, and everything that opens or shuts such a menu.

## Run

My own probe looks at the whole face of the open menu, in Chromium as an iPhone SE, an iPhone 13, an iPad and a computer. Then the same with the new rule taken out:

| Case | With the fix | Without the rule |
|---|---|---|
| The folded older copies, three of them | free | covered on the iPad |
| The list drawn again with a menu open (another language) | free, still open, one row raised | covered on the phones and the iPad |
| Straight from one row's menu to another's | free, one row raised | not looked at |
| Databases, four of them | free | covered on the phones and the iPad |
| Databases, drawn again with a menu open | free, one row raised | covered on the phones and the iPad |

- Escape, the same button again and closing the window leave no row raised.
- A redraw makes the rows new, so no old row stays raised; when the file is gone, no menu opens.
- `info-check`, with the new case: all ok. 21 unit tests of the saves: all pass.
- Not run: a real iPhone, Safari or WebKit (Chromium in the phones' sizes only). The order of layers is the same rule in every browser, but the owner's iPhone is where it was seen, so a look there after the deploy is worth it.

## What can a player no longer see or do after it?

Nothing.
