# Review: claude/career-timeline

25 December 2026. Begun by the branch's author, with a finding of an outside review that the owner passed on. For the second reviewer to go on with.

## Outside finding 1: a file made for one career goes out after another one shows

**Where:** web/app/src/timeline/timeline.ts, `make()` (a000fe78, L121-L132).

**What goes wrong:** the story is taken before the waits (`files()`, `makeFile`) and nothing is asked again after them. Change the manager, the career or the account, or
close the window, while a file is made: the share sheet or the download still gets the first one's file. The file kept for the second press had no account in its match.

### Fix agent answer

Right, and fixed. Fifteen of the sixteen tests in `timeline.spec.ts` failed before the fix; the sixteenth holds what must not change.

- `of` says whom a file is for: the career (`whose`, given by each screen), the account's id and the language. Any change, there and back too, and the end of the component (a closed
  window destroys its screens, appscreens.js) call `drop()`: the making is aborted, `made` is forgotten and the buttons are free at once. `make()` asks again after every wait, right before
  `saveFile` and `shareFile`, and before any toast.
- More facts read of the same career, or the same account read again, do not count as a change: the file is still that person's career as it stood at the press, and the next press
  makes a new one. The comment at `of` says so.
- `makeFile` takes the signal and stops before the next piece of work: after the fonts, and so before a canvas is made. The drawing itself is one piece and is not cut.
- Tests: for sharing and for saving, another career, there and back, another account, signed out and in, another language, the window closed; a late failure; the new career's own file beside the old
  one; the second press after a change. In the browser (`timeline-check.mjs`, "a slow file") the fonts are held back while the manager changes, and while the window closes.

**The same pattern elsewhere** (read, not run, and not changed here): `web/sharing.js` createSharer, used by the season picture (review.js) and the career picture (diarycard.js).

- `send()` asks `still()` after the wait for the link, but not again after `await blobOf(...)` before `navigator.share(data)` (a phone without a link), nor before the save on a computer.
- `save()` never asks after its `await blobOf(...)`.
- `still()` knows the picture and the screen, not the account.

It is a much shorter wait there (a drawn canvas turned into a PNG), and the file is of the picture that was pressed. For a branch of its own.
