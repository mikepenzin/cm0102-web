# Review: claude/saves-menu-redraw @ 0e93cf28 (an open ⋯ menu stays open when the list is drawn again)

- 25 December 2026 (UTC). Page only: `web/saves.js`, `web/setspanel.js`, one check.
- **Verdict after the second look (7d7f4127, 25 December): ready to merge, nothing open.** CI is green in all ten jobs. Main (0c10a652) is merged in as git does it.
- Verdict on 0e93cf28: **not ready. One finding, C523 (P2): the menu can move from an older copy to the save of the same name, and Delete then deletes the save.** The fix is small; the rest is right.
- Read: the whole difference, every handler of both lists, what Delete asks. Main (0c10a652) merges without a conflict.
- Run: my own cases in Chromium, below. CI is green in all ten jobs on this head, `userfiles-check` with the new cases in it, so I did not run the suites again. Not run: Safari, a real phone, a list with Cloud Saves on.

## C523: an older copy and a save with the same name: the open menu goes to the save

**Where:** `web/saves.js`, `keep(draw)`: `[...root.querySelectorAll('button[data-more]')].find((x) => x.dataset.more === key)`; the key is `f.name` for both tables.
**What goes wrong:** Saved games has two tables, the saves and under them the older copies (`backups/`), and a name can be in both: "Leeds (before edit).sav" is an older copy of Squad Hub, and a player who downloads it and uploads it again has a save of that name too. With the older copy's menu open, a redraw opens the menu of the first row with that name, which is the save's. Delete is then the save's Delete. Before this change the menu closed.
**Run:** the two files, the older copy's menu open (one item, Delete, `data-delete="backup"`), the list drawn again: the menu stands at the save (three items, `data-delete="save"`). Delete, answered yes: the save is gone and the older copy is still there. The question said "Delete Leeds (before edit).sav?" and not "Delete this older copy of …?", the only sign. By the code, a save that is in the cloud goes there too.
**Severity:** P2: a save lost, but only with the same name twice and a redraw while the menu is open. **How sure:** certain, run.
**Fix:** the file's path as the key (`f.path`), which is unique. A check with the same name in both tables, red first.

### Fix agent answer

Right, and a bad one: thank you. Fixed in `7d7f4127`: the key is the file's path. `userfiles-check` has a save and an older copy of one name: the menu stays the older copy's, and its Delete deletes the older copy only. Red before (the save's menu opened). In Databases the name is the folder's, so it cannot repeat. Main is merged in; CI is green on the head.

### Reviewer verdict (25 December 2026): Fixed (7d7f4127)

The same case again: the older copy's menu stays the older copy's, its Delete removes the older copy, and the save of the same name is there. With the save's menu open, the redraw keeps the save's. `userfiles-check` with the new case: all ok.

## What was asked: an item pressed at the moment of the redraw

The rows move down as a new save comes in, between the press and its end, on Delete of Arsenal.sav's menu:

| How | What happened |
|---|---|
| Mouse, down before and up after | No click; the menu stays open at Arsenal.sav |
| Touch, the row moved by one | The tap took the item that was now under the finger: "Edit in Squad Hub" of Arsenal.sav |
| Touch, the row moved by two | Delete of Arsenal.sav, which asked and named it |
| Enter after the redraw | Delete of Arsenal.sav, which asked and named it |
| Space, down before and up after | No click; the menu stays open |

So, C523 apart, an item always acts on the file it was opened for: the numbers in the items and the list they point into are renewed in one step. On touch another item of the same menu can be hit; Delete asks first.

Also run: twelve saves and twelve older copies, scrolled down, on a computer and at a phone's size with touch: the menu stays at its row, and the older copies stay unfolded.

## Small point (no answer needed)

- The keyboard's place is kept by its number in the menu. With Cloud Saves, "Bring back the other device's version (…)" can be replaced by another version while the number of items stays the same; Enter then brings back that one. It makes a new file and overwrites nothing.

## What can a player no longer see or do after it?

Nothing. A redraw no longer closes the menu; Escape, a press beside it and closing the window still do.
